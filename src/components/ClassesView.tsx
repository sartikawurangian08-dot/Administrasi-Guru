import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Download,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampStr,
  downloadCsv,
  friendlyFirestoreErrorMessage,
  makeId,
} from '../lib/utils';
import type { ClassRoom, Student } from '../types';
import { Modal } from './Modal';

interface Props {
  uid: string;
  academicYear: string;
  classes: ClassRoom[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function ClassesView({ uid, academicYear, classes, onRefresh, onToast }: Props) {
  const [activeClassId, setActiveClassId] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Class modal
  const [clsModal, setClsModal] = useState(false);
  const [editingCls, setEditingCls] = useState<ClassRoom | null>(null);
  const [cName, setCName] = useState('');
  const [cSubject, setCSubject] = useState('');
  const [cYear, setCYear] = useState(academicYear || '2026/2027');
  const [cRoom, setCRoom] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [savingCls, setSavingCls] = useState(false);

  // Student modal
  const [stuModal, setStuModal] = useState(false);
  const [editingStu, setEditingStu] = useState<Student | null>(null);
  const [sName, setSName] = useState('');
  const [sNis, setSNis] = useState('');
  const [sGender, setSGender] = useState<'L' | 'P'>('L');
  const [sPhone, setSPhone] = useState('');
  const [sNotes, setSNotes] = useState('');
  const [savingStu, setSavingStu] = useState(false);

  const activeClass = classes.find((c) => c.id === activeClassId) ?? null;

  const loadStudents = useCallback(async (classId: string) => {
    setLoadingStudents(true);
    try {
      const q = query(
        collection(db, 'classes', classId, 'students'),
        where('ownerId', '==', uid),
        limit(200),
      );
      const snap = await getDocs(q);
      const rows = snap.docs
        .map((d) => ({ ...(d.data() as Omit<Student, 'id'>), id: d.id }))
        .sort((a, b) => a.name.localeCompare(b.name, 'id'));
      setStudents(rows);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `classes/${classId}/students`);
    } finally {
      setLoadingStudents(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!activeClassId) {
      setStudents([]);
      return;
    }
    void loadStudents(activeClassId);
  }, [activeClassId, loadStudents]);

  const openNewClass = () => {
    setEditingCls(null);
    setCName('');
    setCSubject('');
    setCYear(academicYear || '2026/2027');
    setCRoom('');
    setCDesc('');
    setClsModal(true);
  };

  const openEditClass = (c: ClassRoom) => {
    setEditingCls(c);
    setCName(c.name);
    setCSubject(c.subject);
    setCYear(c.academicYear);
    setCRoom(c.room);
    setCDesc(c.description);
    setClsModal(true);
  };

  const handleSaveClass = async () => {
    if (!cName.trim() || !cSubject.trim()) {
      onToast('Nama kelas dan mata pelajaran wajib diisi.', 'error');
      return;
    }
    setSavingCls(true);
    try {
      const id = editingCls?.id ?? makeId('cls');
      const payload = {
        ownerId: uid,
        name: clampStr(cName, 80),
        subject: clampStr(cSubject, 100),
        academicYear: clampStr(cYear, 20),
        room: clampStr(cRoom, 60),
        description: clampStr(cDesc, 400),
        studentCount: editingCls?.studentCount ?? 0,
      };
      if (editingCls) {
        await updateDoc(doc(db, 'classes', id), { ...payload, updatedAt: serverTimestamp() });
        onToast('Data kelas diperbarui.', 'success');
      } else {
        await setDoc(doc(db, 'classes', id), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onToast('Kelas baru berhasil ditambahkan.', 'success');
      }
      setClsModal(false);
      await onRefresh();
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setSavingCls(false);
    }
  };

  const handleDeleteClass = async (c: ClassRoom) => {
    try {
      await deleteDoc(doc(db, 'classes', c.id));
      if (activeClassId === c.id) setActiveClassId(null);
      await onRefresh();
      onToast(`Kelas ${c.name} dihapus.`, 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `classes/${c.id}`);
    }
  };

  const openNewStudent = () => {
    setEditingStu(null);
    setSName('');
    setSNis('');
    setSGender('L');
    setSPhone('');
    setSNotes('');
    setStuModal(true);
  };

  const openEditStudent = (st: Student) => {
    setEditingStu(st);
    setSName(st.name);
    setSNis(st.nis);
    setSGender(st.gender);
    setSPhone(st.parentPhone);
    setSNotes(st.notes);
    setStuModal(true);
  };

  const handleSaveStudent = async () => {
    if (!activeClass || !sName.trim()) {
      onToast('Nama siswa wajib diisi.', 'error');
      return;
    }
    setSavingStu(true);
    try {
      const sid = editingStu?.id ?? makeId('stu');
      const payload = {
        ownerId: uid,
        classId: activeClass.id,
        name: clampStr(sName, 120),
        nis: clampStr(sNis, 40),
        gender: sGender,
        parentPhone: clampStr(sPhone, 30),
        notes: clampStr(sNotes, 300),
      };
      const ref = doc(db, 'classes', activeClass.id, 'students', sid);
      if (editingStu) {
        await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
        onToast('Data siswa diperbarui.', 'success');
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'classes', activeClass.id), {
          studentCount: Math.min(500, students.length + 1),
          updatedAt: serverTimestamp(),
        });
        onToast('Siswa ditambahkan ke kelas.', 'success');
      }
      setStuModal(false);
      await loadStudents(activeClass.id);
      await onRefresh();
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setSavingStu(false);
    }
  };

  const handleDeleteStudent = async (st: Student) => {
    if (!activeClass) return;
    try {
      await deleteDoc(doc(db, 'classes', activeClass.id, 'students', st.id));
      await updateDoc(doc(db, 'classes', activeClass.id), {
        studentCount: Math.max(0, students.length - 1),
        updatedAt: serverTimestamp(),
      });
      await loadStudents(activeClass.id);
      await onRefresh();
      onToast(`Siswa ${st.name} dihapus.`, 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `classes/${activeClass.id}/students/${st.id}`);
    }
  };

  const handleImportCsv = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeClass) return;
    e.target.value = '';
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let added = 0;
      for (const line of lines.slice(0, 60)) {
        const parts = line.split(/[,;]/).map((p) => p.replace(/^"|"$/g, '').trim());
        const name = parts[0];
        if (!name || name.toLowerCase() === 'nama') continue;
        const nis = parts[1] ?? '';
        const genderRaw = (parts[2] ?? 'L').toUpperCase();
        const gender: 'L' | 'P' = genderRaw.startsWith('P') ? 'P' : 'L';
        const phone = parts[3] ?? '';
        await setDoc(doc(db, 'classes', activeClass.id, 'students', makeId('stu')), {
          ownerId: uid,
          classId: activeClass.id,
          name: clampStr(name, 120),
          nis: clampStr(nis, 40),
          gender,
          parentPhone: clampStr(phone, 30),
          notes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added++;
      }
      if (added > 0) {
        await updateDoc(doc(db, 'classes', activeClass.id), {
          studentCount: Math.min(500, students.length + added),
          updatedAt: serverTimestamp(),
        });
        await loadStudents(activeClass.id);
        await onRefresh();
      }
      onToast(`${added} siswa berhasil diimpor dari CSV.`, 'success');
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    }
  };

