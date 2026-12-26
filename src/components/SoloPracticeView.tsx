import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Pause,
  Play,
  Shuffle,
} from 'lucide-react';
import { SOLO_PROMPTS } from '../lib/data';

const PACING_OPTIONS = [
  { seconds: 0, label: 'Off' },
  { seconds: 6, label: '6s' },
  { seconds: 10, label: '10s' },
  { seconds: 15, label: '15s' },
];

export const SoloPracticeView: React.FC = () => {
  // Only audited prompts enter the live drill deck
  const auditedDeck = useMemo(
    () => SOLO_PROMPTS.filter((p) => p.auditStatus === 'audited'),
    []
  );

  const [deckOrder, setDeckOrder] = useState<string[]>(() =>
    auditedDeck.map((p) => p.id)
  );
  const [index, setIndex] = useState(0);
  const [formRevealed, setFormRevealed] = useState(false);
  const [englishRevealed, setEnglishRevealed] = useState(false);
  const [practicedIds, setPracticedIds] = useState<string[]>([]);

  // Strictly optional silence/pacing poller (defaults OFF, no grading or lecturing)
  const [paceSeconds, setPaceSeconds] = useState<number>(0);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const orderedPrompts = useMemo(() => {
    return deckOrder
      .map((id) => auditedDeck.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [deckOrder, auditedDeck]);

  const current = orderedPrompts[index] ?? orderedPrompts[0];

  useEffect(() => {
    if (paceSeconds <= 0 || isPaused || orderedPrompts.length === 0) return;
    const tick = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= paceSeconds) {
          setIndex((i) => (i + 1) % orderedPrompts.length);
          setFormRevealed(false);
          setEnglishRevealed(false);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [paceSeconds, isPaused, orderedPrompts.length]);

  const resetCardState = () => {
    setFormRevealed(false);
    setEnglishRevealed(false);
    setElapsed(0);
  };

  const handleShuffle = () => {
    const next = [...deckOrder];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setDeckOrder(next);
    setIndex(0);
    resetCardState();
  };

  const handleStep = (delta: number) => {
    setIndex((prev) => (prev + delta + orderedPrompts.length) % orderedPrompts.length);
    resetCardState();
  };

  const togglePracticed = (id: string) => {
    setPracticedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const isDone = practicedIds.includes(current.id);
  const progressPct = paceSeconds > 0 ? Math.min(100, (elapsed / paceSeconds) * 100) : 0;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="border-b border-line pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl font-medium text-ink">
            Solo Practice — Live Room Drill
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary leading-relaxed max-w-xl">
            Dedicated drill renderer separate from the Slot Lab. Read the room/event state,
            speak the cadence out loud, and reveal the English gloss only if you want to check it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-xs text-ink-muted tabular-nums">
            {practicedIds.length} / {auditedDeck.length} spoken
          </span>
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-surface border border-line rounded-md text-ink hover:bg-surface-muted transition-colors whitespace-nowrap cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>
        </div>
      </div>

      {/* Optional Silence / Pacing Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary">
        <div className="flex items-center gap-2">
          <span className="text-ink-muted">Optional turn pacing:</span>
          <div className="flex items-center gap-1 p-0.5 bg-surface border border-line rounded-md">
            {PACING_OPTIONS.map((opt) => (
              <button
                key={opt.seconds}
                type="button"
                onClick={() => {
                  setPaceSeconds(opt.seconds);
                  setElapsed(0);
                  setIsPaused(false);
                }}
                className={`px-2.5 py-1 rounded font-mono transition-colors cursor-pointer ${
                  paceSeconds === opt.seconds
                    ? 'bg-spruce text-white'
                    : 'text-ink-secondary hover:bg-surface-muted'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {paceSeconds > 0 && (
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-surface border border-line rounded-md text-ink hover:bg-surface-muted cursor-pointer"
            >
              {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>
          )}
        </div>
        <span className="text-ink-muted">
          Audited cues only · no English shown on first paint
        </span>
      </div>

      {/* Main Drill Card */}
      <div className="bg-surface border border-line rounded-lg overflow-hidden">
        {paceSeconds > 0 && (
          <div className="h-1 bg-canvas w-full">
            <div
              className="h-full bg-spruce transition-transform duration-1000 ease-linear origin-left"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>
        )}

        <div className="p-8 md:p-12">
          {/* Live Room Presence Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted mb-8">
            <span>
              {current.roomState} · {current.participants}
            </span>
            <span className="font-mono">
              Cue {index + 1} / {orderedPrompts.length} · Stem {current.stem}
            </span>
          </div>

          {/* Situation Cue */}
          <div className="text-center py-4 space-y-3">
            <p className="font-serif text-3xl sm:text-4xl font-medium text-ink text-balance">
              {current.cue}
            </p>
            <p className="text-sm text-ink-muted">
              Hold the scene in mind and speak it out loud before revealing.
            </p>
          </div>

          {/* Stage 1 Reveal: Surface, Cadence & Seam Cue (NO English yet) */}
          {formRevealed ? (
            <div className="mt-8 pt-8 border-t border-line text-center space-y-4">
              <div className="font-serif text-4xl sm:text-5xl font-semibold text-spruce">
                {current.surface}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-ink-secondary">
                <span className="font-mono">Cadence: {current.cadence}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">Stem: {current.stem}</span>
              </div>

              <p className="text-sm text-ink-secondary max-w-lg mx-auto leading-relaxed">
                {current.seamCue}
              </p>

              {/* Stage 2 Reveal: Separately Gated English Gloss */}
              <div className="pt-4">
                {englishRevealed ? (
                  <div className="inline-block bg-canvas border border-line rounded-md px-5 py-3 text-left max-w-md space-y-1">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-ink">{current.english}</span>
                      <button
                        type="button"
                        onClick={() => setEnglishRevealed(false)}
                        className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                      >
                        Hide
                      </button>
                    </div>
                    <p className="text-xs text-ink-secondary leading-snug">{current.note}</p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEnglishRevealed(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-ink-secondary bg-canvas border border-line rounded-md hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Show English gloss
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-8 pt-8 border-t border-line text-center">
              <button
                type="button"
                onClick={() => setFormRevealed(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                Reveal Form &amp; Cadence
              </button>
            </div>
          )}

          {/* Controls */}
          <div className="mt-10 pt-6 border-t border-line flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink bg-canvas border border-line rounded-md hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            <div className="flex items-center gap-2">
              {formRevealed && (
                <button
                  type="button"
                  onClick={resetCardState}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  Reset card
                </button>
              )}
              <button
                type="button"
                onClick={() => togglePracticed(current.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  isDone
                    ? 'bg-spruce-soft text-spruce border-spruce/30'
                    : 'bg-surface text-ink border-line hover:bg-surface-muted'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                {isDone ? 'Spoken' : 'Mark Spoken'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleStep(1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink bg-canvas border border-line rounded-md hover:bg-surface-muted transition-colors cursor-pointer"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Room Cue Index */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {orderedPrompts.map((p, i) => {
          const active = i === index;
          const practiced = practicedIds.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setIndex(i);
                resetCardState();
              }}
              className={`text-left p-4 rounded-md border transition-colors cursor-pointer ${
                active
                  ? 'bg-surface border-spruce text-ink'
                  : 'bg-surface/70 border-line text-ink-secondary hover:bg-surface'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-ink-muted">
                <span>{p.roomState}</span>
                {practiced && <span className="text-spruce font-medium">Spoken</span>}
              </div>
              <div className="mt-1.5 font-mono text-xs text-ink">{p.stem}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
