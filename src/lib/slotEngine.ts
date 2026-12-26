import {
  ClassifierKey,
  DiacriticScanResult,
  FptCoherenceReport,
  GuardrailFinding,
  LexiconSeedEntry,
  ModeAspectTag,
  RegisterTag,
  SoloPrompt,
  VectorEvaluation,
  VerbSlotVector,
  VerificationStatus,
} from './types';

export const REGISTER_LABELS: Record<RegisterTag, { label: string; description: string }> = {
  elder_attested: {
    label: 'Elder-attested ground',
    description: 'Directly attested by fluent speakers or field recordings.',
  },
  archival_ground: {
    label: 'Archival ground',
    description: 'Verified against primary published dictionary or archival manuscript.',
  },
  derived_projection: {
    label: 'Derived projection',
    description: 'Generated via T(V) inversion or slot manipulation; non-canonical until human audit.',
  },
  loan_contact: {
    label: 'Contact / loan form',
    description: 'Historical contact or borrowed form; kept visibly separate from core morphology.',
  },
  community_pending: {
    label: 'Pending community review',
    description: 'Referenced from public learning materials; awaiting local dialect verification.',
  },
};

export const LATTICE_VERSION = 'v1.0_athabaskan_11slot';

export const SLOT_DEFINITIONS = [
  { key: 's01Preverb', code: 'S01', label: 'Preverb', zone: 'disjunct' },
  { key: 's02Iterative', code: 'S02', label: 'Iterative', zone: 'disjunct' },
  { key: 's03Distributive', code: 'S03', label: 'Distributive', zone: 'disjunct' },
  { key: 's04Incorporated', code: 'S04', label: 'Incorporated', zone: 'disjunct' },
  { key: 's05DirectObject', code: 'S05', label: 'Direct Object', zone: 'conjunct' },
  { key: 's06DeicticSubject', code: 'S06', label: 'Deictic Subject', zone: 'conjunct' },
  { key: 's07Qualifier', code: 'S07', label: 'Qualifier', zone: 'conjunct' },
  { key: 's08ModeAspect', code: 'S08', label: 'Mode / Aspect', zone: 'conjunct' },
  { key: 's09Subject', code: 'S09', label: 'Subject', zone: 'conjunct' },
  { key: 's10Classifier', code: 'S10', label: 'Classifier', zone: 'conjunct' },
  { key: 's11Stem', code: 'S11', label: 'Verb Stem', zone: 'stem' },
] as const;

export const DEVOICING_RULES: Record<string, string> = {
  dh: 'th',
  zh: 'sh',
  gh: 'kh',
  z: 's',
  v: 'f',
};

export const D_EFFECT_FUSION: Record<string, string> = {
  "'": "t'",
  dh: 'ddh',
  zh: 'j',
  z: 'dz',
  gh: 'g',
  l: 'dl',
};

export const CLASSIFIER_SPECS: Record<
  ClassifierKey,
  { valence: string; label: string; surfacePrefix: string; effectNote: string }
> = {
  '': {
    valence: 'baseline_active',
    label: 'Ø (Baseline Active)',
    surfacePrefix: '',
    effectNote: 'Allows 1st-person S09 (-h- / -ih-) to devoice voiced stem initials.',
  },
  ł: {
    valence: 'causative_transitive',
    label: 'ł- (Causative)',
    surfacePrefix: 'ł',
    effectNote: 'Triggers fricative devoicing on voiced stem initials (dh→th, zh→sh, gh→kh, z→s, v→f).',
  },
  l: {
    valence: 'middle_detransitive',
    label: 'l- (Middle / Detransitive)',
    surfacePrefix: 'l',
    effectNote: 'Surfaces cleanly before S11 without triggering devoicing.',
  },
  d: {
    valence: 'passive_reflexive',
    label: 'd- (Passive / Reflexive)',
    surfacePrefix: '',
    effectNote: "Triggers Athabaskan D-effect fusion (d+'→t', d+dh→ddh, d+zh→j, d+z→dz, d+gh→g, d+l→dl).",
  },
};

export const STEM_ALLOMORPHS: Record<
  string,
  { stemClass: string; label: string; IMPF: string; PERF: string; FUT_OPT: string }
