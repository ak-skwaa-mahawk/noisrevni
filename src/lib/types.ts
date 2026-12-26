export type VerificationStatus = 'quarantined' | 'audited' | 'rejected';

export type ModeAspectTag = 'IMPF' | 'PERF' | 'FUT_OPT';

export type ClassifierKey = '' | 'ł' | 'l' | 'd';

export type RegisterTag =
  | 'archival_ground'
  | 'elder_attested'
  | 'derived_projection'
  | 'loan_contact'
  | 'community_pending';

export type SourceTier =
  | 'attested_ground'
  | 'archival_ocr'
  | 'app_import'
  | 'derived_projection';

export interface SourceManifestItem {
  id: string;
  sourceDoc: string;
  sourceTier: SourceTier;
  dialectRegion: string;
  orthographyEra: string;
  licenseStatus: string;
  defaultStatus: VerificationStatus;
  ingestionRule: string;
}

export interface VerbSlotVector {
  id: number;
  parentVectorId: number | null;
  s01Preverb: string;
  s02Iterative: string;
  s03Distributive: string;
  s04Incorporated: string;
  s05DirectObject: string;
  s06DeicticSubject: string;
  s07Qualifier: string;
  s08ModeAspect: string;
  s09Subject: string;
  s10Classifier: ClassifierKey;
  s11Stem: string;
  rootId: string | null;
  stemClass: string | null;
  modeAspectTag: ModeAspectTag;
  englishGloss: string;
  dialectTag: string;
  communityTag: string;
  sourceCitation: string;
  registerTag: RegisterTag;
  sourceTier?: SourceTier;
  contactGloss?: string | null;
  cadenceHint?: string | null;
  auditStatus: VerificationStatus;
  createdAtAk: string;
}

export interface VectorEvaluation {
  surfaceGwichin: string;
  englishGloss: string;
  mathFormula: string;
  collisions: string[];
  validationWarnings: string[];
  semantics: {
    rootId: string | null;
    stemClass: string | null;
    modeAspectTag: ModeAspectTag;
    classifierValence: string;
  };
  zones: {
    disjunctOuter: string;
    conjunctInner: string;
    resolvedClassifier: string;
    resolvedStem: string;
  };
  vhitzeeMapping: {
    attackerS09: string;
    defenderTarget: string;
    trumpModeS08: string;
    cardRankS11: string;
  };
  provenance: {
    dialect: string;
    community: string;
    source: string;
    status: VerificationStatus;
    parentVectorId: number | null;
  };
}

export interface FptCoherenceReport {
  surfaceGwichin: string;
  z3Coordinates: {
    actorZ3: number;
    targetZ3: number;
    actorLabel: string;
    targetLabel: string;
    dualSwap: [number, number];
    x3NextActor: number;
  };
  isstGate: {
    coherenceC: number;
    entropyH: number;
    radiusR: number;
    intensityS: number;
    thresholdRho: number;
    gatePass: boolean;
    recommendedStatus: 'audited' | 'quarantined';
  };
  mathFormula: string;
}

export interface OrthographyProjection {
  id: number;
  canonicalVectorId: number;
  dialectTag: string;
  communityTag: string;
  orthographySystem: string;
  projectedSurface: string;
  phoneticCadence: string | null;
  sourceDoc: string;
  pageNum: number | null;
  verificationStatus: VerificationStatus;
  createdAtAk: string;
}

export interface AuditLogEntry {
  id: number;
  targetTable: 'verb_slot_vectors' | 'orthography_projections' | 'entries';
  targetId: number;
  targetLabel: string;
  oldStatus: VerificationStatus | null;
  newStatus: VerificationStatus;
  actor: string;
  reason: string;
  recordedAtAk: string;
  z3Actor?: number;
  z3Target?: number;
  isstIntensity?: number;
  isstGatePass?: boolean;
}

export interface DiacriticScanResult {
  original: string;
  nfc: string;
  normalizedSearchKey: string;
  riskScore: number;
  flags: { label: string; weight: number; detail: string }[];
  specialCharsFound: string[];
}

export interface LexiconSeedEntry {
  id: number;
  headword: string;
  englishGloss: string;
  category: string;
  pos?: string;
  dialectTag: string;
  communityTag?: string;
  sourceDoc: string;
  pageRef: string;
  notes: string;
  stemHint?: string;
  registerTag?: RegisterTag;
  sourceTier?: SourceTier;
  contactGloss?: string;
  relatedHeadword?: string;
  vectorId?: number;
  verificationStatus: VerificationStatus;
}

export interface SoloPrompt {
  id: string;
  mode: string;
  roomState: string;
  participants: string;
  cue: string;
  stem: string;
  cadence: string;
  seamCue: string;
  surface: string;
  english: string;
  note: string;
  sourceTier?: SourceTier;
  auditStatus: VerificationStatus;
}

export interface GuardrailFinding {
  id: string;
  severity: 'ok' | 'warn';
  rule: string;
  target: string;
  detail: string;
}

export interface SoundEntry {
  symbol: string;
  description: string;
  group: 'stop_ejective' | 'affricate' | 'fricative' | 'nasal_liquid_glide';
}

export type ActiveView = 'lab' | 'dictionary' | 'archive' | 'sounds' | 'solo' | 'ledger';
