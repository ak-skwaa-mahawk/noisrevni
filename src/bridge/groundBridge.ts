import { evaluateVector } from '../lib/slotEngine';
import {
  LexiconSeedEntry,
  RegisterTag,
  SoloPrompt,
  SourceTier,
  VerbSlotVector,
} from '../lib/types';

export interface SeparatedRecordMeta {
  registerTag: RegisterTag;
  sourceTier: SourceTier;
  contactGloss: string | null;
  sourceRef: string;
  dialectTag: string;
  communityTag: string | null;
  auditStatus: 'quarantined' | 'audited' | 'rejected';
  parentVectorId: number | null;
}

export interface SeparatedVectorEnvelope {
  primary: {
    id: number;
    surfaceGwichin: string;
    englishGloss: string;
    cadenceHint: string | null;
    s11Stem: string;
  };
  meta: SeparatedRecordMeta;
}

export interface SoloPromptPayload {
  id: string;
  roomState: string;
  participants: string;
  cue: string;
  surface: string;
  english: string;
  note: string;
  morphology: {
    stem: string;
    cadence: string;
    seamCue: string;
  } | null;
}

/**
 * Separates primary spoken fields from register, contact_gloss, and archival provenance
 * so loan/contact forms or derived projections cannot bleed into spoken prompt fields.
 */
export function separateVectorEnvelope(v: VerbSlotVector): SeparatedVectorEnvelope {
  const ev = evaluateVector(v);
  return {
    primary: {
      id: v.id,
      surfaceGwichin: ev.surfaceGwichin,
      englishGloss: v.englishGloss,
      cadenceHint: v.cadenceHint ?? null,
      s11Stem: ev.zones.resolvedStem,
    },
    meta: {
      registerTag: v.registerTag,
      sourceTier:
        v.sourceTier ??
        (v.parentVectorId !== null || v.registerTag === 'derived_projection'
          ? 'derived_projection'
          : v.auditStatus === 'audited'
          ? 'attested_ground'
          : 'app_import'),
      contactGloss: v.contactGloss ?? null,
      sourceRef: v.sourceCitation,
      dialectTag: v.dialectTag,
      communityTag: v.communityTag,
      auditStatus: v.auditStatus,
      parentVectorId: v.parentVectorId,
    },
  };
}

/**
 * Separates dictionary entry display fields from register/contact metadata.
 */
export function separateDictionaryMeta(entry: LexiconSeedEntry): SeparatedRecordMeta {
  return {
    registerTag:
      entry.registerTag ??
      (entry.verificationStatus === 'audited' ? 'archival_ground' : 'community_pending'),
    sourceTier:
      entry.sourceTier ??
      (entry.registerTag === 'derived_projection'
        ? 'derived_projection'
        : entry.verificationStatus === 'audited'
        ? 'attested_ground'
        : 'app_import'),
    contactGloss: entry.contactGloss ?? null,
    sourceRef: `${entry.sourceDoc} (${entry.pageRef})`,
    dialectTag: entry.dialectTag,
    communityTag: entry.communityTag ?? null,
    auditStatus: entry.verificationStatus,
    parentVectorId: null,
  };
}

/**
 * Determines whether a record belongs strictly in the live Solo drill deck.
 */
export function isEligibleForSolo(
  sourceTier: SourceTier | undefined,
  auditStatus: 'quarantined' | 'audited' | 'rejected'
): boolean {
  return auditStatus === 'audited' && sourceTier === 'attested_ground';
}

/**
 * Determines whether a vector belongs strictly on the attested ground shelf.
 */
export function isAttestedGroundVector(v: VerbSlotVector): boolean {
  const tier: SourceTier =
    v.sourceTier ??
    (v.parentVectorId !== null || v.registerTag === 'derived_projection'
      ? 'derived_projection'
      : v.auditStatus === 'audited'
      ? 'attested_ground'
      : 'app_import');
  return (
    tier === 'attested_ground' &&
    v.auditStatus === 'audited' &&
    v.parentVectorId === null &&
    v.registerTag !== 'derived_projection' &&
    v.registerTag !== 'loan_contact'
  );
}

/**
 * Safe round-trip helper returning an unmutated attested ground vector.
 */
export function pickGroundVector(vectors: VerbSlotVector[], preferredId?: number | null): VerbSlotVector | null {
  if (preferredId !== undefined && preferredId !== null) {
    const exact = vectors.find((v) => v.id === preferredId && isAttestedGroundVector(v));
    if (exact) return { ...exact };
  }
  const fallback = vectors.find(isAttestedGroundVector);
  return fallback ? { ...fallback } : null;
}

/**
 * Strict Solo cue payload gate: guarantees register_tag, contact_gloss, and source
 * metadata are excluded at all times, and morphology tags are null in situation-only mode.
 */
export function buildSoloCuePayload(
  prompt: SoloPrompt,
  situationOnly: boolean
): SoloPromptPayload {
  return {
    id: prompt.id,
    roomState: prompt.roomState,
    participants: prompt.participants,
    cue: prompt.cue,
    surface: prompt.surface,
    english: prompt.english,
    note: prompt.note,
    morphology: situationOnly
      ? null
      : {
          stem: prompt.stem,
          cadence: prompt.cadence,
          seamCue: prompt.seamCue,
        },
  };
}

