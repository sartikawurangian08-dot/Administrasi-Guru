import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CheckCircle2, Download, Save } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampStr,
  downloadCsv,
  formatDateId,
  friendlyFirestoreErrorMessage,
  todayIso,
} from '../lib/utils';
import type { AttendanceRecord, AttendanceStatus, ClassRoom, Student } from '../types';

interface Props {
  uid: string;
  classes: ClassRoom[];
  attendanceRecords: AttendanceRecord[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const STATUS_OPTIONS: AttendanceStatus[] = ['Hadir', 'Izin', 'Sakit', 'Alpha'];

export function AttendanceView({
  uid,
  classes,
  attendanceRecords,
  onRefresh,
  onToast,
}: Props) {
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id ?? '');
  const [date, setDate] = useState(todayIso());
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [draftStatus, setDraftStatus] = useState<Record<string, AttendanceStatus>>({});
  const [draftNote, setDraftNote] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selectedClassId && classes[0]?.id) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  const loadStudents = useCallback(async (classId: string) => {
    setLoadingStudents(true);
    try {
      const q = query(
        collection(db, 'classes', classId, 'students'),
        where('ownerId', '==', uid),
        limit(200),
      );
      const snap = await getDocs(q);
      setStudents(
        snap.docs
          .map((d) => ({ ...(d.data() as Omit<Student, 'id'>), id: d.id }))
          .sort((a, b) => a.name.localeCompare(b.name, 'id')),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `classes/${classId}/students`);
    } finally {
      setLoadingStudents(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!selectedClassId) {
      setStudents([]);
      return;
    }
    void loadStudents(selectedClassId);
  }, [selectedClassId, loadStudents]);

  // Populate draft status from existing records for class + date
  useEffect(() => {
    const nextStatus: Record<string, AttendanceStatus> = {};
    const nextNote: Record<string, string> = {};
    students.forEach((st) => {
      const found = attendanceRecords.find(
        (r) => r.classId === selectedClassId && r.date === date && r.studentId === st.id,
      );
      nextStatus[st.id] = found?.status ?? 'Hadir';
      nextNote[st.id] = found?.note ?? '';
    });
    setDraftStatus(nextStatus);
    setDraftNote(nextNote);
  }, [students, attendanceRecords, selectedClassId, date]);

  const activeClass = classes.find((c) => c.id === selectedClassId) ?? null;

  const summary = useMemo(() => {
    const counts = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0 };
    students.forEach((st) => {
      const s = draftStatus[st.id] ?? 'Hadir';
      counts[s]++;
    });
    return counts;
  }, [students, draftStatus]);

  const handleMarkAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    students.forEach((st) => {
      next[st.id] = 'Hadir';
    });
    setDraftStatus(next);
  };

  const handleSaveAttendance = async () => {
    if (!activeClass || students.length === 0) return;
    setSaving(true);
    try {
      for (const st of students) {
        const recId = `${activeClass.id}_${date}_${st.id}`.replace(/[^a-zA-Z0-9_-]/g, '');
        const existing = attendanceRecords.find((r) => r.id === recId);
        const status = draftStatus[st.id] ?? 'Hadir';
        const note = clampStr(draftNote[st.id] ?? '', 240);

        if (existing) {
          await updateDoc(doc(db, 'attendanceRecords', recId), {
            className: clampStr(activeClass.name, 80),
            studentName: clampStr(st.name, 120),
            status,
            note,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'attendanceRecords', recId), {
            ownerId: uid,
            classId: activeClass.id,
            className: clampStr(activeClass.name, 80),
            date,
            studentId: st.id,
            studentName: clampStr(st.name, 120),
            status,
            note,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await onRefresh();
      onToast(`Absensi ${activeClass.name} (${formatDateId(date)}) berhasil disimpan.`, 'success');
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    if (!activeClass) return;
    const rows: (string | number)[][] = [
      ['Tanggal', 'Kelas', 'Nama Siswa', 'Status', 'Catatan'],
      ...attendanceRecords
        .filter((r) => r.classId === activeClass.id)
        .map((r) => [r.date, r.className, r.studentName, r.status, r.note]),
    ];
    downloadCsv(`Rekap_Absensi_${activeClass.name.replace(/\s+/g, '_')}.csv`, rows);
    onToast('Rekap absensi diunduh sebagai CSV.', 'success');
  };

  return (
    <div className="space-y-6 surface-enter">
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 max-w-xl">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Kelas</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {classes.length === 0 && <option value="">Belum ada kelas</option>}
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleMarkAllPresent}
            disabled={students.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Semua Hadir
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!activeClass}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={handleSaveAttendance}
            disabled={saving || students.length === 0}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Absensi'}
          </button>
        </div>
      </div>

      {/* Live Attendance Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(
          [
            ['Hadir', summary.Hadir, 'text-emerald-700'],
            ['Izin', summary.Izin, 'text-sky-700'],
            ['Sakit', summary.Sakit, 'text-amber-700'],
            ['Alpha', summary.Alpha, 'text-rose-700'],
          ] as const
        ).map(([label, val, color]) => (
          <div
            key={label}
            className="bg-white/95 rounded-2xl border border-slate-200/90 p-4 shadow-sm"
          >
            <div className="text-xs font-semibold text-slate-500">{label}</div>
            <div className={`font-display text-2xl font-extrabold tabular-nums mt-1 ${color}`}>
              {val}
            </div>
          </div>
        ))}
      </div>

      {/* Roster Table */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
        {classes.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-600">
            Tambahkan kelas dan siswa terlebih dahulu di menu <strong>Kelas &amp; Siswa</strong>.
          </div>
        ) : loadingStudents ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat daftar siswa...</div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-600">
            Kelas ini belum memiliki siswa. Tambahkan siswa di menu Kelas &amp; Siswa.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-12">No</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kehadiran</th>
                  <th className="py-3 px-4">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((st, idx) => {
                  const chosen = draftStatus[st.id] ?? 'Hadir';
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {st.name}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {STATUS_OPTIONS.map((opt) => {
                            const active = chosen === opt;
                            const activeCls =
                              opt === 'Hadir'
                                ? 'bg-emerald-700 text-white'
                                : opt === 'Izin'
                                  ? 'bg-sky-700 text-white'
                                  : opt === 'Sakit'
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-rose-700 text-white';
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setDraftStatus((prev) => ({ ...prev, [st.id]: opt }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? activeCls
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <input
                          type="text"
                          value={draftNote[st.id] ?? ''}
                          onChange={(e) =>
                            setDraftNote((prev) => ({ ...prev, [st.id]: e.target.value }))
                          }
                          placeholder="Keterangan opsional..."
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
