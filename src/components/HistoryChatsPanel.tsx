import { useState } from 'react';
import {
  ArrowRight,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { ChatThread } from '../types/brief';
import { filterChatThreads } from '../utils/chatHistory';

interface HistoryChatsPanelProps {
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelectThread: (thread: ChatThread) => void;
  onDeleteThread: (thread: ChatThread) => void;
  onNewChat: () => void;
  onAppendFollowUp: (thread: ChatThread, followUpText: string) => void;
  onOpenBriefInWorkspace: (briefId: string) => void;
  onClose: () => void;
}

function formatTimeLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function HistoryChatsPanel({
  threads,
  activeThreadId,
  onSelectThread,
  onDeleteThread,
  onNewChat,
  onAppendFollowUp,
  onOpenBriefInWorkspace,
  onClose,
}: HistoryChatsPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [followUpText, setFollowUpText] = useState('');
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const filtered = filterChatThreads(threads, searchQuery);
  const selectedThread =
    filtered.find((t) => t.id === activeThreadId) ??
    threads.find((t) => t.id === activeThreadId) ??
    filtered[0] ??
    null;

  function handleSubmitFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedThread) return;
    const trimmed = followUpText.trim();
    if (!trimmed) {
      setFollowUpError('Enter a client follow-up message before sending.');
      return;
    }
    setFollowUpError(null);
    onAppendFollowUp(selectedThread, trimmed);
    setFollowUpText('');
  }

  return (
    <section
      aria-labelledby="history-chats-heading"
      data-testid="history-chats-panel"
      className="mb-8 rounded-xl border border-zinc-800 bg-[#111315] p-4 sm:p-6 space-y-5 overflow-hidden"
    >
      <div className="flex flex-col gap-3 border-b border-zinc-800/80 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 id="history-chats-heading" className="font-display text-lg font-semibold text-zinc-100">
              History Chats
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-zinc-400">
            Revisit past client message threads, search prior scope requests, and append client follow-up replies to update the brief.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onNewChat}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Chat</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history chats panel"
            className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:border-zinc-600 hover:text-zinc-100 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {threads.length === 0 ? (
        <div className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-6 text-center space-y-3">
          <p className="text-sm font-medium text-zinc-200">No chat threads recorded yet</p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Analyze a client request or load any sample below to start your first saved client chat thread.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Thread List + Search */}
          <div className="lg:col-span-5 min-w-0 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search history chats..."
                aria-label="Search history chats"
                className="w-full rounded-lg border border-zinc-800 bg-[#0B0D0F] pl-8 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {filtered.length === 0 ? (
              <p className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 text-xs text-zinc-400">
                No chat threads match &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#0B0D0F] max-h-80 overflow-y-auto overflow-x-hidden">
                {filtered.map((thread) => {
                  const isSelected = selectedThread?.id === thread.id;
                  const lastClientMsg =
                    [...thread.messages].reverse().find((m) => m.role === 'client')?.text ?? '';
                  return (
                    <li
                      key={thread.id}
                      className={`flex items-center justify-between gap-2 p-3 min-w-0 ${
                        isSelected ? 'bg-emerald-500/10' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectThread(thread)}
                        className="flex-1 min-w-0 overflow-hidden text-left space-y-1 focus-visible:outline-2 focus-visible:outline-emerald-400 rounded"
                      >
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <span
                            className={`truncate text-xs font-semibold ${
                              isSelected ? 'text-emerald-300' : 'text-zinc-100'
                            }`}
                          >
                            {thread.title}
                          </span>
                          <span className="text-[10px] text-zinc-500 whitespace-nowrap shrink-0 tabular-nums">
                            {thread.messages.length} msgs
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-zinc-400">{lastClientMsg}</p>
                        <p className="truncate text-[10px] text-zinc-500 tabular-nums">
                          {formatTimeLabel(thread.updatedAt)} {thread.ownerId ? '· Cloud' : '· Local'}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteThread(thread)}
                        aria-label={`Delete chat thread: ${thread.title}`}
                        className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition-colors shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right: Active Chat Conversation & Follow-Up Composer */}
          <div className="lg:col-span-7 min-w-0 rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 flex flex-col justify-between space-y-4">
            {selectedThread ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-3 min-w-0">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-semibold text-zinc-100">{selectedThread.title}</h3>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      Updated {formatTimeLabel(selectedThread.updatedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenBriefInWorkspace(selectedThread.briefId)}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
                  >
                    <span>Open Brief</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>

                <ul className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {selectedThread.messages.map((msg) => {
                    const isClient = msg.role === 'client';
                    return (
                      <li
                        key={msg.id}
                        className={`rounded-lg border p-3 text-xs space-y-1 ${
                          isClient
                            ? 'border-zinc-800 bg-[#111315] text-zinc-100'
                            : 'border-emerald-500/25 bg-emerald-500/5 text-emerald-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className={isClient ? 'font-semibold text-zinc-300' : 'font-semibold text-emerald-400'}>
                            {isClient ? 'Client Message' : 'BriefReady Analysis'}
                          </span>
                          <span className="text-zinc-500 tabular-nums">{formatTimeLabel(msg.timestamp)}</span>
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>
                      </li>
                    );
                  })}
                </ul>

                <form onSubmit={handleSubmitFollowUp} className="space-y-2 border-t border-zinc-800/80 pt-3">
                  <label htmlFor="chat-followup-input" className="block text-xs font-medium text-zinc-300">
                    Append Client Follow-Up Reply
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row min-w-0">
                    <input
                      id="chat-followup-input"
                      type="text"
                      value={followUpText}
                      onChange={(e) => {
                        setFollowUpText(e.target.value);
                        if (followUpError) setFollowUpError(null);
                      }}
                      placeholder="Paste client reply (e.g. '4 pages: Home, Services, Pricing, Contact. Launch Nov 14.')..."
                      className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-[#111315] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Update Brief</span>
                    </button>
                  </div>
                  {followUpError && <p className="text-xs text-rose-300">{followUpError}</p>}
                </form>
              </>
            ) : (
              <p className="text-xs text-zinc-400">Select a chat thread to inspect its messages.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
