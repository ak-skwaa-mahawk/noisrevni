import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { REGISTER_LABELS, normalizeSearchKey } from '../lib/slotEngine';
import { LexiconSeedEntry, VerificationStatus } from '../lib/types';

interface DictionaryViewProps {
  entries: LexiconSeedEntry[];
  onAddEntry: (entry: Omit<LexiconSeedEntry, 'id' | 'verificationStatus'>) => void;
  onTransitionEntry: (id: number, target: VerificationStatus, reason: string) => void;
  onOpenVectorInLab: (vectorId: number) => void;
}

const SPECIAL_CHARS = ['ą', 'ę', 'į', 'ǫ', 'ų', 'ł', 'ʼ', 'à', 'è', 'ì', 'ò', 'ù'];

type SearchScope = 'all' | 'gwichin' | 'english';
type SortMode = 'alpha' | 'category' | 'audited';

function getIndexLetter(headword: string): string {
  const first = headword.trim().charAt(0).toLowerCase();
  if (!first) return '#';
  const stripped = first
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (stripped === 'ł') return 'Ł';
  return stripped.toUpperCase();
}

export const DictionaryView: React.FC<DictionaryViewProps> = ({
  entries,
  onAddEntry,
  onTransitionEntry,
  onOpenVectorInLab,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [dialectFilter, setDialectFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | VerificationStatus>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('alpha');
  const [selectedId, setSelectedId] = useState<number>(entries[0]?.id ?? 1);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newEntry, setNewEntry] = useState({
    headword: '',
    englishGloss: '',
    category: 'Everyday & home',
    pos: 'Noun',
    dialectTag: 'AK_Western',
    communityTag: 'Circle_99733',
    sourceDoc: '',
    pageRef: '',
    stemHint: '',
    notes: '',
  });
  const [formError, setFormError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => set.add(e.category));
    return ['ALL', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [entries]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => set.add(getIndexLetter(e.headword)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = normalizeSearchKey(query).toLowerCase();
    const list = entries.filter((e) => {
      if (selectedLetter !== 'ALL' && getIndexLetter(e.headword) !== selectedLetter) {
        return false;
      }
      if (categoryFilter !== 'ALL' && e.category !== categoryFilter) {
        return false;
      }
      if (dialectFilter !== 'ALL' && e.dialectTag !== dialectFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && e.verificationStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;

      const normHead = normalizeSearchKey(e.headword).toLowerCase();
      const normGloss = e.englishGloss.toLowerCase();
      const normExtra = normalizeSearchKey(
        `${e.category} ${e.stemHint ?? ''} ${e.notes} ${e.sourceDoc}`
      ).toLowerCase();

      if (scope === 'gwichin') return normHead.includes(q) || (e.stemHint ?? '').toLowerCase().includes(q);
      if (scope === 'english') return normGloss.includes(q);
      return normHead.includes(q) || normGloss.includes(q) || normExtra.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'category') {
        const cmp = a.category.localeCompare(b.category);
        if (cmp !== 0) return cmp;
      } else if (sortMode === 'audited') {
        const rank = (s: VerificationStatus) => (s === 'audited' ? 0 : s === 'quarantined' ? 1 : 2);
        const cmp = rank(a.verificationStatus) - rank(b.verificationStatus);
        if (cmp !== 0) return cmp;
      }
      return normalizeSearchKey(a.headword).localeCompare(normalizeSearchKey(b.headword), 'en', {
        sensitivity: 'base',
      });
    });
  }, [entries, query, scope, selectedLetter, categoryFilter, dialectFilter, statusFilter, sortMode]);

  const selectedEntry = useMemo(() => {
    const found = filteredEntries.find((e) => e.id === selectedId);
    return found ?? filteredEntries[0] ?? null;
  }, [filteredEntries, selectedId]);

  const relatedEntries = useMemo(() => {
    if (!selectedEntry) return [];
    return entries
      .filter((e) => {
        if (e.id === selectedEntry.id) return false;
        if (
          selectedEntry.relatedHeadword &&
          normalizeSearchKey(e.headword).toLowerCase() ===
            normalizeSearchKey(selectedEntry.relatedHeadword).toLowerCase()
        ) {
          return true;
        }
        if (
          e.relatedHeadword &&
          normalizeSearchKey(e.relatedHeadword).toLowerCase() ===
            normalizeSearchKey(selectedEntry.headword).toLowerCase()
        ) {
          return true;
        }
        return false;
      })
      .concat(
        entries
          .filter(
            (e) =>
              e.id !== selectedEntry.id &&
              e.category === selectedEntry.category &&
              e.headword !== selectedEntry.relatedHeadword &&
              e.relatedHeadword !== selectedEntry.headword
          )
          .slice(0, 4)
      )
      .slice(0, 5);
  }, [entries, selectedEntry]);

  const auditedCount = useMemo(
    () => entries.filter((e) => e.verificationStatus === 'audited').length,
    [entries]
  );

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedLetter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    dialectFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const clearFilters = () => {
    setQuery('');
    setScope('all');
    setSelectedLetter('ALL');
    setCategoryFilter('ALL');
    setDialectFilter('ALL');
    setStatusFilter('ALL');
  };

  const handleCopyHeadword = async (entry: LexiconSeedEntry) => {
    try {
      await navigator.clipboard.writeText(entry.headword);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const handleExportCsv = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = [
      'id',
      'headword',
      'english_gloss',
      'category',
      'pos',
      'dialect_tag',
      'source_doc',
      'page_ref',
      'verification_status',
      'notes',
    ].join(',');
    const rows = filteredEntries.map((e) =>
      [
        e.id,
        esc(e.headword),
        esc(e.englishGloss),
        esc(e.category),
        esc(e.pos ?? ''),
        esc(e.dialectTag),
        esc(e.sourceDoc),
        esc(e.pageRef),
        esc(e.verificationStatus),
        esc(e.notes),
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gwichin_dictionary_export.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntry.headword.trim() || !newEntry.englishGloss.trim()) {
      setFormError('Both Gwich’in headword and English translation are required.');
      return;
    }
    if (!newEntry.sourceDoc.trim()) {
      setFormError('Provenance is mandatory: enter a source document or Elder citation.');
      return;
    }
    setFormError(null);
    onAddEntry({
      headword: newEntry.headword.trim(),
      englishGloss: newEntry.englishGloss.trim(),
      category: newEntry.category,
      pos: newEntry.pos.trim() || undefined,
      dialectTag: newEntry.dialectTag.trim() || 'AK_Western',
      communityTag: newEntry.communityTag.trim() || undefined,
      sourceDoc: newEntry.sourceDoc.trim(),
      pageRef: newEntry.pageRef.trim() || 'Contributed',
      stemHint: newEntry.stemHint.trim() || undefined,
      notes: newEntry.notes.trim() || 'Entered via Dictionary Browse; awaiting human audit.',
    });
    setNewEntry({
      headword: '',
      englishGloss: '',
      category: 'Everyday & home',
      pos: 'Noun',
      dialectTag: 'AK_Western',
      communityTag: 'Circle_99733',
      sourceDoc: '',
      pageRef: '',
      stemHint: '',
      notes: '',
    });
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <section className="border-b border-line pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-2xl">
          <p className="text-xs text-ink-muted tabular-nums">
            {entries.length} entries · {auditedCount} audited · {entries.length - auditedCount} quarantined for review
          </p>
          <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-medium text-ink text-balance">
            Gwich’in–English Dictionary
          </h1>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            Browse attested words, verbs, minimal pairs, and possessed forms with NFC and
            glottal-stop normalization. Each record preserves dialect coordinates and source
            attribution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink bg-surface border border-line rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Entry
          </button>
        </div>
      </section>

      {/* Collapsible Add Dictionary Entry Form */}
      {showAddForm && (
        <section className="bg-surface border border-line rounded-lg p-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-line">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">
                Add Dictionary Entry (Enters Quarantine)
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                All new entries require source attribution and stay quarantined until verified.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Close add entry form"
              className="p-1 text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleAddSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Gwich’in Headword *
                </label>
                <input
                  type="text"
                  value={newEntry.headword}
                  onChange={(e) => setNewEntry({ ...newEntry, headword: e.target.value })}
                  placeholder="e.g., shìh"
                  className="w-full px-3 py-2 text-sm font-serif bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  English Translation *
                </label>
                <input
                  type="text"
                  value={newEntry.englishGloss}
                  onChange={(e) => setNewEntry({ ...newEntry, englishGloss: e.target.value })}
                  placeholder="e.g., food"
                  className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Category
                </label>
                <select
                  value={newEntry.category}
                  onChange={(e) => setNewEntry({ ...newEntry, category: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                >
                  {categories
                    .filter((c) => c !== 'ALL')
                    .map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Dialect Tag
                </label>
                <select
                  value={newEntry.dialectTag}
                  onChange={(e) => setNewEntry({ ...newEntry, dialectTag: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                >
                  <option value="AK_Western">AK_Western</option>
                  <option value="CA_Eastern">CA_Eastern</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Source Document / Citation *
                </label>
                <input
                  type="text"
                  value={newEntry.sourceDoc}
                  onChange={(e) => setNewEntry({ ...newEntry, sourceDoc: e.target.value })}
                  placeholder="e.g., Katherine Peter (1979)"
                  className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Page / Reference
                </label>
                <input
                  type="text"
                  value={newEntry.pageRef}
                  onChange={(e) => setNewEntry({ ...newEntry, pageRef: e.target.value })}
                  placeholder="e.g., p. 42"
                  className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Part of Speech
                </label>
                <input
                  type="text"
                  value={newEntry.pos}
                  onChange={(e) => setNewEntry({ ...newEntry, pos: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Stem Hint (optional)
                </label>
                <input
                  type="text"
                  value={newEntry.stemHint}
                  onChange={(e) => setNewEntry({ ...newEntry, stemHint: e.target.value })}
                  placeholder="e.g., -dhan"
                  className="w-full px-3 py-2 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Usage or Tone Note
                </label>
                <input
                  type="text"
                  value={newEntry.notes}
                  onChange={(e) => setNewEntry({ ...newEntry, notes: e.target.value })}
                  placeholder="Optional linguistic context"
                  className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs text-rust bg-rust-soft border border-rust/25 rounded-md px-3 py-2">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover cursor-pointer"
              >
                Save to Dictionary (Quarantined)
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Filter Panel */}
      <section className="bg-surface border border-line rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                scope === 'gwichin'
                  ? 'Search Gwich’in headword or stem...'
                  : scope === 'english'
                  ? 'Search English translation...'
                  : 'Search Gwich’in word, English gloss, stem, or source...'
              }
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-canvas border border-line rounded-md text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-spruce/25 focus:border-spruce"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-canvas border border-line rounded-md shrink-0">
            {(
              [
                { key: 'all', label: 'All Fields' },
                { key: 'gwichin', label: 'Gwich’in → EN' },
                { key: 'english', label: 'EN → Gwich’in' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setScope(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  scope === opt.key
                    ? 'bg-surface text-ink shadow-xs border border-line'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Special Character Quick-Insert Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-ink-muted mr-1.5">Insert character:</span>
          {SPECIAL_CHARS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setQuery((prev) => `${prev}${ch}`)}
              className="w-7 h-7 text-sm font-serif bg-canvas border border-line rounded hover:bg-spruce hover:text-white hover:border-spruce transition-colors cursor-pointer"
              title={`Insert ${ch}`}
            >
              {ch}
            </button>
          ))}
        </div>

        {/* Facets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-line">
          <div>
            <label htmlFor="dict-category" className="block text-[11px] font-medium text-ink-muted mb-1">
              Category
            </label>
            <select
              id="dict-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dict-dialect" className="block text-[11px] font-medium text-ink-muted mb-1">
              Dialect
            </label>
            <select
              id="dict-dialect"
              value={dialectFilter}
              onChange={(e) => setDialectFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
            >
              <option value="ALL">All Dialects</option>
              <option value="AK_Western">AK_Western (Alaska)</option>
              <option value="CA_Eastern">CA_Eastern (Yukon / NWT)</option>
            </select>
          </div>

          <div>
            <label htmlFor="dict-status" className="block text-[11px] font-medium text-ink-muted mb-1">
              Audit Status
            </label>
            <select
              id="dict-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | VerificationStatus)}
              className="w-full px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
            >
              <option value="ALL">All Statuses</option>
              <option value="audited">Audited</option>
              <option value="quarantined">Quarantined</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div>
            <label htmlFor="dict-sort" className="block text-[11px] font-medium text-ink-muted mb-1">
              Sort Order
            </label>
            <select
              id="dict-sort"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="w-full px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
            >
              <option value="alpha">Alphabetical (A–Z)</option>
              <option value="category">By Category</option>
              <option value="audited">Audited First</option>
            </select>
          </div>
        </div>

        {/* Alphabetical Quick-Jump Rail */}
        <div className="flex flex-wrap items-center gap-1 pt-3 border-t border-line">
          <button
            type="button"
            onClick={() => setSelectedLetter('ALL')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
              selectedLetter === 'ALL'
                ? 'bg-spruce text-white'
                : 'text-ink-secondary hover:bg-surface-muted'
            }`}
          >
            All
          </button>
          {availableLetters.map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => setSelectedLetter(letter)}
              className={`min-w-[1.75rem] px-2 py-1 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                selectedLetter === letter
                  ? 'bg-spruce text-white'
                  : 'text-ink-secondary hover:bg-surface-muted'
              }`}
            >
              {letter}
            </button>
          ))}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-ochre hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Main Two-Column Browse & Detail Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Results List (7 cols) */}
        <div className="lg:col-span-7 bg-surface border border-line rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-line bg-canvas flex items-center justify-between text-xs text-ink-muted tabular-nums">
            <span>
              {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'} shown
            </span>
            {selectedLetter !== 'ALL' && <span>Starting with “{selectedLetter}”</span>}
          </div>

          {filteredEntries.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="font-serif text-xl text-ink">No matching dictionary entries</p>
              <p className="text-sm text-ink-muted max-w-sm mx-auto">
                Try searching with a different spelling, switching the search direction, or
                clearing your active filters.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {filteredEntries.map((entry) => {
                const isSelected = selectedEntry?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    className={`w-full text-left px-5 py-4 transition-colors cursor-pointer flex items-start justify-between gap-4 ${
                      isSelected
                        ? 'bg-spruce-soft/60'
                        : 'hover:bg-canvas/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <span
                          className={`font-serif text-xl font-medium ${
                            isSelected ? 'text-spruce' : 'text-ink'
                          }`}
                        >
                          {entry.headword}
                        </span>
                        <span className="text-sm text-ink-secondary">{entry.englishGloss}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <span>{entry.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.dialectTag}</span>
                        {entry.stemHint && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{entry.stemHint}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <span
                      className={`text-xs font-medium capitalize shrink-0 pt-1 ${
                        entry.verificationStatus === 'audited'
                          ? 'text-spruce'
                          : entry.verificationStatus === 'rejected'
                          ? 'text-rust'
                          : 'text-ochre'
                      }`}
                    >
                      {entry.verificationStatus}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Archival Index Card Detail (5 cols) */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-surface border border-line rounded-lg p-6 md:p-7 space-y-6">
          {selectedEntry ? (
            <>
              <div className="border-b border-line pb-5">
                <div className="flex items-center justify-between gap-2 text-xs text-ink-muted mb-3 tabular-nums">
                  <span>
                    Entry #{selectedEntry.id} · {selectedEntry.dialectTag}
                    {selectedEntry.communityTag ? ` / ${selectedEntry.communityTag}` : ''}
                  </span>
                  <span
                    className={`font-medium capitalize ${
                      selectedEntry.verificationStatus === 'audited'
                        ? 'text-spruce'
                        : selectedEntry.verificationStatus === 'rejected'
                        ? 'text-rust'
                        : 'text-ochre'
                    }`}
                  >
                    {selectedEntry.verificationStatus}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-serif text-4xl font-semibold text-ink break-words leading-tight">
                    {selectedEntry.headword}
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleCopyHeadword(selectedEntry)}
                    aria-label="Copy headword"
                    className="p-2 text-ink-muted hover:text-ink bg-canvas border border-line rounded-md transition-colors shrink-0 cursor-pointer"
                    title="Copy headword"
                  >
                    {copiedId === selectedEntry.id ? (
                      <Check className="w-4 h-4 text-spruce" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <p className="mt-2.5 text-lg text-ink-secondary leading-snug">
                  {selectedEntry.englishGloss}
                </p>
              </div>

              {/* Definition Metadata List */}
              <dl className="divide-y divide-line border-b border-line text-xs">
                <div className="py-2.5 grid grid-cols-3 gap-2">
                  <dt className="text-ink-muted">Category</dt>
                  <dd className="col-span-2 text-ink font-medium">{selectedEntry.category}</dd>
                </div>
                {selectedEntry.pos && (
                  <div className="py-2.5 grid grid-cols-3 gap-2">
                    <dt className="text-ink-muted">Part of speech</dt>
                    <dd className="col-span-2 text-ink">{selectedEntry.pos}</dd>
                  </div>
                )}
                {selectedEntry.stemHint && (
                  <div className="py-2.5 grid grid-cols-3 gap-2">
                    <dt className="text-ink-muted">Stem</dt>
                    <dd className="col-span-2 font-mono text-ink">{selectedEntry.stemHint}</dd>
                  </div>
                )}
                <div className="py-2.5 grid grid-cols-3 gap-2">
                  <dt className="text-ink-muted">Source</dt>
                  <dd className="col-span-2 text-ink leading-relaxed">
                    {selectedEntry.sourceDoc} ({selectedEntry.pageRef})
                  </dd>
                </div>
              </dl>

              {/* Separated Register & Contact Gloss Block */}
              <div
                className={`rounded-md border px-3.5 py-3 text-xs space-y-1 ${
                  selectedEntry.registerTag === 'loan_contact' ||
                  selectedEntry.registerTag === 'derived_projection'
                    ? 'bg-ochre-soft/60 border-dashed border-ochre/45'
                    : 'bg-canvas border-line'
                }`}
              >
                <div className="text-ink-secondary">
                  Register:{' '}
                  <strong className="font-mono text-ink">
                    {selectedEntry.registerTag ??
                      (selectedEntry.verificationStatus === 'audited'
                        ? 'archival_ground'
                        : 'community_pending')}
                  </strong>{' '}
                  <span className="text-ink-muted">
                    (
                    {
                      REGISTER_LABELS[
                        selectedEntry.registerTag ??
                          (selectedEntry.verificationStatus === 'audited'
                            ? 'archival_ground'
                            : 'community_pending')
                      ].label
                    }
                    )
                  </span>
                </div>
                {selectedEntry.contactGloss && (
                  <p className="text-ochre leading-snug">
                    Contact / loan gloss: {selectedEntry.contactGloss}
                  </p>
                )}
              </div>

              {/* Linguistic / Provenance Notes */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-medium text-ink-muted">Notes &amp; Context</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {selectedEntry.notes}
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {selectedEntry.vectorId !== undefined && (
                  <button
                    type="button"
                    onClick={() => onOpenVectorInLab(selectedEntry.vectorId!)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-yukon rounded-md hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Open in Slot Lab
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {selectedEntry.verificationStatus === 'quarantined' && (
                  <button
                    type="button"
                    onClick={() =>
                      onTransitionEntry(
                        selectedEntry.id,
                        'audited',
                        'Verified dictionary entry via human review.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Promote to Audited
                  </button>
                )}

                {selectedEntry.verificationStatus === 'audited' && (
                  <button
                    type="button"
                    onClick={() =>
                      onTransitionEntry(
                        selectedEntry.id,
                        'quarantined',
                        'Returned dictionary entry to quarantine for Elder re-check.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ochre bg-ochre-soft border border-ochre/25 rounded-md hover:bg-ochre hover:text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Re-Quarantine
                  </button>
                )}
              </div>

              {/* Related Entries */}
              {relatedEntries.length > 0 && (
                <div className="pt-5 border-t border-line space-y-3">
                  <h3 className="text-xs font-medium text-ink-muted">Related Entries</h3>
                  <div className="divide-y divide-line border border-line rounded-md bg-canvas">
                    {relatedEntries.map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => {
                          clearFilters();
                          setSelectedId(rel.id);
                        }}
                        className="w-full px-3.5 py-2.5 text-left flex items-baseline justify-between gap-3 hover:bg-surface-muted transition-colors cursor-pointer"
                      >
                        <span className="font-serif text-base font-medium text-ink">
                          {rel.headword}
                        </span>
                        <span className="text-xs text-ink-muted truncate">{rel.englishGloss}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="py-12 text-center text-sm text-ink-muted">
              Select a word from the list to inspect its translation, provenance, and notes.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