> = {
  HANDLE_COMPACT: {
    stemClass: 'compact_solid',
    label: 'Compact solid object (e.g., axe)',
    IMPF: "'ąįį",
    PERF: "'ąįį",
    FUT_OPT: "'aa",
  },
  HANDLE_FLAT_FLEXIBLE: {
    stemClass: 'flat_flexible',
    label: 'Flat flexible cloth / blanket',
    IMPF: 'tsuu',
    PERF: 'tsuu',
    FUT_OPT: 'tsuh',
  },
  HANDLE_STICK_RIGID: {
    stemClass: 'stick_rigid',
    label: 'Long rigid stick / paddle',
    IMPF: 'tąįį',
    PERF: 'tąįį',
    FUT_OPT: 'taa',
  },
  HANDLE_OPEN_CONTAINER: {
    stemClass: 'open_container',
    label: 'Open container / vessel',
    IMPF: 'kąįį',
    PERF: 'kąįį',
    FUT_OPT: 'kaa',
  },
  HANDLE_GRANULAR_MASS: {
    stemClass: 'granular_mass',
    label: 'Granular / mass substance',
    IMPF: 'jyaa',
    PERF: 'jyaa',
    FUT_OPT: 'jyah',
  },
  HANDLE_PLURAL_ROPE: {
    stemClass: 'plural_rope',
    label: 'Plural / rope-like objects',
    IMPF: 'laa',
    PERF: 'laa',
    FUT_OPT: 'lah',
  },
  HANDLE_ANIMATE: {
    stemClass: 'animate',
    label: 'Animate being',
    IMPF: 'tįį',
    PERF: 'tįį',
    FUT_OPT: 'tee',
  },
  AFFECTION_DHAN: {
    stemClass: 'stative_affection',
    label: 'To love / care for (stative)',
    IMPF: 'dhan',
    PERF: 'dhan',
    FUT_OPT: 'dhan',
  },
};

const INCORPORATED_INVERSION: Record<string, string> = {
  "shintł'e": "nintł'e",
  "nintł'e": "shintł'e",
};

const SUBJECT_INVERSION: Record<string, string> = {
  in: 'ih',
  ih: 'in',
  iin: 'h',
  h: 'iin',
};

const OBJECT_INVERSION: Record<string, string> = {
  shee: 'nee',
  nee: 'shee',
};

const Z3_LABELS: Record<number, string> = {
  0: '1SG',
  1: '2SG',
  2: '3SG',
};

export function nowAlaskaIso(): string {
  try {
    const formatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Anchorage',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    return `${formatter.format(new Date()).replace(' ', 'T')} AK`;
  } catch {
    return `${new Date().toISOString().slice(0, 19)} UTC`;
  }
}

export function normalizeNfc(text: string): string {
  return text.trim().normalize('NFC');
}

