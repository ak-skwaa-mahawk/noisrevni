import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GitBranch,
  RotateCcw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  CLASSIFIER_SPECS,
  DEVOICING_RULES,
  D_EFFECT_FUSION,
  REGISTER_LABELS,
  SLOT_DEFINITIONS,
  STEM_ALLOMORPHS,
  computeIsstCoherence,
  evaluateVector,
  getModeOptions,
  inspectSeamBoundaries,
} from '../lib/slotEngine';
import { ClassifierKey, ModeAspectTag, RegisterTag, VerbSlotVector } from '../lib/types';

interface SlotLabViewProps {
  draft: VerbSlotVector;
  setDraft: React.Dispatch<React.SetStateAction<VerbSlotVector>>;
  vectors: VerbSlotVector[];
  onLoadPreset: (vec: VerbSlotVector) => void;
  onApplyInversion: () => void;
  onQueueVector: (vec: VerbSlotVector) => void;
}

const QUICK_TEST_CASES = [
  {
    label: 'Devoicing (1SG -h-)',
    patch: {
      s04Incorporated: '',
      s05DirectObject: 'nee',
      s07Qualifier: "t'ii",
      s08ModeAspect: '',
      s09Subject: 'h',
      s10Classifier: '' as ClassifierKey,
      s11Stem: 'dhan',
      rootId: 'AFFECTION_DHAN',
      stemClass: 'stative_affection',
      modeAspectTag: 'IMPF' as ModeAspectTag,
      englishGloss: 'I love you',
      registerTag: 'derived_projection' as RegisterTag,
      cadenceHint: "nee · t'ih · than  (dh → th)",
    },
  },
  {
    label: 'Causative ł- Devoice',
    patch: {
      s04Incorporated: '',
      s05DirectObject: 'yee',
      s07Qualifier: '',
      s08ModeAspect: '',
      s09Subject: '',
      s10Classifier: 'ł' as ClassifierKey,
      s11Stem: 'zhan',
      rootId: null,
      stemClass: null,
      modeAspectTag: 'IMPF' as ModeAspectTag,
      englishGloss: 'demonstrates ł- + zh→sh collision',
      registerTag: 'derived_projection' as RegisterTag,
      cadenceHint: 'yee · ł · shan  (zh → sh)',
    },
  },
  {
    label: 'D-Effect (d + dh→ddh)',
    patch: {
      s04Incorporated: '',
      s05DirectObject: '',
      s07Qualifier: '',
      s08ModeAspect: '',
      s09Subject: '',
      s10Classifier: 'd' as ClassifierKey,
      s11Stem: 'dhan',
      rootId: 'AFFECTION_DHAN',
      stemClass: 'stative_affection',
      modeAspectTag: 'IMPF' as ModeAspectTag,
      englishGloss: 'demonstrates d- + dh→ddh fusion',
      registerTag: 'derived_projection' as RegisterTag,
      cadenceHint: 'ddhan  (d + dh → ddh)',
    },
  },
  {
    label: "D-Effect (d + '→t')",
    patch: {
      s04Incorporated: "shintł'e",
      s05DirectObject: '',
      s07Qualifier: '',
      s08ModeAspect: 'i',
      s09Subject: 'in',
      s10Classifier: 'd' as ClassifierKey,
      s11Stem: "'ąįį",
      rootId: 'HANDLE_COMPACT',
      stemClass: 'compact_solid',
      modeAspectTag: 'PERF' as ModeAspectTag,
      englishGloss: "demonstrates d- + '→t' fusion",
      registerTag: 'derived_projection' as RegisterTag,
      cadenceHint: "shintł'e # iin · t'ąįį",
    },
  },
];

