import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRequestLocally } from './briefAnalyzer';
import { formatClientQuestionsEmail, formatFullBriefMarkdown } from './briefFormatter';
import { compareBriefRequests, computeWordDiff } from './changeAnalysis';
import { appendFollowUpToThread, createChatThreadFromBrief, filterChatThreads } from './chatHistory';
import { generateDiscoverySuggestions } from './discoverySuggestions';
import { conductOfflineResearch } from './researchEngine';
import { BUILTIN_TEMPLATES } from './templates';

test('canonical vague request separates facts from unclear wording and missing decisions', () => {
  const brief = analyzeRequestLocally('Build a modern website quickly');

  assert.equal(brief.originalRequest, 'Build a modern website quickly');
  assert.ok(brief.confirmed.some((c) => c.quote.toLowerCase() === 'website'));

  // Must NOT invent unstated pages or deadlines in confirmed items
  assert.equal(
    brief.confirmed.some((c) => /page|deadline|budget|copy/i.test(c.category)),
    false,
  );

  // Must flag "modern" and "quickly" as unclear wording with exact quotes
  const unclearPhrases = brief.unclear.map((u) => u.phrase.toLowerCase());
  assert.ok(unclearPhrases.includes('modern'));
  assert.ok(unclearPhrases.includes('quickly'));

  // Must flag missing pages, features, content ownership, deadline, and definition of done
  const missingAreas = brief.missing.map((m) => m.area);
  assert.ok(missingAreas.includes('Pages & Sitemap'));
  assert.ok(missingAreas.includes('Core Features & Functionality'));
  assert.ok(missingAreas.includes('Content & Media Ownership'));
  assert.ok(missingAreas.includes('Target Deadline & Milestones'));
  assert.ok(missingAreas.includes('Definition of Done & Handoff'));

  assert.ok(brief.deliverables.length >= 2);
  assert.ok(brief.questions.length >= 4);
  assert.ok(brief.researchFindings.length >= 1);
  assert.ok(brief.discoverySuggestions.length >= 4);
  assert.equal(brief.priority, 'medium');
  assert.ok(brief.missing.every((m) => ['high', 'medium', 'low'].includes(m.priority)));
  assert.ok(brief.deliverables.every((d) => ['high', 'medium', 'low'].includes(d.priority)));
  assert.ok(brief.questions.every((q) => ['high', 'medium', 'low'].includes(q.priority)));
});

test('detailed request confirms explicit pages, integrations, copy owner, date, and budget', () => {
  const input =
    'We need a 5-page B2B SaaS marketing website (Home, Features, Pricing, About, Contact) built with React. Must include a Stripe checkout link and HubSpot lead form. Our copywriter will deliver final text by October 12, launching November 6, 2026. Budget cap is $4,500.';

  const brief = analyzeRequestLocally(input);

  assert.ok(brief.confirmed.some((c) => c.category === 'Pages & Structure' && c.statement.includes('5-page')));
  assert.ok(brief.confirmed.some((c) => c.category === 'Feature' && /Stripe|Payment/i.test(c.statement)));
  assert.ok(brief.confirmed.some((c) => c.category === 'Feature' && /CRM/i.test(c.statement)));
  assert.ok(brief.confirmed.some((c) => c.category === 'Technology' && /React/i.test(c.statement)));
  assert.ok(brief.confirmed.some((c) => c.category === 'Content & Assets'));
  assert.ok(brief.confirmed.some((c) => c.category === 'Timeline' && /October 12/i.test(c.statement)));
  assert.ok(brief.confirmed.some((c) => c.category === 'Budget' && c.statement.includes('$4,500')));
  assert.equal(brief.title, 'B2B SaaS Marketing Website Brief');
  assert.equal(
    brief.confirmed.some((c) => c.category === 'Content & Assets' && c.statement.includes('and we target')),
    false,
  );

  // Missing decisions should no longer list Pages, Features, Content, Timeline, or Budget
  const missingAreas = brief.missing.map((m) => m.area);
  assert.equal(missingAreas.includes('Pages & Sitemap'), false);
  assert.equal(missingAreas.includes('Core Features & Functionality'), false);
  assert.equal(missingAreas.includes('Content & Media Ownership'), false);
  assert.equal(missingAreas.includes('Target Deadline & Milestones'), false);
  assert.equal(missingAreas.includes('Budget & Commercial Terms'), false);
  assert.ok(missingAreas.includes('Definition of Done & Handoff'));
});

