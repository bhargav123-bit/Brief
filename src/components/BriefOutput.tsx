import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  BookmarkPlus,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Compass,
  Download,
  ExternalLink,
  FileDown,
  GitCompare,
  HelpCircle,
  Mail,
  Plus,
  Trash2,
} from 'lucide-react';
import type { BriefDraft, PriorityLevel } from '../types/brief';
import { formatClientQuestionsEmail, formatFullBriefMarkdown } from '../utils/briefFormatter';
import { exportBriefToPdf } from '../utils/pdfExport';
import { CollaborationPanel } from './CollaborationPanel';
import { QuotedRequestPanel } from './QuotedRequestPanel';

type BriefViewFilter = 'all' | 'confirmed' | 'gaps' | 'research' | 'actionable' | 'team';

interface BriefOutputProps {
  brief: BriefDraft;
  user: User | null;
  onUpdateBrief: (updated: BriefDraft) => void;
  onCompareRevision: (originalText: string) => void;
  onSaveAsTemplate: (brief: BriefDraft) => void;
}

const PRIORITY_TEXT_COLOR: Record<PriorityLevel, string> = {
  high: 'text-rose-300',
  medium: 'text-amber-300',
  low: 'text-zinc-400',
};

export function BriefOutput({
  brief,
  user,
  onUpdateBrief,
  onCompareRevision,
  onSaveAsTemplate,
}: BriefOutputProps) {
  const [viewFilter, setViewFilter] = useState<BriefViewFilter>('all');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'brief' | 'email' | 'questions'>('idle');
  const [templateSavedToast, setTemplateSavedToast] = useState(false);
  const [newConfirmedCategory, setNewConfirmedCategory] = useState('');
  const [newConfirmedText, setNewConfirmedText] = useState('');
  const [newDeliverableText, setNewDeliverableText] = useState('');
  const [newDeliverableBasis, setNewDeliverableBasis] = useState<'confirmed' | 'discovery'>('confirmed');
  const [newDeliverablePriority, setNewDeliverablePriority] = useState<PriorityLevel>('medium');
  const [newQuestionTopic, setNewQuestionTopic] = useState('');
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionPriority, setNewQuestionPriority] = useState<PriorityLevel>('medium');

  const researchFindings = brief.researchFindings ?? [];
  const discoverySuggestions = brief.discoverySuggestions ?? [];

  async function handleCopy(mode: 'brief' | 'email' | 'questions') {
    let text = '';
    if (mode === 'brief') {
      text = formatFullBriefMarkdown(brief);
    } else if (mode === 'email') {
      text = formatClientQuestionsEmail(brief);
    } else {
      const selected = brief.questions.filter((q) => q.included);
      text = selected.map((q, idx) => `${idx + 1}. [${q.topic}] ${q.question}`).join('\n');
    }

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setCopyStatus(mode);
    window.setTimeout(() => setCopyStatus('idle'), 2200);
  }

  function handleDownloadMarkdown() {
    const content = formatFullBriefMarkdown(brief);
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeSlug = brief.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    a.href = url;
    a.download = `${safeSlug || 'project-brief'}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleSaveTemplateClick() {
    onSaveAsTemplate(brief);
    setTemplateSavedToast(true);
    window.setTimeout(() => setTemplateSavedToast(false), 2200);
  }

  function updateConfirmedStatement(id: string, statement: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      confirmed: brief.confirmed.map((item) => (item.id === id ? { ...item, statement } : item)),
    });
  }

  function removeConfirmed(id: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      confirmed: brief.confirmed.filter((item) => item.id !== id),
    });
  }

  function addConfirmedItem(e: React.FormEvent) {
    e.preventDefault();
    const statement = newConfirmedText.trim();
    if (!statement) return;
    const category = newConfirmedCategory.trim() || 'Client Confirmed';
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      confirmed: [
        ...brief.confirmed,
        {
          id: `conf-${Date.now()}`,
          category,
          statement,
          quote: 'Added manually after client follow-up',
        },
      ],
    });
    setNewConfirmedCategory('');
    setNewConfirmedText('');
  }

  function updateUnclearClarification(id: string, clarificationNeeded: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      unclear: brief.unclear.map((item) => (item.id === id ? { ...item, clarificationNeeded } : item)),
    });
  }

  function removeUnclear(id: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      unclear: brief.unclear.filter((item) => item.id !== id),
    });
  }

  function updateMissingImpact(id: string, impact: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      missing: brief.missing.map((item) => (item.id === id ? { ...item, impact } : item)),
    });
  }

  function updateMissingPriority(id: string, priority: PriorityLevel) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      missing: brief.missing.map((item) => (item.id === id ? { ...item, priority } : item)),
    });
  }

  function removeMissing(id: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      missing: brief.missing.filter((item) => item.id !== id),
    });
  }

  function toggleDeliverable(id: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      deliverables: brief.deliverables.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    });
  }

  function updateDeliverableLabel(id: string, label: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      deliverables: brief.deliverables.map((item) => (item.id === id ? { ...item, label } : item)),
    });
  }

  function updateDeliverablePriority(id: string, priority: PriorityLevel) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      deliverables: brief.deliverables.map((item) => (item.id === id ? { ...item, priority } : item)),
    });
  }

  function removeDeliverable(id: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      deliverables: brief.deliverables.filter((item) => item.id !== id),
    });
  }

  function addDeliverable(e: React.FormEvent) {
    e.preventDefault();
    const label = newDeliverableText.trim();
    if (!label) return;
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      deliverables: [
        ...brief.deliverables,
        {
          id: `del-${Date.now()}`,
          label,
          basis: newDeliverableBasis,
          priority: newDeliverablePriority,
          completed: false,
        },
      ],
    });
    setNewDeliverableText('');
  }

  function toggleQuestionIncluded(id: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      questions: brief.questions.map((item) =>
        item.id === id ? { ...item, included: !item.included } : item,
      ),
    });
  }

  function updateQuestionText(id: string, question: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      questions: brief.questions.map((item) => (item.id === id ? { ...item, question } : item)),
    });
  }

  function updateQuestionPriority(id: string, priority: PriorityLevel) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      questions: brief.questions.map((item) => (item.id === id ? { ...item, priority } : item)),
    });
  }

  function removeQuestion(id: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      questions: brief.questions.filter((item) => item.id !== id),
    });
  }

  function addQuestion(e: React.FormEvent) {
    e.preventDefault();
    const question = newQuestionText.trim();
    if (!question) return;
    const topic = newQuestionTopic.trim() || 'Follow-Up';
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      questions: [
        ...brief.questions,
        {
          id: `q-${Date.now()}`,
          topic,
          question,
          priority: newQuestionPriority,
          included: true,
        },
      ],
    });
    setNewQuestionTopic('');
    setNewQuestionText('');
  }

  function addDiscoveryQuestion(topic: string, questionText: string) {
    const exists = brief.questions.some(
      (q) => q.question.trim().toLowerCase() === questionText.trim().toLowerCase(),
    );
    if (exists) return;
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      questions: [
        ...brief.questions,
        {
          id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          topic,
          question: questionText,
          priority: 'high',
          included: true,
        },
      ],
    });
  }

  const completedDeliverables = brief.deliverables.filter((d) => d.completed).length;
  const activeQuestionsCount = brief.questions.filter((q) => q.included).length;

  const showConfirmed = viewFilter === 'all' || viewFilter === 'confirmed';
  const showGaps = viewFilter === 'all' || viewFilter === 'gaps';
  const showResearch = viewFilter === 'all' || viewFilter === 'research';
  const showActionable = viewFilter === 'all' || viewFilter === 'actionable';
  const showTeam = viewFilter === 'all' || viewFilter === 'team';

  return (
    <div id="brief-output" className="rounded-xl border border-zinc-800 bg-[#111315] p-5 sm:p-6 space-y-6" data-testid="brief-output">
      {/* Editable Header + Export Actions */}
      <div className="flex flex-col gap-4 border-b border-zinc-800/80 pb-5">
        <div className="flex flex-col gap-3">
          <div className="min-w-0">
            <label htmlFor="brief-title-input" className="sr-only">
              Draft brief title
            </label>
            <input
              id="brief-title-input"
              type="text"
              value={brief.title}
              onChange={(e) =>
                onUpdateBrief({
                  ...brief,
                  title: e.target.value,
                  updatedAt: new Date().toISOString(),
                })
              }
              className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 font-display text-xl font-semibold tracking-tight text-zinc-50 hover:border-zinc-800 focus:border-emerald-500/70 focus:bg-[#0B0D0F] focus:outline-none"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-1.5 text-xs text-zinc-400 tabular-nums">
              <span>{brief.engine === 'gemini' ? 'Engine: Gemini AI' : 'Engine: Local Parser'}</span>
              <span aria-hidden="true">·</span>
              <label className="inline-flex items-center gap-1.5">
                <span className="text-zinc-500">Priority:</span>
                <select
                  value={brief.priority}
                  onChange={(e) =>
                    onUpdateBrief({
                      ...brief,
                      priority: e.target.value as PriorityLevel,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  aria-label="Brief overall priority"
                  className={`rounded border border-zinc-800 bg-[#0B0D0F] px-1.5 py-0.5 text-xs font-semibold focus:border-emerald-500 focus:outline-none ${PRIORITY_TEXT_COLOR[brief.priority]}`}
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400">{brief.confirmed.length} confirmed</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">{brief.unclear.length} unclear</span>
              <span aria-hidden="true">·</span>
              <span className="text-rose-300">{brief.missing.length} missing</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 px-1.5">
            <button
              type="button"
              onClick={() => handleCopy('brief')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
            >
              {copyStatus === 'brief' ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copied Brief</span>
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Brief</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleCopy('email')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:border-zinc-500 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              {copyStatus === 'email' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied Email</span>
                </>
              ) : (
                <>
                  <Mail className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                  <span>Copy Client Email</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => exportBriefToPdf(brief)}
              aria-label="Export brief as PDF"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              <FileDown className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              aria-label="Download brief as Markdown"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-transparent px-3 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-600 hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export .md</span>
            </button>

            <button
              type="button"
              onClick={() => onCompareRevision(brief.originalRequest)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-transparent px-3 py-2 text-xs font-medium text-zinc-300 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            >
              <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Compare Revision</span>
            </button>

            <button
              type="button"
              onClick={handleSaveTemplateClick}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-transparent px-3 py-2 text-xs font-medium text-zinc-300 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            >
              {templateSavedToast ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-300">Saved Template</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Template</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Section Filter Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Filter brief sections"
          className="inline-flex w-full flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-[#0B0D0F] p-1"
        >
          {(
            [
              { id: 'all', label: 'All Sections' },
              { id: 'confirmed', label: `Confirmed (${brief.confirmed.length})` },
              { id: 'gaps', label: `Unclear & Missing (${brief.unclear.length + brief.missing.length})` },
              { id: 'research', label: `Research & Discovery (${researchFindings.length + discoverySuggestions.length})` },
              { id: 'actionable', label: `Checklist & Questions (${brief.deliverables.length + activeQuestionsCount})` },
              { id: 'team', label: `Team Notes` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={viewFilter === tab.id}
              onClick={() => setViewFilter(tab.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                viewFilter === tab.id
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Original Quoted Request */}
      <QuotedRequestPanel
        originalRequest={brief.originalRequest}
        confirmed={brief.confirmed}
        unclear={brief.unclear}
      />

      {/* 2. Confirmed Requirements */}
      {showConfirmed && (
        <section aria-labelledby="confirmed-heading" className="border-b border-zinc-800/80 pb-6">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <h3 id="confirmed-heading" className="text-sm font-semibold text-zinc-100">
                Confirmed Requirements
              </h3>
            </div>
            <span className="text-xs text-zinc-400 tabular-nums">
              {brief.confirmed.length} explicit {brief.confirmed.length === 1 ? 'fact' : 'facts'}
            </span>
          </div>

          {brief.confirmed.length === 0 ? (
            <p className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 text-sm text-zinc-400">
              No explicit requirements were stated in this request. Avoid guessing details until the client replies.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#0B0D0F]">
              {brief.confirmed.map((item) => (
                <li key={item.id} className="p-3.5 sm:p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-emerald-400">{item.category}</span>
                    <button
                      type="button"
                      onClick={() => removeConfirmed(item.id)}
                      aria-label={`Remove confirmed requirement: ${item.statement}`}
                      className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div>
                    <label htmlFor={`conf-edit-${item.id}`} className="sr-only">
                      Edit confirmed requirement {item.category}
                    </label>
                    <input
                      id={`conf-edit-${item.id}`}
                      type="text"
                      value={item.statement}
                      onChange={(e) => updateConfirmedStatement(item.id, e.target.value)}
                      className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm text-zinc-100 hover:border-zinc-800 focus:border-emerald-500/70 focus:bg-[#111315] focus:outline-none"
                    />
                  </div>
                  <p className="font-mono text-xs text-zinc-400">
                    Quoted: &ldquo;{item.quote}&rdquo;
                  </p>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={addConfirmedItem} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newConfirmedCategory}
              onChange={(e) => setNewConfirmedCategory(e.target.value)}
              placeholder="Category (e.g. Pages)"
              aria-label="New confirmed requirement category"
              className="sm:w-44 rounded-lg border border-zinc-800 bg-[#0B0D0F] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none"
            />
            <input
              type="text"
              value={newConfirmedText}
              onChange={(e) => setNewConfirmedText(e.target.value)}
              placeholder="Add confirmed fact after client reply..."
              aria-label="New confirmed requirement statement"
              className="flex-1 rounded-lg border border-zinc-800 bg-[#0B0D0F] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Fact</span>
            </button>
          </form>
        </section>
      )}

      {/* 3. Unclear Wording & 4. Missing Decisions */}
      {showGaps && (
        <div className="grid gap-6 border-b border-zinc-800/80 pb-6 lg:grid-cols-2">
          {/* Unclear Wording */}
          <section aria-labelledby="unclear-heading" className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                <h3 id="unclear-heading" className="text-sm font-semibold text-zinc-100">
                  Unclear Wording
                </h3>
              </div>
              <span className="text-xs text-zinc-400 tabular-nums">{brief.unclear.length} flagged</span>
            </div>

            {brief.unclear.length === 0 ? (
              <p className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 text-sm text-zinc-400">
                No subjective or ambiguous phrasing detected.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#0B0D0F]">
                {brief.unclear.map((item) => (
                  <li key={item.id} className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-amber-300">
                        &ldquo;{item.phrase}&rdquo;
                      </span>
                      <button
                        type="button"
                        onClick={() => removeUnclear(item.id)}
                        aria-label={`Dismiss unclear phrase ${item.phrase}`}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-400">{item.reason}</p>
                    <div>
                      <label htmlFor={`unclear-edit-${item.id}`} className="block text-[11px] font-medium text-zinc-400 mb-1">
                        Needed clarification
                      </label>
                      <input
                        id={`unclear-edit-${item.id}`}
                        type="text"
                        value={item.clarificationNeeded}
                        onChange={(e) => updateUnclearClarification(item.id, e.target.value)}
                        className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs text-zinc-200 hover:border-zinc-800 focus:border-amber-400/70 focus:bg-[#111315] focus:outline-none"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Missing Decisions */}
          <section aria-labelledby="missing-heading" className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
                <h3 id="missing-heading" className="text-sm font-semibold text-zinc-100">
                  Missing Decisions
                </h3>
              </div>
              <span className="text-xs text-zinc-400 tabular-nums">{brief.missing.length} unresolved</span>
            </div>

            {brief.missing.length === 0 ? (
              <p className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 text-sm text-zinc-400">
                All core scope, content, timeline, and done decisions were provided.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#0B0D0F]">
                {brief.missing.map((item) => (
                  <li key={item.id} className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-rose-300">{item.area}</span>
                      <div className="flex items-center gap-2">
                        <select
                          value={item.priority ?? 'medium'}
                          onChange={(e) => updateMissingPriority(item.id, e.target.value as PriorityLevel)}
                          aria-label={`Priority for missing decision ${item.area}`}
                          className={`rounded border border-zinc-800 bg-[#111315] px-1.5 py-0.5 text-[11px] font-medium focus:border-emerald-500 focus:outline-none ${PRIORITY_TEXT_COLOR[item.priority ?? 'medium']}`}
                        >
                          <option value="high">High</option>
                          <option value="medium">Medium</option>
                          <option value="low">Low</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => removeMissing(item.id)}
                          aria-label={`Mark ${item.area} resolved`}
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={item.impact}
                      aria-label={`Edit missing decision note for ${item.area}`}
                      onChange={(e) => updateMissingImpact(item.id, e.target.value)}
                      className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs text-zinc-200 hover:border-zinc-800 focus:border-rose-400/70 focus:bg-[#111315] focus:outline-none"
                    />
                    <p className="text-xs text-zinc-400">{item.whyItMatters}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* 5. Research Before Results & Requirement Discovery Suggestions */}
      {showResearch && (
        <div className="grid gap-6 border-b border-zinc-800/80 pb-6 lg:grid-cols-2" data-testid="research-discovery-grid">
          {/* Research Findings & Source References */}
          <section aria-labelledby="research-heading" className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <h3 id="research-heading" className="text-sm font-semibold text-zinc-100">
                  Research &amp; Source References
                </h3>
              </div>
              <span className="text-xs text-zinc-400 tabular-nums">
                {researchFindings.length} {researchFindings.length === 1 ? 'topic' : 'topics'}
              </span>
            </div>

            {researchFindings.length === 0 ? (
              <p className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 text-xs leading-relaxed text-zinc-400">
                Pre-brief research was skipped for this draft. Enable &ldquo;Research before generating results&rdquo; to attach standards and official documentation links.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#0B0D0F]">
                {researchFindings.map((finding) => (
                  <li key={finding.id} className="p-3.5 space-y-2">
                    <p className="text-xs font-semibold text-emerald-300">{finding.topic}</p>
                    <p className="text-xs leading-relaxed text-zinc-300">{finding.summary}</p>
                    {finding.sources.length > 0 && (
                      <div className="pt-1 space-y-1">
                        <p className="text-[11px] font-medium text-zinc-500">Sources</p>
                        <ul className="space-y-1">
                          {finding.sources.map((src) => (
                            <li key={src.url}>
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 hover:underline underline-offset-2 break-all"
                              >
                                <span>{src.title}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Requirement Discovery Suggestions */}
          <section aria-labelledby="discovery-heading" className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <h3 id="discovery-heading" className="text-sm font-semibold text-zinc-100">
                  Requirement Discovery Suggestions
                </h3>
              </div>
              <span className="text-xs text-zinc-400 tabular-nums">
                {discoverySuggestions.length} {discoverySuggestions.length === 1 ? 'lead' : 'leads'}
              </span>
            </div>

            {discoverySuggestions.length === 0 ? (
              <p className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 text-xs leading-relaxed text-zinc-400">
                No missing requirement discovery leads needed—all key scoping areas were specified.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#0B0D0F]">
                {discoverySuggestions.map((sug) => {
                  const alreadyAdded = brief.questions.some(
                    (q) => q.question.trim().toLowerCase() === sug.suggestedQuestion.trim().toLowerCase(),
                  );
                  return (
                    <li key={sug.id} className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-100">{sug.missingArea}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-300">
                        <span className="font-medium text-zinc-400">Where to look:</span> {sug.whereToLook}
                      </p>
                      <p className="text-xs leading-relaxed text-zinc-300">
                        <span className="font-medium text-zinc-400">Ask for:</span> {sug.artifactToRequest}
                      </p>
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => addDiscoveryQuestion(sug.missingArea, sug.suggestedQuestion)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            alreadyAdded
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 cursor-default'
                              : 'border-zinc-700 bg-[#111315] text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-300'
                          }`}
                        >
                          {alreadyAdded ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Added to Questions</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3 w-3" aria-hidden="true" />
                              <span>Add as Client Question</span>
                            </>
                          )}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* 6. Deliverables Checklist */}
      {showActionable && (
        <section aria-labelledby="deliverables-heading" className="border-b border-zinc-800/80 pb-6">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h3 id="deliverables-heading" className="text-sm font-semibold text-zinc-100">
              Deliverables Checklist
            </h3>
            <span className="text-xs text-zinc-400 tabular-nums">
              {completedDeliverables} / {brief.deliverables.length} completed
            </span>
          </div>

          <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#0B0D0F]">
            {brief.deliverables.map((item) => (
              <li key={item.id} className="flex items-center gap-3 p-3">
                <input
                  id={`del-check-${item.id}`}
                  type="checkbox"
                  checked={item.completed}
                  onChange={() => toggleDeliverable(item.id)}
                  aria-label={`Toggle deliverable: ${item.label}`}
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 accent-emerald-500 focus:ring-emerald-500"
                />
                <div className="flex-1 min-w-0 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2.5">
                  <input
                    type="text"
                    value={item.label}
                    aria-label={`Edit deliverable: ${item.label}`}
                    onChange={(e) => updateDeliverableLabel(item.id, e.target.value)}
                    className={`w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm focus:border-zinc-700 focus:bg-[#111315] focus:outline-none ${
                      item.completed ? 'text-zinc-500 line-through' : 'text-zinc-100'
                    }`}
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={item.priority ?? 'medium'}
                      onChange={(e) => updateDeliverablePriority(item.id, e.target.value as PriorityLevel)}
                      aria-label={`Priority for deliverable ${item.label}`}
                      className={`rounded border border-zinc-800 bg-[#111315] px-1.5 py-0.5 text-[11px] font-medium focus:border-emerald-500 focus:outline-none ${PRIORITY_TEXT_COLOR[item.priority ?? 'medium']}`}
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                    <span
                      className={`text-xs whitespace-nowrap ${
                        item.basis === 'confirmed' ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {item.basis === 'confirmed' ? 'Confirmed Scope' : 'Needs Sign-Off'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeDeliverable(item.id)}
                  aria-label={`Delete deliverable: ${item.label}`}
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition-colors shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={addDeliverable} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newDeliverableText}
              onChange={(e) => setNewDeliverableText(e.target.value)}
              placeholder="Add deliverable item (e.g. Wireframe sign-off)..."
              aria-label="New deliverable item"
              className="flex-1 rounded-lg border border-zinc-800 bg-[#0B0D0F] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none"
            />
            <select
              value={newDeliverablePriority}
              onChange={(e) => setNewDeliverablePriority(e.target.value as PriorityLevel)}
              aria-label="New deliverable priority"
              className="rounded-lg border border-zinc-800 bg-[#0B0D0F] px-2.5 py-2 text-xs text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
            <select
              value={newDeliverableBasis}
              onChange={(e) => setNewDeliverableBasis(e.target.value as 'confirmed' | 'discovery')}
              aria-label="Deliverable basis"
              className="rounded-lg border border-zinc-800 bg-[#0B0D0F] px-2.5 py-2 text-xs text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
            >
              <option value="confirmed">Confirmed Scope</option>
              <option value="discovery">Needs Sign-Off</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Deliverable</span>
            </button>
          </form>
        </section>
      )}

      {/* 7. Questions for the Client */}
      {showActionable && (
        <section aria-labelledby="questions-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="questions-heading" className="text-sm font-semibold text-zinc-100">
                Questions for the Client
              </h3>
              <p className="text-xs text-zinc-400">
                Uncheck questions you do not need, set priority, edit wording inline, or copy directly into a reply.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('questions')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            >
              {copyStatus === 'questions' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied Questions</span>
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                  <span>Copy Questions ({activeQuestionsCount})</span>
                </>
              )}
            </button>
          </div>

          <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800 bg-[#0B0D0F]">
            {brief.questions.map((item, idx) => (
              <li key={item.id} className="p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2.5 text-xs font-medium text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.included}
                      onChange={() => toggleQuestionIncluded(item.id)}
                      aria-label={`Include question ${idx + 1} (${item.topic})`}
                      className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 accent-emerald-500"
                    />
                    <span className="tabular-nums text-zinc-500">{String(idx + 1).padStart(2, '0')}.</span>
                    <span className={item.included ? 'text-emerald-400' : 'text-zinc-500'}>{item.topic}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={item.priority ?? 'medium'}
                      onChange={(e) => updateQuestionPriority(item.id, e.target.value as PriorityLevel)}
                      aria-label={`Priority for question ${idx + 1}`}
                      className={`rounded border border-zinc-800 bg-[#111315] px-1.5 py-0.5 text-[11px] font-medium focus:border-emerald-500 focus:outline-none ${PRIORITY_TEXT_COLOR[item.priority ?? 'medium']}`}
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeQuestion(item.id)}
                      aria-label={`Remove question: ${item.question}`}
                      className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={item.question}
                  aria-label={`Edit question ${idx + 1}`}
                  onChange={(e) => updateQuestionText(item.id, e.target.value)}
                  className={`w-full resize-y rounded-md border border-zinc-800 bg-[#111315] px-3 py-2 text-sm focus:border-emerald-500/70 focus:outline-none ${
                    item.included ? 'text-zinc-100' : 'text-zinc-500'
                  }`}
                />
              </li>
            ))}
          </ul>

          <form onSubmit={addQuestion} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newQuestionTopic}
              onChange={(e) => setNewQuestionTopic(e.target.value)}
              placeholder="Topic (e.g. Hosting)"
              aria-label="New client question topic"
              className="sm:w-36 rounded-lg border border-zinc-800 bg-[#0B0D0F] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none"
            />
            <input
              type="text"
              value={newQuestionText}
              onChange={(e) => setNewQuestionText(e.target.value)}
              placeholder="Add custom question for the client..."
              aria-label="New client question text"
              className="flex-1 rounded-lg border border-zinc-800 bg-[#0B0D0F] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none"
            />
            <select
              value={newQuestionPriority}
              onChange={(e) => setNewQuestionPriority(e.target.value as PriorityLevel)}
              aria-label="New client question priority"
              className="rounded-lg border border-zinc-800 bg-[#0B0D0F] px-2.5 py-2 text-xs text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Question</span>
            </button>
          </form>
        </section>
      )}

      {/* 8. Collaboration & Team Notes */}
      {showTeam && (
        <CollaborationPanel brief={brief} user={user} onUpdateBrief={onUpdateBrief} />
      )}
    </div>
  );
}
