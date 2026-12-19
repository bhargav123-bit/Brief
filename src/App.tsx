import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Cloud,
  FileText,
  GitCompare,
  History,
  Loader2,
  LogIn,
  LogOut,
  MessageSquare,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { BriefOutput } from './components/BriefOutput';
import { ChangeAnalysisPanel } from './components/ChangeAnalysisPanel';
import { ContextSections } from './components/ContextSections';
import { Header } from './components/Header';
import { HistoryChatsPanel } from './components/HistoryChatsPanel';
import { useAuth } from './contexts/AuthContext';
import type { AnalysisEngine, BriefDraft, BriefTemplate, ChatThread, PriorityLevel } from './types/brief';
import { analyzeRequestLocally } from './utils/briefAnalyzer';
import { appendFollowUpToThread, createChatThreadFromBrief } from './utils/chatHistory';
import {
  deleteBriefFromFirestore,
  saveBriefToFirestore,
  subscribeUserBriefs,
} from './utils/firestoreBriefs';
import {
  deleteChatThreadFromFirestore,
  saveChatThreadToFirestore,
  subscribeUserChats,
} from './utils/firestoreChats';
import { SAMPLE_REQUESTS } from './utils/sampleRequests';
import { BUILTIN_TEMPLATES } from './utils/templates';

const STORAGE_KEY = 'briefready.savedDrafts.v1';
const CUSTOM_TEMPLATES_KEY = 'briefready.customTemplates.v1';
const CHAT_HISTORY_KEY = 'briefready.chatHistory.v1';

function normalizeStoredBrief(raw: Partial<BriefDraft>): BriefDraft {
  return {
    id: raw.id || `brief-${Date.now()}`,
    title: raw.title || 'Draft Project Brief',
    originalRequest: raw.originalRequest || '',
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
    engine: raw.engine === 'gemini' ? 'gemini' : 'local',
    priority: raw.priority === 'high' || raw.priority === 'low' ? raw.priority : 'medium',
    templateId: raw.templateId || 'none',
    collaboratorEmails: Array.isArray(raw.collaboratorEmails) ? raw.collaboratorEmails : [],
    ownerId: raw.ownerId,
    ownerEmail: raw.ownerEmail,
    confirmed: Array.isArray(raw.confirmed) ? raw.confirmed : [],
    unclear: Array.isArray(raw.unclear) ? raw.unclear : [],
    missing: Array.isArray(raw.missing)
      ? raw.missing.map((m) => ({ ...m, priority: m.priority ?? 'high' }))
      : [],
    deliverables: Array.isArray(raw.deliverables)
      ? raw.deliverables.map((d) => ({ ...d, priority: d.priority ?? 'medium' }))
      : [],
    questions: Array.isArray(raw.questions)
      ? raw.questions.map((q) => ({ ...q, priority: q.priority ?? 'medium' }))
      : [],
    researchFindings: Array.isArray(raw.researchFindings) ? raw.researchFindings : [],
    discoverySuggestions: Array.isArray(raw.discoverySuggestions) ? raw.discoverySuggestions : [],
  };
}

function loadSavedDrafts(): BriefDraft[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeStoredBrief) : [];
  } catch {
    return [];
  }
}

