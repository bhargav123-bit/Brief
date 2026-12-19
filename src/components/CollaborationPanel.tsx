import { useEffect, useState } from 'react';
import { Check, MessageSquare, Share2, Trash2, UserPlus, Users } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { BriefComment, BriefDraft } from '../types/brief';
import {
  addBriefComment,
  deleteBriefComment,
  subscribeBriefComments,
} from '../utils/firestoreBriefs';

interface CollaborationPanelProps {
  brief: BriefDraft;
  user: User | null;
  onUpdateBrief: (updated: BriefDraft) => void;
}

const SECTION_TAGS: BriefComment['sectionTag'][] = [
  'General',
  'Confirmed',
  'Unclear',
  'Missing',
  'Deliverables',
  'Questions',
];

export function CollaborationPanel({ brief, user, onUpdateBrief }: CollaborationPanelProps) {
  const [collabEmailInput, setCollabEmailInput] = useState('');
  const [collabError, setCollabError] = useState<string | null>(null);
  const [comments, setComments] = useState<BriefComment[]>([]);
  const [localCommentsByBrief, setLocalCommentsByBrief] = useState<Record<string, BriefComment[]>>({});
  const [sectionTag, setSectionTag] = useState<BriefComment['sectionTag']>('General');
  const [commentBody, setCommentBody] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const isCloudSyncedBrief = Boolean(user && brief.ownerId);
  const isOwner = !brief.ownerId || (user && brief.ownerId === user.uid);

  useEffect(() => {
    if (!user || !brief.ownerId) {
      setComments([]);
      return;
    }
    const unsub = subscribeBriefComments(brief.id, (nextComments) => {
      setComments(nextComments);
    });
    return unsub;
  }, [brief.id, brief.ownerId, user]);

  const displayedComments = isCloudSyncedBrief ? comments : (localCommentsByBrief[brief.id] ?? []);

  function handleAddCollaborator(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = collabEmailInput.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@') || cleaned.length > 254) {
      setCollabError('Enter a valid collaborator email address.');
      return;
    }
    if (user?.email && cleaned === user.email.toLowerCase()) {
      setCollabError('You are already the owner of this brief.');
      return;
    }
    if (brief.collaboratorEmails.includes(cleaned)) {
      setCollabError('This collaborator is already added.');
      return;
    }
    if (brief.collaboratorEmails.length >= 10) {
      setCollabError('Maximum 10 collaborators per brief.');
      return;
    }
    setCollabError(null);
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      collaboratorEmails: [...brief.collaboratorEmails, cleaned],
    });
    setCollabEmailInput('');
  }

  function handleRemoveCollaborator(emailToRemove: string) {
    onUpdateBrief({
      ...brief,
      updatedAt: new Date().toISOString(),
      collaboratorEmails: brief.collaboratorEmails.filter((e) => e !== emailToRemove),
    });
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    const body = commentBody.trim();
    if (!body) return;

    if (isCloudSyncedBrief && user?.email) {
      setSubmittingComment(true);
      try {
        await addBriefComment({
          briefId: brief.id,
          authorUid: user.uid,
          authorName: user.displayName || user.email.split('@')[0] || 'Team Member',
          authorEmail: user.email,
          sectionTag,
          body,
        });
        setCommentBody('');
      } finally {
        setSubmittingComment(false);
      }
    } else {
      const nextNote: BriefComment = {
        id: `local-cmt-${Date.now()}`,
        briefId: brief.id,
        authorUid: 'local',
        authorName: user?.displayName || 'Local Reviewer',
        authorEmail: user?.email || 'local-session',
        sectionTag,
        body,
        createdAt: new Date().toISOString(),
      };
      setLocalCommentsByBrief((prev) => ({
        ...prev,
        [brief.id]: [...(prev[brief.id] ?? []), nextNote],
      }));
      setCommentBody('');
    }
  }

  async function handleDeleteComment(comment: BriefComment) {
    if (isCloudSyncedBrief) {
      await deleteBriefComment(brief.id, comment.id);
    } else {
      setLocalCommentsByBrief((prev) => ({
        ...prev,
        [brief.id]: (prev[brief.id] ?? []).filter((c) => c.id !== comment.id),
      }));
    }
  }

  async function handleCopyShareSummary() {
    const shareText = [
      `BriefReady Handoff: ${brief.title} [Priority: ${brief.priority.toUpperCase()}]`,
      `Confirmed: ${brief.confirmed.length} · Unclear: ${brief.unclear.length} · Missing Decisions: ${brief.missing.length}`,
      brief.collaboratorEmails.length > 0 ? `Collaborators: ${brief.collaboratorEmails.join(', ')}` : '',
      displayedComments.length > 0
        ? `Team Notes (${displayedComments.length}):\n${displayedComments
            .map((c) => `- [${c.sectionTag}] ${c.authorName}: ${c.body}`)
            .join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2000);
  }

  return (
    <section aria-labelledby="collaboration-heading" className="border-t border-zinc-800/80 pt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <h3 id="collaboration-heading" className="text-sm font-semibold text-zinc-100">
            Team Collaboration &amp; Review Notes
          </h3>
        </div>

        <button
          type="button"
          onClick={handleCopyShareSummary}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
        >
          {copiedSummary ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>Copied Team Summary</span>
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              <span>Copy Team Summary</span>
            </>
          )}
        </button>
      </div>

      {/* Collaborator Emails */}
      <div className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-zinc-200">
            Collaborators ({brief.collaboratorEmails.length}/10)
          </p>
          <span className="text-[11px] text-zinc-500">
            {isCloudSyncedBrief
              ? 'Signed-in teammates with these emails can review & check off items'
              : 'Sign in with Google to sync and share this brief live with teammates'}
          </span>
        </div>

        {brief.collaboratorEmails.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {brief.collaboratorEmails.map((email) => (
              <li
                key={email}
                className="inline-flex max-w-full items-center gap-2 rounded-md border border-zinc-800 bg-[#111315] px-2.5 py-1 text-xs text-zinc-200"
              >
                <span className="truncate">{email}</span>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCollaborator(email)}
                    aria-label={`Remove collaborator ${email}`}
                    className="text-zinc-500 hover:text-rose-300 transition-colors"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {isOwner && (
          <form onSubmit={handleAddCollaborator} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              value={collabEmailInput}
              onChange={(e) => {
                setCollabEmailInput(e.target.value);
                if (collabError) setCollabError(null);
              }}
              placeholder="teammate@studio.com"
              aria-label="Collaborator email address"
              className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-[#111315] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Collaborator</span>
            </button>
          </form>
        )}
        {collabError && <p className="text-xs text-rose-300">{collabError}</p>}
      </div>

      {/* Section-Tagged Review Comments */}
      <div className="rounded-lg border border-zinc-800 bg-[#0B0D0F] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <p className="text-xs font-medium text-zinc-200">
            Team Review Notes ({displayedComments.length})
          </p>
        </div>

        {displayedComments.length === 0 ? (
          <p className="text-xs text-zinc-500">
            No review notes yet. Tag a section below to flag estimation risks or handoff reminders for your team.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-800/80">
            {displayedComments.map((comment) => {
              const canDelete = !isCloudSyncedBrief || comment.authorUid === user?.uid || isOwner;
              return (
                <li key={comment.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-semibold text-emerald-400">{comment.sectionTag}</span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="font-medium text-zinc-200">{comment.authorName}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-300 break-words">{comment.body}</p>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteComment(comment)}
                      aria-label="Delete review note"
                      className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition-colors shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <form onSubmit={(e) => void handleAddComment(e)} className="flex flex-col gap-2 sm:flex-row pt-1">
          <select
            value={sectionTag}
            onChange={(e) => setSectionTag(e.target.value as BriefComment['sectionTag'])}
            aria-label="Comment section tag"
            className="sm:w-36 rounded-lg border border-zinc-800 bg-[#111315] px-2.5 py-2 text-xs text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
          >
            {SECTION_TAGS.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            placeholder="Add a team review note (e.g. Confirm Stripe webhook scope before quoting)..."
            aria-label="Team review note text"
            className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-[#111315] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submittingComment}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:border-emerald-500/60 hover:text-emerald-300 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            Post Note
          </button>
        </form>
      </div>
    </section>
  );
}
