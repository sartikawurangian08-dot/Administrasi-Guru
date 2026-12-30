import { BookOpen, FileText, GraduationCap, Presentation, Users, ClipboardCheck } from 'lucide-react';
import { BG_THEMES } from './AnimatedBackground';
import type { BgTheme } from '../types';

interface Props {
  bgTheme: BgTheme;
  onChangeTheme: (theme: BgTheme) => void;
  onSignIn: () => void;
  signingIn: boolean;
  error: string;
}

const FEATURES = [
  {
    icon: Presentation,
    title: 'Studio MPI Interaktif',
    desc: 'Slide materi, kuis pilihan ganda, flashcard bolak-balik, benar/salah, timer diskusi, dan pengacak nama siswa.',
  },
  {
    icon: FileText,
    title: 'Unggah & Pratinjau RPP',
    desc: 'Dukung unggah file Word (.docx/.doc), PDF, PowerPoint, Excel, dan lainnya lengkap dengan pratinjau langsung.',
  },
  {
    icon: Users,
    title: 'Kelas & Absensi Harian',
    desc: 'Kelola daftar siswa, impor CSV, rekap kehadiran harian, dan ekspor laporan administrasi kelas.',
  },
  {
    icon: ClipboardCheck,
    title: 'Buku Nilai & Jurnal',
    desc: 'Catat nilai otomatis berstatus tuntas/remedial, jadwal mingguan, dan refleksi jurnal mengajar harian.',
  },
];

export function LoginView({ bgTheme, onChangeTheme, onSignIn, signingIn, error }: Props) {
  const isDarkBg = BG_THEMES[bgTheme].isDark;

  return (
    <div className="min-h-screen w-full flex flex-col justify-between p-5 sm:p-8 lg:p-12">
      {/* Top Bar */}
      <header className="max-w-7xl w-full mx-auto flex items-center justify-between gap-6">
        <div
          className={`flex items-center gap-3 font-display font-extrabold text-xl tracking-tight whitespace-nowrap shrink-0 ${
            isDarkBg ? 'text-white' : 'text-slate-900'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-lg">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span>GuruPro MPI</span>
        </div>

        {/* Live background selector */}
        <div
          className={`hidden sm:flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md ${
            isDarkBg
              ? 'bg-slate-950/40 border-white/15'
              : 'bg-white/70 border-slate-300/80'
          }`}
        >
          {(Object.keys(BG_THEMES) as BgTheme[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onChangeTheme(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                bgTheme === key
                  ? isDarkBg
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'bg-slate-900 text-white shadow-sm'
                  : isDarkBg
                    ? 'text-slate-200 hover:bg-white/10'
                    : 'text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {BG_THEMES[key].label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Split Content */}
      <main className="max-w-7xl w-full mx-auto my-auto py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Editorial Hero */}
        <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
          <p
            className={`text-sm font-semibold tracking-wide ${
              isDarkBg ? 'text-teal-300' : 'text-teal-800'
            }`}
          >
            Platform Guru Profesional · Media Interaktif &amp; Administrasi Kelas
          </p>

          <h1
            className={`font-display font-extrabold leading-[1.12] tracking-tight text-balance ${
              isDarkBg ? 'text-white' : 'text-slate-900'
            }`}
            style={{ fontSize: 'clamp(2.1rem, 4.2vw, 3.6rem)' }}
          >
            Mengajar lebih hidup dengan MPI interaktif dan arsip RPP terpadu
          </h1>

          <p
            className={`text-base sm:text-lg leading-relaxed max-w-2xl ${
              isDarkBg ? 'text-slate-200' : 'text-slate-700'
            }`}
          >
            Rancang media pembelajaran interaktif, unggah dokumen RPP dalam format Word, PDF, atau presentasi, lalu kelola kelas, absensi, nilai, dan jurnal mengajar dari satu ruang kerja guru yang rapi.
          </p>

          {/* Clean Feature Grid without pill clutter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className={`p-4 rounded-xl border backdrop-blur-md ${
                    isDarkBg
                      ? 'bg-slate-950/45 border-white/15 text-white'
                      : 'bg-white/80 border-slate-200/90 text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isDarkBg ? 'text-teal-300' : 'text-teal-700'
                      }`}
                    />
                    <h2 className="text-sm font-bold">{f.title}</h2>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      isDarkBg ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div className="lg:col-span-5 flex items-center">
          <div className="w-full bg-white/95 backdrop-blur-xl text-slate-900 rounded-2xl p-7 sm:p-9 shadow-2xl border border-white/80">
            <div className="w-12 h-12 rounded-xl bg-teal-600 text-white flex items-center justify-center mb-5 shadow-md">
              <BookOpen className="w-6 h-6" />
            </div>

            <h2 className="font-display text-2xl font-bold text-slate-900 mb-2">
              Masuk ke Ruang Kerja Guru
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Masuk menggunakan akun Google Anda agar modul MPI, metadata RPP, daftar kelas, absensi, nilai, dan jurnal tersimpan aman untuk akun Anda sendiri.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-lg cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              {signingIn ? 'Menghubungkan akun...' : 'Masuk dengan Google'}
            </button>

            <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <span>Dukungan file Word, PDF, PPT &amp; lainnya</span>
              <span className="font-mono tabular-nums">Maks 25 MB</span>
            </div>

            {/* Mobile theme switcher */}
            <div className="sm:hidden mt-4 pt-4 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-600 mb-2">Warna Latar Bergerak</p>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(BG_THEMES) as BgTheme[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onChangeTheme(key)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      bgTheme === key
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {BG_THEMES[key].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer
        className={`max-w-7xl w-full mx-auto text-xs flex flex-col sm:flex-row items-center justify-between gap-2 ${
          isDarkBg ? 'text-slate-300' : 'text-slate-600'
        }`}
      >
        <span>GuruPro MPI · Ruang Kerja Guru Profesional</span>
        <span>Kurikulum Merdeka &amp; Administrasi Kelas Terpadu</span>
      </footer>
    </div>
  );
}