  const handleExportCsv = () => {
    if (!activeClass) return;
    const rows: (string | number)[][] = [
      ['No', 'Nama Siswa', 'NIS', 'L/P', 'No. HP Ortu', 'Catatan'],
      ...students.map((st, idx) => [
        idx + 1,
        st.name,
        st.nis,
        st.gender,
        st.parentPhone,
        st.notes,
      ]),
    ];
    downloadCsv(`Daftar_Siswa_${activeClass.name.replace(/\s+/g, '_')}.csv`, rows);
    onToast('Daftar siswa diunduh sebagai CSV.', 'success');
  };

  return (
    <div className="space-y-6 surface-enter">
      {!activeClass ? (
        <>
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Manajemen Kelas &amp; Daftar Siswa
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Atur kelas yang diampu, kelola biodata siswa, serta impor atau ekspor CSV dengan mudah.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewClass}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Kelas
            </button>
          </div>

          {classes.length === 0 ? (
            <div className="bg-white/95 rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
              <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Belum ada kelas terdaftar
              </h3>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                Tambahkan kelas pertama Anda untuk mulai mengelola siswa, absensi harian, dan buku nilai.
              </p>
              <button
                type="button"
                onClick={openNewClass}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Buat Kelas Pertama
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {classes.map((c) => (
                <article
                  key={c.id}
                  className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
                >
                  <div className="space-y-2">
                    <div className="text-xs text-slate-500">
                      {c.subject} · TA {c.academicYear || '-'}
                      {c.room ? ` · ${c.room}` : ''}
                    </div>
                    <h3 className="font-display text-xl font-bold text-slate-900">{c.name}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {c.description || 'Kelola daftar siswa, absensi, dan nilai untuk kelas ini.'}
                    </p>
                    <p className="text-sm font-semibold text-slate-800 pt-2 border-t border-slate-100 tabular-nums">
                      {c.studentCount} siswa terdaftar
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveClassId(c.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Kelola Siswa
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditClass(c)}
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                      aria-label="Edit kelas"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteClass(c)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label="Hapus kelas"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-5">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveClassId(null)}
                className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Kembali ke daftar kelas"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="text-xs text-slate-500">
                  {activeClass.subject} · {activeClass.room || 'Ruang Reguler'} ·{' '}
                  {students.length} siswa
                </div>
                <h2 className="font-display text-xl font-bold text-slate-900 truncate">
                  Daftar Siswa {activeClass.name}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer">
                <Upload className="w-4 h-4" />
                Impor CSV
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleImportCsv}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={students.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={openNewStudent}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Siswa
              </button>
            </div>
          </div>

          <p className="text-xs text-white/90 px-1 drop-shadow-sm">
            Format impor CSV: <code className="font-mono bg-slate-950/50 px-1.5 py-0.5 rounded">Nama,NIS,L/P,NoHP</code>
          </p>

          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
            {loadingStudents ? (
              <div className="p-8 text-center text-sm text-slate-500">Memuat daftar siswa...</div>
            ) : students.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-600">
                Belum ada siswa di kelas ini. Klik &ldquo;Tambah Siswa&rdquo; atau &ldquo;Impor CSV&rdquo;.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 w-12">No</th>
                      <th className="py-3 px-4">Nama Siswa</th>
                      <th className="py-3 px-4">NIS</th>
                      <th className="py-3 px-4">L/P</th>
                      <th className="py-3 px-4">No. HP Orang Tua</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((st, idx) => (
                      <tr key={st.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{st.name}</td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                          {st.nis || '-'}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{st.gender}</td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                          {st.parentPhone || '-'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditStudent(st)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer mr-1"
                            aria-label="Edit siswa"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(st)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            aria-label="Hapus siswa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Class Modal */}
      <Modal
        open={clsModal}
        title={editingCls ? 'Edit Kelas' : 'Tambah Kelas Baru'}
        onClose={() => setClsModal(false)}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setClsModal(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveClass}
              disabled={savingCls}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {savingCls ? 'Menyimpan...' : 'Simpan Kelas'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kelas *</label>
            <input
              type="text"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Contoh: VIII-A atau X IPA 1"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mata Pelajaran *
            </label>
            <input
              type="text"
              value={cSubject}
              onChange={(e) => setCSubject(e.target.value)}
              placeholder="Contoh: IPA Terpadu"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Ajaran</label>
              <input
                type="text"
                value={cYear}
                onChange={(e) => setCYear(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ruangan</label>
              <input
                type="text"
                value={cRoom}
                onChange={(e) => setCRoom(e.target.value)}
                placeholder="R. 201"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan</label>
            <textarea
              rows={2}
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </Modal>

      {/* Student Modal */}
      <Modal
        open={stuModal}
        title={editingStu ? 'Edit Biodata Siswa' : 'Tambah Siswa Baru'}
        onClose={() => setStuModal(false)}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setStuModal(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveStudent}
              disabled={savingStu}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {savingStu ? 'Menyimpan...' : 'Simpan Siswa'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
            <input
              type="text"
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              placeholder="Nama lengkap siswa"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NIS</label>
              <input
                type="text"
                value={sNis}
                onChange={(e) => setSNis(e.target.value)}
                placeholder="202601"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jenis Kelamin
              </label>
              <select
                value={sGender}
                onChange={(e) => setSGender(e.target.value as 'L' | 'P')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              No. HP Orang Tua / Wali
            </label>
            <input
              type="text"
              value={sPhone}
              onChange={(e) => setSPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
            <textarea
              rows={2}
              value={sNotes}
              onChange={(e) => setSNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
