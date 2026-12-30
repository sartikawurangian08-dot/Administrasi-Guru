import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  ClipboardCheck,
  Database,
  FileText,
  Presentation,
  Upload,
} from 'lucide-react';
import { formatDateId, getTodayDayName } from '../lib/utils';
import type {
  AppTab,
  AttendanceRecord,
  ClassRoom,
  GradeEntry,
  JournalEntry,
  MpiModule,
  RppDocument,
  ScheduleItem,
  UserProfile,
} from '../types';

interface Props {
  profile: UserProfile;
  rppDocs: RppDocument[];
  mpiModules: MpiModule[];
  classes: ClassRoom[];
  attendanceRecords: AttendanceRecord[];
  grades: GradeEntry[];
  journals: JournalEntry[];
  schedules: ScheduleItem[];
  onNavigate: (tab: AppTab) => void;
  onOpenMpi: (mpiId: string) => void;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
}

export function DashboardView({
  profile,
  rppDocs,
  mpiModules,
  classes,
  attendanceRecords,
  grades,
  journals,
  schedules,
  onNavigate,
  onOpenMpi,
  onLoadSample,
  loadingSample,
}: Props) {
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const totalStudents = useMemo(
    () => classes.reduce((acc, c) => acc + (c.studentCount || 0), 0),
    [classes],
  );

  const avgGrade = useMemo(() => {
    if (grades.length === 0) return '-';
    const sum = grades.reduce((acc, g) => acc + g.score, 0);
    return (sum / grades.length).toFixed(1);
  }, [grades]);

  const attendanceChart = useMemo(() => {
    const counts = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0 };
    attendanceRecords.forEach((r) => {
      counts[r.status]++;
    });
    return [
      { status: 'Hadir', jumlah: counts.Hadir },
      { status: 'Izin', jumlah: counts.Izin },
      { status: 'Sakit', jumlah: counts.Sakit },
      { status: 'Alpha', jumlah: counts.Alpha },
    ];
  }, [attendanceRecords]);

  const todayName = getTodayDayName();
  const todaySchedules = useMemo(
    () =>
      schedules
        .filter((s) => s.day === todayName)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [schedules, todayName],
  );

  const dateLabel = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const isEmpty =
    classes.length === 0 && rppDocs.length === 0 && mpiModules.length === 0 && !profile.sampleLoaded;

  return (
    <div className="space-y-6 surface-enter">
      {/* Hero Banner */}
      <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-teal-700">
            {profile.schoolName || 'Ruang Kerja Guru'} · Tahun Ajaran {profile.academicYear || '2026/2027'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-balance">
            Selamat datang, {profile.displayName || 'Guru'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {dateLabel}. Siapkan modul MPI interaktif, unggah arsip RPP Word/PDF, dan kelola kegiatan kelas hari ini dari satu tempat.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('rpp')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload RPP
            </button>
            <button
              type="button"
              onClick={() => onNavigate('mpi')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Presentation className="w-4 h-4" />
              Buka Studio MPI
            </button>
            <button
              type="button"
              onClick={() => onNavigate('absensi')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              Absensi
            </button>
            <button
              type="button"
              onClick={() => onNavigate('jurnal')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookMarked className="w-4 h-4" />
              Jurnal
            </button>
          </div>
        </div>

        <div className="bg-slate-900 text-white rounded-2xl px-6 py-4 text-center shrink-0 min-w-[180px]">
          <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-wider">
            {clock}
          </div>
          <div className="text-xs text-slate-300 mt-1">Waktu Lokal</div>
        </div>
      </section>

      {/* Optional one-click starter data */}
      {isEmpty && (
        <section className="bg-amber-50/95 backdrop-blur-md border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Ingin langsung mencoba fitur MPI &amp; kelas?
              </h3>
              <p className="text-xs text-slate-700 mt-0.5">
                Muat 1 kelas contoh (5 siswa), 1 RPP, 1 modul MPI lengkap berisi 5 slide interaktif, dan jadwal contoh.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLoadSample}
            disabled={loadingSample}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loadingSample ? 'Memuat contoh...' : 'Muat Data Contoh'}
          </button>
        </section>
      )}

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('rpp')}
          className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm text-left hover:border-teal-500 transition-colors cursor-pointer"
        >
          <div className="text-xs font-semibold text-slate-500">Arsip RPP / Modul Ajar</div>
          <div className="font-display text-3xl font-extrabold text-slate-900 tabular-nums mt-2">
            {rppDocs.length}
          </div>
          <div className="text-xs text-teal-700 font-semibold mt-2 flex items-center gap-1">
            Kelola RPP <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('mpi')}
          className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm text-left hover:border-teal-500 transition-colors cursor-pointer"
        >
          <div className="text-xs font-semibold text-slate-500">Modul MPI Interaktif</div>
          <div className="font-display text-3xl font-extrabold text-slate-900 tabular-nums mt-2">
            {mpiModules.length}
          </div>
          <div className="text-xs text-teal-700 font-semibold mt-2 flex items-center gap-1">
            Buka Studio <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('kelas')}
          className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm text-left hover:border-teal-500 transition-colors cursor-pointer"
        >
          <div className="text-xs font-semibold text-slate-500">Kelas &amp; Siswa</div>
          <div className="font-display text-3xl font-extrabold text-slate-900 tabular-nums mt-2">
            {totalStudents}
          </div>
          <div className="text-xs text-slate-600 mt-2 tabular-nums">
            Di {classes.length} kelas aktif
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('nilai')}
          className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm text-left hover:border-teal-500 transition-colors cursor-pointer"
        >
          <div className="text-xs font-semibold text-slate-500">Rata-rata Nilai</div>
          <div className="font-display text-3xl font-extrabold text-slate-900 tabular-nums mt-2">
            {avgGrade}
          </div>
          <div className="text-xs text-slate-600 mt-2 tabular-nums">
            {grades.length} entri · {journals.length} jurnal
          </div>
        </button>
      </section>

      {/* Main Two-Column Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Today's Schedule + Recent MPI */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-teal-700" />
                Jadwal Mengajar Hari Ini ({todayName || 'Minggu'})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('jadwal')}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Lihat Semua
              </button>
            </div>
            {todaySchedules.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Belum ada jam mengajar terjadwal untuk hari ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {todaySchedules.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">{s.subject}</div>
                      <div className="text-xs text-slate-600">
                        {s.className}
                        {s.room ? ` · ${s.room}` : ''}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-teal-800 tabular-nums shrink-0">
                      {s.startTime}–{s.endTime}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                <Presentation className="w-4 h-4 text-teal-700" />
                Modul MPI Siap Saji
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('mpi')}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Semua Modul
              </button>
            </div>
            {mpiModules.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Belum ada modul MPI. Buat modul pertama di Studio MPI.
              </p>
            ) : (
              <div className="space-y-2">
                {mpiModules.slice(0, 4).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onOpenMpi(m.id)}
                    className="w-full p-3 rounded-xl bg-slate-50 hover:bg-teal-50/70 border border-slate-100 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">{m.title}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {m.subject} · {m.slideCount} slide
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Attendance Chart & Recent RPP */}
        <div className="lg:col-span-7 space-y-5">
          <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Distribusi Kehadiran Tercatat
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('absensi')}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Input Absensi
              </button>
            </div>
            {attendanceRecords.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-sm text-slate-500">
                Grafik kehadiran akan tampil setelah Anda menyimpan absensi kelas.
              </div>
            ) : (
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attendanceChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="jumlah" name="Jumlah" fill="#0f766e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-700" />
                Dokumen RPP Terbaru
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('rpp')}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Buka Arsip
              </button>
            </div>
            {rppDocs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Belum ada file RPP yang diunggah. Unggah Word (.docx), PDF, atau file lainnya.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {rppDocs.slice(0, 4).map((d) => (
                  <div key={d.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {d.title}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {d.subject} · {d.className || 'Umum'} · {d.status}
                        {d.fileExt ? ` · .${d.fileExt.toUpperCase()}` : ''}
                      </div>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {journals[0] && d.status === 'Terlaksana'
                        ? formatDateId(journals[0].date)
                        : `${d.meetingCount} pert.`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
