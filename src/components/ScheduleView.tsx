import { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampStr,
  friendlyFirestoreErrorMessage,
  getTodayDayName,
  makeId,
} from '../lib/utils';
import type { ClassRoom, DayName, ScheduleItem } from '../types';
import { Modal } from './Modal';

interface Props {
  uid: string;
  classes: ClassRoom[];
  schedules: ScheduleItem[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const DAYS: DayName[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function ScheduleView({ uid, classes, schedules, onRefresh, onToast }: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [day, setDay] = useState<DayName>('Senin');
  const [startTime, setStartTime] = useState('07:30');
  const [endTime, setEndTime] = useState('09:00');
  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [className, setClassName] = useState(classes[0]?.name ?? '');
  const [subject, setSubject] = useState(classes[0]?.subject ?? '');
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');

  const todayName = getTodayDayName();

  const openAdd = () => {
    setDay(todayName || 'Senin');
    setStartTime('07:30');
    setEndTime('09:00');
    setClassId(classes[0]?.id ?? '');
    setClassName(classes[0]?.name ?? '');
    setSubject(classes[0]?.subject ?? '');
    setRoom(classes[0]?.room ?? '');
    setNotes('');
    setModalOpen(true);
  };

  const handleSave = async () => {
    const resolvedClass = classes.find((c) => c.id === classId)?.name ?? className;
    if (!resolvedClass.trim() || !subject.trim()) {
      onToast('Kelas dan mata pelajaran wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, 'schedules', makeId('sch')), {
        ownerId: uid,
        day,
        startTime,
        endTime,
        classId: clampStr(classId, 128),
        className: clampStr(resolvedClass, 80),
        subject: clampStr(subject, 100),
        room: clampStr(room, 60),
        notes: clampStr(notes, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setModalOpen(false);
      await onRefresh();
      onToast('Jadwal mengajar berhasil ditambahkan.', 'success');
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: ScheduleItem) => {
    try {
      await deleteDoc(doc(db, 'schedules', item.id));
      await onRefresh();
      onToast('Jadwal dihapus.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `schedules/${item.id}`);
    }
  };

  return (
    <div className="space-y-6 surface-enter">
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Jadwal Mengajar Mingguan</h2>
          <p className="text-sm text-slate-600 mt-1">
            Susun jam mengajar dari Senin hingga Sabtu agar kelas hari ini langsung muncul di Beranda.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Jadwal
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {DAYS.map((d) => {
          const items = schedules
            .filter((s) => s.day === d)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
          const isToday = d === todayName;
          return (
            <section
              key={d}
              className={`bg-white/95 backdrop-blur-md rounded-2xl border p-5 shadow-sm space-y-3 ${
                isToday ? 'border-teal-500 ring-1 ring-teal-500/30' : 'border-slate-200/90'
              }`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-teal-700" />
                  {d}
                </h3>
                {isToday && (
                  <span className="text-xs font-semibold text-teal-700">Hari ini</span>
                )}
              </div>

              {items.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">Tidak ada jam mengajar.</p>
              ) : (
                <div className="space-y-2.5">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold text-teal-800 tabular-nums">
                          {item.startTime}–{item.endTime}
                        </div>
                        <div className="text-sm font-bold text-slate-900 truncate mt-0.5">
                          {item.subject}
                        </div>
                        <div className="text-xs text-slate-600">
                          {item.className}
                          {item.room ? ` · ${item.room}` : ''}
                        </div>
                        {item.notes && (
                          <div className="text-xs text-slate-500 mt-1">{item.notes}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                        aria-label="Hapus jadwal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        title="Tambah Jadwal Mengajar"
        onClose={() => setModalOpen(false)}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hari</label>
              <select
                value={day}
                onChange={(e) => setDay(e.target.value as DayName)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mulai</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selesai</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas *</label>
              {classes.length > 0 ? (
                <select
                  value={classId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setClassId(val);
                    const c = classes.find((x) => x.id === val);
                    if (c) {
                      setClassName(c.name);
                      setSubject(c.subject);
                      setRoom(c.room);
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="VIII-A"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ruangan</label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="R. 201"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mata Pelajaran *
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Bawa proyektor untuk MPI"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
