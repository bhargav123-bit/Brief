import type { BriefDraft, ChatMessage, ChatThread } from '../types/brief';
import { compareBriefRequests } from './changeAnalysis';

export function buildBriefSummaryLine(brief: BriefDraft): string {
  return `${brief.confirmed.length} confirmed · ${brief.unclear.length} unclear · ${brief.missing.length} missing`;
}

export function createChatThreadFromBrief(brief: BriefDraft): ChatThread {
  const now = brief.createdAt || new Date().toISOString();
  const clientMsg: ChatMessage = {
    id: `msg-${Date.now()}-1`,
    role: 'client',
    text: brief.originalRequest,
    timestamp: now,
  };
  const briefMsg: ChatMessage = {
    id: `msg-${Date.now()}-2`,
    role: 'briefready',
    text: `Drafted "${brief.title}" (${buildBriefSummaryLine(brief)}).`,
    summary: buildBriefSummaryLine(brief),
    timestamp: now,
  };

  return {
    id: `chat-${brief.id}`,
    title: brief.title,
    briefId: brief.id,
    messages: [clientMsg, briefMsg],
    createdAt: now,
    updatedAt: now,
    ownerId: brief.ownerId,
  };
}

export function appendFollowUpToThread(params: {
  thread: ChatThread;
  followUpText: string;
  updatedBrief: BriefDraft;
}): { thread: ChatThread; combinedRequestText: string } {
  const trimmed = params.followUpText.trim();
  if (!trimmed) {
    throw new Error('Follow-up message cannot be empty.');
  }

  const now = new Date().toISOString();
  const priorClientText = params.thread.messages
    .filter((m) => m.role === 'client')
    .map((m) => m.text)
    .join('\n\n');
  const combinedRequestText = priorClientText ? `${priorClientText}\n\n${trimmed}` : trimmed;

  let deltaNote = `Updated "${params.updatedBrief.title}" (${buildBriefSummaryLine(params.updatedBrief)}).`;
  if (priorClientText) {
    try {
      const comparison = compareBriefRequests(priorClientText, combinedRequestText);
      deltaNote = `${comparison.summary} Current brief: ${buildBriefSummaryLine(params.updatedBrief)}.`;
    } catch {
      // Fallback to basic summary
    }
  }

  const clientMsg: ChatMessage = {
    id: `msg-${Date.now()}-c`,
    role: 'client',
    text: trimmed,
    timestamp: now,
  };

  const assistantMsg: ChatMessage = {
    id: `msg-${Date.now()}-b`,
    role: 'briefready',
    text: deltaNote,
    summary: buildBriefSummaryLine(params.updatedBrief),
    timestamp: now,
  };

  return {
    combinedRequestText,
    thread: {
      ...params.thread,
      title: params.updatedBrief.title,
      briefId: params.updatedBrief.id,
      messages: [...params.thread.messages, clientMsg, assistantMsg].slice(-40),
      updatedAt: now,
    },
  };
}

export function filterChatThreads(threads: ChatThread[], searchQuery: string): ChatThread[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return threads;
  return threads.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.messages.some((m) => m.text.toLowerCase().includes(q)),
  );
}
