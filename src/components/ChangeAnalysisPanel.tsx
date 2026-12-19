import { useState } from 'react';
import { ArrowRight, CheckCircle2, GitCompare, RotateCcw, Sparkles, X } from 'lucide-react';
import type { ChangeComparisonResult } from '../types/brief';
import {
  compareBriefRequests,
  SAMPLE_CHANGE_ORIGINAL,
  SAMPLE_CHANGE_UPDATED,
} from '../utils/changeAnalysis';

interface ChangeAnalysisPanelProps {
  initialOriginal?: string;
  onUseUpdatedRequest: (updatedText: string) => void;
  onClose: () => void;
}

export function ChangeAnalysisPanel({
  initialOriginal,
  onUseUpdatedRequest,
  onClose,
}: ChangeAnalysisPanelProps) {
  const [originalText, setOriginalText] = useState(initialOriginal || SAMPLE_CHANGE_ORIGINAL);
  const [updatedText, setUpdatedText] = useState(
    initialOriginal ? '' : SAMPLE_CHANGE_UPDATED,
  );
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ChangeComparisonResult | null>(() => {
    if (!initialOriginal) {
      return compareBriefRequests(SAMPLE_CHANGE_ORIGINAL, SAMPLE_CHANGE_UPDATED);
    }
    return null;
  });

  function handleRunCompare(e: React.FormEvent) {
    e.preventDefault();
    try {
      const comparison = compareBriefRequests(originalText, updatedText);
      setResult(comparison);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to compare requests.');
    }
  }

  function handleLoadSampleRevision() {
    setOriginalText(SAMPLE_CHANGE_ORIGINAL);
    setUpdatedText(SAMPLE_CHANGE_UPDATED);
    setError(null);
    setResult(compareBriefRequests(SAMPLE_CHANGE_ORIGINAL, SAMPLE_CHANGE_UPDATED));
  }

  return (
    <section
      aria-labelledby="change-analysis-heading"
      data-testid="change-analysis-panel"
      className="mb-8 rounded-xl border border-zinc-800 bg-[#111315] p-4 sm:p-6 space-y-5 overflow-hidden"
    >
      <div className="flex flex-col gap-3 border-b border-zinc-800/80 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 id="change-analysis-heading" className="font-display text-lg font-semibold text-zinc-100">
              Sample Review &amp; Change Analysis
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-zinc-400">
            Compare an original client message with a revised reply to highlight added facts, resolved ambiguities, and remaining gaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadSampleRevision}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#0B0D0F] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Load Sample Revision</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close change analysis panel"
            className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:border-zinc-600 hover:text-zinc-100 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <form onSubmit={handleRunCompare} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 space-y-1.5">
            <label htmlFor="compare-original" className="block text-xs font-medium text-zinc-300">
              Original Request
            </label>
            <textarea
              id="compare-original"
              rows={4}
              value={originalText}
              onChange={(e) => setOriginalText(e.target.value)}
              placeholder="Paste initial client message..."
              className="w-full resize-y rounded-lg border border-zinc-800 bg-[#0B0D0F] p-3 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="min-w-0 space-y-1.5">
            <label htmlFor="compare-updated" className="block text-xs font-medium text-zinc-300">
              Updated / Revised Request
            </label>
            <textarea
              id="compare-updated"
              rows={4}
              value={updatedText}
              onChange={(e) => setUpdatedText(e.target.value)}
              placeholder="Paste client's updated follow-up or revised scope..."
              className="w-full resize-y rounded-lg border border-zinc-800 bg-[#0B0D0F] p-3 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Compare Revisions</span>
          </button>

          {result && (
            <button
              type="button"
              onClick={() => onUseUpdatedRequest(result.updatedText)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
            >
              <span>Generate Brief from Updated Request</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </form>

      {result && (
        <div className="space-y-5 border-t border-zinc-800/80 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium text-emerald-300 tabular-nums">{result.summary}</p>
            <div className="flex items-center gap-4 text-[11px] text-zinc-400">
              <span className="text-emerald-300">Green: Added wording</span>
              <span className="text-rose-300">Strikethrough: Removed wording</span>
            </div>
          </div>

          {/* Word-Level Highlighted Diff */}
          <div className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 mb-2">
              Word-Level Text Diff
            </p>
            <p className="font-mono text-xs leading-relaxed break-words">
              {result.diffTokens.map((tok, idx) => {
                if (tok.status === 'added') {
                  return (
                    <ins
                      key={`${idx}-a`}
                      className="mr-1 inline-block rounded bg-emerald-500/20 px-1 py-0.5 text-emerald-200 no-underline"
                    >
                      {tok.text}
                    </ins>
                  );
                }
                if (tok.status === 'removed') {
                  return (
                    <del
                      key={`${idx}-r`}
                      className="mr-1 inline-block rounded bg-rose-500/20 px-1 py-0.5 text-rose-300 line-through"
                    >
                      {tok.text}
                    </del>
                  );
                }
                return (
                  <span key={`${idx}-u`} className="mr-1 text-zinc-300">
                    {tok.text}
                  </span>
                );
              })}
            </p>
          </div>

          {/* Structural Delta Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Added & Removed Confirmed Requirements */}
            <div className="min-w-0 rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 space-y-3">
              <h3 className="text-xs font-semibold text-zinc-100">
                Requirement Changes ({result.addedConfirmed.length} added · {result.removedConfirmed.length} removed)
              </h3>
              {result.addedConfirmed.length === 0 && result.removedConfirmed.length === 0 ? (
                <p className="text-xs text-zinc-400">No change in confirmed requirements.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {result.addedConfirmed.map((item) => (
                    <li key={`add-${item.id}`} className="text-emerald-300">
                      <span className="font-semibold">+ {item.category}:</span> {item.statement}
                    </li>
                  ))}
                  {result.removedConfirmed.map((item) => (
                    <li key={`rem-${item.id}`} className="text-rose-300">
                      <span className="font-semibold">- {item.category}:</span> {item.statement}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Resolved Missing Decisions & Remaining Gaps */}
            <div className="min-w-0 rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 space-y-3">
              <h3 className="text-xs font-semibold text-zinc-100">
                Decision Gap Changes ({result.resolvedMissing.length} resolved · {result.remainingMissing.length} remaining)
              </h3>
              <ul className="space-y-2 text-xs">
                {result.resolvedMissing.map((item) => (
                  <li key={`res-${item.id}`} className="flex items-start gap-1.5 text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>Resolved:</strong> {item.area}
                    </span>
                  </li>
                ))}
                {result.resolvedUnclear.map((item) => (
                  <li key={`res-u-${item.id}`} className="flex items-start gap-1.5 text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>Clarified phrase:</strong> &ldquo;{item.phrase}&rdquo;
                    </span>
                  </li>
                ))}
                {result.remainingMissing.map((item) => (
                  <li key={`rem-m-${item.id}`} className="text-amber-300">
                    <span className="font-semibold">Still missing ({item.priority}):</span> {item.area}
                  </li>
                ))}
                {result.newUnclear.map((item) => (
                  <li key={`new-u-${item.id}`} className="text-amber-300">
                    <span className="font-semibold">New unclear phrase:</span> &ldquo;{item.phrase}&rdquo;
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
