import { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Plus, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampStr,
  downloadCsv,
  formatDateId,
  friendlyFirestoreErrorMessage,
  makeId,
  todayIso,
} from '../lib/utils';
import type { ClassRoom, GradeCategory, GradeEntry } from '../types';
import { Modal } from './Modal';

interface Props {
  uid: string;
  classes: ClassRoom[];
  grades: GradeEntry[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const CATEGORIES: GradeCategory[] = ['Tugas', 'Kuis', 'UH', 'UTS', 'UAS', 'Proyek'];

export function GradesView({ uid, classes, grades, onRefresh, onToast }: Props) {
  const [filterClassId, setFilterClassId] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [studentName, setStudentName] = useState('');
  const [subject, setSubject] = useState(classes[0]?.subject ?? '');
  const [category, setCategory] = useState<GradeCategory>('Tugas');
  const [title, setTitle] = useState('');
  const [score, setScore] = useState(80);
  const [kkm, setKkm] = useState(75);
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState('');

  const filtered = useMemo(
    () => (filterClassId === 'all' ? grades : grades.filter((g) => g.classId === filterClassId)),
    [grades, filterClassId],
  );

  const stats = useMemo(() => {
    if (filtered.length === 0) return { avg: 0, max: 0, tuntas: 0 };
    const total = filtered.reduce((acc, g) => acc + g.score, 0);
    const max = Math.max(...filtered.map((g) => g.score));
    const tuntas = filtered.filter((g) => g.score >= g.kkm).length;
    return { avg: Math.round((total / filtered.length) * 10) / 10, max, tuntas };
  }, [filtered]);

  const chartData = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    filtered.forEach((g) => {
      const prev = map.get(g.category) ?? { sum: 0, count: 0 };
      map.set(g.category, { sum: prev.sum + g.score, count: prev.count + 1 });
    });
    return Array.from(map.entries()).map(([cat, v]) => ({
      kategori: cat,
      rata: Math.round((v.sum / v.count) * 10) / 10,
    }));
  }, [filtered]);

  const openAdd = () => {
    setClassId(classes[0]?.id ?? '');
    setStudentName('');
    setSubject(classes[0]?.subject ?? '');
    setCategory('Tugas');
    setTitle('');
    setScore(80);
    setKkm(75);
    setDate(todayIso());
    setNote('');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!classId || !studentName.trim() || !subject.trim() || !title.trim()) {
      onToast('Kelas, nama siswa, mata pelajaran, dan judul penilaian wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const cls = classes.find((c) => c.id === classId);
      const id = makeId('grd');
      await setDoc(doc(db, 'grades', id), {
        ownerId: uid,
        classId,
        className: clampStr(cls?.name ?? '', 80),
        studentId: '',
        studentName: clampStr(studentName, 120),
        subject: clampStr(subject, 100),
        category,
        title: clampStr(title, 120),
        score: Math.max(0, Math.min(100, Number(score) || 0)),
        kkm: Math.max(0, Math.min(100, Number(kkm) || 75)),
        date,
        note: clampStr(note, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setModalOpen(false);
      await onRefresh();
      onToast('Nilai siswa berhasil disimpan.', 'success');
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (g: GradeEntry) => {
    try {
      await deleteDoc(doc(db, 'grades', g.id));
      await onRefresh();
      onToast('Entri nilai dihapus.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `grades/${g.id}`);
    }
  };

  const handleExportCsv = () => {
    const rows: (string | number)[][] = [
      ['Tanggal', 'Kelas', 'Nama Siswa', 'Mapel', 'Kategori', 'Judul', 'Nilai', 'KKM', 'Status', 'Catatan'],
      ...filtered.map((g) => [
        g.date,
        g.className,
        g.studentName,
        g.subject,
        g.category,
        g.title,
        g.score,
        g.kkm,
        g.score >= g.kkm ? 'Tuntas' : 'Perlu Remedial',
        g.note,
      ]),
    ];
    downloadCsv(`Buku_Nilai_${todayIso()}.csv`, rows);
    onToast('Buku nilai diunduh sebagai CSV.', 'success');
  };

  return (
    <div className="space-y-6 surface-enter">
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Buku Nilai &amp; Evaluasi</h2>
          <p className="text-sm text-slate-600 mt-1">
            Catat nilai Tugas, Kuis, UH, UTS, UAS, dan Proyek dengan analisis ketuntasan otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
            aria-label="Filter kelas"
          >
            <option value="all">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            disabled={classes.length === 0}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Input Nilai
          </button>
        </div>
      </div>

      {/* Summary & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 grid grid-cols-3 lg:grid-cols-1 gap-3">
          <div className="bg-white/95 rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">Rata-rata Nilai</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              {stats.avg}
            </div>
          </div>
          <div className="bg-white/95 rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">Nilai Tertinggi</div>
            <div className="font-display text-2xl font-extrabold text-teal-700 tabular-nums mt-1">
              {stats.max}
            </div>
          </div>
          <div className="bg-white/95 rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">Ketuntasan</div>
            <div className="font-display text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
              {stats.tuntas}/{filtered.length}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 bg-white/95 rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="font-display text-sm font-bold text-slate-900 mb-3">
            Rata-rata Nilai per Kategori
          </h3>
          {chartData.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-sm text-slate-500">
              Grafik akan tampil setelah Anda menambahkan nilai siswa.
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="kategori" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="rata" name="Rata-rata" fill="#0f766e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Grades Table */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
        {classes.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-600">
            Buat kelas terlebih dahulu di menu <strong>Kelas &amp; Siswa</strong> sebelum menginput nilai.
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-600">
            Belum ada data nilai. Klik &ldquo;Input Nilai&rdquo; untuk memulai.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Siswa</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Penilaian</th>
                  <th className="py-3 px-4 text-right">Nilai / KKM</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((g) => {
                  const pass = g.score >= g.kkm;
                  return (
                    <tr key={g.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDateId(g.date)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {g.studentName}
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{g.className}</td>
                      <td className="py-3 px-4">
                        <div className="text-slate-900 font-medium">{g.title}</div>
                        <div className="text-xs text-slate-500">
                          {g.subject} · {g.category}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-bold text-slate-900">{g.score}</span>
                        <span className="text-slate-400"> / {g.kkm}</span>
                      </td>
                      <td
                        className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${
                          pass ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {pass ? 'Tuntas' : 'Perlu Remedial'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(g)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          aria-label="Hapus nilai"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Grade Modal */}
      <Modal
        open={modalOpen}
        title="Input Nilai Siswa"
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
              {saving ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas *</label>
              <select
                value={classId}
                onChange={(e) => {
                  const val = e.target.value;
                  setClassId(val);
                  const cls = classes.find((c) => c.id === val);
                  if (cls) setSubject(cls.subject);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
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
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Siswa *</label>
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Contoh: Alya Putri Pratama"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GradeCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Judul Penilaian *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Kuis Sistem Pernapasan"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nilai (0–100)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={score}
                onChange={(e) => setScore(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">KKM</label>
              <input
                type="number"
                min={0}
                max={100}
                value={kkm}
                onChange={(e) => setKkm(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
