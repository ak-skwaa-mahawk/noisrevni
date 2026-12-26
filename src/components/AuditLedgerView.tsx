import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Download, RotateCcw, Upload } from 'lucide-react';
import gsciChecksums from '../../data/staging/gsci_checksums.json';
import sourceManifest from '../../data/staging/source_manifest.json';
import workbenchConfig from '../../workbench.config.json';
import {
  groupWitnessesBySurface,
  parseLocalStagingFile,
  PromotionProofKey,
  StagedBatchPreview,
  WitnessEntry,
} from '../bridge/groundBridge';
import { CARE_PRINCIPLES, FIELD_NOTES_IMAGE, SOLO_PROMPTS, STEWARDSHIP_SOURCES } from '../lib/data';
import { LATTICE_VERSION, exportVectorSql, runGuardrailChecks } from '../lib/slotEngine';
import { AuditLogEntry, LexiconSeedEntry, SourceManifestItem, VerbSlotVector } from '../lib/types';

interface AuditLedgerViewProps {
  auditLog: AuditLogEntry[];
  vectors: VerbSlotVector[];
  dictionary: LexiconSeedEntry[];
  onResetWorkspace: () => void;
}

export const AuditLedgerView: React.FC<AuditLedgerViewProps> = ({
  auditLog,
  vectors,
  dictionary,
  onResetWorkspace,
}) => {
  const [copied, setCopied] = useState(false);
  const [stagedPreview, setStagedPreview] = useState<StagedBatchPreview | null>(null);
  const [stagedSha256, setStagedSha256] = useState<string | null>(null);
  const [stagedError, setStagedError] = useState<string | null>(null);

  const guardrailFindings = useMemo(
    () => runGuardrailChecks(vectors, dictionary, SOLO_PROMPTS),
    [vectors, dictionary]
  );

  const existingWitnesses = useMemo<WitnessEntry[]>(() => {
    const dictWitnesses: WitnessEntry[] = dictionary.map((entry) => ({
      id: entry.id,
      surface: entry.headword,
      sourceDoc: entry.sourceDoc,
      pageRef: entry.pageRef,
      dialectTag: entry.dialectTag,
      sourceTier:
        entry.sourceTier ??
        (entry.registerTag === 'derived_projection'
          ? 'derived_projection'
          : entry.verificationStatus === 'audited'
          ? 'attested_ground'
          : 'app_import'),
      auditStatus: entry.verificationStatus,
    }));
    const soloWitnesses: WitnessEntry[] = SOLO_PROMPTS.flatMap((p) =>
      p.surface.split('/').map((part, idx) => ({
        id: `solo-${p.id}-${idx}`,
        surface: part.trim(),
        sourceDoc: 'Solo Ground Deck',
        dialectTag: 'AK_Western',
        sourceTier: p.sourceTier ?? 'attested_ground',
        auditStatus: p.auditStatus,
      }))
    );
    return [...dictWitnesses, ...soloWitnesses];
  }, [dictionary]);

  const witnessCollisions = useMemo(
    () => groupWitnessesBySurface(existingWitnesses.filter((w) => !String(w.id).startsWith('solo-'))),
    [existingWitnesses]
  );

  const handleStageLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStagedError(null);
    try {
      const buffer = await file.arrayBuffer();
      const digestBuf = await crypto.subtle.digest('SHA-256', buffer);
      const hex = Array.from(new Uint8Array(digestBuf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      const text = new TextDecoder('utf-8').decode(buffer);
      const requiredProof = workbenchConfig.provenance.promotionBar.requiredProof as PromotionProofKey[];
      const preview = parseLocalStagingFile(text, file.name, existingWitnesses, requiredProof, {
        dialectTag: gsciChecksums.defaultDialectTag,
        orthographyEra: gsciChecksums.defaultOrthographyEra,
      });
      setStagedSha256(hex);
      setStagedPreview(preview);
    } catch {
      setStagedPreview(null);
      setStagedSha256(null);
      setStagedError('Could not parse file. Use a UTF-8 .csv or .json staging export.');
    }
  };

  const handleCopySql = async () => {
    const sql = exportVectorSql(vectors);
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSql = () => {
    const sql = exportVectorSql(vectors);
    const blob = new Blob([sql], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gwichin_vectors_export.sql';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-10">
      {/* Read-Only Guardrail Check */}
      <section className="bg-surface border border-line rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <h3 className="font-serif text-xl font-medium text-ink">
            Read-Only Integrity Guardrail Check
          </h3>
          <span className="text-xs text-ink-muted">
            Flags uncited entries, auto-generated glosses, or quarantined cues in Solo drills
          </span>
        </div>

        <div className="divide-y divide-line">
          {guardrailFindings.map((f) => (
            <div key={f.id} className="py-3 flex items-start gap-3 text-xs">
              {f.severity === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-spruce shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-ochre shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <div className="font-medium text-ink">
                  {f.rule} <span className="font-mono text-ink-muted">· {f.target}</span>
                </div>
                <p className="text-ink-secondary">{f.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ledger Table */}
      <section className="space-y-4">
        <div className="border-b border-line pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl font-medium text-ink">
              Constitution Audit Ledger
            </h2>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Immutable state-transition log enforcing lattice{' '}
              <span className="font-mono text-xs">{LATTICE_VERSION}</span> and closed verification
              rules.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-surface border border-line rounded-md text-ink hover:bg-surface-muted transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied SQL' : 'Copy SQL'}
            </button>
            <button
              type="button"
              onClick={handleDownloadSql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export SQLite SQL
            </button>
            <button
              type="button"
              onClick={onResetWorkspace}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-secondary bg-canvas border border-line rounded-md hover:text-ink hover:bg-surface-muted transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Seed Data
            </button>
          </div>
        </div>

        <div className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-canvas text-xs font-medium text-ink-secondary">
                  <th className="py-3 px-5">Log #</th>
                  <th className="py-3 px-5">Target</th>
                  <th className="py-3 px-5">Transition</th>
                  <th className="py-3 px-5">Z₃ / ISST</th>
                  <th className="py-3 px-5">Actor &amp; Timestamp</th>
                  <th className="py-3 px-5">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-xs">
                {[...auditLog].reverse().map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/50 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-ink-muted tabular-nums">#{row.id}</td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-serif text-base font-medium text-ink">
                        {row.targetLabel}
                      </div>
                      <div className="font-mono text-[11px] text-ink-muted">
                        {row.targetTable} #{row.targetId}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono whitespace-nowrap">
                      <span className="text-ink-muted">{row.oldStatus ?? 'NEW'}</span>
                      <span className="mx-1.5 text-ink-muted">→</span>
                      <span
                        className={`font-semibold ${
                          row.newStatus === 'audited'
                            ? 'text-spruce'
                            : row.newStatus === 'rejected'
                            ? 'text-rust'
                            : 'text-ochre'
                        }`}
                      >
                        {row.newStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums text-ink-secondary whitespace-nowrap">
                      {row.isstIntensity !== undefined ? (
                        <>
                          <div>
                            Z₃ {row.z3Actor ?? 2}→{row.z3Target ?? 2}
                          </div>
                          <div className={row.isstGatePass ? 'text-spruce' : 'text-ochre'}>
                            S={row.isstIntensity.toFixed(4)}
                          </div>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="text-ink font-medium">{row.actor}</div>
                      <div className="font-mono text-[11px] text-ink-muted tabular-nums">
                        {row.recordedAtAk}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-ink-secondary max-w-md leading-relaxed">
                      {row.reason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Cultural Stewardship & CARE Principles */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-t border-line pt-10">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div>
            <h3 className="font-serif text-2xl font-medium text-ink">
              Cultural Stewardship &amp; Indigenous Data Sovereignty
            </h3>
            <p className="mt-2 text-sm text-ink-secondary leading-relaxed max-w-2xl">
              Language is living heritage, not training scrap. While the deterministic morphological
              software is open-source, all lexical entries, paradigms, phonetic transcriptions, and
              Elder recordings remain the collective cultural and intellectual heritage of the
              Gwich’in Nation and their respective archival repositories.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {CARE_PRINCIPLES.map((item) => (
              <div key={item.letter} className="bg-surface border border-line rounded-md p-5">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-serif text-2xl font-semibold text-spruce">
                    {item.letter}
                  </span>
                  <h4 className="font-medium text-sm text-ink">{item.name}</h4>
                </div>
                <p className="mt-2 text-xs text-ink-secondary leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-lg border border-line bg-surface-muted flex-1 min-h-[240px]">
            <img
              src={FIELD_NOTES_IMAGE}
              alt="Archival index cards tied with linen twine beside a cedar pencil and fountain pen"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-xs font-serif italic text-ink-muted">
            Primary provenance is preserved before any form leaves quarantine; Elder and family
            corrections supersede automated or dictionary-derived records immediately.
          </p>
        </div>
      </section>

      {/* External Source Staging & Access Boundaries */}
      <section className="bg-surface border border-line rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <h3 className="font-serif text-xl font-medium text-ink">
            External Source Staging &amp; Access Boundaries
          </h3>
          <span className="text-xs text-ink-muted">
            Candidate pools remain quarantined until human audit · bulk archives stay local
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-line text-ink-muted font-medium">
                <th className="py-2.5 pr-4">Source</th>
                <th className="py-2.5 pr-4">Source Tier</th>
                <th className="py-2.5 pr-4">Dialect Region &amp; Era</th>
                <th className="py-2.5 pr-4">License / Access</th>
                <th className="py-2.5">Ingestion Rule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(sourceManifest.sources as SourceManifestItem[]).map((item) => (
                <tr key={item.id} className="align-top">
                  <td className="py-3 pr-4 font-medium text-ink whitespace-nowrap">
                    {item.sourceDoc}
                  </td>
                  <td className="py-3 pr-4 font-mono text-ochre whitespace-nowrap">
                    {item.sourceTier}
                  </td>
                  <td className="py-3 pr-4 text-ink-secondary">
                    <div>{item.dialectRegion}</div>
                    <div className="text-ink-muted mt-0.5">{item.orthographyEra}</div>
                  </td>
                  <td className="py-3 pr-4 text-ink-secondary">{item.licenseStatus}</td>
                  <td className="py-3 text-ink-muted max-w-xs leading-relaxed">
                    {item.ingestionRule}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Promotion Bar Summary */}
        <div className="pt-4 border-t border-line grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="space-y-2">
            <h4 className="font-medium text-ink">Promotion Bar to attested_ground</h4>
            <p className="text-ink-secondary leading-relaxed">
              Passing structural lint alone never qualifies an <span className="font-mono">archival_ocr</span> or{' '}
              <span className="font-mono">app_import</span> row for Solo Practice. Promotion requires all three proofs:
            </p>
            <div className="flex flex-wrap gap-3 font-mono text-[11px] text-spruce pt-0.5">
              {workbenchConfig.provenance.promotionBar.requiredProof.map((proofKey) => (
                <span key={proofKey}>{proofKey}</span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium text-ink">
              Multi-Source Witness Collisions ({witnessCollisions.length})
            </h4>
            {witnessCollisions.length === 0 ? (
              <p className="text-ink-secondary leading-relaxed">
                No duplicate surface collisions in the active dictionary deck. Incoming staging rows keep{' '}
                <span className="font-mono">sourceDoc</span>, <span className="font-mono">dialectTag</span>, and{' '}
                <span className="font-mono">sourceTier</span> attached separately rather than merging early.
              </p>
            ) : (
              <ul className="space-y-2">
                {witnessCollisions.map((group) => (
                  <li key={group.normalizedKey} className="bg-canvas border border-line rounded p-2.5 space-y-1">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-semibold text-ink">{group.normalizedKey}</span>
                      <span className="text-ochre">{group.witnesses.length} unmerged witnesses</span>
                    </div>
                    {group.witnesses.map((w) => (
                      <div key={String(w.id)} className="text-[11px] text-ink-secondary flex flex-wrap gap-x-2">
                        <span className="font-mono text-ink-muted">#{w.id}</span>
                        <span>{w.sourceDoc}</span>
                        <span className="font-mono">{w.dialectTag}</span>
                        <span className="font-mono text-ochre">{w.sourceTier}</span>
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Local-First GSCI Staging Dry-Run Inspector */}
        <div className="pt-4 border-t border-line space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-medium text-ink">Local GSCI Staging Dry-Run Inspector</h4>
              <p className="text-ink-muted mt-0.5">
                Files stay strictly in browser memory ({gsciChecksums.batches.length} recorded CLI checksum batch(es) in{' '}
                <span className="font-mono">gsci_checksums.json</span>). Bulk exports are never committed or auto-promoted.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {stagedPreview && (
                <button
                  type="button"
                  onClick={() => {
                    setStagedPreview(null);
                    setStagedSha256(null);
                    setStagedError(null);
                  }}
                  className="px-2.5 py-1.5 bg-canvas border border-line rounded-md text-ink-secondary hover:text-ink cursor-pointer"
                >
                  Clear preview
                </button>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium bg-surface border border-dashed border-ochre/70 rounded-md text-ink hover:bg-surface-muted transition-colors cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5 text-ochre" />
                Inspect local CSV / JSON
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleStageLocalFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {stagedError && (
            <p className="text-rust font-medium">{stagedError}</p>
          )}

          {stagedPreview && stagedSha256 && (
            <div className="bg-canvas border border-dashed border-ochre/70 rounded-md p-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-medium text-ink">
                  {stagedPreview.fileName}{' '}
                  <span className="font-mono text-ink-muted font-normal">
                    · {stagedPreview.rows.length} row(s) · forced quarantined
                    {stagedPreview.defaultedDialectCount > 0
                      ? ` · ${stagedPreview.defaultedDialectCount} defaulted to ${gsciChecksums.defaultDialectTag}`
                      : ''}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-ink-muted">
                  SHA-256: {stagedSha256.slice(0, 16)}…
                </span>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-mono text-ink-secondary">
                <span>
                  missing speaker_check:{' '}
                  <strong className="text-ochre">{stagedPreview.missingProofCounts.speaker_check}</strong>
                </span>
                <span>
                  missing audio_or_citation_match:{' '}
                  <strong className="text-ochre">{stagedPreview.missingProofCounts.audio_or_citation_match}</strong>
                </span>
                <span>
                  missing cross_source_witness:{' '}
                  <strong className="text-ochre">{stagedPreview.missingProofCounts.cross_source_witness}</strong>
                </span>
                <span>
                  ground/dict collisions:{' '}
                  <strong className="text-spruce">{stagedPreview.collisions.length}</strong>
                </span>
              </div>

              {stagedPreview.collisions.length > 0 && (
                <ul className="space-y-1.5 pt-2 border-t border-line">
                  {stagedPreview.collisions.map((group) => (
                    <li key={group.normalizedKey} className="text-[11px] space-y-0.5">
                      <span className="font-mono font-semibold text-ink">{group.normalizedKey}</span>
                      <div className="flex flex-wrap gap-x-3 text-ink-secondary">
                        {group.witnesses.map((w) => (
                          <span key={String(w.id)} className="font-mono">
                            {w.sourceDoc} ({w.dialectTag} · {w.sourceTier})
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Primary Archival Sources */}
      <section className="bg-surface border border-line rounded-lg p-6">
        <h3 className="font-serif text-xl font-medium text-ink mb-4">
          Primary Archival &amp; Community Sources
        </h3>
        <div className="divide-y divide-line border-t border-b border-line">
          {STEWARDSHIP_SOURCES.map((src) => (
            <div
              key={src.title}
              className="py-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 items-baseline text-sm"
            >
              <div className="md:col-span-4 font-medium text-ink">{src.title}</div>
              <div className="md:col-span-4 text-ink-secondary font-serif italic">{src.work}</div>
              <div className="md:col-span-4 text-xs text-ink-muted">{src.institution}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
