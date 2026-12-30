import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  X,
  XCircle,
} from 'lucide-react';
import type { MpiModule, MpiSlide, Student } from '../types';

interface Props {
  module: MpiModule;
  slides: MpiSlide[];
  students: Student[];
  onClose: () => void;
}

const SLIDE_THEME_GRADIENTS: Record<MpiModule['themeColor'], string> = {
  teal: 'from-teal-600 to-cyan-700',
  indigo: 'from-indigo-600 to-blue-700',
  amber: 'from-amber-500 to-orange-600',
  rose: 'from-rose-600 to-pink-700',
};

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch {
    // Audio optional
  }
}

export function MpiPresenter({ module, slides, students, onClose }: Props) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Discussion timer state
  const [timeLeft, setTimeLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Random student picker state
  const [pickedStudent, setPickedStudent] = useState<string>('');
  const [picking, setPicking] = useState(false);

  const current = slides[index] ?? null;

  useEffect(() => {
    setFlipped(false);
    setTimerRunning(false);
    setTimeLeft(current?.type === 'diskusi' ? current.timerSec || 180 : 0);
  }, [index, current?.id, current?.type, current?.timerSec]);

  useEffect(() => {
    if (!timerRunning || timeLeft <= 0) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timeLeft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setIndex((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length, onClose]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen may be blocked in sandboxed iframe
    }
  };

  const handlePickStudent = () => {
    if (students.length === 0) {
      setPickedStudent('Belum ada siswa di kelas ini');
      return;
    }
    setPicking(true);
    let ticks = 0;
    const interval = window.setInterval(() => {
      const rand = students[Math.floor(Math.random() * students.length)];
      setPickedStudent(rand.name);
      ticks++;
      if (ticks >= 12) {
        window.clearInterval(interval);
        setPicking(false);
        playChime();
      }
    }, 75);
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const quizSlides = slides.filter((s) => s.type === 'kuis' || s.type === 'benar_salah');
  const quizCorrectCount = quizSlides.filter(
    (s) => answers[s.id] && answers[s.id] === s.correctAnswer,
  ).length;

  const progress = slides.length > 0 ? ((index + 1) / slides.length) * 100 : 0;
  const accentGrad = SLIDE_THEME_GRADIENTS[module.themeColor] ?? SLIDE_THEME_GRADIENTS.teal;

  return (
    <div className="fixed inset-0 z-[90] flex flex-col p-4 sm:p-6 lg:p-8 text-white no-print">
      {/* Subtle scrim so presenter slides remain razor-sharp over the live animated background */}
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px] -z-10" />

      {/* Top Presenter Bar */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4 pb-4">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-teal-300 truncate">
            {module.subject} · {module.className || 'Kelas Umum'}
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-white truncate">
            {module.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {quizSlides.length > 0 && (
            <span className="hidden sm:inline-block text-xs font-mono tabular-nums text-emerald-300 px-3 py-1.5 rounded-lg bg-slate-900/70 border border-white/15">
              Skor Kuis: {quizCorrectCount}/{quizSlides.length}
            </span>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Layar penuh"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-sm font-semibold transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            Selesai
          </button>
        </div>
      </header>

      {/* Progress Line */}
      <div className="max-w-6xl w-full mx-auto h-1.5 bg-white/15 rounded-full overflow-hidden mb-5">
        <div
          className={`h-full bg-gradient-to-r ${accentGrad} transition-all duration-300`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Main Slide Stage */}
      <main className="max-w-6xl w-full mx-auto flex-1 min-h-0 flex items-center justify-center">
        {!current ? (
          <div className="bg-white/95 text-slate-900 rounded-3xl p-10 text-center max-w-lg shadow-2xl">
            <h2 className="font-display text-2xl font-bold mb-2">Belum ada slide</h2>
            <p className="text-sm text-slate-600 mb-6">
              Tambahkan minimal satu slide di Studio MPI sebelum memulai presentasi kelas.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
            >
              Kembali ke Editor
            </button>
          </div>
        ) : (
          <div className="w-full h-full max-h-[68vh] bg-white/96 backdrop-blur-xl text-slate-900 rounded-3xl shadow-2xl border border-white/80 p-6 sm:p-10 lg:p-12 flex flex-col justify-between overflow-y-auto surface-enter">
            <div>
              <div className="flex items-center justify-between gap-4 mb-4 text-xs font-semibold text-slate-500">
                <span>
                  Slide {index + 1} dari {slides.length} ·{' '}
                  {current.type === 'materi'
                    ? 'Materi Inti'
                    : current.type === 'kuis'
                      ? 'Kuis Pilihan Ganda'
                      : current.type === 'flashcard'
                        ? 'Flashcard Interaktif'
                        : current.type === 'benar_salah'
                          ? 'Benar atau Salah'
                          : 'Diskusi Kelompok'}
                </span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 leading-tight mb-6 text-balance">
                {current.title}
              </h2>

              {/* Slide Type Renderers */}
              {current.type === 'materi' && (
                <div className="space-y-5">
                  <ul className="space-y-3 text-base sm:text-lg text-slate-800 leading-relaxed">
                    {current.content
                      .split(/\r?\n/)
                      .map((l) => l.trim())
                      .filter(Boolean)
                      .map((line, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <span
                            className={`mt-2 w-2.5 h-2.5 rounded-full bg-gradient-to-br ${accentGrad} shrink-0`}
                          />
                          <span>{line.replace(/^[-•*]\s*/, '')}</span>
                        </li>
                      ))}
                  </ul>
                  {current.callout && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 text-white text-sm sm:text-base font-medium leading-relaxed">
                      {current.callout}
                    </div>
                  )}
                </div>
              )}

              {(current.type === 'kuis' || current.type === 'benar_salah') && (
                <div className="space-y-5">
                  {current.content && (
                    <p className="text-base sm:text-lg text-slate-600">{current.content}</p>
                  )}
                  <div
                    className={`grid gap-3 ${
                      current.type === 'benar_salah'
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                  >
                    {(current.type === 'benar_salah'
                      ? ['Benar', 'Salah']
                      : current.options.filter(Boolean)
                    ).map((opt, idx) => {
                      const chosen = answers[current.id];
                      const isSelected = chosen === opt;
                      const isCorrect = opt === current.correctAnswer;
                      let cls =
                        'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900';
                      if (chosen) {
                        if (isCorrect) {
                          cls = 'bg-emerald-50 border-emerald-600 text-emerald-950';
                        } else if (isSelected && !isCorrect) {
                          cls = 'bg-rose-50 border-rose-600 text-rose-950';
                        } else {
                          cls = 'bg-slate-50 border-slate-200 text-slate-400';
                        }
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [current.id]: opt }))
                          }
                          className={`p-4 sm:p-5 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${cls}`}
                        >
                          <span className="flex items-center gap-3 text-base sm:text-lg font-bold">
                            {current.type === 'kuis' && (
                              <span className="font-mono text-sm opacity-75">
                                {String.fromCharCode(65 + idx)}.
                              </span>
                            )}
                            <span>{opt}</span>
                          </span>
                          {chosen && isCorrect && (
                            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                          )}
                          {chosen && isSelected && !isCorrect && (
                            <XCircle className="w-6 h-6 text-rose-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {answers[current.id] && (
                    <div
                      className={`p-4 rounded-2xl text-sm sm:text-base font-medium border ${
                        answers[current.id] === current.correctAnswer
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                          : 'bg-amber-50 border-amber-200 text-amber-950'
                      }`}
                    >
                      <div className="font-bold mb-1">
                        {answers[current.id] === current.correctAnswer
                          ? 'Jawaban Benar!'
                          : `Jawaban Tepat: ${current.correctAnswer}`}
                      </div>
                      {current.explanation && <p>{current.explanation}</p>}
                    </div>
                  )}
                </div>
              )}

              {current.type === 'flashcard' && (
                <div className="flex flex-col items-center justify-center py-4 gap-4">
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className={`w-full max-w-2xl min-h-[220px] rounded-3xl p-8 text-center shadow-lg transition-all cursor-pointer border-2 flex flex-col items-center justify-center gap-3 ${
                      flipped
                        ? `bg-gradient-to-br ${accentGrad} text-white border-transparent`
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-900 border-slate-200'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        flipped ? 'text-white/80' : 'text-slate-500'
                      }`}
                    >
                      {flipped ? 'Jawaban / Penjelasan Konsep' : 'Pertanyaan / Istilah'}
                    </span>
                    <span className="font-display text-xl sm:text-2xl font-bold leading-snug">
                      {flipped ? current.flashBack || '-' : current.flashFront || current.content}
                    </span>
                    <span
                      className={`text-xs mt-2 ${
                        flipped ? 'text-white/80' : 'text-slate-500'
                      }`}
                    >
                      Klik kartu untuk membalik
                    </span>
                  </button>
                </div>
              )}

              {current.type === 'diskusi' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-7 space-y-4">
                    <p className="text-lg sm:text-xl text-slate-800 leading-relaxed whitespace-pre-line">
                      {current.content}
                    </p>
                    {current.callout && (
                      <p className="text-sm text-slate-600 pt-3 border-t border-slate-200">
                        {current.callout}
                      </p>
                    )}
                  </div>
                  <div className="lg:col-span-5 bg-slate-900 text-white rounded-2xl p-6 text-center space-y-4">
                    <div className="flex items-center justify-center gap-2 text-xs font-semibold text-teal-300">
                      <Clock className="w-4 h-4" />
                      Timer Diskusi Kelas
                    </div>
                    <div className="font-mono text-5xl font-bold tabular-nums tracking-wider">
                      {formatTimer(timeLeft)}
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTimerRunning((r) => !r)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
                      >
                        {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        {timerRunning ? 'Jeda' : 'Mulai'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTimerRunning(false);
                          setTimeLeft(current.timerSec || 180);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Ulang
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Controls + Random Student Picker */}
      <footer className="max-w-6xl w-full mx-auto pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handlePickStudent}
            disabled={picking}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors shadow-lg cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-4 h-4" />
            Acak Nama Siswa
          </button>
          {pickedStudent && (
            <span className="text-sm font-bold text-amber-200 bg-slate-900/75 px-3.5 py-2 rounded-xl border border-amber-400/40 max-w-[240px] truncate">
              {pickedStudent}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index <= 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 border border-white/15 text-sm font-semibold cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Sebelumnya
          </button>
          <span className="font-mono text-sm tabular-nums px-3 text-slate-200">
            {slides.length > 0 ? index + 1 : 0}/{slides.length}
          </span>
          <button
            type="button"
            onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
            disabled={index >= slides.length - 1}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
          >
            Berikutnya
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}