/**
 * Explicit check matching the Slot Lab audit drawer fusion rule:
 * true classifier absorption fires only when S10 is 'd' and absorbed into S11.
 */
export function isClassifierAbsorbed(v: VerbSlotVector): boolean {
  if (v.s10Classifier !== 'd') return false;
  const ev = evaluateVector(v);
  return ev.zones.resolvedClassifier === '';
}

export type PromotionProofKey =
  | 'speaker_check'
  | 'audio_or_citation_match'
  | 'cross_source_witness';

export interface PromotionCandidate {
  id: string;
  sourceTier: SourceTier;
  lintPassed: boolean;
  proof: Partial<Record<PromotionProofKey, boolean>>;
}

export interface PromotionEvaluation {
  eligible: boolean;
  missingProof: PromotionProofKey[];
  reason: string;
}

const REQUIRED_PROMOTION_PROOF: PromotionProofKey[] = [
  'speaker_check',
  'audio_or_citation_match',
  'cross_source_witness',
];

/**
 * Enforces that non-ground staging rows cannot be promoted to attested_ground
 * merely because linting passed; all required witness proofs must be present.
 */
export function evaluatePromotionEligibility(
  candidate: PromotionCandidate,
  requiredProof: PromotionProofKey[] = REQUIRED_PROMOTION_PROOF
): PromotionEvaluation {
  if (candidate.sourceTier === 'attested_ground') {
    return {
      eligible: true,
      missingProof: [],
      reason: 'Already attested_ground.',
    };
  }
  const missingProof = requiredProof.filter((key) => !candidate.proof[key]);
  if (missingProof.length > 0) {
    return {
      eligible: false,
      missingProof,
      reason: candidate.lintPassed
        ? `Lint passed, but missing required promotion proof: ${missingProof.join(', ')}.`
        : `Missing required promotion proof: ${missingProof.join(', ')}.`,
    };
  }
  if (!candidate.lintPassed) {
    return {
      eligible: false,
      missingProof: [],
      reason: 'All witness proofs present, but structural lint has not passed.',
    };
  }
  return {
    eligible: true,
    missingProof: [],
    reason: 'Verified against speaker check, citation/audio match, and second witness.',
  };
}

export interface WitnessEntry {
  id: number | string;
  surface: string;
  sourceDoc: string;
  pageRef?: string;
  dialectTag: string;
  sourceTier: SourceTier;
  auditStatus: 'quarantined' | 'audited' | 'rejected';
}

export interface WitnessCollisionGroup {
  normalizedKey: string;
  witnesses: WitnessEntry[];
  hasDialectSplit: boolean;
  hasSourceSplit: boolean;
  hasTierSplit: boolean;
}

function normalizeWitnessSurface(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[\u02BC\u02BB\u2018\u2019\u2032]/g, "'")
    .trim()
    .toLowerCase();
}

/**
 * Groups entries sharing the same normalized surface form while keeping every
 * sourceDoc, dialectTag, and sourceTier witness attached separately (no early merge).
 */
export function groupWitnessesBySurface(entries: WitnessEntry[]): WitnessCollisionGroup[] {
  const buckets = new Map<string, WitnessEntry[]>();
  for (const entry of entries) {
    const key = normalizeWitnessSurface(entry.surface);
    if (!key) continue;
    const list = buckets.get(key);
    if (list) {
      list.push({ ...entry });
    } else {
      buckets.set(key, [{ ...entry }]);
    }
  }

  const collisions: WitnessCollisionGroup[] = [];
  for (const [normalizedKey, witnesses] of buckets.entries()) {
    if (witnesses.length < 2) continue;
    const dialects = new Set(witnesses.map((w) => w.dialectTag));
    const sources = new Set(witnesses.map((w) => w.sourceDoc));
    const tiers = new Set(witnesses.map((w) => w.sourceTier));
    collisions.push({
      normalizedKey,
      witnesses,
      hasDialectSplit: dialects.size > 1,
      hasSourceSplit: sources.size > 1,
      hasTierSplit: tiers.size > 1,
    });
  }
  return collisions.sort((a, b) => a.normalizedKey.localeCompare(b.normalizedKey));
}

export interface SoloSliceResult {
  eligible: SoloPrompt[];
  excludedNonGroundCount: number;
  excludedNonAuditedCount: number;
}

/**
 * Filters a Solo Practice slice strictly to audited attested_ground cues.
 * Never falls back to quarantined or non-ground staging items when a slice is empty.
 */
export function filterSoloDeckSlice(
  prompts: SoloPrompt[],
  modeFilter: string
): SoloSliceResult {
  const scoped = modeFilter === 'all' ? prompts : prompts.filter((p) => p.mode === modeFilter);
  const eligible: SoloPrompt[] = [];
  let excludedNonGroundCount = 0;
  let excludedNonAuditedCount = 0;

  for (const p of scoped) {
    if (p.sourceTier !== 'attested_ground') {
      excludedNonGroundCount += 1;
    } else if (p.auditStatus !== 'audited') {
      excludedNonAuditedCount += 1;
    } else {
      eligible.push(p);
    }
  }

  return { eligible, excludedNonGroundCount, excludedNonAuditedCount };
}

