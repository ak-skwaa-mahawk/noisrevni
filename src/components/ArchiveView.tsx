import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  FileSearch,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  evaluateVector,
  normalizeSearchKey,
  scanDiacritics,
} from '../lib/slotEngine';
import {
  LexiconSeedEntry,
  OrthographyProjection,
  VerbSlotVector,
  VerificationStatus,
} from '../lib/types';

interface ArchiveViewProps {
  vectors: VerbSlotVector[];
  lexicon: LexiconSeedEntry[];
  projections: OrthographyProjection[];
  onTransitionVector: (id: number, target: VerificationStatus, reason: string) => void;
  onAddProjection: (proj: Omit<OrthographyProjection, 'id' | 'verificationStatus' | 'createdAtAk'>) => void;
  onOpenInLab: (vec: VerbSlotVector) => void;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  vectors,
  lexicon,
  projections,
  onTransitionVector,
  onAddProjection,
  onOpenInLab,
}) => {
  const [tab, setTab] = useState<'vectors' | 'lexicon' | 'scanner'>('vectors');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [projForm, setProjForm] = useState({
    orthographySystem: 'Modern_1979_Peter',
    dialectTag: 'CA_Eastern',
    communityTag: 'Old_Crow',
    projectedSurface: '',
    phoneticCadence: '',
    sourceDoc: '',
  });

  const [scanInput, setScanInput] = useState("vitr'ìiʼ , ts1eh  daat'i");
  const scanResult = useMemo(() => scanDiacritics(scanInput), [scanInput]);

  const normalizedQuery = normalizeSearchKey(query).toLowerCase();

  const filteredVectors = useMemo(() => {
    return vectors.filter((v) => {
      if (statusFilter !== 'all' && v.auditStatus !== statusFilter) return false;
      if (!normalizedQuery) return true;
      const ev = evaluateVector(v);
      const haystack = normalizeSearchKey(
        `${ev.surfaceGwichin} ${v.englishGloss} ${v.s11Stem} ${v.sourceCitation} ${v.dialectTag} ${v.communityTag} ${v.stemClass ?? ''}`
      ).toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [vectors, statusFilter, normalizedQuery]);

  const filteredLexicon = useMemo(() => {
    return lexicon.filter((item) => {
      if (statusFilter !== 'all' && item.verificationStatus !== statusFilter) return false;
      if (!normalizedQuery) return true;
      const haystack = normalizeSearchKey(
        `${item.headword} ${item.englishGloss} ${item.category} ${item.sourceDoc} ${item.notes}`
      ).toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [lexicon, statusFilter, normalizedQuery]);

  const counts = useMemo(() => {
    return {
      all: vectors.length,
      audited: vectors.filter((v) => v.auditStatus === 'audited').length,
      quarantined: vectors.filter((v) => v.auditStatus === 'quarantined').length,
      rejected: vectors.filter((v) => v.auditStatus === 'rejected').length,
    };
  }, [vectors]);

  const submitProjection = (e: React.FormEvent, canonicalVectorId: number) => {
    e.preventDefault();
    if (!projForm.projectedSurface.trim() || !projForm.sourceDoc.trim()) return;
    onAddProjection({
      canonicalVectorId,
      dialectTag: projForm.dialectTag.trim() || 'AK_Western',
      communityTag: projForm.communityTag.trim() || 'Circle_99733',
      orthographySystem: projForm.orthographySystem.trim() || 'Modern_1979_Peter',
      projectedSurface: projForm.projectedSurface.trim(),
      phoneticCadence: projForm.phoneticCadence.trim() || null,
      sourceDoc: projForm.sourceDoc.trim(),
      pageNum: null,
    });
    setProjForm((prev) => ({
      ...prev,
      projectedSurface: '',
      phoneticCadence: '',
      sourceDoc: '',
    }));
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-line pb-5">
        <div className="flex items-center gap-1 p-1 bg-surface-muted border border-line rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setTab('vectors')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'vectors' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Verb Vectors ({vectors.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('lexicon')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'lexicon' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Lexicon Notes ({lexicon.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('scanner')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'scanner' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            OCR Diacritic Scanner
          </button>
        </div>

        {tab !== 'scanner' && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search headword, gloss, stem, or source..."
                className="w-full sm:w-72 pl-9 pr-3 py-1.5 text-sm bg-surface border border-line rounded-md text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-spruce/25 focus:border-spruce"
              />
            </div>

            {tab === 'vectors' && (
              <div className="flex items-center gap-1 p-1 bg-surface border border-line rounded-md">
                {(['all', 'audited', 'quarantined', 'rejected'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-2.5 py-1 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                      statusFilter === status
                        ? 'bg-spruce text-white'
                        : 'text-ink-secondary hover:bg-surface-muted'
                    }`}
                  >
                    {status} ({counts[status]})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Vectors View */}
      {tab === 'vectors' && (
        <div className="bg-surface border border-line rounded-lg overflow-hidden">
          {filteredVectors.length === 0 ? (
            <div className="p-12 text-center">
              <p className="font-serif text-lg text-ink">No matching verb vectors</p>
              <p className="mt-1 text-sm text-ink-muted">
                Clear your search or switch the verification status filter.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {filteredVectors.map((vec) => {
                const ev = evaluateVector(vec);
                const isExpanded = expandedId === vec.id;
                const vecProjections = projections.filter((p) => p.canonicalVectorId === vec.id);

                return (
                  <article key={vec.id} className="p-5 md:p-6 transition-colors hover:bg-canvas/40">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
                          <span className="font-mono">#{vec.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>{vec.dialectTag}</span>
                          <span aria-hidden="true">·</span>
                          <span>{vec.communityTag}</span>
                          {vec.stemClass && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{vec.stemClass}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-medium capitalize ${
                              vec.auditStatus === 'audited'
                                ? 'text-spruce'
                                : vec.auditStatus === 'rejected'
                                ? 'text-rust'
                                : 'text-ochre'
                            }`}
                          >
                            {vec.auditStatus}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-baseline gap-3">
                          <h3 className="font-serif text-2xl font-medium text-ink">
                            {ev.surfaceGwichin}
                          </h3>
                          <span className="text-sm text-ink-secondary">{vec.englishGloss}</span>
                        </div>

                        <p className="font-mono text-xs text-ink-muted break-all">
                          {ev.mathFormula}
                        </p>

                        <p className="text-xs text-ink-muted">
                          Provenance: {vec.sourceCitation}
                          {vec.parentVectorId !== null ? ` · Parent vector #${vec.parentVectorId}` : ''}
                        </p>

                        {ev.collisions.length > 0 && (
                          <p className="text-xs font-mono text-ochre pt-1">
                            {ev.collisions[0]}
                          </p>
                        )}
                      </div>

                      {/* Actions & State Machine Controls */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenInLab(vec)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-ink bg-canvas border border-line rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Open in Lab
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>

                        {vec.auditStatus === 'quarantined' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onTransitionVector(
                                  vec.id,
                                  'audited',
                                  'Verified against cited source via human audit.'
                                )
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Promote to Audited
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onTransitionVector(
                                  vec.id,
                                  'rejected',
                                  'Flagged during human review; held out of canonical set.'
                                )
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rust bg-rust-soft border border-rust/25 rounded-md hover:bg-rust hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </>
                        )}

                        {vec.auditStatus === 'audited' && (
                          <button
                            type="button"
                            onClick={() =>
                              onTransitionVector(
                                vec.id,
                                'quarantined',
                                'Returned to quarantine for Elder / speaker re-verification.'
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-ochre bg-ochre-soft border border-ochre/25 rounded-md hover:bg-ochre hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Re-Quarantine
                          </button>
                        )}

                        {vec.auditStatus === 'rejected' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onTransitionVector(
                                  vec.id,
                                  'quarantined',
                                  'Returned from rejected to quarantined for fresh review.'
                                )
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-ink bg-canvas border border-line rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Return to Quarantine
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onTransitionVector(
                                  vec.id,
                                  'audited',
                                  'Attempted direct jump from rejected to audited.'
                                )
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rust bg-surface border border-rust/30 rounded-md hover:bg-rust-soft transition-colors whitespace-nowrap cursor-pointer"
                              title="Demonstrates ConstitutionGate blocking direct rejected → audited jumps"
                            >
                              Test Audit Gate
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : vec.id)}
                          className="px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {isExpanded ? 'Hide Projections' : `Projections (${vecProjections.length})`}
                        </button>
                      </div>
                    </div>

                    {/* Orthography Projections Drawer */}
                    {isExpanded && (
                      <div className="mt-5 pt-5 border-t border-line space-y-4">
                        <div className="text-xs font-medium text-ink-secondary">
                          Dialect &amp; Historical Orthography Projections (mapped as data, not code)
                        </div>

                        {vecProjections.length > 0 ? (
                          <div className="divide-y divide-line border border-line rounded-md bg-canvas">
                            {vecProjections.map((p) => (
                              <div
                                key={p.id}
                                className="px-4 py-3 flex flex-wrap items-baseline justify-between gap-2 text-xs"
                              >
                                <div className="flex flex-wrap items-baseline gap-2">
                                  <span className="font-serif text-base text-ink font-medium">
                                    {p.projectedSurface}
                                  </span>
                                  <span className="text-ink-muted">· {p.orthographySystem}</span>
                                  <span className="text-ink-muted">· {p.dialectTag} / {p.communityTag}</span>
                                  {p.phoneticCadence && (
                                    <span className="font-mono text-ink-secondary">({p.phoneticCadence})</span>
                                  )}
                                </div>
                                <span className="text-ink-muted">
                                  {p.sourceDoc} · <strong className="capitalize">{p.verificationStatus}</strong>
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-ink-muted">
                            No alternate orthography projections attached yet.
                          </p>
                        )}

                        <form
                          onSubmit={(e) => submitProjection(e, vec.id)}
                          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1"
                        >
                          <input
                            type="text"
                            value={projForm.projectedSurface}
                            onChange={(e) => setProjForm({ ...projForm, projectedSurface: e.target.value })}
                            placeholder="Projected surface"
                            required
                            className="px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                          />
                          <input
                            type="text"
                            value={projForm.orthographySystem}
                            onChange={(e) => setProjForm({ ...projForm, orthographySystem: e.target.value })}
                            placeholder="System (e.g. McDonald_1898)"
                            className="px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                          />
                          <input
                            type="text"
                            value={projForm.dialectTag}
                            onChange={(e) => setProjForm({ ...projForm, dialectTag: e.target.value })}
                            placeholder="Dialect tag"
                            className="px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                          />
                          <input
                            type="text"
                            value={projForm.sourceDoc}
                            onChange={(e) => setProjForm({ ...projForm, sourceDoc: e.target.value })}
                            placeholder="Source document (required)"
                            required
                            className="px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                          />
                          <button
                            type="submit"
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add Quarantined
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Lexicon Notes View */}
      {tab === 'lexicon' && (
        <div className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-canvas text-xs font-medium text-ink-secondary">
                  <th className="py-3 px-5">Headword</th>
                  <th className="py-3 px-5">English Gloss</th>
                  <th className="py-3 px-5">Category &amp; Dialect</th>
                  <th className="py-3 px-5">Source</th>
                  <th className="py-3 px-5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filteredLexicon.map((entry) => (
                  <tr key={entry.id} className="hover:bg-canvas/50 transition-colors">
                    <td className="py-3.5 px-5 font-serif text-base font-medium text-ink whitespace-nowrap">
                      {entry.headword}
                    </td>
                    <td className="py-3.5 px-5 text-ink-secondary">{entry.englishGloss}</td>
                    <td className="py-3.5 px-5 text-xs text-ink-muted whitespace-nowrap">
                      {entry.category} · {entry.dialectTag}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-ink-muted">
                      {entry.sourceDoc} ({entry.pageRef})
                    </td>
                    <td className="py-3.5 px-5 text-xs text-ink-secondary max-w-xs">{entry.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* OCR Diacritic Scanner View */}
      {tab === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 bg-surface border border-line rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 text-ink">
              <FileSearch className="w-4 h-4 text-spruce" />
              <h3 className="font-serif text-lg font-medium">OCR &amp; Diacritic Risk Scanner</h3>
            </div>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Ports the exact corruption heuristics from <span className="font-mono text-xs">ingest_audit.py</span>.
              Paste any line scanned from an archival dictionary PDF to inspect NFC normalization,
              apostrophe folding to <span className="font-mono text-xs">U+02BC (ʼ)</span>, and barred-ł or
              ogonek hook corruption risks before ingestion.
            </p>
            <textarea
              rows={5}
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:ring-2 focus:ring-spruce/25 focus:border-spruce"
              placeholder="Paste OCR text line here..."
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setScanInput("vitr'ìiʼ , ts1eh  daat'i")}
                className="px-2.5 py-1 text-xs bg-canvas border border-line rounded text-ink-secondary hover:text-ink cursor-pointer"
              >
                Sample Corrupted OCR
              </button>
              <button
                type="button"
                onClick={() => setScanInput("shintłʼeiinʼąįį — you handed an axe to me")}
                className="px-2.5 py-1 text-xs bg-canvas border border-line rounded text-ink-secondary hover:text-ink cursor-pointer"
              >
                Sample Clean NFC
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-surface border border-line rounded-lg p-6 space-y-5">
            <div className="flex items-baseline justify-between border-b border-line pb-4">
              <h4 className="font-serif text-lg font-medium text-ink">Audit Triage Result</h4>
              <span
                className={`font-mono text-sm font-semibold tabular-nums ${
                  scanResult.riskScore > 0 ? 'text-ochre' : 'text-spruce'
                }`}
              >
                Risk Score: {scanResult.riskScore}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="text-ink-muted mb-1">Normalized Search Key (NFC + U+02BC apostrophe)</div>
                <div className="font-mono bg-canvas border border-line rounded px-3 py-2 text-ink break-all">
                  {scanResult.normalizedSearchKey || '—'}
                </div>
              </div>

              <div>
                <div className="text-ink-muted mb-1">Gwich’in Special Characters Detected</div>
                <div className="font-mono text-sm text-ink">
                  {scanResult.specialCharsFound.length > 0
                    ? scanResult.specialCharsFound.join('  ')
                    : 'None'}
                </div>
              </div>

              <div className="pt-2">
                <div className="text-ink-muted mb-2">Triggered Corruption Flags</div>
                {scanResult.flags.length === 0 ? (
                  <p className="text-spruce font-medium">
                    Clean line — no OCR substitution artifacts detected.
                  </p>
                ) : (
                  <div className="divide-y divide-line border border-line rounded-md">
                    {scanResult.flags.map((f) => (
                      <div key={f.label} className="p-3 bg-ochre-soft/50">
                        <div className="flex items-center justify-between font-mono text-xs">
                          <span className="inline-flex items-center gap-1.5 text-ochre font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {f.label}
                          </span>
                          <span className="text-ink-muted tabular-nums">+{f.weight} risk</span>
                        </div>
                        <p className="mt-1 text-ink-secondary leading-snug">{f.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
