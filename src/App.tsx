import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BookMarked,
  CalendarDays,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Home,
  Menu,
  Palette,
  Presentation,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { AnimatedBackground, BG_THEMES } from './components/AnimatedBackground';
import { AttendanceView } from './components/AttendanceView';
import { ClassesView } from './components/ClassesView';
import { DashboardView } from './components/DashboardView';
import { GradesView } from './components/GradesView';
import { JournalView } from './components/JournalView';
import { LoginView } from './components/LoginView';
import { MpiStudioView } from './components/MpiStudioView';
import { RppLibraryView } from './components/RppLibraryView';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { ToastStack, type ToastItem } from './components/Toast';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { loadSampleTeacherData } from './lib/sampleData';
import { clampStr, friendlyFirestoreErrorMessage, makeId } from './lib/utils';
import type {
  AppTab,
  AttendanceRecord,
  BgSpeed,
  BgTheme,
  ClassRoom,
  GradeEntry,
  JournalEntry,
  MpiModule,
  RppDocument,
  ScheduleItem,
  UserProfile,
} from './types';

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Home }[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'rpp', label: 'Arsip RPP', icon: FileText },
  { id: 'mpi', label: 'Studio MPI', icon: Presentation },
  { id: 'kelas', label: 'Kelas & Siswa', icon: Users },
  { id: 'absensi', label: 'Absensi', icon: ClipboardCheck },
  { id: 'nilai', label: 'Buku Nilai', icon: GraduationCap },
  { id: 'jurnal', label: 'Jurnal', icon: BookMarked },
  { id: 'jadwal', label: 'Jadwal', icon: CalendarDays },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
];

const TAB_TITLES: Record<AppTab, string> = {
  beranda: 'Beranda Guru',
  rpp: 'Arsip RPP & Modul Ajar',
  mpi: 'Studio MPI Interaktif',
  kelas: 'Manajemen Kelas & Siswa',
  absensi: 'Absensi Harian Kelas',
  nilai: 'Buku Nilai & Evaluasi',
  jurnal: 'Jurnal Mengajar Harian',
  jadwal: 'Jadwal Mengajar Mingguan',
  pengaturan: 'Pengaturan & Tema Latar',
};

