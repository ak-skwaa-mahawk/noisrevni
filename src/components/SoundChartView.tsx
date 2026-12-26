import React, { useMemo, useState } from 'react';
import {
  GSCI_CONSONANTS,
  GSCI_NASAL_VOWELS,
  GSCI_VOWELS,
  GSCI_VOWEL_COMBINATIONS,
  LOW_TONE_MINIMAL_PAIRS,
  POSSESSED_TONE_EXAMPLES,
} from '../lib/data';

const CONSONANT_GROUPS = [
  { key: 'all', label: 'All Consonants' },
  { key: 'stop_ejective', label: 'Stops & Ejectives' },
  { key: 'affricate', label: 'Affricates' },
  { key: 'fricative', label: 'Fricatives' },
  { key: 'nasal_liquid_glide', label: 'Nasals, Liquids & Glides' },
] as const;

export const SoundChartView: React.FC = () => {
  const [group, setGroup] = useState<(typeof CONSONANT_GROUPS)[number]['key']>('all');

  const filteredConsonants = useMemo(() => {
    if (group === 'all') return GSCI_CONSONANTS;
    return GSCI_CONSONANTS.filter((c) => c.group === group);
  }, [group]);

  return (
    <div className="space-y-10">
      {/* Intro & attribution */}
      <div className="border-b border-line pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl font-medium text-ink">
            GSCI Sound Chart Reference
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary max-w-2xl">
            Pronunciation guide extracted from the Gwich’in Topical Dictionary (Gwich’in Social
            and Cultural Institute, 6th Edition, March 2009, pp. 14–17).
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-surface-muted border border-line rounded-lg w-fit">
          {CONSONANT_GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setGroup(g.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                group === g.key
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Consonants */}
      <section>
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="font-serif text-xl font-medium text-ink">Consonants</h3>
          <span className="text-xs text-ink-muted tabular-nums">
            Showing {filteredConsonants.length} of {GSCI_CONSONANTS.length} entries
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredConsonants.map((c) => (
            <div
              key={c.symbol}
              className="bg-surface border border-line rounded-md p-4 flex items-baseline gap-4"
            >
              <span className="font-serif text-2xl font-semibold text-spruce min-w-[2.75rem] shrink-0">
                {c.symbol}
              </span>
              <span className="text-xs text-ink-secondary leading-relaxed">{c.description}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Vowels & Nasalized Vowels */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-surface border border-line rounded-lg p-6">
          <h3 className="font-serif text-xl font-medium text-ink mb-4">
            Short &amp; Long Vowels
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 divide-y divide-line border-t border-b border-line">
            {GSCI_VOWELS.map((v) => (
              <div key={v.symbol} className="py-3 flex items-baseline justify-between gap-4">
                <div className="flex items-baseline gap-3">
                  <span className="font-serif text-xl font-semibold text-indigo-yukon w-8">
                    {v.symbol}
                  </span>
                  <span className="text-xs text-ink-secondary">{v.description}</span>
                </div>
                <span className="text-[11px] font-mono text-ink-muted shrink-0">{v.length}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface border border-line rounded-lg p-6 space-y-5">
          <div>
            <h3 className="font-serif text-xl font-medium text-ink">Nasalized Vowels</h3>
            <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
              The hook (ogonek) placed beneath a vowel marks a nasal or “n” resonance.
            </p>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {GSCI_NASAL_VOWELS.map((nv) => (
              <div
                key={nv}
                className="py-3 bg-canvas border border-line rounded-md text-center font-serif text-2xl font-medium text-ink"
              >
                {nv}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Vowel Combinations */}
      <section className="bg-surface border border-line rounded-lg p-6">
        <h3 className="font-serif text-xl font-medium text-ink mb-4">Vowel Combinations</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-ink-muted">
                <th className="pb-3 pr-6">Combination</th>
                <th className="pb-3 pr-6">Example</th>
                <th className="pb-3 pr-6">Gloss</th>
                <th className="pb-3">Pronunciation Guide</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {GSCI_VOWEL_COMBINATIONS.map((row) => (
                <tr key={row.combo}>
                  <td className="py-3 pr-6 font-mono font-medium text-indigo-yukon">{row.combo}</td>
                  <td className="py-3 pr-6 font-serif text-lg text-ink">{row.example}</td>
                  <td className="py-3 pr-6 text-ink-secondary">{row.gloss}</td>
                  <td className="py-3 text-xs text-ink-muted">{row.guide}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Minimal Pairs & Possessed Low Tone */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-surface border border-line rounded-lg p-6">
          <h3 className="font-serif text-xl font-medium text-ink">Low-Tone Minimal Pairs</h3>
          <p className="mt-1 text-xs text-ink-secondary mb-4">
            A grave accent marks low tone and distinguishes lexical meaning.
          </p>
          <div className="divide-y divide-line border-t border-b border-line">
            {LOW_TONE_MINIMAL_PAIRS.map((pair) => (
              <div
                key={pair.neutral}
                className="py-3 grid grid-cols-2 gap-4 items-baseline text-sm"
              >
                <div>
                  <span className="font-serif text-lg font-medium text-ink">{pair.neutral}</span>
                  <span className="ml-2 text-xs text-ink-muted">— {pair.neutralGloss}</span>
                </div>
                <div>
                  <span className="font-serif text-lg font-medium text-spruce">{pair.low}</span>
                  <span className="ml-2 text-xs text-ink-muted">— {pair.lowGloss}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-surface border border-line rounded-lg p-6">
          <h3 className="font-serif text-xl font-medium text-ink">
            Possessed Forms &amp; Tone Shift
          </h3>
          <p className="mt-1 text-xs text-ink-secondary mb-4">
            Low tone shifts onto the syllable after the second set of consonants in possessed nouns.
          </p>
          <div className="divide-y divide-line border-t border-b border-line">
            {POSSESSED_TONE_EXAMPLES.map((ex) => (
              <div
                key={ex.base}
                className="py-3 grid grid-cols-2 gap-4 items-baseline text-sm"
              >
                <div>
                  <span className="font-serif text-lg font-medium text-ink">{ex.base}</span>
                  <span className="ml-2 text-xs text-ink-muted">— {ex.baseGloss}</span>
                </div>
                <div>
                  <span className="font-serif text-lg font-medium text-indigo-yukon">
                    {ex.possessed}
                  </span>
                  <span className="ml-2 text-xs text-ink-muted">— {ex.possessedGloss}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
