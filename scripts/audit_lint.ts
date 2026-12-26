/**
 * Read-only integrity & smoke-test lint script for Dinjii Zhuh K'yaa Workbench.
 * Usage: npx tsx scripts/audit_lint.ts
 * Never modifies source data or live drill state.
 */
import fs from 'fs';
import path from 'path';
import {
  buildSoloCuePayload,
  evaluatePromotionEligibility,
  filterSoloDeckSlice,
  groupWitnessesBySurface,
  isAttestedGroundVector,
  isClassifierAbsorbed,
  isEligibleForSolo,
  parseLocalStagingFile,
  pickGroundVector,
  PromotionProofKey,
  WitnessEntry,
} from '../src/bridge/groundBridge';
import { SEED_LEXICON_ENTRIES, SEED_VECTORS, SOLO_PROMPTS } from '../src/lib/data';
import { evaluateVector, invertVector, runGuardrailChecks } from '../src/lib/slotEngine';
import { ClassifierKey, SoloPrompt, SourceManifestItem, SourceTier, VerbSlotVector } from '../src/lib/types';

let failures = 0;

function assert(condition: boolean, label: string, detail?: string): void {
  if (condition) {
    console.log(`[PASS] ${label}`);
  } else {
    failures += 1;
    console.error(`[FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Load workbench.config.json and deterministic fixture
const configPath = path.resolve(process.cwd(), 'workbench.config.json');
assert(fs.existsSync(configPath), 'workbench.config.json manifest present');
const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

const fixturePath = path.resolve(process.cwd(), 'scripts/fixtures/audit_smoke_fixture.json');
assert(fs.existsSync(fixturePath), 'audit_smoke_fixture.json snapshot present');
const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf-8')) as {
  syntheticVectors: VerbSlotVector[];
  classifierCases: {
    name: string;
    s10Classifier: ClassifierKey;
    s11Stem: string;
    expectAbsorbed: boolean;
    expectResolvedStem: string;
  }[];
  tierGatingCases: {
    id: string;
    sourceTier: SourceTier;
    auditStatus: 'quarantined' | 'audited' | 'rejected';
    expectEligible: boolean;
  }[];
  promotionCases: {
    id: string;
    sourceTier: SourceTier;
    lintPassed: boolean;
    proof: Partial<Record<PromotionProofKey, boolean>>;
    expectEligible: boolean;
  }[];
  witnessCollisionCases: WitnessEntry[];
};

// 2. Shelf-to-drawer parity & Invert T(V) round-trip immutability
const derivedVectors = SEED_VECTORS.filter((v) => !isAttestedGroundVector(v));
const groundVectors = SEED_VECTORS.filter(isAttestedGroundVector);
assert(
  groundVectors.length > 0 && derivedVectors.length > 0,
  'Ground and derived/quarantined shelves are populated and separated',
  `ground=${groundVectors.length}, derived=${derivedVectors.length}`
);

const parent = groundVectors[1] ?? groundVectors[0];
const inverted = invertVector(parent, 999, parent.id);
assert(
  inverted.auditStatus === 'quarantined' &&
    inverted.registerTag === 'derived_projection' &&
    !isAttestedGroundVector(inverted),
  'Invert T(V) output is quarantined, stamped derived_projection, and excluded from ground shelf'
);
const restored = pickGroundVector(SEED_VECTORS, inverted.parentVectorId);
assert(
  restored !== null && restored.id === parent.id && restored.auditStatus === 'audited' && restored !== parent,
  'pickGroundVector returns an immutable copy of the attested parent vector'
);

// 3. Exhaustive classifier fusion & glottal/tone edge cases from fixture
const baseVec = SEED_VECTORS[0];
for (const tc of fixture.classifierCases) {
  const candidate: VerbSlotVector = {
    ...baseVec,
    id: 950,
    s09Subject: '',
    s10Classifier: tc.s10Classifier,
    s11Stem: tc.s11Stem,
  };
  const ev = evaluateVector(candidate);
  const absorbed = isClassifierAbsorbed(candidate);
  assert(
    absorbed === tc.expectAbsorbed && ev.zones.resolvedStem === tc.expectResolvedStem,
    `Classifier case: ${tc.name}`,
    `got absorbed=${absorbed}, stem=${ev.zones.resolvedStem}`
  );
}

// 4. Situation-only payload blackout & forbidden field check
const forbiddenKeys: string[] = config.soloPractice.forbiddenFieldsInPromptPayload;
for (const prompt of SOLO_PROMPTS) {
  const payload = buildSoloCuePayload(prompt, true);
  assert(payload.morphology === null, `Situation-only payload omits morphology for ${prompt.id}`);
  const leaked = forbiddenKeys.filter((k) => k in payload);
  assert(
    leaked.length === 0,
    `Solo cue payload excludes register/contact/source metadata for ${prompt.id}`,
    leaked.join(', ')
  );
}

// 5. Optional static snapshot round-trip parity check (if generated)
const snapshotPath = path.resolve(process.cwd(), 'data/ground/solo_session.json');
if (fs.existsSync(snapshotPath)) {
  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf-8')) as {
    schemaVersion: string;
    situationCues: { id: string; auditStatus: string; sourceTier?: string }[];
  };
  assert(
    snapshot.schemaVersion === config.schemaVersion,
    'Static solo_session.json matches workbench.config.json schemaVersion'
  );
  const cliIds = snapshot.situationCues.map((c) => c.id).sort().join(',');
  const webIds = SOLO_PROMPTS.filter((p) => isEligibleForSolo(p.sourceTier, p.auditStatus))
    .map((p) => p.id)
    .sort()
    .join(',');
  assert(
    cliIds === webIds &&
      snapshot.situationCues.every(
        (c) => c.auditStatus === 'audited' && c.sourceTier === 'attested_ground'
      ),
    'CLI snapshot cue IDs, audited statuses, and attested_ground tiers match web workbench Solo deck'
  );
}

// 6. Read-only guardrail signal-to-noise check using deterministic fixture vectors
const syntheticVectors: VerbSlotVector[] = [...SEED_VECTORS, ...fixture.syntheticVectors];
const syntheticFindings = runGuardrailChecks(syntheticVectors, SEED_LEXICON_ENTRIES, SOLO_PROMPTS);
assert(
  syntheticFindings.some((f) => f.rule === 'Missing provenance' && f.target.includes('#990')),
  'Audit lint flags fixture uncited vector (#990) without mutating live drill state'
);
assert(
  syntheticFindings.some((f) => f.rule === 'Auto-generated gloss' && f.target.includes('#991')),
  'Audit lint flags fixture auto-generated gloss (#991) without mutating live drill state'
);

// 7. Source staging manifest & tier gating check
const manifestPath = path.resolve(process.cwd(), 'data/staging/source_manifest.json');
assert(fs.existsSync(manifestPath), 'data/staging/source_manifest.json present');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
  sources: SourceManifestItem[];
};
const validTiers = new Set<SourceTier>(config.provenance.sourceTiers);
assert(
  manifest.sources.length >= 5 &&
    manifest.sources.every(
      (s) => validTiers.has(s.sourceTier) && s.defaultStatus === 'quarantined' && Boolean(s.licenseStatus)
    ),
  'All staging manifest sources carry valid source_tier, licenseStatus, and default to quarantined'
);
assert(
  isEligibleForSolo('attested_ground', 'audited') &&
    !isEligibleForSolo('archival_ocr', 'audited') &&
    !isEligibleForSolo('app_import', 'audited') &&
    !isEligibleForSolo('derived_projection', 'audited'),
  'Solo deck gate allows only attested_ground + audited records'
);

for (const tc of fixture.tierGatingCases) {
  assert(
    isEligibleForSolo(tc.sourceTier, tc.auditStatus) === tc.expectEligible,
    `Fixture tier gate: ${tc.id} (${tc.sourceTier} / ${tc.auditStatus})`
  );
}

const requiredProof = config.provenance.promotionBar.requiredProof as PromotionProofKey[];
for (const pc of fixture.promotionCases) {
  const result = evaluatePromotionEligibility(pc, requiredProof);
  assert(
    result.eligible === pc.expectEligible,
    `Promotion bar: ${pc.id} (${pc.sourceTier})`,
    result.reason
  );
}

const collisionGroups = groupWitnessesBySurface(fixture.witnessCollisionCases);
assert(
  collisionGroups.length === 1 &&
    collisionGroups[0].witnesses.length === 2 &&
    collisionGroups[0].hasDialectSplit &&
    collisionGroups[0].hasSourceSplit &&
    collisionGroups[0].hasTierSplit,
  'Witness collision grouping preserves distinct sourceDoc, dialectTag, and sourceTier entries without merging'
);

const syntheticSoloStaging: SoloPrompt[] = [
  {
    ...SOLO_PROMPTS[0],
    id: 'fx-empty-slice-ocr',
    mode: 'staging_only_slice',
    sourceTier: 'archival_ocr',
    auditStatus: 'audited',
  },
];
const emptySlice = filterSoloDeckSlice(syntheticSoloStaging, 'staging_only_slice');
assert(
  emptySlice.eligible.length === 0 && emptySlice.excludedNonGroundCount === 1,
  'Solo slice filter returns empty state with zero fallback to non-ground staging items'
);

const gsciChecksumsPath = path.resolve(process.cwd(), 'data/staging/gsci_checksums.json');
assert(fs.existsSync(gsciChecksumsPath), 'data/staging/gsci_checksums.json registry present');
const gsciReg = JSON.parse(fs.readFileSync(gsciChecksumsPath, 'utf-8')) as {
  sourceId: string;
  batches: unknown[];
};
assert(
  gsciReg.sourceId === 'gsci_online_ak' && Array.isArray(gsciReg.batches),
  'gsci_checksums.json follows checksum-only schema'
);

const nfdStagedSurface = "vizrìi'".normalize('NFD').replace("'", '\u02BC');
const stagedCsv = [
  'surface,sourceDoc,dialectTag,sourceTier,speaker_check,audio_or_citation_match,cross_source_witness',
  `${nfdStagedSurface},GSCI (synthetic),,attested_ground,true,true,false`,
].join('\n');
const gsciDefaults = gsciReg as {
  sourceId: string;
  defaultDialectTag: string;
  defaultOrthographyEra: string;
  batches: unknown[];
};
const stagedPreview = parseLocalStagingFile(
  stagedCsv,
  'synthetic_gsci.csv',
  [
    {
      id: 'solo-possessed-knife',
      surface: "vizrìi'",
      sourceDoc: 'Solo Ground Deck',
      dialectTag: 'AK_Western',
      sourceTier: 'attested_ground',
      auditStatus: 'audited',
    },
  ],
  requiredProof,
  {
    dialectTag: gsciDefaults.defaultDialectTag,
    orthographyEra: gsciDefaults.defaultOrthographyEra,
  }
);
assert(
  stagedPreview.rows.length === 1 &&
    stagedPreview.rows[0].auditStatus === 'quarantined' &&
    stagedPreview.rows[0].sourceTier === 'app_import' &&
    stagedPreview.rows[0].dialectTag === 'AK_Western' &&
    stagedPreview.rows[0].dialectWasDefaulted &&
    stagedPreview.defaultedDialectCount === 1 &&
    stagedPreview.missingProofCounts.cross_source_witness === 1 &&
    stagedPreview.collisions.length === 1,
  'Local staging parser matches NFD+glottal variant, applies batch default dialect transparently, blocks self-promotion, and flags missing cross_source_witness'
);

// 8. Seeded dataset baseline check
const baselineFindings = runGuardrailChecks(SEED_VECTORS, SEED_LEXICON_ENTRIES, SOLO_PROMPTS);
assert(
  baselineFindings.every((f) => f.severity === 'ok'),
  'Baseline seeded data passes all stewardship guardrails',
  baselineFindings.map((f) => `${f.rule}: ${f.target}`).join('; ')
);

if (failures > 0) {
  console.error(`\n[!] audit_lint failed with ${failures} error(s).`);
  process.exit(1);
}
console.log('\n[+] All workbench invariants, fixture edge cases, and parity checks passed.');
