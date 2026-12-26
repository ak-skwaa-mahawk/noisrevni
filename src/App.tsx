import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import {
  ARCHIVE_HERO_IMAGE,
  SEED_AUDIT_LOG,
  SEED_LEXICON_ENTRIES,
  SEED_PROJECTIONS,
  SEED_VECTORS,
} from './lib/data';
import {
  computeIsstCoherence,
  evaluateVector,
  invertVector,
  nowAlaskaIso,
  validateTransition,
} from './lib/slotEngine';
import {
  ActiveView,
  AuditLogEntry,
  LexiconSeedEntry,
  OrthographyProjection,
  VerbSlotVector,
  VerificationStatus,
} from './lib/types';
import { SlotLabView } from './components/SlotLabView';
import { DictionaryView } from './components/DictionaryView';
import { ArchiveView } from './components/ArchiveView';
import { SoundChartView } from './components/SoundChartView';
import { SoloPracticeView } from './components/SoloPracticeView';
import { AuditLedgerView } from './components/AuditLedgerView';
import { ProposeVectorModal } from './components/ProposeVectorModal';

const STORAGE_KEY = 'gwichin_workbench_state_v2';

const NAV_ITEMS: { key: ActiveView; label: string }[] = [
  { key: 'lab', label: 'Slot Lab' },
  { key: 'dictionary', label: 'Dictionary' },
  { key: 'archive', label: 'Archive' },
  { key: 'sounds', label: 'Sound Chart' },
  { key: 'solo', label: 'Solo Practice' },
];

interface PersistedState {
  vectors: VerbSlotVector[];
  dictionary: LexiconSeedEntry[];
  projections: OrthographyProjection[];
  auditLog: AuditLogEntry[];
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        vectors: SEED_VECTORS,
        dictionary: SEED_LEXICON_ENTRIES,
        projections: SEED_PROJECTIONS,
        auditLog: SEED_AUDIT_LOG,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      Array.isArray(parsed.vectors) &&
      parsed.vectors.length > 0 &&
      Array.isArray(parsed.dictionary) &&
      parsed.dictionary.length > 0 &&
      Array.isArray(parsed.projections) &&
      Array.isArray(parsed.auditLog)
    ) {
      return {
        vectors: parsed.vectors.map((v) => ({
          ...v,
          registerTag:
            v.registerTag ??
            (v.parentVectorId !== null
              ? 'derived_projection'
              : v.auditStatus === 'audited'
              ? 'archival_ground'
              : 'community_pending'),
        })),
        dictionary: parsed.dictionary,
        projections: parsed.projections,
        auditLog: parsed.auditLog,
      };
    }
  } catch {
    // Fallback to seed state if storage is unreadable
  }
  return {
    vectors: SEED_VECTORS,
    dictionary: SEED_LEXICON_ENTRIES,
    projections: SEED_PROJECTIONS,
    auditLog: SEED_AUDIT_LOG,
  };
}

