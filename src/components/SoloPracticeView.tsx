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
import workbenchConfig from '../../workbench.config.json';
import {
  buildSoloCuePayload,
  filterSoloDeckSlice,
} from '../bridge/groundBridge';
import { SOLO_PROMPTS } from '../lib/data';

const SITUATION_ONLY_KEY = `gwichin_solo_situation_only_${workbenchConfig.schemaVersion}`;

const PACING_OPTIONS = [
  { seconds: 0, label: 'Off' },
  { seconds: 6, label: '6s' },
  { seconds: 10, label: '10s' },
  { seconds: 15, label: '15s' },
];

export const SoloPracticeView: React.FC = () => {
  const modeOptions = useMemo(() => {
    const unique = Array.from(new Set(SOLO_PROMPTS.map((p) => p.mode)));
    return ['all', ...unique];
  }, []);

  const [modeFilter, setModeFilter] = useState<string>('all');

  // Strictly attested_ground + audited prompts; never falls back to staging/quarantined cues
  const slice = useMemo(
    () => filterSoloDeckSlice(SOLO_PROMPTS, modeFilter),
    [modeFilter]
  );
  const auditedDeck = slice.eligible;

  const [deckOrder, setDeckOrder] = useState<string[]>(() =>
    auditedDeck.map((p) => p.id)
  );
  const [index, setIndex] = useState(0);
  const [formRevealed, setFormRevealed] = useState(false);
  const [englishRevealed, setEnglishRevealed] = useState(false);
  const [situationOnly, setSituationOnly] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SITUATION_ONLY_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [practicedIds, setPracticedIds] = useState<string[]>([]);

  useEffect(() => {
    setDeckOrder(auditedDeck.map((p) => p.id));
    setIndex(0);
    setFormRevealed(false);
    setEnglishRevealed(false);
    setElapsed(0);
  }, [auditedDeck]);

  useEffect(() => {
    try {
      localStorage.setItem(SITUATION_ONLY_KEY, String(situationOnly));
    } catch {
      // Ignore storage errors
    }
  }, [situationOnly]);

  // Strictly optional silence/pacing poller (defaults OFF, no grading or lecturing)
  const [paceSeconds, setPaceSeconds] = useState<number>(0);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const orderedPrompts = useMemo(() => {
    return deckOrder
      .map((id) => auditedDeck.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [deckOrder, auditedDeck]);

  const current = orderedPrompts[index] ?? orderedPrompts[0] ?? null;
  const cuePayload = current ? buildSoloCuePayload(current, situationOnly) : null;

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

  const isDone = current ? practicedIds.includes(current.id) : false;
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
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setSituationOnly((prev) => !prev)}
            className={`px-3 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              situationOnly
                ? 'bg-indigo-yukon text-white border-indigo-yukon'
                : 'bg-surface text-ink-secondary border-line hover:text-ink hover:bg-surface-muted'
            }`}
          >
            {situationOnly ? 'Situation-only mode: On' : 'Situation-only mode'}
          </button>
          <span className="text-ink-muted">
            Audited cues only · no English shown on first paint
          </span>
        </div>
      </div>

      {/* Optional Slice Filter */}
      {modeOptions.length > 2 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-ink-muted">Room slice:</span>
          <div className="flex flex-wrap items-center gap-1 p-0.5 bg-surface border border-line rounded-md">
            {modeOptions.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`px-2.5 py-1 rounded capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  modeFilter === m
                    ? 'bg-spruce text-white'
                    : 'text-ink-secondary hover:bg-surface-muted'
                }`}
              >
                {m === 'all' ? 'All attested' : m.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Drill Card or Explicit Empty State */}
      {!current || !cuePayload ? (
        <div className="bg-surface border border-dashed border-ochre/70 rounded-lg p-10 text-center space-y-3">
          <p className="font-serif text-2xl font-medium text-ink">
            No attested ground cues in this slice
          </p>
          <p className="text-sm text-ink-secondary max-w-lg mx-auto leading-relaxed">
            Solo Practice never falls back to quarantined, archival OCR, or app-import rows.
            {(slice.excludedNonGroundCount > 0 || slice.excludedNonAuditedCount > 0) && (
              <>
                {' '}
                Held back {slice.excludedNonGroundCount} non-ground and{' '}
                {slice.excludedNonAuditedCount} non-audited item(s) for human review.
              </>
            )}
          </p>
          {modeFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setModeFilter('all')}
              className="mt-2 inline-flex items-center px-4 py-2 text-xs font-medium bg-spruce text-white rounded-md hover:bg-spruce-hover transition-colors cursor-pointer"
            >
              Return to all attested cues
            </button>
          )}
        </div>
      ) : (
      <>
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
              {cuePayload.roomState} · {cuePayload.participants}
            </span>
            <span className="font-mono">
              Cue {index + 1} / {orderedPrompts.length}
              {cuePayload.morphology ? ` · Stem ${cuePayload.morphology.stem}` : ''}
            </span>
          </div>

          {/* Situation Cue */}
          <div className="text-center py-4 space-y-3">
            <p className="font-serif text-3xl sm:text-4xl font-medium text-ink text-balance">
              {cuePayload.cue}
            </p>
            <p className="text-sm text-ink-muted">
              Hold the scene in mind and speak it out loud before revealing.
            </p>
          </div>

          {/* Stage 1 Reveal: Surface, Cadence & Seam Cue (NO English yet) */}
          {formRevealed ? (
            <div className="mt-8 pt-8 border-t border-line text-center space-y-4">
              <div className="font-serif text-4xl sm:text-5xl font-semibold text-spruce">
                {cuePayload.surface}
              </div>

              {cuePayload.morphology && (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-ink-secondary">
                    <span className="font-mono">Cadence: {cuePayload.morphology.cadence}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">Stem: {cuePayload.morphology.stem}</span>
                  </div>

                  <p className="text-sm text-ink-secondary max-w-lg mx-auto leading-relaxed">
                    {cuePayload.morphology.seamCue}
                  </p>
                </>
              )}

              {/* Stage 2 Reveal: Separately Gated English Gloss */}
              <div className="pt-4">
                {englishRevealed ? (
                  <div className="inline-block bg-canvas border border-line rounded-md px-5 py-3 text-left max-w-md space-y-1">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-ink">{cuePayload.english}</span>
                      <button
                        type="button"
                        onClick={() => setEnglishRevealed(false)}
                        className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                      >
                        Hide
                      </button>
                    </div>
                    <p className="text-xs text-ink-secondary leading-snug">{cuePayload.note}</p>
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
              <div className="mt-1.5 font-mono text-xs text-ink">
                {situationOnly ? `Cue ${i + 1}` : p.stem}
              </div>
            </button>
          );
        })}
      </div>
      </>
      )}
    </div>
  );
};
