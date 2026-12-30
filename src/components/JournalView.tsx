import { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { BookMarked, Download, Plus, Printer, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampStr,
  downloadCsv,
  formatDateId,
  friendlyFirestoreErrorMessage,
  makeId,
  todayIso,
} from '../lib/utils';
import type { ClassRoom, JournalEntry, JournalStatus, RppDocument } from '../types';
import { Modal } from './Modal';

interface Props {
  uid: string;
  classes: ClassRoom[];
  rppDocs: RppDocument[];
  journals: JournalEntry[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function JournalView({ uid, classes, rppDocs, journals, onRefresh, onToast }: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [date, setDate] = useState(todayIso());
  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [className, setClassName] = useState(classes[0]?.name ?? '');
  const [subject, setSubject] = useState(classes[0]?.subject ?? '');
  const [topic, setTopic] = useState('');
  const [rppId, setRppId] = useState('');
  const [presentCount, setPresentCount] = useState(0);
  const [absentCount, setAbsentCount] = useState(0);
  const [reflection, setReflection] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [status, setStatus] = useState<JournalStatus>('Terlaksana');

  const openAdd = () => {
    setDate(todayIso());
    setClassId(classes[0]?.id ?? '');
    setClassName(classes[0]?.name ?? '');
    setSubject(classes[0]?.subject ?? '');
    setTopic('');
    setRppId('');
    setPresentCount(classes[0]?.studentCount ?? 0);
    setAbsentCount(0);
    setReflection('');
    setFollowUp('');
    setStatus('Terlaksana');
    setModalOpen(true);
  };

  const handleSave = async () => {
    const resolvedClass = classes.find((c) => c.id === classId)?.name ?? className;
    if (!resolvedClass.trim() || !subject.trim() || !topic.trim()) {
      onToast('Kelas, mata pelajaran, dan materi pokok wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const rpp = rppDocs.find((r) => r.id === rppId);
      await setDoc(doc(db, 'journals', makeId('jrn')), {
        ownerId: uid,
        date,
        classId: clampStr(classId, 128),
        className: clampStr(resolvedClass, 80),
        subject: clampStr(subject, 100),
        topic: clampStr(topic, 200),
        rppId: clampStr(rppId, 128),
        rppTitle: clampStr(rpp?.title ?? '', 160),
        presentCount: Math.max(0, Math.min(500, Number(presentCount) || 0)),
        absentCount: Math.max(0, Math.min(500, Number(absentCount) || 0)),
        reflection: clampStr(reflection, 1200),
        followUp: clampStr(followUp, 600),
        status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setModalOpen(false);
      await onRefresh();
      onToast('Jurnal mengajar berhasil disimpan.', 'success');
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (j: JournalEntry) => {
    try {
      await deleteDoc(doc(db, 'journals', j.id));
      await onRefresh();
      onToast('Catatan jurnal dihapus.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `journals/${j.id}`);
    }
  };

  const handleExport = () => {
    const rows: (string | number)[][] = [
      ['Tanggal', 'Kelas', 'Mapel', 'Materi Pokok', 'RPP', 'Hadir', 'Tidak Hadir', 'Status', 'Refleksi', 'Tindak Lanjut'],
      ...journals.map((j) => [
        j.date,
        j.className,
        j.subject,
        j.topic,
        j.rppTitle,
        j.presentCount,
        j.absentCount,
        j.status,
        j.reflection,
        j.followUp,
      ]),
    ];
    downloadCsv(`Jurnal_Mengajar_${todayIso()}.csv`, rows);
    onToast('Jurnal mengajar diunduh sebagai CSV.', 'success');
  };

  return (
    <div className="space-y-6 surface-enter">
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Jurnal Mengajar Harian</h2>
          <p className="text-sm text-slate-600 mt-1">
            Dokumentasikan materi yang diajarkan, keterlaksanaan RPP, kehadiran kelas, dan refleksi pembelajaran.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={journals.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Catat Jurnal
          </button>
        </div>
      </div>

      {journals.length === 0 ? (
        <div className="bg-white/95 rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <BookMarked className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-bold text-slate-900">
            Belum ada jurnal mengajar
          </h3>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            Catat setiap sesi kelas untuk memenuhi administrasi guru profesional secara rapi dan mudah dicetak.
          </p>
        </div>
      ) : (
        <div className="space-y-4 print-only-area">
          {journals.map((j) => (
            <article
              key={j.id}
              className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {formatDateId(j.date)} · {j.className} · {j.subject} · {j.status}
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                    {j.topic}
                  </h3>
                  {j.rppTitle && (
                    <p className="text-xs text-teal-700 font-semibold mt-0.5">
                      RPP Terkait: {j.rppTitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(j)}
                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer no-print"
                  aria-label="Hapus jurnal"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-sm">
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1">Refleksi Kelas</div>
                  <p className="text-slate-800 leading-relaxed">
                    {j.reflection || 'Belum ada catatan refleksi.'}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1">Tindak Lanjut</div>
                  <p className="text-slate-800 leading-relaxed">
                    {j.followUp || 'Tidak ada tindak lanjut khusus.'}
                  </p>
                </div>
              </div>

              <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 tabular-nums">
                Kehadiran: {j.presentCount} hadir · {j.absentCount} tidak hadir
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title="Catat Jurnal Mengajar"
        onClose={() => setModalOpen(false)}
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
              {saving ? 'Menyimpan...' : 'Simpan Jurnal'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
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
                      setPresentCount(c.studentCount);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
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
                  placeholder="Contoh: VIII-A"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              )}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as JournalStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="Terlaksana">Terlaksana</option>
                <option value="Tertunda">Tertunda</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Materi Pokok / Topik *
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Contoh: Mekanisme Pernapasan Dada dan Perut"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tautkan RPP</label>
              <select
                value={rppId}
                onChange={(e) => setRppId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="">Tanpa tautan</option>
                {rppDocs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Siswa Hadir</label>
              <input
                type="number"
                min={0}
                value={presentCount}
                onChange={(e) => setPresentCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tidak Hadir
              </label>
              <input
                type="number"
                min={0}
                value={absentCount}
                onChange={(e) => setAbsentCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Refleksi Pembelajaran
            </label>
            <textarea
              rows={3}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="Bagaimana antusiasme dan pemahaman siswa hari ini..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tindak Lanjut / Pertemuan Berikutnya
            </label>
            <textarea
              rows={2}
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
