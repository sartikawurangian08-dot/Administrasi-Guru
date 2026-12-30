import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Pencil,
  Play,
  Plus,
  Presentation,
  Printer,
  Trash2,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampStr, friendlyFirestoreErrorMessage, makeId } from '../lib/utils';
import type {
  ClassRoom,
  MpiModule,
  MpiSlide,
  MpiThemeColor,
  RppDocument,
  SlideType,
  Student,
} from '../types';
import { Modal } from './Modal';
import { MpiPresenter } from './MpiPresenter';

interface Props {
  uid: string;
  mpiModules: MpiModule[];
  rppDocs: RppDocument[];
  classes: ClassRoom[];
  initialSelectedMpiId: string | null;
  pendingFromRpp: RppDocument | null;
  onClearPendingFromRpp: () => void;
  onClearInitialSelected: () => void;
  onRefresh: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const THEME_LABELS: Record<MpiThemeColor, string> = {
  teal: 'Teal Samudra',
  indigo: 'Indigo Akademik',
  amber: 'Emas Hangat',
  rose: 'Koral Ceria',
};

const THEME_BAR: Record<MpiThemeColor, string> = {
  teal: 'bg-teal-600',
  indigo: 'bg-indigo-600',
  amber: 'bg-amber-500',
  rose: 'bg-rose-600',
};

const SLIDE_TYPE_LABEL: Record<SlideType, string> = {
  materi: 'Materi Inti',
  kuis: 'Kuis Pilihan Ganda',
  flashcard: 'Flashcard',
  benar_salah: 'Benar / Salah',
  diskusi: 'Diskusi & Timer',
};

export function MpiStudioView({
  uid,
  mpiModules,
  rppDocs,
  classes,
  initialSelectedMpiId,
  pendingFromRpp,
  onClearPendingFromRpp,
  onClearInitialSelected,
  onRefresh,
  onToast,
}: Props) {
  const [selectedMpiId, setSelectedMpiId] = useState<string | null>(initialSelectedMpiId);
  const [slides, setSlides] = useState<MpiSlide[]>([]);
  const [loadingSlides, setLoadingSlides] = useState(false);
  const [classStudents, setClassStudents] = useState<Student[]>([]);
  const [presenting, setPresenting] = useState(false);

  // Module create/edit modal
  const [modModalOpen, setModModalOpen] = useState(false);
  const [editingMod, setEditingMod] = useState<MpiModule | null>(null);
  const [mTitle, setMTitle] = useState('');
  const [mSubject, setMSubject] = useState('');
  const [mClassId, setMClassId] = useState('');
  const [mRppId, setMRppId] = useState('');
  const [mDesc, setMDesc] = useState('');
  const [mColor, setMColor] = useState<MpiThemeColor>('teal');
  const [savingMod, setSavingMod] = useState(false);

  // Slide create/edit modal
  const [slideModalOpen, setSlideModalOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<MpiSlide | null>(null);
  const [sType, setSType] = useState<SlideType>('materi');
  const [sTitle, setSTitle] = useState('');
  const [sContent, setSContent] = useState('');
  const [sCallout, setSCallout] = useState('');
  const [sOptA, setSOptA] = useState('');
  const [sOptB, setSOptB] = useState('');
  const [sOptC, setSOptC] = useState('');
  const [sOptD, setSOptD] = useState('');
  const [sAnswer, setSAnswer] = useState('');
  const [sExplanation, setSExplanation] = useState('');
  const [sFront, setSFront] = useState('');
  const [sBack, setSBack] = useState('');
  const [sTimerSec, setSTimerSec] = useState(180);
  const [savingSlide, setSavingSlide] = useState(false);

  const activeModule = useMemo(
    () => mpiModules.find((m) => m.id === selectedMpiId) ?? null,
    [mpiModules, selectedMpiId],
  );

  useEffect(() => {
    if (initialSelectedMpiId) {
      setSelectedMpiId(initialSelectedMpiId);
      onClearInitialSelected();
    }
  }, [initialSelectedMpiId, onClearInitialSelected]);

  useEffect(() => {
    if (pendingFromRpp) {
      setEditingMod(null);
      setMTitle(`MPI: ${pendingFromRpp.title}`.slice(0, 150));
      setMSubject(pendingFromRpp.subject);
      setMClassId(pendingFromRpp.classId);
      setMRppId(pendingFromRpp.id);
      setMDesc(pendingFromRpp.objectives.slice(0, 480));
      setMColor('teal');
      setModModalOpen(true);
      onClearPendingFromRpp();
    }
  }, [pendingFromRpp, onClearPendingFromRpp]);

  const loadSlides = useCallback(async (mpiId: string) => {
    setLoadingSlides(true);
    const path = `mpiModules/${mpiId}/slides`;
    try {
      const q = query(
        collection(db, 'mpiModules', mpiId, 'slides'),
        where('ownerId', '==', uid),
        limit(50),
      );
      const snap = await getDocs(q);
      const rows = snap.docs
        .map((d) => ({
          ...(d.data() as Omit<MpiSlide, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => a.order - b.order);
      setSlides(rows);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    } finally {
      setLoadingSlides(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!selectedMpiId) {
      setSlides([]);
      return;
    }
    void loadSlides(selectedMpiId);
  }, [selectedMpiId, loadSlides]);

  useEffect(() => {
    if (!activeModule?.classId) {
      setClassStudents([]);
      return;
    }
    const fetchStudents = async () => {
      try {
        const q = query(
          collection(db, 'classes', activeModule.classId, 'students'),
          where('ownerId', '==', uid),
          limit(100),
        );
        const snap = await getDocs(q);
        setClassStudents(
          snap.docs.map((d) => ({ ...(d.data() as Omit<Student, 'id'>), id: d.id })),
        );
      } catch {
        setClassStudents([]);
      }
    };
    void fetchStudents();
  }, [activeModule?.classId, uid]);

  const openNewModule = () => {
    setEditingMod(null);
    setMTitle('');
    setMSubject(classes[0]?.subject || '');
    setMClassId(classes[0]?.id || '');
    setMRppId('');
    setMDesc('');
    setMColor('teal');
    setModModalOpen(true);
  };

  const openEditModule = (mod: MpiModule) => {
    setEditingMod(mod);
    setMTitle(mod.title);
    setMSubject(mod.subject);
    setMClassId(mod.classId);
    setMRppId(mod.rppId);
    setMDesc(mod.description);
    setMColor(mod.themeColor);
    setModModalOpen(true);
  };

  const handleSaveModule = async () => {
    if (!mTitle.trim() || !mSubject.trim()) {
      onToast('Judul modul dan Mata Pelajaran wajib diisi.', 'error');
      return;
    }
    setSavingMod(true);
    try {
      const id = editingMod?.id ?? makeId('mpi');
      const cls = classes.find((c) => c.id === mClassId);
      const payload = {
        ownerId: uid,
        title: clampStr(mTitle, 160),
        subject: clampStr(mSubject, 100),
        classId: clampStr(mClassId, 128),
        className: clampStr(cls?.name ?? editingMod?.className ?? '', 80),
        rppId: clampStr(mRppId, 128),
        description: clampStr(mDesc, 500),
        themeColor: mColor,
        slideCount: editingMod?.slideCount ?? 0,
        presentationCount: editingMod?.presentationCount ?? 0,
      };

      if (editingMod) {
        await updateDoc(doc(db, 'mpiModules', id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        onToast('Modul MPI diperbarui.', 'success');
      } else {
        await setDoc(doc(db, 'mpiModules', id), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (mRppId) {
          await updateDoc(doc(db, 'rppDocuments', mRppId), {
            linkedMpiId: id,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        onToast('Modul MPI baru berhasil dibuat!', 'success');
        setSelectedMpiId(id);
      }

      setModModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setSavingMod(false);
    }
  };

  const handleDeleteModule = async (mod: MpiModule) => {
    try {
      await deleteDoc(doc(db, 'mpiModules', mod.id));
      if (selectedMpiId === mod.id) setSelectedMpiId(null);
      await onRefresh();
      onToast(`Modul "${mod.title}" dihapus.`, 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `mpiModules/${mod.id}`);
    }
  };

  const openNewSlide = (type: SlideType = 'materi') => {
    setEditingSlide(null);
    setSType(type);
    setSTitle('');
    setSContent('');
    setSCallout('');
    setSOptA('');
    setSOptB('');
    setSOptC('');
    setSOptD('');
    setSAnswer(type === 'benar_salah' ? 'Benar' : '');
    setSExplanation('');
    setSFront('');
    setSBack('');
    setSTimerSec(180);
    setSlideModalOpen(true);
  };

  const openEditSlide = (sl: MpiSlide) => {
    setEditingSlide(sl);
    setSType(sl.type);
    setSTitle(sl.title);
    setSContent(sl.content);
    setSCallout(sl.callout);
    setSOptA(sl.options[0] ?? '');
    setSOptB(sl.options[1] ?? '');
    setSOptC(sl.options[2] ?? '');
    setSOptD(sl.options[3] ?? '');
    setSAnswer(sl.correctAnswer);
    setSExplanation(sl.explanation);
    setSFront(sl.flashFront);
    setSBack(sl.flashBack);
    setSTimerSec(sl.timerSec || 180);
    setSlideModalOpen(true);
  };

  const handleSaveSlide = async () => {
    if (!activeModule) return;
    if (!sTitle.trim()) {
      onToast('Judul slide wajib diisi.', 'error');
      return;
    }
    setSavingSlide(true);
    try {
      const slideId = editingSlide?.id ?? makeId('sld');
      const options =
        sType === 'kuis'
          ? [sOptA, sOptB, sOptC, sOptD].map((o) => clampStr(o, 120)).filter(Boolean)
          : sType === 'benar_salah'
            ? ['Benar', 'Salah']
            : [];

      const payload = {
        ownerId: uid,
        mpiId: activeModule.id,
        order: editingSlide?.order ?? slides.length,
        type: sType,
        title: clampStr(sTitle, 180),
        content: clampStr(sContent, 2000),
        callout: clampStr(sCallout, 500),
        options,
        correctAnswer: clampStr(
          sType === 'kuis' && !sAnswer && options[0] ? options[0] : sAnswer,
          200,
        ),
        explanation: clampStr(sExplanation, 800),
        flashFront: clampStr(sFront, 400),
        flashBack: clampStr(sBack, 800),
        timerSec: sType === 'diskusi' ? Math.max(15, Math.min(3600, Number(sTimerSec) || 180)) : 0,
      };

      const ref = doc(db, 'mpiModules', activeModule.id, 'slides', slideId);
      if (editingSlide) {
        await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
        onToast('Slide diperbarui.', 'success');
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'mpiModules', activeModule.id), {
          slideCount: Math.min(60, slides.length + 1),
          updatedAt: serverTimestamp(),
        });
        onToast('Slide interaktif ditambahkan.', 'success');
      }

      setSlideModalOpen(false);
      await loadSlides(activeModule.id);
      await onRefresh();
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setSavingSlide(false);
    }
  };

  const handleDeleteSlide = async (sl: MpiSlide) => {
    if (!activeModule) return;
    try {
      await deleteDoc(doc(db, 'mpiModules', activeModule.id, 'slides', sl.id));
      await updateDoc(doc(db, 'mpiModules', activeModule.id), {
        slideCount: Math.max(0, slides.length - 1),
        updatedAt: serverTimestamp(),
      });
      await loadSlides(activeModule.id);
      await onRefresh();
      onToast('Slide dihapus.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `mpiModules/${activeModule.id}/slides/${sl.id}`);
    }
  };

  const handleMoveSlide = async (idx: number, dir: -1 | 1) => {
    if (!activeModule) return;
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= slides.length) return;
    const a = slides[idx];
    const b = slides[targetIdx];
    try {
      await Promise.all([
        updateDoc(doc(db, 'mpiModules', activeModule.id, 'slides', a.id), {
          order: targetIdx,
          updatedAt: serverTimestamp(),
        }),
        updateDoc(doc(db, 'mpiModules', activeModule.id, 'slides', b.id), {
          order: idx,
          updatedAt: serverTimestamp(),
        }),
      ]);
      await loadSlides(activeModule.id);
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    }
  };

  const handleStartPresentation = async () => {
    if (!activeModule) return;
    setPresenting(true);
    try {
      await updateDoc(doc(db, 'mpiModules', activeModule.id), {
        presentationCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } catch {
      // Presentation still runs smoothly even if counter update fails
    }
  };

  if (presenting && activeModule) {
    return (
      <MpiPresenter
        module={activeModule}
        slides={slides}
        students={classStudents}
        onClose={() => setPresenting(false)}
      />
    );
  }

  return (
    <div className="space-y-6 surface-enter">
      {/* Studio List Mode */}
      {!activeModule ? (
        <>
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Studio MPI (Media Pembelajaran Interaktif)
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Susun presentasi kelas interaktif berisi materi inti, kuis pilihan ganda, flashcard, benar/salah, dan diskusi bertimer.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewModule}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Buat Modul MPI
            </button>
          </div>

          {mpiModules.length === 0 ? (
            <div className="bg-white/95 rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-3">
                <Presentation className="w-6 h-6" />
              </div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Belum ada modul MPI
              </h3>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                Buat modul presentasi interaktif pertama Anda untuk meningkatkan keaktifan siswa di dalam kelas.
              </p>
              <button
                type="button"
                onClick={openNewModule}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Buat Modul Pertama
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {mpiModules.map((mod) => {
                const linkedRpp = rppDocs.find((r) => r.id === mod.rppId);
                return (
                  <article
                    key={mod.id}
                    className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
                  >
                    <div className={`h-2 w-full ${THEME_BAR[mod.themeColor] || 'bg-teal-600'}`} />
                    <div className="p-5 space-y-3 flex-1">
                      <div className="text-xs text-slate-500">
                        {mod.subject} · {mod.className || 'Semua Kelas'}
                      </div>
                      <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
                        {mod.title}
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {mod.description || 'Modul pembelajaran interaktif siap disajikan di kelas.'}
                      </p>
                      <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 tabular-nums">
                        {mod.slideCount} slide · {mod.presentationCount}x disajikan
                        {linkedRpp ? ` · RPP: ${linkedRpp.title}` : ''}
                      </div>
                    </div>
                    <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedMpiId(mod.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Kelola &amp; Presentasi
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModule(mod)}
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer"
                        aria-label="Edit modul"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteModule(mod)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        aria-label="Hapus modul"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Slide Builder Mode */
        <div className="space-y-5">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
            <div className="flex items-start gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedMpiId(null)}
                className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Kembali ke daftar modul"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="text-xs text-slate-500">
                  {activeModule.subject} · {activeModule.className || 'Semua Kelas'} ·{' '}
                  {THEME_LABELS[activeModule.themeColor]}
                </div>
                <h2 className="font-display text-xl font-bold text-slate-900 truncate">
                  {activeModule.title}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Cetak Ringkasan
              </button>
              <button
                type="button"
                onClick={() => openNewSlide('materi')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Slide
              </button>
              <button
                type="button"
                onClick={handleStartPresentation}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Mulai Presentasi
              </button>
            </div>
          </div>

          {/* Quick Add Slide Type Buttons */}
          <div className="flex flex-wrap items-center gap-2 no-print">
            {(Object.keys(SLIDE_TYPE_LABEL) as SlideType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => openNewSlide(t)}
                className="px-3.5 py-2 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-800 text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                + {SLIDE_TYPE_LABEL[t]}
              </button>
            ))}
          </div>

          {/* Slides List */}
          {loadingSlides ? (
            <div className="bg-white/95 rounded-2xl p-8 text-center text-sm text-slate-500">
              Memuat slide modul...
            </div>
          ) : slides.length === 0 ? (
            <div className="bg-white/95 rounded-2xl border border-slate-200 p-12 text-center">
              <h3 className="font-display text-base font-bold text-slate-900">
                Modul ini belum memiliki slide
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Klik salah satu tombol tipe slide di atas untuk menambahkan materi, kuis, flashcard, benar/salah, atau diskusi.
              </p>
            </div>
          ) : (
            <div className="space-y-3 print-only-area">
              {slides.map((sl, idx) => (
                <div
                  key={sl.id}
                  className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl ${THEME_BAR[activeModule.themeColor]} text-white font-mono text-sm font-bold flex items-center justify-center shrink-0 tabular-nums`}
                    >
                      {idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-500">
                        {SLIDE_TYPE_LABEL[sl.type]}
                        {sl.type === 'diskusi' && sl.timerSec > 0 ? ` · ${Math.round(sl.timerSec / 60)} menit` : ''}
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 mt-0.5">
                        {sl.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2 whitespace-pre-line">
                        {sl.type === 'flashcard' ? `${sl.flashFront} → ${sl.flashBack}` : sl.content}
                      </p>
                      {(sl.type === 'kuis' || sl.type === 'benar_salah') && (
                        <p className="text-xs font-semibold text-emerald-700 mt-1.5">
                          Kunci Jawaban: {sl.correctAnswer}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 no-print">
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(idx, -1)}
                      disabled={idx === 0}
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      aria-label="Naikkan urutan slide"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(idx, 1)}
                      disabled={idx === slides.length - 1}
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      aria-label="Turunkan urutan slide"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditSlide(sl)}
                      className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                      aria-label="Edit slide"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSlide(sl)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label="Hapus slide"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Module Modal */}
      <Modal
        open={modModalOpen}
        title={editingMod ? 'Edit Modul MPI' : 'Buat Modul MPI Baru'}
        onClose={() => setModModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveModule}
              disabled={savingMod}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {savingMod ? 'Menyimpan...' : 'Simpan Modul'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Judul Modul MPI *
            </label>
            <input
              type="text"
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              placeholder="Contoh: Sistem Pernapasan Manusia"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mata Pelajaran *
              </label>
              <input
                type="text"
                value={mSubject}
                onChange={(e) => setMSubject(e.target.value)}
                placeholder="IPA Terpadu"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kelas Target
              </label>
              <select
                value={mClassId}
                onChange={(e) => setMClassId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">Umum / Semua Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.subject}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tautkan ke RPP (Opsional)
              </label>
              <select
                value={mRppId}
                onChange={(e) => setMRppId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">Tidak ditautkan</option>
                {rppDocs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Warna Aksen Slide
              </label>
              <select
                value={mColor}
                onChange={(e) => setMColor(e.target.value as MpiThemeColor)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {(Object.keys(THEME_LABELS) as MpiThemeColor[]).map((k) => (
                  <option key={k} value={k}>
                    {THEME_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Deskripsi Singkat
            </label>
            <textarea
              rows={3}
              value={mDesc}
              onChange={(e) => setMDesc(e.target.value)}
              placeholder="Tujuan dan alur aktivitas belajar dengan MPI ini..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>
      </Modal>

      {/* Create / Edit Slide Modal */}
      <Modal
        open={slideModalOpen}
        title={editingSlide ? 'Edit Slide Interaktif' : 'Tambah Slide Interaktif'}
        onClose={() => setSlideModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSlideModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveSlide}
              disabled={savingSlide}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {savingSlide ? 'Menyimpan...' : 'Simpan Slide'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tipe Slide</label>
            <select
              value={sType}
              onChange={(e) => {
                const next = e.target.value as SlideType;
                setSType(next);
                if (next === 'benar_salah') setSAnswer('Benar');
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {(Object.keys(SLIDE_TYPE_LABEL) as SlideType[]).map((t) => (
                <option key={t} value={t}>
                  {SLIDE_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {sType === 'kuis' ? 'Pertanyaan Kuis *' : 'Judul Slide *'}
            </label>
            <input
              type="text"
              value={sTitle}
              onChange={(e) => setSTitle(e.target.value)}
              placeholder={
                sType === 'kuis'
                  ? 'Contoh: Di manakah pertukaran gas O2 dan CO2 terjadi?'
                  : 'Judul slide yang jelas dan singkat'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {sType === 'flashcard' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sisi Depan (Istilah / Pertanyaan)
                </label>
                <textarea
                  rows={3}
                  value={sFront}
                  onChange={(e) => setSFront(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sisi Belakang (Jawaban / Konsep)
                </label>
                <textarea
                  rows={3}
                  value={sBack}
                  onChange={(e) => setSBack(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {sType === 'materi'
                  ? 'Poin Materi (satu baris per poin)'
                  : sType === 'diskusi'
                    ? 'Instruksi Diskusi Kelompok'
                    : 'Pengantar / Pernyataan'}
              </label>
              <textarea
                rows={4}
                value={sContent}
                onChange={(e) => setSContent(e.target.value)}
                placeholder={
                  sType === 'materi'
                    ? 'Poin pertama...\nPoin kedua...\nPoin ketiga...'
                    : 'Tulis instruksi atau pernyataan...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          )}

          {(sType === 'materi' || sType === 'diskusi') && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className={sType === 'diskusi' ? 'sm:col-span-2' : 'sm:col-span-3'}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kotak Sorotan / Catatan Guru
                </label>
                <input
                  type="text"
                  value={sCallout}
                  onChange={(e) => setSCallout(e.target.value)}
                  placeholder="Poin penting atau petunjuk untuk siswa..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              {sType === 'diskusi' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Durasi Timer (detik)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={3600}
                    value={sTimerSec}
                    onChange={(e) => setSTimerSec(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              )}
            </div>
          )}

          {sType === 'kuis' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={sOptA}
                  onChange={(e) => setSOptA(e.target.value)}
                  placeholder="Opsi A"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  value={sOptB}
                  onChange={(e) => setSOptB(e.target.value)}
                  placeholder="Opsi B"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  value={sOptC}
                  onChange={(e) => setSOptC(e.target.value)}
                  placeholder="Opsi C"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  value={sOptD}
                  onChange={(e) => setSOptD(e.target.value)}
                  placeholder="Opsi D"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jawaban Benar (pilih sesuai teks opsi)
                </label>
                <select
                  value={sAnswer}
                  onChange={(e) => setSAnswer(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  <option value="">-- Pilih Kunci Jawaban --</option>
                  {[sOptA, sOptB, sOptC, sOptD]
                    .filter(Boolean)
                    .map((opt, idx) => (
                      <option key={idx} value={opt}>
                        {String.fromCharCode(65 + idx)}. {opt}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {sType === 'benar_salah' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kunci Jawaban
              </label>
              <select
                value={sAnswer}
                onChange={(e) => setSAnswer(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="Benar">Benar</option>
                <option value="Salah">Salah</option>
              </select>
            </div>
          )}

          {(sType === 'kuis' || sType === 'benar_salah') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pembahasan Singkat
              </label>
              <textarea
                rows={2}
                value={sExplanation}
                onChange={(e) => setSExplanation(e.target.value)}
                placeholder="Muncul otomatis setelah jawaban dipilih di kelas..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