test('template selection merges starter deliverables/questions and sets priority', () => {
  const saasTemplate = BUILTIN_TEMPLATES.find((t) => t.id === 'saas-marketing');
  assert.ok(saasTemplate);

  const brief = analyzeRequestLocally('Build a modern website quickly', {
    template: saasTemplate,
    includeResearch: false,
  });

  assert.equal(brief.templateId, 'saas-marketing');
  assert.equal(brief.priority, 'high');
  assert.equal(brief.researchFindings.length, 0);
  assert.ok(brief.deliverables.some((d) => d.label.includes('conversion goals')));
  assert.ok(brief.questions.some((q) => q.topic === 'Analytics & CRM'));
});

test('research engine returns topic-specific and baseline official references', () => {
  const findings = conductOfflineResearch('Need a React web app with login and Stripe checkout');
  assert.ok(findings.some((f) => f.id === 'res-payments'));
  assert.ok(findings.some((f) => f.id === 'res-security'));
  assert.ok(findings.some((f) => f.id === 'res-web-baseline'));
  assert.ok(findings.every((f) => f.sources.length > 0 && f.sources.every((s) => s.url.startsWith('https://'))));
});

test('discovery suggestions map missing gaps and vague style terms to actionable artifacts', () => {
  const brief = analyzeRequestLocally('Build a modern website quickly');
  const suggestions = generateDiscoverySuggestions(brief.missing, brief.unclear);
  assert.ok(suggestions.some((s) => s.missingArea === 'Pages & Sitemap'));
  assert.ok(suggestions.some((s) => s.missingArea === 'Visual Style Reference'));
  assert.ok(suggestions.every((s) => s.whereToLook.length > 0 && s.artifactToRequest.length > 0));
});

test('change analysis diffs text and identifies added requirements and resolved missing gaps', () => {
  const diff = computeWordDiff('Build a modern website quickly', 'Build a 4-page website');
  assert.ok(diff.some((t) => t.status === 'removed' && t.text === 'modern'));
  assert.ok(diff.some((t) => t.status === 'added' && t.text === '4-page'));

  const result = compareBriefRequests(
    'Build a modern website quickly',
    'Build a 4-page website (Home, Services, Pricing, Contact) with a contact form. Our team supplies copy by November 14, 2026.',
  );

  assert.ok(result.addedConfirmed.some((c) => c.category === 'Pages & Structure'));
  assert.ok(result.addedConfirmed.some((c) => c.category === 'Feature'));
  assert.ok(result.resolvedUnclear.some((u) => u.phrase.toLowerCase() === 'modern'));
  assert.ok(result.resolvedMissing.some((m) => m.area === 'Pages & Sitemap'));
  assert.ok(result.resolvedMissing.some((m) => m.area === 'Target Deadline & Milestones'));
  assert.ok(result.remainingMissing.some((m) => m.area === 'Definition of Done & Handoff'));
});

test('empty request throws validation error', () => {
  assert.throws(() => analyzeRequestLocally('   '), /empty/i);
});

test('formatters preserve original quote, confirmed items, research references, and priority labels', () => {
  const brief = analyzeRequestLocally('Build a modern website quickly');
  const md = formatFullBriefMarkdown(brief);
  const email = formatClientQuestionsEmail(brief);

  assert.ok(md.includes('> "Build a modern website quickly"'));
  assert.ok(md.includes('## Confirmed Requirements'));
  assert.ok(md.includes('## Unclear Wording'));
  assert.ok(md.includes('## Missing Decisions'));
  assert.ok(md.includes('## Research Findings & References'));
  assert.ok(md.includes('## Requirement Discovery Suggestions'));
  assert.ok(md.includes('## Deliverables Checklist'));
  assert.ok(md.includes('## Questions for the Client'));
  assert.ok(md.includes('[HIGH]') || md.includes('[MEDIUM]'));

  assert.ok(email.includes('"Build a modern website quickly"'));
  assert.ok(email.includes('1. ['));
});

test('chat history creates threads from briefs, appends follow-ups, and filters by search query', () => {
  const initialBrief = analyzeRequestLocally('Build a modern website quickly');
  const thread = createChatThreadFromBrief(initialBrief);

  assert.equal(thread.messages.length, 2);
  assert.equal(thread.messages[0]?.role, 'client');
  assert.equal(thread.messages[1]?.role, 'briefready');

  const followUp = '4 pages (Home, Services, Pricing, Contact). Launch November 14, 2026.';
  const updatedBrief = analyzeRequestLocally(`${initialBrief.originalRequest}\n\n${followUp}`);
  const { thread: nextThread, combinedRequestText } = appendFollowUpToThread({
    thread,
    followUpText: followUp,
    updatedBrief,
  });

  assert.ok(combinedRequestText.includes('November 14, 2026'));
  assert.equal(nextThread.messages.length, 4);
  assert.ok(nextThread.messages[3]?.text.includes('added'));

  assert.equal(filterChatThreads([nextThread], 'November').length, 1);
  assert.equal(filterChatThreads([nextThread], 'nonexistent-keyword').length, 0);
});