function loadCustomTemplates(): BriefTemplate[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadLocalChatThreads(): ChatThread[] {
  try {
    const raw = localStorage.getItem(CHAT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const { user, authReady, authBusy, authError, signInWithGoogle, signOutUser, clearAuthError } = useAuth();

  const [requestText, setRequestText] = useState('');
  const [engine, setEngine] = useState<AnalysisEngine>('local');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('none');
  const [researchBeforeResults, setResearchBeforeResults] = useState<boolean>(true);
  const [customTemplates, setCustomTemplates] = useState<BriefTemplate[]>(() => loadCustomTemplates());

  const [localDrafts, setLocalDrafts] = useState<BriefDraft[]>(() => loadSavedDrafts());
  const [cloudDrafts, setCloudDrafts] = useState<BriefDraft[]>([]);
  const [localChatThreads, setLocalChatThreads] = useState<ChatThread[]>(() => loadLocalChatThreads());
  const [cloudChatThreads, setCloudChatThreads] = useState<ChatThread[]>([]);
  const [activeBriefId, setActiveBriefId] = useState<string | null>(() => {
    const initial = loadSavedDrafts();
    return initial[0]?.id ?? null;
  });
  const [activeChatId, setActiveChatId] = useState<string | null>(() => {
    const initial = loadLocalChatThreads();
    return initial[0]?.id ?? null;
  });

  const [showChangeAnalysis, setShowChangeAnalysis] = useState(false);
  const [showHistoryChats, setShowHistoryChats] = useState(false);
  const [compareInitialOriginal, setCompareInitialOriginal] = useState<string | undefined>(undefined);
  const [historySearch, setHistorySearch] = useState('');
  const [historyPriorityFilter, setHistoryPriorityFilter] = useState<'all' | PriorityLevel>('all');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const allTemplates = useMemo(
    () => [...BUILTIN_TEMPLATES, ...customTemplates],
    [customTemplates],
  );
  const activeTemplate = allTemplates.find((t) => t.id === selectedTemplateId) ?? BUILTIN_TEMPLATES[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localDrafts));
    } catch {
      // Ignore quota errors in restricted storage environments
    }
  }, [localDrafts]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(customTemplates));
    } catch {
      // Ignore storage quota errors
    }
  }, [customTemplates]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(localChatThreads));
    } catch {
      // Ignore storage quota errors
    }
  }, [localChatThreads]);

  useEffect(() => {
    if (!authReady || !user) {
      setCloudDrafts([]);
      setCloudChatThreads([]);
      return;
    }
    const unsubBriefs = subscribeUserBriefs(
      user.uid,
      user.email,
      (briefs) => {
        setCloudDrafts(briefs);
      },
      (err) => {
        console.error('Firestore brief subscription error:', err);
      },
    );
    const unsubChats = subscribeUserChats(user.uid, (chats) => {
      setCloudChatThreads(chats);
    });
    return () => {
      unsubBriefs();
      unsubChats();
    };
  }, [authReady, user]);

  // Merge cloud briefs (when signed in) with any un-synced local drafts
  const combinedBriefs = useMemo(() => {
    if (!user) return localDrafts;
    const map = new Map<string, BriefDraft>();
    for (const d of localDrafts) map.set(d.id, d);
    for (const d of cloudDrafts) map.set(d.id, d);
    return Array.from(map.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [user, localDrafts, cloudDrafts]);

  const combinedChatThreads = useMemo(() => {
    if (!user) return localChatThreads;
    const map = new Map<string, ChatThread>();
    for (const t of localChatThreads) map.set(t.id, t);
    for (const t of cloudChatThreads) map.set(t.id, t);
    return Array.from(map.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [user, localChatThreads, cloudChatThreads]);

  const filteredBriefs = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return combinedBriefs.filter((draft) => {
      if (historyPriorityFilter !== 'all' && draft.priority !== historyPriorityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        draft.title.toLowerCase().includes(q) ||
        draft.originalRequest.toLowerCase().includes(q)
      );
    });
  }, [combinedBriefs, historyPriorityFilter, historySearch]);

  const activeBrief = combinedBriefs.find((d) => d.id === activeBriefId) ?? null;

  async function persistCloudIfSignedIn(draft: BriefDraft): Promise<BriefDraft> {
    if (!user || !user.email) return draft;
    try {
      const saved = await saveBriefToFirestore(draft, user.uid, user.email);
      setSyncMessage('Synced to cloud');
      return saved;
    } catch (err) {
      console.error('Cloud save failed:', err);
      setSyncMessage('Saved locally (cloud sync retry needed)');
      return draft;
    }
  }

  function upsertDraft(draft: BriefDraft, scrollOnMobile = false) {
    const normalized = normalizeStoredBrief(draft);
    setLocalDrafts((prev) => {
      const exists = prev.some((d) => d.id === normalized.id);
      if (exists) {
        return prev.map((d) => (d.id === normalized.id ? normalized : d));
      }
      return [normalized, ...prev].slice(0, 20);
    });
    setActiveBriefId(normalized.id);

    if (user && user.email) {
      void persistCloudIfSignedIn(normalized).then((synced) => {
        setLocalDrafts((prev) => prev.map((d) => (d.id === synced.id ? synced : d)));
      });
    }

    if (scrollOnMobile && window.innerWidth < 1024) {
      window.setTimeout(() => {
        document.getElementById('brief-output')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  async function handleSyncLocalToCloud() {
    if (!user || !user.email) return;
    const unowned = localDrafts.filter((d) => !d.ownerId);
    if (unowned.length === 0) return;
    setSyncMessage(`Syncing ${unowned.length} draft${unowned.length === 1 ? '' : 's'}...`);
    for (const draft of unowned) {
      await persistCloudIfSignedIn(draft);
    }
    setSyncMessage('All local drafts synced to cloud');
  }

  function upsertChatThread(thread: ChatThread) {
    setLocalChatThreads((prev) => {
      const exists = prev.some((t) => t.id === thread.id);
      if (exists) {
        return prev.map((t) => (t.id === thread.id ? thread : t));
      }
      return [thread, ...prev].slice(0, 30);
    });
    setActiveChatId(thread.id);

    if (user) {
      void saveChatThreadToFirestore(thread, user.uid)
        .then((synced) => {
          setLocalChatThreads((prev) => prev.map((t) => (t.id === synced.id ? synced : t)));
        })
        .catch((err) => {
          console.error('Cloud chat sync failed:', err);
        });
    }
  }

  async function runAnalysis(textToAnalyze: string, chosenEngine: AnalysisEngine) {
    const trimmed = textToAnalyze.trim();
    if (!trimmed) {
      setValidationError('Paste a client project request before generating a brief.');
      setApiError(null);
      textareaRef.current?.focus();
      return;
    }

    setValidationError(null);
    setApiError(null);

    if (chosenEngine === 'local') {
      const draft = analyzeRequestLocally(trimmed, {
        template: activeTemplate,
        includeResearch: researchBeforeResults,
      });
      upsertDraft(draft, true);
      upsertChatThread(createChatThreadFromBrief(draft));
      return;
    }

    setIsAnalyzing(true);
    try {
      const templateContext =
        activeTemplate && activeTemplate.id !== 'none'
          ? `${activeTemplate.name}: ${activeTemplate.description}`
          : '';

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestText: trimmed,
          researchBeforeResults,
          templateId: activeTemplate.id,
          templateContext,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Gemini analysis failed.');
      }
      const normalized = normalizeStoredBrief(data as BriefDraft);
      upsertDraft(normalized, true);
      upsertChatThread(createChatThreadFromBrief(normalized));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to reach Gemini analysis endpoint.';
      setApiError(message);
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runAnalysis(requestText, engine);
  }

  function handleSelectSample(sampleText: string) {
    setRequestText(sampleText);
    setValidationError(null);
    setApiError(null);
    void runAnalysis(sampleText, 'local');
  }

  function handleNewBrief() {
    setRequestText('');
    setActiveBriefId(null);
    setValidationError(null);
    setApiError(null);
    window.location.hash = '#workspace';
    window.setTimeout(() => textareaRef.current?.focus(), 60);
  }

  function handleClearInput() {
    setRequestText('');
    setValidationError(null);
    setApiError(null);
    textareaRef.current?.focus();
  }

  function handleDeleteDraft(draft: BriefDraft) {
    setLocalDrafts((prev) => prev.filter((d) => d.id !== draft.id));
    if (activeBriefId === draft.id) {
      const remaining = combinedBriefs.filter((d) => d.id !== draft.id);
      setActiveBriefId(remaining[0]?.id ?? null);
    }
    if (user && draft.ownerId === user.uid) {
      void deleteBriefFromFirestore(draft.id);
    }
  }

  function handleLoadDraft(draft: BriefDraft) {
    setActiveBriefId(draft.id);
    setRequestText(draft.originalRequest);
    setValidationError(null);
    setApiError(null);
  }

  function handleSelectChatThread(thread: ChatThread) {
    setActiveChatId(thread.id);
    const linked = combinedBriefs.find((b) => b.id === thread.briefId);
    if (linked) {
      setActiveBriefId(linked.id);
      setRequestText(linked.originalRequest);
    } else {
      const firstClient = thread.messages.find((m) => m.role === 'client')?.text;
      if (firstClient) setRequestText(firstClient);
    }
  }

  function handleDeleteChatThread(thread: ChatThread) {
    setLocalChatThreads((prev) => prev.filter((t) => t.id !== thread.id));
    if (activeChatId === thread.id) {
      const remaining = combinedChatThreads.filter((t) => t.id !== thread.id);
      setActiveChatId(remaining[0]?.id ?? null);
    }
    if (user && thread.ownerId === user.uid) {
      void deleteChatThreadFromFirestore(user.uid, thread.id);
    }
  }

  function handleAppendFollowUpToChat(thread: ChatThread, followUpText: string) {
    const priorClientText = thread.messages
      .filter((m) => m.role === 'client')
      .map((m) => m.text)
      .join('\n\n');
    const combinedRequest = priorClientText ? `${priorClientText}\n\n${followUpText}` : followUpText;
    const regenerated = analyzeRequestLocally(combinedRequest, {
      template: activeTemplate,
      includeResearch: researchBeforeResults,
    });
    const existingBrief = combinedBriefs.find((b) => b.id === thread.briefId);
    const updatedBrief: BriefDraft = {
      ...regenerated,
      id: existingBrief?.id ?? thread.briefId ?? regenerated.id,
      createdAt: existingBrief?.createdAt ?? regenerated.createdAt,
      collaboratorEmails: existingBrief?.collaboratorEmails ?? [],
      ownerId: existingBrief?.ownerId,
      ownerEmail: existingBrief?.ownerEmail,
    };

    const { thread: nextThread } = appendFollowUpToThread({
      thread,
      followUpText,
      updatedBrief,
    });

    setRequestText(combinedRequest);
    upsertDraft(updatedBrief);
    upsertChatThread(nextThread);
  }

  function handleSaveBriefAsTemplate(brief: BriefDraft) {
    const newTemplate: BriefTemplate = {
      id: `custom-${Date.now()}`,
      name: `${brief.title.replace(/\s+Brief$/i, '')} Template`,
      description: 'Saved from your edited project brief checklist and questions.',
      defaultPriority: brief.priority,
      starterDeliverables: brief.deliverables.slice(0, 6).map((d) => ({
        label: d.label,
        priority: d.priority,
      })),
      starterQuestions: brief.questions
        .filter((q) => q.included)
        .slice(0, 6)
        .map((q) => ({
          topic: q.topic,
          question: q.question,
          priority: q.priority,
        })),
    };
    setCustomTemplates((prev) => [newTemplate, ...prev].slice(0, 10));
    setSelectedTemplateId(newTemplate.id);
  }

  const wordCount = requestText.trim() ? requestText.trim().split(/\s+/).length : 0;
  const unsyncedLocalCount = user ? localDrafts.filter((d) => !d.ownerId).length : 0;

  return (
    <div className="min-h-screen bg-[#090A0B] text-zinc-100">
      <Header onNewBrief={handleNewBrief} />

      <main>
        <section id="workspace" className="mx-auto max-w-7xl px-4 pt-8 pb-14 sm:px-6 lg:px-8">
          {/* Concise Hero Header + Account / Compare Controls */}
          <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-50 sm:text-5xl text-balance">
                Turn messy client requests into honest, editable briefs.
              </h1>
              <p className="mt-3 text-base leading-relaxed text-zinc-400 max-w-2xl">
                Paste a chat message or email to separate confirmed requirements from unclear wording and missing decisions—without guessing scope before work begins.
              </p>
            </div>

            {/* Workspace Toolbar: History Chats + Change Analysis + Google Sign-In */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowHistoryChats((prev) => {
                    const next = !prev;
                    if (next) setShowChangeAnalysis(false);
                    return next;
                  });
                }}
                aria-expanded={showHistoryChats}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  showHistoryChats
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-[#111315] text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>History Chats ({combinedChatThreads.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCompareInitialOriginal(activeBrief?.originalRequest);
                  setShowChangeAnalysis((prev) => {
                    const next = !prev;
                    if (next) setShowHistoryChats(false);
                    return next;
                  });
                }}
                aria-expanded={showChangeAnalysis}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  showChangeAnalysis
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-[#111315] text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300'
                }`}
              >
                <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sample Review &amp; Change Analysis</span>
              </button>

              {user ? (
                <div className="inline-flex flex-wrap items-center gap-2.5 rounded-lg border border-zinc-800 bg-[#111315] px-3 py-1.5 text-xs">
                  <div className="flex items-center gap-1.5 text-emerald-400">
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="font-medium text-zinc-100">{user.displayName || user.email}</span>
                  </div>
                  {unsyncedLocalCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleSyncLocalToCloud()}
                      className="text-emerald-300 hover:underline underline-offset-2 font-medium"
                    >
                      Sync {unsyncedLocalCount} local
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void signOutUser()}
                    className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-100 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              )}
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200"
            >
              <span>{authError}</span>
              <button
                type="button"
                onClick={clearAuthError}
                className="font-medium text-amber-100 hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {showHistoryChats && (
            <HistoryChatsPanel
              threads={combinedChatThreads}
              activeThreadId={activeChatId}
              onSelectThread={handleSelectChatThread}
              onDeleteThread={handleDeleteChatThread}
              onNewChat={() => {
                setShowHistoryChats(false);
                handleNewBrief();
              }}
              onAppendFollowUp={handleAppendFollowUpToChat}
              onOpenBriefInWorkspace={(briefId) => {
                const found = combinedBriefs.find((b) => b.id === briefId);
                if (found) handleLoadDraft(found);
                setShowHistoryChats(false);
              }}
              onClose={() => setShowHistoryChats(false)}
            />
          )}

          {showChangeAnalysis && (
            <ChangeAnalysisPanel
              initialOriginal={compareInitialOriginal}
              onUseUpdatedRequest={(updatedText) => {
                setRequestText(updatedText);
                setShowChangeAnalysis(false);
                void runAnalysis(updatedText, engine);
              }}
              onClose={() => setShowChangeAnalysis(false)}
            />
          )}

          {/* Two-Column Workspace */}
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Input + Templates + Research Toggle + Project History */}
            <div className="lg:col-span-5 min-w-0 space-y-6">
              <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-xl border border-zinc-800 bg-[#111315] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label htmlFor="request-input" className="text-sm font-semibold text-zinc-100">
                    Client Project Request
                  </label>

                  {/* Engine Selector */}
                  <div
                    role="group"
                    aria-label="Analysis engine"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#0B0D0F] p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEngine('local');
                        setApiError(null);
                      }}
                      aria-pressed={engine === 'local'}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        engine === 'local'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Local Parser
                    </button>
                    <button
                      type="button"
                      onClick={() => setEngine('gemini')}
                      aria-pressed={engine === 'gemini'}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        engine === 'gemini'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Gemini AI
                    </button>
                  </div>
                </div>

                {/* Project Brief Template Selector */}
                <div className="space-y-1.5">
                  <label htmlFor="template-select" className="block text-xs text-zinc-400">
                    Project Template
                  </label>
                  <select
                    id="template-select"
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#0B0D0F] px-3 py-2 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
                  >
                    {allTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-zinc-500">{activeTemplate.description}</p>
                </div>

                {/* Sample Presets */}
                <div className="space-y-1.5">
                  <p className="text-xs text-zinc-400">Try a realistic request:</p>
                  <div className="flex flex-wrap gap-2">
                    {SAMPLE_REQUESTS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => handleSelectSample(sample.text)}
                        className="rounded-lg border border-zinc-800 bg-[#0B0D0F] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <textarea
                    ref={textareaRef}
                    id="request-input"
                    rows={7}
                    value={requestText}
                    onChange={(e) => {
                      setRequestText(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder="Paste the client's chat message or email here (e.g. 'Build a modern website quickly')..."
                    aria-invalid={Boolean(validationError)}
                    aria-describedby={validationError ? 'request-validation-error' : undefined}
                    className="w-full resize-y rounded-lg border border-zinc-800 bg-[#0B0D0F] p-3.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                  />
                  <div className="mt-1.5 flex items-center justify-between text-xs text-zinc-500 tabular-nums">
                    <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
                    <span>{requestText.length} characters</span>
                  </div>
                </div>

                {/* Research Before Results Toggle */}
                <label className="flex items-start gap-2.5 rounded-lg border border-zinc-800/80 bg-[#0B0D0F] px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={researchBeforeResults}
                    onChange={(e) => setResearchBeforeResults(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 accent-emerald-500"
                  />
                  <span className="text-xs leading-relaxed text-zinc-300">
                    <span className="font-medium text-zinc-100">Research before generating results</span>
                    {' '}— attaches relevant technical standards and official source references alongside your draft brief.
                  </span>
                </label>

                {validationError && (
                  <p
                    id="request-validation-error"
                    role="alert"
                    className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                  >
                    {validationError}
                  </p>
                )}

                {apiError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2 text-xs text-amber-200"
                  >
                    <p>{apiError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setEngine('local');
                        setApiError(null);
                        void runAnalysis(requestText, 'local');
                      }}
                      className="rounded-md bg-amber-400/20 px-2.5 py-1 font-medium text-amber-100 hover:bg-amber-400/30 transition-colors"
                    >
                      Run Local Parser Instead
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isAnalyzing}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Analyzing Request...</span>
                      </>
                    ) : (
                      <>
                        <span>Generate Draft Brief</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleClearInput}
                    aria-label="Clear request input"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm font-medium text-zinc-300 hover:border-zinc-600 hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                </div>
              </form>

              {/* Project History (Local + Cloud Synced) */}
              <section aria-labelledby="saved-drafts-heading" className="rounded-xl border border-zinc-800 bg-[#111315] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <h2 id="saved-drafts-heading" className="text-sm font-semibold text-zinc-100">
                      Project History
                    </h2>
                  </div>
                  <span className="text-xs text-zinc-500 tabular-nums">
                    {user ? syncMessage || `${combinedBriefs.length} synced` : `${combinedBriefs.length} saved locally`}
                  </span>
                </div>

                {combinedBriefs.length > 0 && (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                      <input
                        type="search"
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        placeholder="Search briefs..."
                        aria-label="Search saved project briefs"
                        className="w-full rounded-lg border border-zinc-800 bg-[#0B0D0F] pl-8 pr-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <select
                      value={historyPriorityFilter}
                      onChange={(e) => setHistoryPriorityFilter(e.target.value as 'all' | PriorityLevel)}
                      aria-label="Filter history by priority"
                      className="rounded-lg border border-zinc-800 bg-[#0B0D0F] px-2.5 py-1.5 text-xs text-zinc-300 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="all">All Priorities</option>
                      <option value="high">High Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="low">Low Priority</option>
                    </select>
                  </div>
                )}

                {filteredBriefs.length === 0 ? (
                  <p className="text-xs leading-relaxed text-zinc-400">
                    {combinedBriefs.length === 0
                      ? 'Generated briefs are stored locally in your browser (and synced to your Google account when signed in) so you can revisit them anytime.'
                      : 'No project briefs match your current search or priority filter.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#0B0D0F]">
                    {filteredBriefs.map((draft) => {
                      const isActive = draft.id === activeBrief?.id;
                      const priorityColor =
                        draft.priority === 'high'
                          ? 'text-rose-300'
                          : draft.priority === 'medium'
                            ? 'text-amber-300'
                            : 'text-zinc-400';
                      return (
                        <li
                          key={draft.id}
                          className={`flex items-center justify-between gap-2 p-2.5 ${
                            isActive ? 'bg-emerald-500/10' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleLoadDraft(draft)}
                            className="flex-1 min-w-0 text-left px-1.5 py-1 rounded hover:text-emerald-300 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <p className={`truncate text-xs font-medium ${isActive ? 'text-emerald-300' : 'text-zinc-200'}`}>
                                {draft.title}
                              </p>
                              <span className={`text-[10px] font-semibold uppercase shrink-0 ${priorityColor}`}>
                                {draft.priority}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-zinc-500 tabular-nums">
                              {draft.confirmed.length} confirmed · {draft.unclear.length} unclear · {draft.missing.length} missing
                              {draft.ownerId ? ' · Cloud' : ' · Local'}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDraft(draft)}
                            aria-label={`Delete saved brief: ${draft.title}`}
                            className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition-colors shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>

            {/* Right Column: Draft Brief Output / Loading / Empty State */}
            <div className="lg:col-span-7 min-w-0">
              {isAnalyzing ? (
                <div
                  aria-busy="true"
                  aria-label="Generating brief"
                  className="rounded-xl border border-zinc-800 bg-[#111315] p-6 space-y-5"
                >
                  <div className="h-7 w-2/3 rounded bg-zinc-800 animate-pulse" />
                  <div className="h-24 w-full rounded-lg bg-zinc-800/70 animate-pulse" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="h-36 rounded-lg bg-zinc-800/60 animate-pulse" />
                    <div className="h-36 rounded-lg bg-zinc-800/60 animate-pulse" />
                  </div>
                </div>
              ) : activeBrief ? (
                <BriefOutput
                  brief={activeBrief}
                  user={user}
                  onUpdateBrief={upsertDraft}
                  onCompareRevision={(origText) => {
                    setCompareInitialOriginal(origText);
                    setShowHistoryChats(false);
                    setShowChangeAnalysis(true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onSaveAsTemplate={handleSaveBriefAsTemplate}
                />
              ) : (
                <div
                  data-testid="empty-brief-state"
                  className="rounded-xl border border-zinc-800 bg-[#111315] p-8 sm:p-10 text-center space-y-5"
                >
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="mx-auto max-w-md space-y-2">
                    <h2 className="font-display text-xl font-semibold text-zinc-100">
                      Your structured draft brief appears here
                    </h2>
                    <p className="text-sm leading-relaxed text-zinc-400">
                      Paste a client message on the left to quote the original request, research relevant standards, isolate confirmed facts, surface missing decisions, and generate an editable checklist and client questions.
                    </p>
                  </div>
                  <div className="pt-1 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectSample(SAMPLE_REQUESTS[0].text)}
                      className="rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors"
                    >
                      Load example: &ldquo;Build a modern website quickly&rdquo;
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCompareInitialOriginal(undefined);
                        setShowHistoryChats(false);
                        setShowChangeAnalysis(true);
                      }}
                      className="rounded-lg border border-zinc-700 bg-[#0B0D0F] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300 transition-colors"
                    >
                      Open Sample Review &amp; Change Analysis
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <ContextSections
          onLoadExample={() => {
            window.location.hash = '#workspace';
            handleSelectSample(SAMPLE_REQUESTS[0].text);
          }}
        />
      </main>
    </div>
  );
}
