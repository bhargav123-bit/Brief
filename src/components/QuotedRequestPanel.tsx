import type { ConfirmedItem, UnclearPhrase } from '../types/brief';

interface QuotedRequestPanelProps {
  originalRequest: string;
  confirmed: ConfirmedItem[];
  unclear: UnclearPhrase[];
}

interface HighlightSegment {
  text: string;
  kind: 'plain' | 'confirmed' | 'unclear';
}

function buildHighlightedSegments(
  source: string,
  confirmed: ConfirmedItem[],
  unclear: UnclearPhrase[],
): HighlightSegment[] {
  const markers: Array<{ start: number; end: number; kind: 'confirmed' | 'unclear' }> = [];
  const lowerSource = source.toLowerCase();

  for (const item of unclear) {
    const target = item.phrase.trim().toLowerCase();
    if (!target) continue;
    const idx = lowerSource.indexOf(target);
    if (idx !== -1) {
      markers.push({ start: idx, end: idx + target.length, kind: 'unclear' });
    }
  }

  for (const item of confirmed) {
    const raw = item.quote.trim();
    if (!raw || raw.startsWith('...') || raw.endsWith('...') || raw.length > 36) continue;
    const idx = lowerSource.indexOf(raw.toLowerCase());
    if (idx !== -1) {
      markers.push({ start: idx, end: idx + raw.length, kind: 'confirmed' });
    }
  }

  if (markers.length === 0) {
    return [{ text: source, kind: 'plain' }];
  }

  // Sort by start offset, preferring unclear spans first if overlapping
  markers.sort((a, b) => a.start - b.start || (a.kind === 'unclear' ? -1 : 1));

  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const m of markers) {
    if (m.start < cursor) continue;
    if (m.start > cursor) {
      segments.push({ text: source.slice(cursor, m.start), kind: 'plain' });
    }
    segments.push({ text: source.slice(m.start, m.end), kind: m.kind });
    cursor = m.end;
  }

  if (cursor < source.length) {
    segments.push({ text: source.slice(cursor), kind: 'plain' });
  }

  return segments;
}

export function QuotedRequestPanel({ originalRequest, confirmed, unclear }: QuotedRequestPanelProps) {
  const segments = buildHighlightedSegments(originalRequest, confirmed, unclear);

  return (
    <section aria-labelledby="quoted-request-heading" className="border-b border-zinc-800/80 pb-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
        <h3 id="quoted-request-heading" className="text-sm font-semibold text-zinc-100">
          Quoted Original Request
        </h3>
        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
          <span>
            <span className="inline-block mr-1.5 text-emerald-400 font-medium">Green highlight:</span>
            confirmed quote
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <span className="inline-block mr-1.5 text-amber-300 font-medium">Amber underline:</span>
            unclear wording
          </span>
        </div>
      </div>

      <blockquote className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 font-mono text-sm leading-relaxed text-zinc-200 whitespace-pre-wrap">
        &ldquo;
        {segments.map((seg, i) => {
          if (seg.kind === 'unclear') {
            return (
              <mark
                key={i}
                className="rounded-xs bg-amber-500/20 px-1 py-0.5 text-amber-200 underline decoration-amber-400 decoration-2 underline-offset-4"
              >
                {seg.text}
              </mark>
            );
          }
          if (seg.kind === 'confirmed') {
            return (
              <mark key={i} className="rounded-xs bg-emerald-500/20 px-1 py-0.5 text-emerald-200">
                {seg.text}
              </mark>
            );
          }
          return <span key={i}>{seg.text}</span>;
        })}
        &rdquo;
      </blockquote>
    </section>
  );
}
