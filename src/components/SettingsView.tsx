import { useEffect, useState } from 'react';
import { LogOut, Palette, Save } from 'lucide-react';
import { getLocalStorageSummary } from '../lib/fileStore';
import { formatBytes } from '../lib/utils';
import { BG_THEMES } from './AnimatedBackground';
import type { BgSpeed, BgTheme, UserProfile } from '../types';

interface Props {
  profile: UserProfile;
  onSaveProfile: (patch: {
    displayName: string;
    schoolName: string;
    nip: string;
    mainSubject: string;
    academicYear: string;
    bgTheme: BgTheme;
    bgSpeed: BgSpeed;
  }) => Promise<void>;
  onChangeBgLive: (theme: BgTheme, speed: BgSpeed) => void;
  onSignOut: () => void;
}

const SWATCH_GRADIENT: Record<BgTheme, string> = {
  aurora: 'from-slate-900 via-sky-700 to-emerald-600',
  senja: 'from-indigo-950 via-rose-600 to-amber-500',
  botani: 'from-sky-100 via-emerald-200 to-amber-100',
  zamrud: 'from-slate-950 via-emerald-700 to-sky-700',
};

export function SettingsView({
  profile,
  onSaveProfile,
  onChangeBgLive,
  onSignOut,
}: Props) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [schoolName, setSchoolName] = useState(profile.schoolName);
  const [nip, setNip] = useState(profile.nip);
  const [mainSubject, setMainSubject] = useState(profile.mainSubject);
  const [academicYear, setAcademicYear] = useState(profile.academicYear);
  const [bgTheme, setBgTheme] = useState<BgTheme>(profile.bgTheme);
  const [bgSpeed, setBgSpeed] = useState<BgSpeed>(profile.bgSpeed);
  const [saving, setSaving] = useState(false);
  const [storageInfo, setStorageInfo] = useState({ count: 0, totalBytes: 0 });

  useEffect(() => {
    setDisplayName(profile.displayName);
    setSchoolName(profile.schoolName);
    setNip(profile.nip);
    setMainSubject(profile.mainSubject);
    setAcademicYear(profile.academicYear);
    setBgTheme(profile.bgTheme);
    setBgSpeed(profile.bgSpeed);
  }, [profile]);

  useEffect(() => {
    void getLocalStorageSummary().then(setStorageInfo);
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveProfile({
        displayName,
        schoolName,
        nip,
        mainSubject,
        academicYear,
        bgTheme,
        bgSpeed,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl surface-enter">
      {/* Animated Background Theme Customizer */}
      <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Latar Belakang Bergerak &amp; Kontras
            </h2>
            <p className="text-xs text-slate-600">
              Pilih palet warna dinamis yang nyaman dan kontras untuk proyektor kelas atau layar laptop.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(Object.keys(BG_THEMES) as BgTheme[]).map((key) => {
            const active = bgTheme === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setBgTheme(key);
                  onChangeBgLive(key, bgSpeed);
                }}
                className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-slate-900 bg-slate-50 shadow-sm'
                    : 'border-slate-200 hover:border-slate-400 bg-white'
                }`}
              >
                <div
                  className={`h-12 w-full rounded-lg bg-gradient-to-br ${SWATCH_GRADIENT[key]} mb-2.5`}
                />
                <div className="text-xs font-bold text-slate-900">{BG_THEMES[key].label}</div>
                <div className="text-[11px] text-slate-500">
                  {BG_THEMES[key].isDark ? 'Kontras gelap' : 'Kontras terang'}
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-700">Kecepatan Gerak Latar</span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                ['tenang', 'Tenang'],
                ['aktif', 'Aktif'],
                ['jeda', 'Jeda'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setBgSpeed(val);
                  onChangeBgLive(bgTheme, val);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  bgSpeed === val
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Teacher Profile Form */}
      <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">Profil Guru &amp; Sekolah</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap &amp; Gelar
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              NIP / NUPTK
            </label>
            <input
              type="text"
              value={nip}
              onChange={(e) => setNip(e.target.value)}
              placeholder="Opsional"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah</label>
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="Contoh: SMP Nusantara"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mata Pelajaran Utama
            </label>
            <input
              type="text"
              value={mainSubject}
              onChange={(e) => setMainSubject(e.target.value)}
              placeholder="Contoh: IPA Terpadu"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Ajaran</label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2026/2027"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Akun</label>
            <input
              type="text"
              readOnly
              value={profile.email}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 tabular-nums">
            Lampiran file RPP di perangkat ini: {storageInfo.count} file (
            {formatBytes(storageInfo.totalBytes)})
          </p>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </section>

      <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Keluar dari Akun</h3>
          <p className="text-xs text-slate-600">
            Data Anda tetap aman tersimpan di akun Google ini.
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-semibold cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Keluar
        </button>
      </section>
    </div>
  );
}