export function normalizeSearchKey(text: string): string {
  return normalizeNfc(text).replace(/['’`´]/g, 'ʼ');
}

function applyDevoicing(stem: string, triggerLabel: string, log: string[]): string {
  const keys = Object.keys(DEVOICING_RULES).sort((a, b) => b.length - a.length);
  for (const voiced of keys) {
    if (stem.startsWith(voiced)) {
      const unvoiced = DEVOICING_RULES[voiced];
      const resolved = unvoiced + stem.slice(voiced.length);
      log.push(`DEVOICE[${triggerLabel}]: '${voiced}' → '${unvoiced}' (${stem} => ${resolved})`);
      return resolved;
    }
  }
  return stem;
}

export function resolveS10S11(v: VerbSlotVector): {
  resolvedClf: string;
  resolvedStem: string;
  collisions: string[];
} {
  const clf = v.s10Classifier;
  let stem = v.s11Stem;
  const collisions: string[] = [];

  if (clf === 'ł') {
    stem = applyDevoicing(stem, 'S10_Classifier:ł', collisions);
    return { resolvedClf: 'ł', resolvedStem: stem, collisions };
  }

  if (clf === 'd') {
    let fused = false;
    const keys = Object.keys(D_EFFECT_FUSION).sort((a, b) => b.length - a.length);
    for (const initial of keys) {
      if (stem.startsWith(initial)) {
        const replacement = D_EFFECT_FUSION[initial];
        const resolved = replacement + stem.slice(initial.length);
        collisions.push(`D_EFFECT[S10:d + S11:${stem}]: 'd' + '${initial}' → '${replacement}' (${resolved})`);
        stem = resolved;
        fused = true;
        break;
      }
    }
    return { resolvedClf: fused ? '' : 'd', resolvedStem: stem, collisions };
  }

  if (clf === 'l') {
    return { resolvedClf: 'l', resolvedStem: stem, collisions };
  }

  if (clf === '' && v.s09Subject.endsWith('h')) {
    stem = applyDevoicing(stem, `S09_Subject:${v.s09Subject}`, collisions);
  }

  return { resolvedClf: '', resolvedStem: stem, collisions };
}

export function validateS08S11(v: VerbSlotVector): string[] {
  const warnings: string[] = [];
  if (v.s08ModeAspect === 'haa' && v.modeAspectTag !== 'FUT_OPT') {
    warnings.push(
      `MODE_MISMATCH: S08 prefix 'haa-' requires mode_aspect_tag='FUT_OPT', got '${v.modeAspectTag}'.`
    );
  }
  if (v.rootId && STEM_ALLOMORPHS[v.rootId]) {
    const paradigm = STEM_ALLOMORPHS[v.rootId];
    const expectedStem = paradigm[v.modeAspectTag];
    if (expectedStem && v.s11Stem !== expectedStem) {
      warnings.push(
        `ALLOMORPH_MISMATCH: Root '${v.rootId}' in mode '${v.modeAspectTag}' expects S11='${expectedStem}', got '${v.s11Stem}'.`
      );
    }
    if (v.stemClass && v.stemClass !== paradigm.stemClass) {
      warnings.push(
        `CLASS_MISMATCH: Root '${v.rootId}' expects stem_class='${paradigm.stemClass}', got '${v.stemClass}'.`
      );
    }
  }
  return warnings;
}

export function evaluateVector(v: VerbSlotVector): VectorEvaluation {
  const { resolvedClf, resolvedStem, collisions } = resolveS10S11(v);
  const validationWarnings = validateS08S11(v);
  const effectiveStatus: VerificationStatus =
    validationWarnings.length > 0 ? 'quarantined' : v.auditStatus;

  const disjunct = `${v.s01Preverb}${v.s02Iterative}${v.s03Distributive}${v.s04Incorporated}`;
  const conjunct = `${v.s05DirectObject}${v.s06DeicticSubject}${v.s07Qualifier}${v.s08ModeAspect}${v.s09Subject}${resolvedClf}`;
  const surfaceGwichin = `${disjunct}${conjunct}${resolvedStem}`;

  const slotEntries: [string, string][] = [
    ['S01_Preverb', v.s01Preverb],
    ['S02_Iterative', v.s02Iterative],
    ['S03_Distributive', v.s03Distributive],
    ['S04_Incorporated', v.s04Incorporated],
    ['S05_DirectObject', v.s05DirectObject],
    ['S06_DeicticSubject', v.s06DeicticSubject],
    ['S07_Qualifier', v.s07Qualifier],
    ['S08_ModeAspect', v.s08ModeAspect],
    ['S09_Subject', v.s09Subject],
    ['S10_Classifier', v.s10Classifier],
    ['S11_VerbStem', v.s11Stem],
  ];

  const activeTerms = slotEntries
    .filter(([, val]) => Boolean(val))
    .map(([slot, val]) => `${slot}(${val})`);
  const mathFormula = `${activeTerms.join(' ⊕ ')} => ${surfaceGwichin}`;

  const inferredClass =
    v.stemClass || (v.rootId && STEM_ALLOMORPHS[v.rootId]?.stemClass) || null;

  return {
    surfaceGwichin,
    englishGloss: v.englishGloss,
    mathFormula,
    collisions,
    validationWarnings,
    semantics: {
      rootId: v.rootId,
      stemClass: inferredClass,
      modeAspectTag: v.modeAspectTag,
      classifierValence: CLASSIFIER_SPECS[v.s10Classifier].valence,
    },
    zones: {
      disjunctOuter: disjunct || 'Ø',
      conjunctInner: conjunct || 'Ø',
      resolvedClassifier: resolvedClf,
      resolvedStem,
    },
    vhitzeeMapping: {
      attackerS09: v.s09Subject || '3SG(Ø)',
      defenderTarget: v.s04Incorporated || v.s05DirectObject || '3SG_INAN(Ø)',
      trumpModeS08: `${v.modeAspectTag}(${v.s08ModeAspect || 'Ø'})`,
      cardRankS11: `${v.s11Stem} [${inferredClass || 'unclassified'}]`,
    },
    provenance: {
      dialect: v.dialectTag,
      community: v.communityTag,
      source: v.sourceCitation,
      status: effectiveStatus,
      parentVectorId: v.parentVectorId,
    },
  };
}

export function invertVector(
  v: VerbSlotVector,
  nextId: number,
  parentId: number | null = v.id,
  newGloss?: string
): VerbSlotVector {
  const newS04 = INCORPORATED_INVERSION[v.s04Incorporated] ?? v.s04Incorporated;
  const newS05 = OBJECT_INVERSION[v.s05DirectObject] ?? v.s05DirectObject;
  let newS09 = SUBJECT_INVERSION[v.s09Subject] ?? v.s09Subject;
  let newS07 = v.s07Qualifier;

  if (v.s07Qualifier === "t'iin" && newS09 === 'h') {
    newS07 = "t'ii";
  } else if (v.s07Qualifier === "t'ii" && v.s09Subject === 'h') {
    newS07 = "t'iin";
    newS09 = '';
  }

  let derivedGloss = newGloss;
  if (!derivedGloss) {
    if (v.englishGloss === 'you love me') derivedGloss = 'I love you';
    else if (v.englishGloss.startsWith('you handed')) {
      derivedGloss = v.englishGloss.replace('you handed', 'I handed').replace('to me', 'to you');
    } else if (v.englishGloss.startsWith('I handed')) {
      derivedGloss = v.englishGloss.replace('I handed', 'you handed').replace('to you', 'to me');
    } else {
      derivedGloss = `[Inverted] ${v.englishGloss}`;
    }
  }

  return {
    ...v,
    id: nextId,
    parentVectorId: parentId,
    s04Incorporated: newS04,
    s05DirectObject: newS05,
    s07Qualifier: newS07,
    s09Subject: newS09,
    englishGloss: derivedGloss,
    sourceCitation: `Derived via T(V) from vector_id=${parentId ?? 'sandbox'}`,
    registerTag: 'derived_projection',
    sourceTier: 'derived_projection',
    auditStatus: 'quarantined',
    createdAtAk: nowAlaskaIso(),
  };
}

export function detectActorZ3(v: VerbSlotVector): number {
  if (v.s09Subject === 'h' || v.s09Subject === 'ih') return 0;
  if (v.s09Subject === 'in' || v.s09Subject === 'iin') return 1;
  return 2;
}

export function detectTargetZ3(v: VerbSlotVector): number {
  const target = v.s04Incorporated || v.s05DirectObject;
  if (target.startsWith('shee') || target.startsWith("shintł'e")) return 0;
  if (target.startsWith('nee') || target.startsWith("nintł'e")) return 1;
  return 2;
}

export function computeIsstCoherence(v: VerbSlotVector): FptCoherenceReport {
  const ev = evaluateVector(v);
  const warnings = ev.validationWarnings;
  const hasProvenance = Boolean(v.sourceCitation && !v.sourceCitation.includes('Unverified'));
  const coherence = warnings.length === 0 && hasProvenance ? 1.0 : 0.35;
  const entropy = 0.05 + 0.65 * warnings.length + (hasProvenance ? 0.0 : 0.5);
  const radius = v.auditStatus === 'audited' ? 1.0 : 1.5;
  const e0 = 1.0;
  const alpha = 1.0;
  const rhoThreshold = 0.4;
  const intensityS = (coherence * e0) / (radius * radius * (1.0 + alpha * entropy));
  const gatePass = intensityS > rhoThreshold;
  const actorZ3 = detectActorZ3(v);
  const targetZ3 = detectTargetZ3(v);

  return {
    surfaceGwichin: ev.surfaceGwichin,
    z3Coordinates: {
      actorZ3,
      targetZ3,
      actorLabel: Z3_LABELS[actorZ3],
      targetLabel: Z3_LABELS[targetZ3],
      dualSwap: [targetZ3, actorZ3],
      x3NextActor: (actorZ3 + 1) % 3,
    },
    isstGate: {
      coherenceC: Number(coherence.toFixed(4)),
      entropyH: Number(entropy.toFixed(4)),
      radiusR: radius,
      intensityS: Number(intensityS.toFixed(4)),
      thresholdRho: rhoThreshold,
      gatePass,
      recommendedStatus: gatePass ? 'audited' : 'quarantined',
    },
    mathFormula: ev.mathFormula,
  };
}

export function validateTransition(
  oldStatus: VerificationStatus,
  newStatus: VerificationStatus
): { allowed: boolean; error?: string } {
  if (oldStatus === newStatus) {
    return { allowed: false, error: `Record is already in '${newStatus}' state.` };
  }
  if (oldStatus === 'rejected' && newStatus === 'audited') {
    return {
      allowed: false,
      error: "Constitution violation: rejected forms must return to 'quarantined' before being promoted to 'audited'.",
    };
  }
  return { allowed: true };
}

const GWICHIN_SPECIALS = new Set("ąęįǫųĄĘĮǪŲłŁʼ’".split(''));

const SUSPICIOUS_PATTERNS: { regex: RegExp; label: string; weight: number; detail: string }[] = [
  {
    regex: /\ufffd/,
    label: 'replacement_char',
    weight: 10,
    detail: 'Contains Unicode replacement character (U+FFFD) from broken PDF/OCR decoding.',
  },
  {
    regex: /[\u0300-\u036f]{2,}/,
    label: 'stacked_combining_marks',
    weight: 6,
    detail: 'Multiple adjacent combining marks may indicate corrupted tone or nasal hooks.',
  },
  {
    regex: /(?<=[a-zA-Z])[0-9](?=[a-zA-Z])/,
    label: 'digit_inside_word',
    weight: 5,
    detail: 'Digit embedded between letters (common OCR confusion with glottal or barred ł).',
  },
  {
    regex: /(?<=[aeiouAEIOU])[1lI|/](?=[aeiouAEIOU])/,
    label: 'barred_l_substitution',
    weight: 4,
    detail: 'Possible OCR substitution of 1, l, I, |, or / for Gwich’in barred-l (ł).',
  },
  {
    regex: /[,;](?=[a-zA-Z])/,
    label: 'dropped_ogonek_hook',
    weight: 4,
    detail: 'Comma or semicolon attached to a letter often signals a dropped nasal ogonek hook (ą ę į ǫ ų).',
  },
  {
    regex: /['`´]/,
    label: 'ascii_or_acute_apostrophe',
    weight: 2,
    detail: 'ASCII or acute apostrophe detected; normalize to modifier letter apostrophe (ʼ, U+02BC) for search indexing.',
  },
];

export function scanDiacritics(rawText: string): DiacriticScanResult {
  const nfc = rawText.trim().normalize('NFC');
  const normalizedSearchKey = normalizeSearchKey(rawText);
  const flags: { label: string; weight: number; detail: string }[] = [];
  let riskScore = 0;

  for (const rule of SUSPICIOUS_PATTERNS) {
    if (rule.regex.test(nfc)) {
      riskScore += rule.weight;
      flags.push({ label: rule.label, weight: rule.weight, detail: rule.detail });
    }
  }

  const hasUncomposed = Array.from(nfc).some((ch) => /[\u0300-\u036f]/.test(ch));
  if (hasUncomposed) {
    riskScore += 3;
    flags.push({
      label: 'uncomposed_diacritic',
      weight: 3,
      detail: 'Decomposed combining mark remains after NFC normalization.',
    });
  }

  const specialSet = new Set<string>();
  for (const ch of nfc) {
    if (GWICHIN_SPECIALS.has(ch)) specialSet.add(ch);
  }

  return {
    original: rawText,
    nfc,
    normalizedSearchKey,
    riskScore,
    flags,
    specialCharsFound: Array.from(specialSet),
  };
}

export function exportVectorSql(vectors: VerbSlotVector[]): string {
  const esc = (s: string | null) =>
    s === null ? 'NULL' : `'${s.replace(/'/g, "''")}'`;

  const lines = [
    '-- Exported from Dinjii Zhuh K’yaa Workbench (compatible with schema_slots.sql + schema_slots_v1_1.sql)',
    'PRAGMA foreign_keys = ON;',
    '',
  ];

  for (const v of vectors) {
    const ev = evaluateVector(v);
    lines.push(
      `INSERT INTO verb_slot_vectors (parent_vector_id, surface_gwichin, english_gloss, s01_preverb, s02_iterative, s03_distributive, s04_incorporated, s05_direct_object, s06_deictic_subject, s07_qualifier, s08_mode_aspect, s09_subject, s10_classifier, s11_stem, math_formula, collisions_json, dialect_tag, community_tag, source_citation, audit_status, created_at_ak, root_id, stem_class, mode_aspect_tag, validation_warnings_json) VALUES (${v.parentVectorId ?? 'NULL'}, ${esc(ev.surfaceGwichin)}, ${esc(v.englishGloss)}, ${esc(v.s01Preverb)}, ${esc(v.s02Iterative)}, ${esc(v.s03Distributive)}, ${esc(v.s04Incorporated)}, ${esc(v.s05DirectObject)}, ${esc(v.s06DeicticSubject)}, ${esc(v.s07Qualifier)}, ${esc(v.s08ModeAspect)}, ${esc(v.s09Subject)}, ${esc(v.s10Classifier)}, ${esc(v.s11Stem)}, ${esc(ev.mathFormula)}, ${esc(JSON.stringify(ev.collisions))}, ${esc(v.dialectTag)}, ${esc(v.communityTag)}, ${esc(v.sourceCitation)}, ${esc(v.auditStatus)}, ${esc(v.createdAtAk)}, ${esc(v.rootId)}, ${esc(v.stemClass)}, ${esc(v.modeAspectTag)}, ${esc(JSON.stringify(ev.validationWarnings))});`
    );
  }
  return lines.join('\n');
}

export function getModeOptions(): ModeAspectTag[] {
  return ['IMPF', 'PERF', 'FUT_OPT'];
}

export interface SeamCue {
  zoneLabel: string;
  surface: string;
  kind: 'disjunct' | 'conjunct' | 'fusion' | 'glottal' | 'tone' | 'stem';
  note: string;
}

export function inspectSeamBoundaries(v: VerbSlotVector): SeamCue[] {
  const ev = evaluateVector(v);
  const cues: SeamCue[] = [];

  if (ev.zones.disjunctOuter !== 'Ø') {
    const hasGlottal = /['ʼ]/.test(ev.zones.disjunctOuter);
    cues.push({
      zoneLabel: 'Disjunct prefix',
      surface: ev.zones.disjunctOuter,
      kind: hasGlottal ? 'glottal' : 'disjunct',
      note: hasGlottal
        ? 'Outer boundary (#) carries a sharp glottal stop before the conjunct zone.'
        : 'Outer setup sits left of the disjunct boundary (#).',
    });
  }

  if (ev.zones.conjunctInner !== 'Ø') {
    const triggerParts = [v.s05DirectObject, v.s07Qualifier, v.s08ModeAspect, v.s09Subject]
      .filter(Boolean)
      .join('·');
    const hasGlottal = /['ʼ]/.test(ev.zones.conjunctInner);
    const hasTone = /[àèìòù]/.test(ev.zones.conjunctInner);
    const kind =
      ev.collisions.length > 0
        ? 'fusion'
        : hasGlottal
        ? 'glottal'
        : hasTone
        ? 'tone'
        : 'conjunct';
    const note =
      ev.collisions.length > 0
        ? `Active collision at S09/S10–S11 seam (${triggerParts || ev.zones.conjunctInner}).`
        : hasGlottal
        ? 'Glottal catch inside the conjunct zone ahead of the stem.'
        : hasTone
        ? 'Low-tone mark appears inside the conjunct prefix.'
        : 'Inner person/mode prefixes feed directly into S11.';

    cues.push({
      zoneLabel: 'Conjunct engine',
      surface: ev.zones.conjunctInner,
      kind,
      note,
    });
  }

  const stemHasGlottal = /['ʼ]/.test(ev.zones.resolvedStem);
  const stemHasTone = /[àèìòù]/.test(ev.zones.resolvedStem);
  const stemChanged = ev.zones.resolvedStem !== v.s11Stem;

  cues.push({
    zoneLabel: stemChanged ? 'S11 stem (shifted)' : 'S11 stem anchor',
    surface: ev.zones.resolvedStem || '—',
    kind: stemChanged ? 'fusion' : stemHasGlottal ? 'glottal' : stemHasTone ? 'tone' : 'stem',
    note: stemChanged
      ? `Underlying stem -${v.s11Stem} resolves to -${ev.zones.resolvedStem} at the seam.`
      : stemHasGlottal
      ? 'Glottal stop anchors stem onset/coda — articulate with a clean catch.'
      : stemHasTone
      ? 'Low tone (grave accent) marks lexical contrast on this stem.'
      : 'Core event/state anchor held stable across prefix changes.',
  });

  return cues;
}

export function runGuardrailChecks(
  vectors: VerbSlotVector[],
  dictionary: LexiconSeedEntry[],
  soloPrompts: SoloPrompt[]
): GuardrailFinding[] {
  const findings: GuardrailFinding[] = [];

  for (const v of vectors) {
    const ev = evaluateVector(v);
    if (!v.sourceCitation.trim() || v.sourceCitation.toLowerCase().includes('unverified')) {
      findings.push({
        id: `vec-cite-${v.id}`,
        severity: 'warn',
        rule: 'Missing provenance',
        target: `Vector #${v.id} (${ev.surfaceGwichin})`,
        detail: 'Record lacks a verified archival source citation.',
      });
    }
    if (/^\[inverted\]/i.test(v.englishGloss) || v.englishGloss.includes('PENDING_GLOSS_SPLIT')) {
      findings.push({
        id: `vec-gloss-${v.id}`,
        severity: 'warn',
        rule: 'Auto-generated gloss',
        target: `Vector #${v.id} (${ev.surfaceGwichin})`,
        detail: 'Draft or machine-inverted English gloss must be human-reviewed before promotion.',
      });
    }
    if (v.parentVectorId !== null && v.auditStatus === 'audited') {
      findings.push({
        id: `vec-derived-${v.id}`,
        severity: 'warn',
        rule: 'Derived form promoted',
        target: `Vector #${v.id} (${ev.surfaceGwichin})`,
        detail: `Derived from #${v.parentVectorId}; confirm Elder/archival attestation matches the projection.`,
      });
    }
  }

  for (const e of dictionary) {
    if (!e.sourceDoc.trim()) {
      findings.push({
        id: `dict-cite-${e.id}`,
        severity: 'warn',
        rule: 'Uncited dictionary entry',
        target: `Dictionary #${e.id} (${e.headword})`,
        detail: 'Dictionary entry requires an explicit source document or speaker attribution.',
      });
    }
    if (e.registerTag === 'loan_contact' && !e.contactGloss) {
      findings.push({
        id: `dict-contact-${e.id}`,
        severity: 'warn',
        rule: 'Contact gloss missing',
        target: `Dictionary #${e.id} (${e.headword})`,
        detail: 'Loan/contact form should include an explicit contact_gloss label.',
      });
    }
  }

  for (const p of soloPrompts) {
    if (p.auditStatus !== 'audited') {
      findings.push({
        id: `solo-quar-${p.id}`,
        severity: 'warn',
        rule: 'Un-audited solo cue',
        target: `Solo prompt (${p.surface})`,
        detail: 'Quarantined or unverified form is present in the live Solo drill deck.',
      });
    }
    if (p.sourceTier && p.sourceTier !== 'attested_ground') {
      findings.push({
        id: `solo-tier-${p.id}`,
        severity: 'warn',
        rule: 'Non-ground source_tier in Solo',
        target: `Solo prompt (${p.surface})`,
        detail: `Cue carries source_tier='${p.sourceTier}'. Only attested_ground belongs in live Solo drills.`,
      });
    }
  }

  if (findings.length === 0) {
    findings.push({
      id: 'all-clear',
      severity: 'ok',
      rule: 'All guardrails clear',
      target: 'Workspace',
      detail: 'No uncited records, auto-generated glosses, or quarantined items in active Solo drills.',
    });
  }

  return findings;
}