export interface StagedRowPreview {
  row: number;
  surface: string;
  sourceDoc: string;
  dialectTag: string;
  dialectWasDefaulted: boolean;
  orthographyEra: string;
  sourceTier: SourceTier;
  auditStatus: 'quarantined';
  missingProof: PromotionProofKey[];
}

export interface StagedBatchPreview {
  fileName: string;
  rows: StagedRowPreview[];
  defaultedDialectCount: number;
  missingProofCounts: Record<PromotionProofKey, number>;
  collisions: WitnessCollisionGroup[];
}

const VALID_TIERS: Set<string> = new Set([
  'attested_ground',
  'archival_ocr',
  'app_import',
  'derived_projection',
]);

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function asProofBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  return ['true', '1', 'yes', 'y', 'verified'].includes(String(val ?? '').trim().toLowerCase());
}

/**
 * Parses a local GSCI/archival CSV or JSON staging export strictly in memory,
 * forcing quarantined status and reporting missing promotion proofs plus
 * unmerged witness collisions against existing ground records.
 */
export function parseLocalStagingFile(
  rawText: string,
  fileName: string,
  existingWitnesses: WitnessEntry[],
  requiredProof: PromotionProofKey[] = REQUIRED_PROMOTION_PROOF,
  batchDefaults?: { dialectTag?: string; orthographyEra?: string }
): StagedBatchPreview {
  const lower = fileName.toLowerCase();
  let rawRecords: Record<string, unknown>[] = [];

  if (lower.endsWith('.json')) {
    const parsed = JSON.parse(rawText) as unknown;
    if (Array.isArray(parsed)) {
      rawRecords = parsed as Record<string, unknown>[];
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      const list = obj.rows ?? obj.entries ?? obj.items;
      if (Array.isArray(list)) rawRecords = list as Record<string, unknown>[];
    }
  } else {
    const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length >= 2) {
      const headers = splitCsvLine(lines[0]);
      rawRecords = lines.slice(1).map((line) => {
        const vals = splitCsvLine(line);
        const rec: Record<string, unknown> = {};
        headers.forEach((h, idx) => {
          rec[h] = vals[idx] ?? '';
        });
        return rec;
      });
    }
  }

  const missingProofCounts: Record<PromotionProofKey, number> = {
    speaker_check: 0,
    audio_or_citation_match: 0,
    cross_source_witness: 0,
  };
  let defaultedDialectCount = 0;

  const fallbackDialect = batchDefaults?.dialectTag ?? 'AK_Western';
  const fallbackEra = batchDefaults?.orthographyEra ?? 'unspecified';

  const rows: StagedRowPreview[] = rawRecords.map((rec, idx) => {
    const surface = String(rec.surface ?? rec.headword ?? '').trim();
    const sourceDoc = String(rec.sourceDoc ?? rec.source_doc ?? fileName).trim();
    const rawDialect = String(rec.dialectTag ?? rec.dialect_tag ?? '').trim();
    const dialectWasDefaulted = rawDialect.length === 0;
    if (dialectWasDefaulted) defaultedDialectCount += 1;
    const dialectTag = rawDialect || fallbackDialect;
    const orthographyEra =
      String(rec.orthographyEra ?? rec.orthography_era ?? '').trim() || fallbackEra;
    const candidateTier = String(rec.sourceTier ?? rec.source_tier ?? 'app_import');
    // Staged imports never self-promote directly to attested_ground
    const sourceTier: SourceTier =
      VALID_TIERS.has(candidateTier) && candidateTier !== 'attested_ground'
        ? (candidateTier as SourceTier)
        : 'app_import';

    const proofObj =
      rec.proof && typeof rec.proof === 'object'
        ? (rec.proof as Record<string, unknown>)
        : {};
    const missingProof = requiredProof.filter((k) => {
      const ok = asProofBool(proofObj[k] ?? rec[k]);
      if (!ok) missingProofCounts[k] += 1;
      return !ok;
    });

    return {
      row: idx + 1,
      surface,
      sourceDoc,
      dialectTag,
      dialectWasDefaulted,
      orthographyEra,
      sourceTier,
      auditStatus: 'quarantined',
      missingProof,
    };
  });

  const stagedWitnesses: WitnessEntry[] = rows
    .filter((r) => r.surface.length > 0)
    .map((r) => ({
      id: `staged-${r.row}`,
      surface: r.surface,
      sourceDoc: r.sourceDoc,
      dialectTag: r.dialectTag,
      sourceTier: r.sourceTier,
      auditStatus: 'quarantined',
    }));

  const collisions = groupWitnessesBySurface([...existingWitnesses, ...stagedWitnesses]).filter(
    (g) => g.witnesses.some((w) => String(w.id).startsWith('staged-'))
  );

  return { fileName, rows, defaultedDialectCount, missingProofCounts, collisions };
}


