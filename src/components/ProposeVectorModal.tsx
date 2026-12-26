import React, { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { STEM_ALLOMORPHS, evaluateVector, getModeOptions } from '../lib/slotEngine';
import { ClassifierKey, ModeAspectTag, VerbSlotVector } from '../lib/types';

interface ProposeVectorModalProps {
  open: boolean;
  onClose: () => void;
  onPropose: (vec: Omit<VerbSlotVector, 'id' | 'auditStatus' | 'createdAtAk'>) => void;
}

export const ProposeVectorModal: React.FC<ProposeVectorModalProps> = ({
  open,
  onClose,
  onPropose,
}) => {
  const [s04Incorporated, setS04Incorporated] = useState("shintł'e");
  const [s05DirectObject, setS05DirectObject] = useState('');
  const [s07Qualifier, setS07Qualifier] = useState('');
  const [s08ModeAspect, setS08ModeAspect] = useState('i');
  const [s09Subject, setS09Subject] = useState('in');
  const [s10Classifier, setS10Classifier] = useState<ClassifierKey>('');
  const [s11Stem, setS11Stem] = useState('kąįį');
  const [rootId, setRootId] = useState('HANDLE_OPEN_CONTAINER');
  const [modeAspectTag, setModeAspectTag] = useState<ModeAspectTag>('PERF');
  const [englishGloss, setEnglishGloss] = useState(
    'you handed [an open container / cup] to me'
  );
  const [dialectTag, setDialectTag] = useState('AK_Western');
  const [communityTag, setCommunityTag] = useState('Circle_99733');
  const [sourceCitation, setSourceCitation] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const previewVec: VerbSlotVector = {
    id: 0,
    parentVectorId: null,
    s01Preverb: '',
    s02Iterative: '',
    s03Distributive: '',
    s04Incorporated,
    s05DirectObject,
    s06DeicticSubject: '',
    s07Qualifier,
    s08ModeAspect,
    s09Subject,
    s10Classifier,
    s11Stem,
    rootId: rootId || null,
    stemClass: rootId ? STEM_ALLOMORPHS[rootId]?.stemClass ?? null : null,
    modeAspectTag,
    englishGloss,
    dialectTag,
    communityTag,
    sourceCitation: sourceCitation || 'Unverified / Needs Audit',
    registerTag: 'derived_projection',
    auditStatus: 'quarantined',
    createdAtAk: '',
  };

  const preview = evaluateVector(previewVec);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceCitation.trim()) {
      setError('Constitution violation: source_citation provenance is mandatory.');
      return;
    }
    if (!dialectTag.trim()) {
      setError('Constitution violation: dialect_tag coordinate is required.');
      return;
    }
    if (!s11Stem.trim()) {
      setError('Constitution violation: S11 core verb stem cannot be empty.');
      return;
    }
    setError(null);
    onPropose({
      parentVectorId: null,
      s01Preverb: '',
      s02Iterative: '',
      s03Distributive: '',
      s04Incorporated: s04Incorporated.trim(),
      s05DirectObject: s05DirectObject.trim(),
      s06DeicticSubject: '',
      s07Qualifier: s07Qualifier.trim(),
      s08ModeAspect: s08ModeAspect.trim(),
      s09Subject: s09Subject.trim(),
      s10Classifier,
      s11Stem: s11Stem.trim(),
      rootId: rootId || null,
      stemClass: rootId ? STEM_ALLOMORPHS[rootId]?.stemClass ?? null : null,
      modeAspectTag,
      englishGloss: englishGloss.trim(),
      dialectTag: dialectTag.trim(),
      communityTag: communityTag.trim() || 'Circle_99733',
      sourceCitation: sourceCitation.trim(),
      registerTag: 'derived_projection',
    });
    setSourceCitation('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="propose-modal-title"
    >
      <div className="bg-surface border border-line rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 id="propose-modal-title" className="font-serif text-2xl font-medium text-ink">
              Propose Vector via Constitution Gate
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Every submitted record enters as <strong>quarantined</strong> and requires archival
              provenance before human audit.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-ink-muted hover:text-ink rounded-md hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Live Preview */}
          <div className="bg-canvas border border-line rounded-md p-4">
            <div className="text-[11px] font-mono text-ink-muted mb-1">
              Synthesized Surface Preview
            </div>
            <div className="font-serif text-3xl font-medium text-ink">
              {preview.surfaceGwichin || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-ink-secondary break-all">
              {preview.mathFormula}
            </div>
            {preview.validationWarnings.length > 0 && (
              <p className="mt-2 text-xs text-rust font-mono">
                {preview.validationWarnings[0]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                S04 Incorporated
              </label>
              <input
                type="text"
                value={s04Incorporated}
                onChange={(e) => setS04Incorporated(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                S05 Direct Object
              </label>
              <input
                type="text"
                value={s05DirectObject}
                onChange={(e) => setS05DirectObject(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                S07 Qualifier
              </label>
              <input
                type="text"
                value={s07Qualifier}
                onChange={(e) => setS07Qualifier(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                S08 Mode
              </label>
              <input
                type="text"
                value={s08ModeAspect}
                onChange={(e) => setS08ModeAspect(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                S09 Subject
              </label>
              <input
                type="text"
                value={s09Subject}
                onChange={(e) => setS09Subject(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                S10 Classifier
              </label>
              <select
                value={s10Classifier}
                onChange={(e) => setS10Classifier(e.target.value as ClassifierKey)}
                className="w-full px-2.5 py-1.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              >
                <option value="">Ø</option>
                <option value="ł">ł-</option>
                <option value="l">l-</option>
                <option value="d">d-</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                S11 Core Verb Stem *
              </label>
              <input
                type="text"
                value={s11Stem}
                onChange={(e) => setS11Stem(e.target.value)}
                required
                className="w-full px-2.5 py-1.5 text-sm font-serif bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Root Paradigm
              </label>
              <select
                value={rootId}
                onChange={(e) => {
                  const key = e.target.value;
                  setRootId(key);
                  if (key && STEM_ALLOMORPHS[key]) {
                    setS11Stem(STEM_ALLOMORPHS[key][modeAspectTag]);
                  }
                }}
                className="w-full px-2.5 py-1.5 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              >
                <option value="">Custom / Unclassified</option>
                {Object.entries(STEM_ALLOMORPHS).map(([k, spec]) => (
                  <option key={k} value={k}>
                    {k} ({spec.stemClass})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Mode / Aspect Tag
              </label>
              <select
                value={modeAspectTag}
                onChange={(e) => setModeAspectTag(e.target.value as ModeAspectTag)}
                className="w-full px-2.5 py-1.5 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              >
                {getModeOptions().map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
              English Gloss *
            </label>
            <input
              type="text"
              value={englishGloss}
              onChange={(e) => setEnglishGloss(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Dialect Tag *
              </label>
              <input
                type="text"
                value={dialectTag}
                onChange={(e) => setDialectTag(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Community Anchor
              </label>
              <input
                type="text"
                value={communityTag}
                onChange={(e) => setCommunityTag(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
              Archival Source Citation (Required) *
            </label>
            <input
              type="text"
              value={sourceCitation}
              onChange={(e) => setSourceCitation(e.target.value)}
              placeholder="e.g., GSCI Alaskan Gwich'in Living Dictionary"
              className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-md text-ink focus:outline-none focus:border-spruce"
            />
          </div>

          {error && (
            <p className="text-xs text-rust bg-rust-soft border border-rust/25 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="pt-3 border-t border-line flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-spruce rounded-md hover:bg-spruce-hover transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Submit to Quarantine
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
