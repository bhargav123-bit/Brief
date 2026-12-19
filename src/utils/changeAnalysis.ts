import type { ChangeComparisonResult, DiffToken } from '../types/brief';
import { analyzeRequestLocally } from './briefAnalyzer';

export const SAMPLE_CHANGE_ORIGINAL = 'Build a modern website quickly';
export const SAMPLE_CHANGE_UPDATED =
  'Build a 4-page website (Home, Services, Pricing, Contact) with a contact form and Stripe checkout link. Our team will supply copy by November 1, launching November 14, 2026.';

function tokenizeWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

export function computeWordDiff(originalText: string, updatedText: string): DiffToken[] {
  const a = tokenizeWords(originalText);
  const b = tokenizeWords(updatedText);
  const m = a.length;
  const n = b.length;

  // DP LCS table for clean word-level diff
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    const row = dp[i]!;
    const nextRow = dp[i + 1]!;
    for (let j = n - 1; j >= 0; j--) {
      if (a[i]?.toLowerCase() === b[j]?.toLowerCase()) {
        row[j] = 1 + (nextRow[j + 1] ?? 0);
      } else {
        row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
      }
    }
  }

  const tokens: DiffToken[] = [];
  let i = 0;
  let j = 0;

  while (i < m && j < n) {
    const wordA = a[i]!;
    const wordB = b[j]!;
    if (wordA.toLowerCase() === wordB.toLowerCase()) {
      tokens.push({ text: wordB, status: 'unchanged' });
      i++;
      j++;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      tokens.push({ text: wordA, status: 'removed' });
      i++;
    } else {
      tokens.push({ text: wordB, status: 'added' });
      j++;
    }
  }

  while (i < m) {
    tokens.push({ text: a[i]!, status: 'removed' });
    i++;
  }
  while (j < n) {
    tokens.push({ text: b[j]!, status: 'added' });
    j++;
  }

  return tokens;
}

export function compareBriefRequests(originalText: string, updatedText: string): ChangeComparisonResult {
  const origTrimmed = originalText.trim();
  const updTrimmed = updatedText.trim();

  if (!origTrimmed || !updTrimmed) {
    throw new Error('Both original and updated requests are required to run change analysis.');
  }

  const origBrief = analyzeRequestLocally(origTrimmed);
  const updBrief = analyzeRequestLocally(updTrimmed);

  const origConfirmedSet = new Set(origBrief.confirmed.map((c) => c.statement.toLowerCase()));
  const updConfirmedSet = new Set(updBrief.confirmed.map((c) => c.statement.toLowerCase()));

  const addedConfirmed = updBrief.confirmed.filter((c) => !origConfirmedSet.has(c.statement.toLowerCase()));
  const removedConfirmed = origBrief.confirmed.filter((c) => !updConfirmedSet.has(c.statement.toLowerCase()));

  const origUnclearSet = new Set(origBrief.unclear.map((u) => u.phrase.toLowerCase()));
  const updUnclearSet = new Set(updBrief.unclear.map((u) => u.phrase.toLowerCase()));

  const newUnclear = updBrief.unclear.filter((u) => !origUnclearSet.has(u.phrase.toLowerCase()));
  const resolvedUnclear = origBrief.unclear.filter((u) => !updUnclearSet.has(u.phrase.toLowerCase()));

  const origMissingSet = new Set(origBrief.missing.map((m) => m.area));
  const updMissingSet = new Set(updBrief.missing.map((m) => m.area));

  const resolvedMissing = origBrief.missing.filter((m) => !updMissingSet.has(m.area));
  const remainingMissing = updBrief.missing.filter((m) => origMissingSet.has(m.area) || updMissingSet.has(m.area));

  const summary = `${addedConfirmed.length} requirement${addedConfirmed.length === 1 ? '' : 's'} added, ${resolvedMissing.length} missing decision${resolvedMissing.length === 1 ? '' : 's'} resolved, ${remainingMissing.length} remaining gap${remainingMissing.length === 1 ? '' : 's'}.`;

  return {
    originalText: origTrimmed,
    updatedText: updTrimmed,
    diffTokens: computeWordDiff(origTrimmed, updTrimmed),
    addedConfirmed,
    removedConfirmed,
    newUnclear,
    resolvedUnclear,
    resolvedMissing,
    remainingMissing,
    summary,
  };
}