const BG_KEYS: BgTheme[] = ['aurora', 'senja', 'botani', 'zamrud'];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AppTab>('beranda');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [bgTheme, setBgTheme] = useState<BgTheme>('aurora');
  const [bgSpeed, setBgSpeed] = useState<BgSpeed>('tenang');

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [rppDocs, setRppDocs] = useState<RppDocument[]>([]);
  const [mpiModules, setMpiModules] = useState<MpiModule[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradeEntry[]>([]);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);

  const [selectedMpiId, setSelectedMpiId] = useState<string | null>(null);
  const [pendingMpiFromRpp, setPendingMpiFromRpp] = useState<RppDocument | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (message: string, tone: 'success' | 'error' | 'info' = 'info') => {
      const id = makeId('tst');
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    [],
  );

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const ensureAndLoadWorkspace = useCallback(async (currentUser: User) => {
    const uid = currentUser.uid;
    setLoadingData(true);
    try {
      // 1. Load or initialize teacher profile
      const profileRef = doc(db, 'users', uid);
      let loadedProfile: UserProfile;
      const profileSnap = await getDoc(profileRef);
      if (profileSnap.exists()) {
        loadedProfile = profileSnap.data() as UserProfile;
      } else {
        loadedProfile = {
          ownerId: uid,
          displayName: clampStr(currentUser.displayName || 'Guru Profesional', 120),
          email: clampStr(currentUser.email || '', 160),
          schoolName: 'Sekolah Nusantara',
          nip: '',
          mainSubject: '',
          academicYear: '2026/2027',
          bgTheme: 'aurora',
          bgSpeed: 'tenang',
          sampleLoaded: false,
        };
        try {
          await setDoc(profileRef, {
            ...loadedProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
        }
      }
      setProfile(loadedProfile);
      setBgTheme(loadedProfile.bgTheme || 'aurora');
      setBgSpeed(loadedProfile.bgSpeed || 'tenang');

      // 2. Bounded parallel collection reads (default one-time getDocs, quota-friendly!)
      const fetchOwned = async <T extends { id: string }>(colName: string, maxItems: number) => {
        try {
          const q = query(
            collection(db, colName),
            where('ownerId', '==', uid),
            limit(maxItems),
          );
          const snap = await getDocs(q);
          return snap.docs.map((d) => ({
            ...(d.data() as Omit<T, 'id'>),
            id: d.id,
          })) as T[];
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, colName);
        }
      };

      const [cls, rpps, mpis, atts, grds, jrns, schs] = await Promise.all([
        fetchOwned<ClassRoom>('classes', 50),
        fetchOwned<RppDocument>('rppDocuments', 100),
        fetchOwned<MpiModule>('mpiModules', 50),
        fetchOwned<AttendanceRecord>('attendanceRecords', 300),
        fetchOwned<GradeEntry>('grades', 300),
        fetchOwned<JournalEntry>('journals', 120),
        fetchOwned<ScheduleItem>('schedules', 80),
      ]);

      setClasses(cls.sort((a, b) => a.name.localeCompare(b.name, 'id')));
      setRppDocs(
        rpps.sort(
          (a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0),
        ),
      );
      setMpiModules(
        mpis.sort(
          (a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0),
        ),
      );
      setAttendanceRecords(atts);
      setGrades(grds.sort((a, b) => b.date.localeCompare(a.date)));
      setJournals(jrns.sort((a, b) => b.date.localeCompare(a.date)));
      setSchedules(schs);
    } catch (err) {
      pushToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setLoadingData(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProfile(null);
      setClasses([]);
      setRppDocs([]);
      setMpiModules([]);
      setAttendanceRecords([]);
      setGrades([]);
      setJournals([]);
      setSchedules([]);
      return;
    }
    void ensureAndLoadWorkspace(user);
  }, [authReady, user, ensureAndLoadWorkspace]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('Berhasil masuk ke GuruPro MPI.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Jendela login ditutup sebelum selesai. Silakan coba lagi.');
      } else {
        setAuthError('Gagal masuk dengan Google. Periksa koneksi dan izinkan popup browser.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('beranda');
    pushToast('Anda telah keluar dari akun.', 'info');
  };

  const handleRefresh = useCallback(async () => {
    if (user) await ensureAndLoadWorkspace(user);
  }, [user, ensureAndLoadWorkspace]);

  const handleSaveProfile = async (patch: {
    displayName: string;
    schoolName: string;
    nip: string;
    mainSubject: string;
    academicYear: string;
    bgTheme: BgTheme;
    bgSpeed: BgSpeed;
  }) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: clampStr(patch.displayName || 'Guru', 120),
        schoolName: clampStr(patch.schoolName, 160),
        nip: clampStr(patch.nip, 60),
        mainSubject: clampStr(patch.mainSubject, 100),
        academicYear: clampStr(patch.academicYear, 20),
        bgTheme: patch.bgTheme,
        bgSpeed: patch.bgSpeed,
        updatedAt: serverTimestamp(),
      });
      setBgTheme(patch.bgTheme);
      setBgSpeed(patch.bgSpeed);
      await handleRefresh();
      pushToast('Profil dan tema latar belakang berhasil disimpan.', 'success');
    } catch (err) {
      pushToast(friendlyFirestoreErrorMessage(err), 'error');
    }
  };

  const handleCycleBgTheme = async () => {
    const nextIdx = (BG_KEYS.indexOf(bgTheme) + 1) % BG_KEYS.length;
    const next = BG_KEYS[nextIdx];
    setBgTheme(next);
    pushToast(`Latar berubah ke ${BG_THEMES[next].label}.`, 'info');
    if (user && profile) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          bgTheme: next,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, bgTheme: next } : prev));
      } catch {
        // Live visual change still stays active
      }
    }
  };

  const handleLoadSample = async () => {
    if (!user || !profile) return;
    setLoadingSample(true);
    try {
      await loadSampleTeacherData(user.uid, profile.academicYear);
      await handleRefresh();
      pushToast('Data contoh kelas, RPP, MPI (5 slide), nilai & jadwal berhasil dimuat!', 'success');
    } catch (err) {
      pushToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setLoadingSample(false);
    }
  };

  const isDarkBg = BG_THEMES[bgTheme].isDark;

  if (!authReady) {
    return (
      <>
        <AnimatedBackground theme={bgTheme} speed={bgSpeed} />
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="bg-white/95 rounded-2xl px-8 py-6 shadow-xl text-sm font-semibold text-slate-800">
            Menyiapkan ruang kerja GuruPro MPI...
          </div>
        </div>
      </>
    );
  }

  if (!user) {
    return (
      <>
        <AnimatedBackground theme={bgTheme} speed={bgSpeed} />
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
        />
        <LoginView
          bgTheme={bgTheme}
          onChangeTheme={setBgTheme}
          onSignIn={handleSignIn}
          signingIn={signingIn}
          error={authError}
        />
      </>
    );
  }

  const effectiveProfile: UserProfile = profile ?? {
    ownerId: user.uid,
    displayName: user.displayName || 'Guru',
    email: user.email || '',
    schoolName: 'Sekolah Nusantara',
    nip: '',
    mainSubject: '',
    academicYear: '2026/2027',
    bgTheme,
    bgSpeed,
    sampleLoaded: false,
  };

  const initials = (effectiveProfile.displayName || 'G')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  return (
    <div className="min-h-screen flex">
      <AnimatedBackground theme={bgTheme} speed={bgSpeed} />
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 sticky top-0 h-screen bg-slate-950/78 backdrop-blur-xl text-white border-r border-white/12 p-4 no-print">
        <div className="flex items-center gap-3 px-2 py-2 mb-6">
          <div className="w-10 h-10 rounded-xl bg-teal-500 text-slate-950 flex items-center justify-center shadow-lg shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-extrabold text-base tracking-tight truncate">
              GuruPro MPI
            </div>
            <div className="text-xs text-slate-300 truncate">
              {effectiveProfile.schoolName || 'Portal Guru'}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Menu utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-teal-500 text-slate-950 shadow-md'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 mt-4 border-t border-white/12 space-y-2">
          <button
            type="button"
            onClick={handleCycleBgTheme}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Palette className="w-4 h-4 shrink-0 text-teal-300" />
            <span className="truncate">Latar: {BG_THEMES[bgTheme].label}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[70] lg:hidden bg-slate-950/65 backdrop-blur-sm no-print"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-slate-950 text-white p-5 flex flex-col justify-between shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="font-display font-extrabold text-lg">GuruPro MPI</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
                  aria-label="Tutup menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
                        active ? 'bg-teal-500 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={handleCycleBgTheme}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white/10 text-xs font-semibold text-white cursor-pointer"
            >
              <Palette className="w-4 h-4 text-teal-300" />
              <span>Latar: {BG_THEMES[bgTheme].label}</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Top Header */}
        <header
          className={`sticky top-0 z-20 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 border-b backdrop-blur-xl no-print ${
            isDarkBg
              ? 'bg-slate-950/45 border-white/12 text-white'
              : 'bg-white/75 border-slate-200/80 text-slate-900'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl hover:bg-black/10 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg font-bold tracking-tight truncate whitespace-nowrap">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleCycleBgTheme}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isDarkBg
                  ? 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                  : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
              }`}
              title="Ganti warna latar bergerak"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{BG_THEMES[bgTheme].label}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pengaturan')}
              className="w-9 h-9 rounded-xl bg-teal-600 text-white font-display font-bold text-xs flex items-center justify-center shadow-sm cursor-pointer shrink-0"
              title={effectiveProfile.displayName}
            >
              {initials}
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {loadingData && !profile ? (
            <div className="bg-white/95 rounded-2xl p-10 text-center text-sm text-slate-600 shadow-sm">
              Memuat data ruang kerja Anda...
            </div>
          ) : activeTab === 'beranda' ? (
            <DashboardView
              profile={effectiveProfile}
              rppDocs={rppDocs}
              mpiModules={mpiModules}
              classes={classes}
              attendanceRecords={attendanceRecords}
              grades={grades}
              journals={journals}
              schedules={schedules}
              onNavigate={setActiveTab}
              onOpenMpi={(mpiId) => {
                setSelectedMpiId(mpiId);
                setActiveTab('mpi');
              }}
              onLoadSample={handleLoadSample}
              loadingSample={loadingSample}
            />
          ) : activeTab === 'rpp' ? (
            <RppLibraryView
              uid={user.uid}
              academicYear={effectiveProfile.academicYear}
              rppDocs={rppDocs}
              classes={classes}
              mpiModules={mpiModules}
              onRefresh={handleRefresh}
              onToast={pushToast}
              onCreateMpiFromRpp={(rpp) => {
                setPendingMpiFromRpp(rpp);
                setActiveTab('mpi');
              }}
              onOpenMpi={(mpiId) => {
                setSelectedMpiId(mpiId);
                setActiveTab('mpi');
              }}
            />
          ) : activeTab === 'mpi' ? (
            <MpiStudioView
              uid={user.uid}
              mpiModules={mpiModules}
              rppDocs={rppDocs}
              classes={classes}
              initialSelectedMpiId={selectedMpiId}
              pendingFromRpp={pendingMpiFromRpp}
              onClearPendingFromRpp={() => setPendingMpiFromRpp(null)}
              onClearInitialSelected={() => setSelectedMpiId(null)}
              onRefresh={handleRefresh}
              onToast={pushToast}
            />
          ) : activeTab === 'kelas' ? (
            <ClassesView
              uid={user.uid}
              academicYear={effectiveProfile.academicYear}
              classes={classes}
              onRefresh={handleRefresh}
              onToast={pushToast}
            />
          ) : activeTab === 'absensi' ? (
            <AttendanceView
              uid={user.uid}
              classes={classes}
              attendanceRecords={attendanceRecords}
              onRefresh={handleRefresh}
              onToast={pushToast}
            />
          ) : activeTab === 'nilai' ? (
            <GradesView
              uid={user.uid}
              classes={classes}
              grades={grades}
              onRefresh={handleRefresh}
              onToast={pushToast}
            />
          ) : activeTab === 'jurnal' ? (
            <JournalView
              uid={user.uid}
              classes={classes}
              rppDocs={rppDocs}
              journals={journals}
              onRefresh={handleRefresh}
              onToast={pushToast}
            />
          ) : activeTab === 'jadwal' ? (
            <ScheduleView
              uid={user.uid}
              classes={classes}
              schedules={schedules}
              onRefresh={handleRefresh}
              onToast={pushToast}
            />
          ) : (
            <SettingsView
              profile={effectiveProfile}
              onSaveProfile={handleSaveProfile}
              onChangeBgLive={(t, s) => {
                setBgTheme(t);
                setBgSpeed(s);
              }}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>
    </div>
  );
}
