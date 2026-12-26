import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Download, RotateCcw } from 'lucide-react';
import { CARE_PRINCIPLES, FIELD_NOTES_IMAGE, SOLO_PROMPTS, STEWARDSHIP_SOURCES } from '../lib/data';
import { LATTICE_VERSION, exportVectorSql, runGuardrailChecks } from '../lib/slotEngine';
import { AuditLogEntry, LexiconSeedEntry, VerbSlotVector } from '../lib/types';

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

  const guardrailFindings = useMemo(
    () => runGuardrailChecks(vectors, dictionary, SOLO_PROMPTS),
    [vectors, dictionary]
  );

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