export const SlotLabView: React.FC<SlotLabViewProps> = ({
  draft,
  setDraft,
  vectors,
  onLoadPreset,
  onApplyInversion,
  onQueueVector,
}) => {
  const [latticeOpen, setLatticeOpen] = useState(false);

  const evaluation = evaluateVector(draft);
  const fpt = computeIsstCoherence(draft);
  const seamCues = inspectSeamBoundaries(draft);

  const disjunctSlots = SLOT_DEFINITIONS.filter((s) => s.zone === 'disjunct');
  const conjunctSlots = SLOT_DEFINITIONS.filter((s) => s.zone === 'conjunct');

  // Hard separation: Ground (audited + no parent) vs Derived / Quarantined projections
  const groundVectors = vectors.filter(
    (v) =>
      v.auditStatus === 'audited' &&
      v.parentVectorId === null &&
      v.registerTag !== 'derived_projection' &&
      v.registerTag !== 'loan_contact'
  );
  const projectionVectors = vectors.filter((v) => !groundVectors.includes(v));

  const isGroundRecord =
    draft.auditStatus === 'audited' &&
    draft.parentVectorId === null &&
    draft.registerTag !== 'derived_projection' &&
    draft.registerTag !== 'loan_contact';

  const isContrastLens =
    draft.parentVectorId !== null || draft.registerTag === 'derived_projection';

  const parentRecord =
    draft.parentVectorId !== null
      ? vectors.find((v) => v.id === draft.parentVectorId) ?? null
      : null;

  const registerInfo = REGISTER_LABELS[draft.registerTag] ?? REGISTER_LABELS.community_pending;

  const handleFieldChange = (field: keyof VerbSlotVector, value: string) => {
    setDraft((prev) => ({
      ...prev,
      [field]: value,
      auditStatus: 'quarantined',
      registerTag: 'derived_projection',
    }));
  };

  const handleRootChange = (rootKey: string) => {
    if (!rootKey) {
      setDraft((prev) => ({
        ...prev,
        rootId: null,
        stemClass: null,
        auditStatus: 'quarantined',
        registerTag: 'derived_projection',
      }));
      return;
    }
    const spec = STEM_ALLOMORPHS[rootKey];
    if (!spec) return;
    setDraft((prev) => ({
      ...prev,
      rootId: rootKey,
      stemClass: spec.stemClass,
      s11Stem: spec[prev.modeAspectTag],
      auditStatus: 'quarantined',
      registerTag: 'derived_projection',
    }));
  };

  const handleModeTagChange = (mode: ModeAspectTag) => {
    setDraft((prev) => ({
      ...prev,
      modeAspectTag: mode,
      auditStatus: 'quarantined',
      registerTag: 'derived_projection',
    }));
  };

  const resetToFirstGround = () => {
    const first = groundVectors[0] ?? vectors[0];
    setLatticeOpen(false);
    if (first) onLoadPreset(first);
  };

  const canInvert = Boolean(
    draft.s04Incorporated === "shintł'e" ||
      draft.s04Incorporated === "nintł'e" ||
      draft.s05DirectObject === 'shee' ||
      draft.s05DirectObject === 'nee' ||
      draft.s09Subject === 'in' ||
      draft.s09Subject === 'ih' ||
      draft.s09Subject === 'iin' ||
      draft.s09Subject === 'h'
  );

  const computedCadence =
    draft.cadenceHint && isGroundRecord
      ? draft.cadenceHint
      : [
          evaluation.zones.disjunctOuter !== 'Ø' ? evaluation.zones.disjunctOuter : null,
          evaluation.zones.conjunctInner !== 'Ø' ? evaluation.zones.conjunctInner : null,
          evaluation.zones.resolvedStem,
        ]
          .filter(Boolean)
          .join(evaluation.zones.disjunctOuter !== 'Ø' ? '  #  ' : '  ·  ');

  return (
    <div className="space-y-8">
      {/* Hard-Separated Selector Bar: Ground vs Derived / Quarantined Projections */}
      <section className="space-y-4 border-b border-line pb-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-spruce tracking-wide">
              Attested ground paradigms (audited · canonical)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {groundVectors.map((v) => {
                const ev = evaluateVector(v);
                const isSelected = draft.id === v.id && isGroundRecord;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onLoadPreset(v)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-spruce text-white border-spruce'
                        : 'bg-surface text-ink border-line hover:border-line-strong hover:bg-surface-muted'
                    }`}
                  >
                    {ev.surfaceGwichin}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start lg:self-end">
            <button
              type="button"
              onClick={resetToFirstGround}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-secondary bg-surface border border-line rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Ground
            </button>
            <button
              type="button"
              onClick={onApplyInversion}
              disabled={!canInvert}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                canInvert
                  ? 'bg-indigo-soft text-indigo-yukon border-indigo-yukon/30 hover:bg-indigo-yukon hover:text-white cursor-pointer'
                  : 'bg-surface-muted text-ink-muted border-line cursor-not-allowed'
              }`}
              title="Creates a non-canonical contrast projection; does not overwrite attested ground"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Invert T(V) Lens
            </button>
          </div>
        </div>

        {/* Distinct Projection / Quarantined Shelf */}
        {projectionVectors.length > 0 && (
          <div className="pt-3 border-t border-dashed border-line-strong flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-ochre mr-1">
              Derived &amp; quarantined projections (non-canonical):
            </span>
            {projectionVectors.map((v) => {
              const ev = evaluateVector(v);
              const isSelected = draft.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onLoadPreset(v)}
                  className={`px-3 py-1 text-xs font-medium rounded-md border border-dashed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-ochre text-white border-ochre'
                      : 'bg-ochre-soft/60 text-ochre border-ochre/45 hover:bg-ochre-soft'
                  }`}
                >
                  {ev.surfaceGwichin} · {v.parentVectorId !== null ? `Derived #${v.parentVectorId}` : 'Quarantined'}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Main 2-Zone Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left/Primary Stage (7 cols) */}
        <div className="xl:col-span-7 space-y-6">
          {/* Surface-First, Stem-Anchored Sheet */}
          <div
            className={`bg-surface rounded-lg p-6 md:p-8 border ${
              isContrastLens ? 'border-dashed border-ochre/60' : 'border-line'
            }`}
          >
            {/* Loud Ground vs. Projection Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-line text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`font-semibold ${
                    isGroundRecord ? 'text-spruce' : 'text-ochre'
                  }`}
                >
                  {isContrastLens
                    ? 'Contrast / Interop Lens · Quarantined'
                    : evaluation.provenance.status === 'audited'
                    ? 'Attested Ground · Audited'
                    : 'Pending Review · Quarantined'}
                </span>
                <span aria-hidden="true" className="text-ink-muted">·</span>
                <span className="text-ink-muted">
                  {evaluation.provenance.dialect} / {evaluation.provenance.community}
                </span>
                <span aria-hidden="true" className="text-ink-muted">·</span>
                <span className="font-mono text-ink-muted">{evaluation.semantics.modeAspectTag}</span>
              </div>

              {parentRecord && (
                <button
                  type="button"
                  onClick={() => {
                    setLatticeOpen(false);
                    onLoadPreset(parentRecord);
                  }}
                  className="inline-flex items-center gap-1 font-mono text-xs text-ochre hover:underline cursor-pointer"
                >
                  <GitBranch className="w-3 h-3" />
                  Derived from #{parentRecord.id} — Return to Ground
                </button>
              )}
            </div>

            {/* Primary Anchor: Surface Form, Spoken Cadence, & S11 Stem */}
            <div className="space-y-4">
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-ink break-words">
                {evaluation.surfaceGwichin || '—'}
              </h2>

              <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 pt-1">
                <div>
                  <span className="text-[11px] text-ink-muted block">Spoken cadence</span>
                  <span className="font-mono text-sm text-ink">{computedCadence || '—'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-ink-muted block">S11 stem anchor</span>
                  <span className="font-serif text-xl font-medium text-spruce">
                    -{evaluation.zones.resolvedStem || '—'}
                  </span>
                </div>
                {draft.englishGloss && (
                  <div>
                    <span className="text-[11px] text-ink-muted block">Gloss</span>
                    <span className="text-sm text-ink-secondary">{draft.englishGloss}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Live Boundary / Fusion Seam Strip (treats Ø as unallocated canvas, not empty boxes) */}
            <div className="mt-6 pt-5 border-t border-line space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-ink-secondary">
                  Active Boundary &amp; Seam Cues
                </span>
                <span className="text-[11px] text-ink-muted">
                  Unallocated slots (Ø) omitted from active speech surface
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {seamCues.map((cue) => {
                  const style =
                    cue.kind === 'fusion'
                      ? 'bg-ochre-soft/70 border-ochre/35'
                      : cue.kind === 'glottal' || cue.kind === 'tone'
                      ? 'bg-indigo-soft/70 border-indigo-yukon/30'
                      : cue.kind === 'stem'
                      ? 'bg-spruce-soft/70 border-spruce/30'
                      : 'bg-canvas border-line';
                  return (
                    <div key={cue.zoneLabel} className={`rounded-md border p-3.5 ${style}`}>
                      <div className="text-[11px] font-medium text-ink-muted">{cue.zoneLabel}</div>
                      <div className="mt-1 font-serif text-xl font-medium text-ink">
                        {cue.surface}
                      </div>
                      <p className="mt-1.5 text-[11px] text-ink-secondary leading-snug">
                        {cue.note}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Collisions & Validation Warnings */}
            {(evaluation.collisions.length > 0 || evaluation.validationWarnings.length > 0) && (
              <div className="mt-5 space-y-3">
                {evaluation.collisions.length > 0 && (
                  <div className="border border-ochre/30 bg-ochre-soft rounded-md p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-ochre">
                      <Zap className="w-3.5 h-3.5 shrink-0" />
                      <span>Morphophonemic Collision at Seam</span>
                    </div>
                    <ul className="mt-2 space-y-1 font-mono text-xs text-ink">
                      {evaluation.collisions.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {evaluation.validationWarnings.length > 0 && (
                  <div className="border border-rust/30 bg-rust-soft rounded-md p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-rust">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>S08–S11 Co-occurrence Warning (Auto-Quarantined)</span>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs text-rust">
                      {evaluation.validationWarnings.map((w) => (
                        <li key={w} className="font-mono">{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Explicit Register & Provenance Strip (Visibly Separated from Stem/Lattice) */}
            <div className="mt-6 pt-5 border-t border-line bg-canvas -mx-6 md:-mx-8 px-6 md:px-8 py-4 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-ink-secondary">
                  Register: <strong className="font-mono text-ink">{draft.registerTag}</strong>
                  <span className="text-ink-muted"> ({registerInfo.label})</span>
                </span>
                <span className="text-ink-muted">
                  Source: <span className="text-ink">{draft.sourceCitation || 'Unverified / Needs Audit'}</span>
                </span>
              </div>
              {draft.contactGloss && (
                <p className="text-ochre">
                  Contact / loan note: <span>{draft.contactGloss}</span>
                </p>
              )}
              {isContrastLens && (
                <p className="text-ochre">
                  Lens notice: T(V) inversions and sandbox edits are contrast views only and never
                  overwrite attested ground recordings or speaker-ear notes.
                </p>
              )}
            </div>

            {/* Collapsible 11-Slot Audit / Inspection Drawer */}
            <div className="mt-5 pt-4 border-t border-line">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setLatticeOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                >
                  {latticeOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  {latticeOpen ? 'Hide 11-Slot Audit Lattice' : 'Inspect 11-Slot Audit Lattice (S01–S11)'}
                </button>

                <button
                  type="button"
                  onClick={() => onQueueVector(draft)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Save Projection to Quarantine
                </button>
              </div>

              {latticeOpen && (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {SLOT_DEFINITIONS.map((slot) => {
                      const rawVal = draft[slot.key as keyof VerbSlotVector] as string;
                      const isStem = slot.zone === 'stem';
                      const isClf = slot.code === 'S10';
                      const allocated = isStem || Boolean(rawVal);
                      const isAbsorbed =
                        isClf &&
                        draft.s10Classifier === 'd' &&
                        evaluation.zones.resolvedClassifier === '';
                      const displayVal = isStem
                        ? evaluation.zones.resolvedStem
                        : isClf
                        ? evaluation.zones.resolvedClassifier || (isAbsorbed ? 'd→Ø' : '—')
                        : rawVal || '—';
                      const hasChanged =
                        (isStem && evaluation.zones.resolvedStem !== draft.s11Stem) ||
                        isAbsorbed;

                      const zoneStyle = isAbsorbed
                        ? 'bg-ochre-soft/70 border-ochre/45 text-ochre'
                        : !allocated
                        ? 'bg-transparent border-dashed border-line text-ink-muted/70'
                        : slot.zone === 'disjunct'
                        ? 'bg-spruce-soft border-spruce/30 text-spruce'
                        : slot.zone === 'conjunct'
                        ? 'bg-indigo-soft border-indigo-yukon/30 text-indigo-yukon'
                        : 'bg-surface-muted border-line-strong text-ink';

                      return (
                        <div
                          key={slot.code}
                          className={`rounded-md border px-2.5 py-2 transition-colors ${zoneStyle} ${
                            hasChanged ? 'ring-1 ring-ochre' : ''
                          } ${slot.code === 'S11' ? 'col-span-2 sm:col-span-2 md:col-span-1' : ''}`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums opacity-80">
                            <span>{slot.code}</span>
                            {hasChanged && <span className="text-ochre font-sans font-semibold">!</span>}
                          </div>
                          <div className="mt-1 font-serif text-base font-medium truncate" title={displayVal}>
                            {displayVal}
                          </div>
                          <div className="mt-0.5 text-[11px] truncate opacity-75">
                            {isAbsorbed ? 'fused into S11' : allocated ? slot.label : 'unallocated (Ø)'}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-canvas border border-line rounded-md px-3.5 py-2.5 font-mono text-xs text-ink-secondary overflow-x-auto">
                    {evaluation.mathFormula}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* FPT / ISST Coherence & State-Transition Readout */}
          <div className="bg-surface border border-line rounded-lg p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-line">
              <h3 className="font-serif text-lg font-medium text-ink">
                Z₃ Coordinates &amp; ISST Coherence Gate
              </h3>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                S = (C · E₀) / (r² · (1 + α · H))
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-5">
              <div>
                <div className="text-xs text-ink-muted">Actor (S09)</div>
                <div className="mt-1 font-mono text-lg font-medium text-ink tabular-nums">
                  {fpt.z3Coordinates.actorZ3} ({fpt.z3Coordinates.actorLabel})
                </div>
                <div className="mt-0.5 text-xs text-ink-muted tabular-nums">
                  Next X₃ → {fpt.z3Coordinates.x3NextActor}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">Target (S04/S05)</div>
                <div className="mt-1 font-mono text-lg font-medium text-ink tabular-nums">
                  {fpt.z3Coordinates.targetZ3} ({fpt.z3Coordinates.targetLabel})
                </div>
                <div className="mt-0.5 text-xs text-ink-muted tabular-nums">
                  Dual → {fpt.z3Coordinates.dualSwap[0]}→{fpt.z3Coordinates.dualSwap[1]}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">Coherence / Entropy</div>
                <div className="mt-1 font-mono text-lg font-medium text-ink tabular-nums">
                  {fpt.isstGate.coherenceC.toFixed(2)} / {fpt.isstGate.entropyH.toFixed(2)}
                </div>
                <div className="mt-0.5 text-xs text-ink-muted tabular-nums">
                  r = {fpt.isstGate.radiusR.toFixed(1)}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">Intensity S (ρ = {fpt.isstGate.thresholdRho.toFixed(2)})</div>
                <div className="mt-1 font-mono text-lg font-medium text-ink tabular-nums">
                  {fpt.isstGate.intensityS.toFixed(4)}
                </div>
                <div
                  className={`mt-0.5 text-xs font-medium flex items-center gap-1 ${
                    fpt.isstGate.gatePass ? 'text-spruce' : 'text-ochre'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {fpt.isstGate.gatePass ? 'Gate pass (eligible)' : 'Gate hold (quarantine)'}
                </div>
              </div>
            </div>
          </div>

          {/* Collision Rule Reference */}
          <div className="bg-surface border border-line rounded-lg p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
              <h3 className="font-serif text-lg font-medium text-ink">
                Morphophonemic Rule Tables
              </h3>
              <div className="flex flex-wrap gap-2">
                {QUICK_TEST_CASES.map((tc) => (
                  <button
                    key={tc.label}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        ...tc.patch,
                        auditStatus: 'quarantined',
                      }))
                    }
                    className="px-2.5 py-1 text-xs text-ochre bg-ochre-soft/60 border border-dashed border-ochre/40 rounded hover:bg-ochre-soft transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {tc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5">
              <div>
                <h4 className="text-xs font-semibold text-ink mb-2">
                  Fricative Devoicing (S09 -h- or S10 ł-)
                </h4>
                <div className="divide-y divide-line border-t border-b border-line text-xs font-mono">
                  {Object.entries(DEVOICING_RULES).map(([voiced, unvoiced]) => (
                    <div key={voiced} className="py-1.5 flex items-center justify-between">
                      <span className="text-ink-secondary">{voiced}- (voiced)</span>
                      <span className="text-ink font-medium">→ {unvoiced}- (unvoiced)</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-ink mb-2">
                  Athabaskan D-Effect Fusion (S10 d-)
                </h4>
                <div className="divide-y divide-line border-t border-b border-line text-xs font-mono">
                  {Object.entries(D_EFFECT_FUSION).map(([initial, fused]) => (
                    <div key={initial} className="py-1.5 flex items-center justify-between">
                      <span className="text-ink-secondary">d + {initial}-</span>
                      <span className="text-ink font-medium">→ {fused}-</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Control Deck (5 cols) */}
        <aside className="xl:col-span-5 bg-surface border border-line rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <h3 className="font-serif text-lg font-medium text-ink">Projection Controls</h3>
            <span className="text-xs text-ink-muted">Edits enter quarantine</span>
          </div>

          {/* Root & Mode/Aspect */}
          <div className="space-y-4">
            <div>
              <label htmlFor="root-select" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Classificatory Root Paradigm
              </label>
              <select
                id="root-select"
                value={draft.rootId ?? ''}
                onChange={(e) => handleRootChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:ring-2 focus:ring-spruce/30 focus:border-spruce"
              >
                <option value="">Custom / Unclassified stem</option>
                {Object.entries(STEM_ALLOMORPHS).map(([key, spec]) => (
                  <option key={key} value={key}>
                    {key} — {spec.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-ink-secondary mb-1.5">
                Mode / Aspect Tag (validates S08–S11)
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-canvas border border-line rounded-md">
                {getModeOptions().map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleModeTagChange(mode)}
                    className={`py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                      draft.modeAspectTag === mode
                        ? 'bg-surface text-ink shadow-xs border border-line'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Stem Anchor Input (placed first!) */}
          <div className="pt-4 border-t border-line">
            <label
              htmlFor="slot-S11"
              className="block text-xs font-semibold text-spruce mb-1"
            >
              <span className="font-mono">S11</span> Core Verb Stem (Anchor)
            </label>
            <input
              id="slot-S11"
              type="text"
              value={draft.s11Stem}
              onChange={(e) => handleFieldChange('s11Stem', e.target.value)}
              className="w-full px-3 py-2 text-base font-serif bg-canvas border border-line rounded-md text-ink focus:outline-none focus:ring-2 focus:ring-spruce/25 focus:border-spruce"
            />
          </div>

          {/* Disjunct Zone */}
          <div className="pt-4 border-t border-line">
            <div className="text-xs font-semibold text-spruce mb-3">
              Disjunct Zone (Outer S01–S04)
            </div>
            <div className="grid grid-cols-2 gap-3">
              {disjunctSlots.map((slot) => (
                <div key={slot.code}>
                  <label
                    htmlFor={`slot-${slot.code}`}
                    className="block text-[11px] font-medium text-ink-secondary mb-1"
                  >
                    <span className="font-mono">{slot.code}</span> {slot.label}
                  </label>
                  <input
                    id={`slot-${slot.code}`}
                    type="text"
                    value={(draft[slot.key as keyof VerbSlotVector] as string) ?? ''}
                    onChange={(e) => handleFieldChange(slot.key as keyof VerbSlotVector, e.target.value)}
                    placeholder="unallocated"
                    className="w-full px-2.5 py-1.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-spruce/25 focus:border-spruce"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Conjunct Zone */}
          <div className="pt-4 border-t border-line">
            <div className="text-xs font-semibold text-indigo-yukon mb-3">
              Conjunct Zone (Inner S05–S10)
            </div>
            <div className="grid grid-cols-2 gap-3">
              {conjunctSlots.map((slot) =>
                slot.code === 'S10' ? (
                  <div key={slot.code} className="col-span-2">
                    <label
                      htmlFor="slot-S10"
                      className="block text-[11px] font-medium text-ink-secondary mb-1"
                    >
                      <span className="font-mono">S10</span> Classifier (Valence &amp; Collision Trigger)
                    </label>
                    <div className="grid grid-cols-4 gap-1 p-1 bg-canvas border border-line rounded-md">
                      {(Object.keys(CLASSIFIER_SPECS) as ClassifierKey[]).map((key) => (
                        <button
                          key={key || 'zero'}
                          type="button"
                          onClick={() => handleFieldChange('s10Classifier', key)}
                          className={`py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                            draft.s10Classifier === key
                              ? 'bg-indigo-yukon text-white'
                              : 'text-ink-secondary hover:bg-surface-muted'
                          }`}
                        >
                          {key === '' ? 'Ø' : `${key}-`}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[11px] text-ink-muted leading-snug">
                      {CLASSIFIER_SPECS[draft.s10Classifier].effectNote}
                    </p>
                  </div>
                ) : (
                  <div key={slot.code}>
                    <label
                      htmlFor={`slot-${slot.code}`}
                      className="block text-[11px] font-medium text-ink-secondary mb-1"
                    >
                      <span className="font-mono">{slot.code}</span> {slot.label}
                    </label>
                    <input
                      id={`slot-${slot.code}`}
                      type="text"
                      value={(draft[slot.key as keyof VerbSlotVector] as string) ?? ''}
                      onChange={(e) => handleFieldChange(slot.key as keyof VerbSlotVector, e.target.value)}
                      placeholder="unallocated"
                      className="w-full px-2.5 py-1.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-indigo-yukon/25 focus:border-indigo-yukon"
                    />
                  </div>
                )
              )}
            </div>
          </div>

          {/* Gloss & Source */}
          <div className="pt-4 border-t border-line space-y-3">
            <div>
              <label htmlFor="draft-gloss" className="block text-[11px] font-medium text-ink-secondary mb-1">
                English Gloss (optional reference)
              </label>
              <input
                id="draft-gloss"
                type="text"
                value={draft.englishGloss}
                onChange={(e) => handleFieldChange('englishGloss', e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:ring-2 focus:ring-spruce/25 focus:border-spruce"
              />
            </div>

            <div>
              <label htmlFor="draft-source" className="block text-[11px] font-medium text-ink-secondary mb-1">
                Archival Source Citation (Required for Audit)
              </label>
              <input
                id="draft-source"
                type="text"
                value={draft.sourceCitation}
                onChange={(e) => handleFieldChange('sourceCitation', e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:ring-2 focus:ring-spruce/25 focus:border-spruce"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