export default function App() {
  const initial = loadPersistedState();
  const [activeView, setActiveView] = useState<ActiveView>('lab');
  const [vectors, setVectors] = useState<VerbSlotVector[]>(initial.vectors);
  const [dictionary, setDictionary] = useState<LexiconSeedEntry[]>(initial.dictionary);
  const [projections, setProjections] = useState<OrthographyProjection[]>(initial.projections);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(initial.auditLog);
  const [draft, setDraft] = useState<VerbSlotVector>(initial.vectors[2] ?? initial.vectors[0]);
  const [proposeOpen, setProposeOpen] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    try {
      const payload: PersistedState = { vectors, dictionary, projections, auditLog };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [vectors, dictionary, projections, auditLog]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const showNotice = (kind: 'ok' | 'error', text: string) => {
    setNotice({ kind, text });
  };

  const nextVectorId = () =>
    vectors.reduce((max, v) => Math.max(max, v.id), 0) + 1;

  const nextLogId = () =>
    auditLog.reduce((max, l) => Math.max(max, l.id), 0) + 1;

  const nextProjectionId = () =>
    projections.reduce((max, p) => Math.max(max, p.id), 0) + 1;

  const commitVectorProposal = (
    input: Omit<VerbSlotVector, 'id' | 'auditStatus' | 'createdAtAk'>,
    actor: string
  ) => {
    if (!input.sourceCitation.trim()) {
      showNotice('error', 'Constitution violation: mandatory source_citation is missing.');
      return;
    }
    if (!input.dialectTag.trim()) {
      showNotice('error', 'Constitution violation: dialect_tag coordinate is required.');
      return;
    }
    if (!input.s11Stem.trim()) {
      showNotice('error', 'Constitution violation: S11 core verb stem cannot be empty.');
      return;
    }

    const newId = nextVectorId();
    const newVec: VerbSlotVector = {
      ...input,
      id: newId,
      auditStatus: 'quarantined', // Constitutional invariant: always quarantined first
      createdAtAk: nowAlaskaIso(),
    };
    const ev = evaluateVector(newVec);
    const fpt = computeIsstCoherence(newVec);

    setVectors((prev) => [...prev, newVec]);
    setAuditLog((prev) => [
      ...prev,
      {
        id: nextLogId(),
        targetTable: 'verb_slot_vectors',
        targetId: newId,
        targetLabel: ev.surfaceGwichin,
        oldStatus: null,
        newStatus: 'quarantined',
        actor,
        reason: `${fpt.isstGate.gatePass ? 'ISST_PASS' : 'ISST_HOLD'} (S=${fpt.isstGate.intensityS}, Z₃=${fpt.z3Coordinates.actorZ3}→${fpt.z3Coordinates.targetZ3}) · source=${newVec.sourceCitation}`,
        recordedAtAk: nowAlaskaIso(),
        z3Actor: fpt.z3Coordinates.actorZ3,
        z3Target: fpt.z3Coordinates.targetZ3,
        isstIntensity: fpt.isstGate.intensityS,
        isstGatePass: fpt.isstGate.gatePass,
      },
    ]);
    setDraft(newVec);
    showNotice(
      'ok',
      `Vector #${newId} (${ev.surfaceGwichin}) routed into quarantine via Constitution Gate.`
    );
  };

  const handleApplyInversion = () => {
    const inverted = invertVector(draft, nextVectorId(), draft.id);
    setDraft(inverted);
    const ev = evaluateVector(inverted);
    showNotice(
      'ok',
      `Applied directional inversion T(V): ${ev.surfaceGwichin} (held as quarantined draft).`
    );
  };

  const handleTransitionVector = (
    id: number,
    newStatus: VerificationStatus,
    reason: string
  ) => {
    const target = vectors.find((v) => v.id === id);
    if (!target) return;

    const check = validateTransition(target.auditStatus, newStatus);
    if (!check.allowed) {
      showNotice('error', check.error ?? 'State transition blocked.');
      return;
    }

    const ev = evaluateVector(target);
    const fpt = computeIsstCoherence(target);

    setVectors((prev) =>
      prev.map((v) => (v.id === id ? { ...v, auditStatus: newStatus } : v))
    );
    setAuditLog((prev) => [
      ...prev,
      {
        id: nextLogId(),
        targetTable: 'verb_slot_vectors',
        targetId: id,
        targetLabel: ev.surfaceGwichin,
        oldStatus: target.auditStatus,
        newStatus,
        actor: 'human_auditor',
        reason,
        recordedAtAk: nowAlaskaIso(),
        z3Actor: fpt.z3Coordinates.actorZ3,
        z3Target: fpt.z3Coordinates.targetZ3,
        isstIntensity: fpt.isstGate.intensityS,
        isstGatePass: fpt.isstGate.gatePass,
      },
    ]);
    if (draft.id === id) {
      setDraft((prev) => ({ ...prev, auditStatus: newStatus }));
    }
    showNotice('ok', `${ev.surfaceGwichin} transitioned: ${target.auditStatus} → ${newStatus}.`);
  };

  const handleAddProjection = (
    proj: Omit<OrthographyProjection, 'id' | 'verificationStatus' | 'createdAtAk'>
  ) => {
    const id = nextProjectionId();
    const record: OrthographyProjection = {
      ...proj,
      id,
      verificationStatus: 'quarantined',
      createdAtAk: nowAlaskaIso(),
    };
    setProjections((prev) => [...prev, record]);
    setAuditLog((prev) => [
      ...prev,
      {
        id: nextLogId(),
        targetTable: 'orthography_projections',
        targetId: id,
        targetLabel: record.projectedSurface,
        oldStatus: null,
        newStatus: 'quarantined',
        actor: 'community_contributor',
        reason: `Projection (${record.orthographySystem} / ${record.dialectTag}) from ${record.sourceDoc}.`,
        recordedAtAk: nowAlaskaIso(),
      },
    ]);
    showNotice(
      'ok',
      `Added orthography projection “${record.projectedSurface}” in quarantine.`
    );
  };

  const handleAddDictionaryEntry = (
    input: Omit<LexiconSeedEntry, 'id' | 'verificationStatus'>
  ) => {
    const id = dictionary.reduce((max, e) => Math.max(max, e.id), 0) + 1;
    const record: LexiconSeedEntry = {
      ...input,
      id,
      verificationStatus: 'quarantined',
    };
    setDictionary((prev) => [record, ...prev]);
    setAuditLog((prev) => [
      ...prev,
      {
        id: nextLogId(),
        targetTable: 'entries',
        targetId: id,
        targetLabel: record.headword,
        oldStatus: null,
        newStatus: 'quarantined',
        actor: 'dictionary_contributor',
        reason: `Added dictionary entry (${record.dialectTag}) from ${record.sourceDoc}.`,
        recordedAtAk: nowAlaskaIso(),
      },
    ]);
    showNotice('ok', `Added “${record.headword}” to the dictionary in quarantine.`);
  };

  const handleTransitionDictionaryEntry = (
    id: number,
    newStatus: VerificationStatus,
    reason: string
  ) => {
    const target = dictionary.find((e) => e.id === id);
    if (!target) return;
    const check = validateTransition(target.verificationStatus, newStatus);
    if (!check.allowed) {
      showNotice('error', check.error ?? 'State transition blocked.');
      return;
    }
    setDictionary((prev) =>
      prev.map((e) => (e.id === id ? { ...e, verificationStatus: newStatus } : e))
    );
    setAuditLog((prev) => [
      ...prev,
      {
        id: nextLogId(),
        targetTable: 'entries',
        targetId: id,
        targetLabel: target.headword,
        oldStatus: target.verificationStatus,
        newStatus,
        actor: 'human_auditor',
        reason,
        recordedAtAk: nowAlaskaIso(),
      },
    ]);
    showNotice('ok', `“${target.headword}” transitioned: ${target.verificationStatus} → ${newStatus}.`);
  };

  const handleResetWorkspace = () => {
    setVectors(SEED_VECTORS);
    setDictionary(SEED_LEXICON_ENTRIES);
    setProjections(SEED_PROJECTIONS);
    setAuditLog(SEED_AUDIT_LOG);
    setDraft(SEED_VECTORS[2]);
    localStorage.removeItem(STORAGE_KEY);
    showNotice('ok', 'Workspace reset to seeded Circle (AK_Western) archival paradigms.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-sm border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveView('lab')}
            className="font-serif text-lg font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dinjii Zhuh K’yaa
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-secondary">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveView(item.key)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === item.key
                    ? 'border-spruce text-ink'
                    : 'border-transparent hover:text-ink hover:border-line-strong'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setProposeOpen(true)}
              className="px-4 py-2 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Propose Vector
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-line overflow-x-auto px-4">
          <div className="flex items-center gap-5 h-10 text-xs font-medium text-ink-secondary">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveView(item.key)}
                className={`h-full border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === item.key
                    ? 'border-spruce text-ink'
                    : 'border-transparent text-ink-muted'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Inline Feedback Notice */}
        {notice && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 px-4 py-3 rounded-md border text-xs ${
              notice.kind === 'ok'
                ? 'bg-spruce-soft border-spruce/25 text-spruce'
                : 'bg-rust-soft border-rust/25 text-rust'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.kind === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span className="font-medium leading-snug">{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Archival Hero Strip (on Slot Lab landing) */}
        {activeView === 'lab' && (
          <section className="relative overflow-hidden rounded-lg border border-line bg-ink min-h-[190px] flex items-end">
            <img
              src={ARCHIVE_HERO_IMAGE}
              alt="Yukon River braiding through autumn boreal spruce forest near Circle, Alaska"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-85"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/55 to-ink/25"
              aria-hidden="true"
            />
            <div className="relative z-10 p-6 md:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4 w-full">
              <div className="max-w-2xl">
                <p className="text-xs text-white/80 tracking-wide">
                  Western Alaskan Gwich’in · Danzhit Hanlįį (Circle) &amp; Yukon Flats (Gwichyaa)
                </p>
                <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-medium text-white text-balance">
                  Provenance-First 11-Slot Morphology Workbench
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-white/85 shrink-0 tabular-nums">
                <span>
                  <strong className="text-white font-semibold">
                    {vectors.filter((v) => v.auditStatus === 'audited').length}
                  </strong>{' '}
                  Audited
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-white font-semibold">
                    {vectors.filter((v) => v.auditStatus === 'quarantined').length}
                  </strong>{' '}
                  Quarantined
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-white font-semibold">11</strong> Slots
                </span>
              </div>
            </div>
          </section>
        )}

        {/* Active View */}
        {activeView === 'lab' && (
          <SlotLabView
            draft={draft}
            setDraft={setDraft}
            vectors={vectors}
            onLoadPreset={(vec) => setDraft(vec)}
            onApplyInversion={handleApplyInversion}
            onQueueVector={(vec) =>
              commitVectorProposal(
                {
                  parentVectorId: vec.parentVectorId,
                  s01Preverb: vec.s01Preverb,
                  s02Iterative: vec.s02Iterative,
                  s03Distributive: vec.s03Distributive,
                  s04Incorporated: vec.s04Incorporated,
                  s05DirectObject: vec.s05DirectObject,
                  s06DeicticSubject: vec.s06DeicticSubject,
                  s07Qualifier: vec.s07Qualifier,
                  s08ModeAspect: vec.s08ModeAspect,
                  s09Subject: vec.s09Subject,
                  s10Classifier: vec.s10Classifier,
                  s11Stem: vec.s11Stem,
                  rootId: vec.rootId,
                  stemClass: vec.stemClass,
                  modeAspectTag: vec.modeAspectTag,
                  englishGloss: vec.englishGloss,
                  dialectTag: vec.dialectTag,
                  communityTag: vec.communityTag,
                  sourceCitation: vec.sourceCitation,
                  registerTag:
                    vec.parentVectorId !== null ? 'derived_projection' : vec.registerTag,
                  contactGloss: vec.contactGloss ?? null,
                  cadenceHint: vec.cadenceHint ?? null,
                },
                'slot_lab_workbench'
              )
            }
          />
        )}

        {activeView === 'dictionary' && (
          <DictionaryView
            entries={dictionary}
            onAddEntry={handleAddDictionaryEntry}
            onTransitionEntry={handleTransitionDictionaryEntry}
            onOpenVectorInLab={(vectorId) => {
              const found = vectors.find((v) => v.id === vectorId);
              if (found) {
                setDraft(found);
                setActiveView('lab');
              }
            }}
          />
        )}

        {activeView === 'archive' && (
          <ArchiveView
            vectors={vectors}
            lexicon={dictionary}
            projections={projections}
            onTransitionVector={handleTransitionVector}
            onAddProjection={handleAddProjection}
            onOpenInLab={(vec) => {
              setDraft(vec);
              setActiveView('lab');
            }}
          />
        )}

        {activeView === 'sounds' && <SoundChartView />}

        {activeView === 'solo' && <SoloPracticeView />}

        {activeView === 'ledger' && (
          <AuditLedgerView
            auditLog={auditLog}
            vectors={vectors}
            dictionary={dictionary}
            onResetWorkspace={handleResetWorkspace}
          />
        )}
      </main>

      {/* Quiet Archival Footer */}
      <footer className="border-t border-line bg-surface mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Dinjii Zhuh K’yaa Workbench · Deterministic morphological tooling anchored to Circle (AK_Western) &amp; GSCI archival sources.
            </span>
            <button
              type="button"
              onClick={() => setActiveView('ledger')}
              className="text-spruce font-medium hover:underline cursor-pointer whitespace-nowrap"
            >
              Audit Ledger &amp; Stewardship
            </button>
            <span aria-hidden="true">·</span>
            <a
              href="https://twomilesolutions.com"
              className="text-ink-secondary hover:text-ink hover:underline whitespace-nowrap"
            >
              Two Mile Solutions
            </a>
          </div>
          <div>
            All Gwich’in language content remains the sovereign cultural heritage of the Gwich’in Nation.
          </div>
        </div>
      </footer>

      <ProposeVectorModal
        open={proposeOpen}
        onClose={() => setProposeOpen(false)}
        onPropose={(vec) => commitVectorProposal(vec, 'propose_modal')}
      />
    </div>
  );
}
