import type {
  BriefDraft,
  BriefTemplate,
  ClientQuestion,
  ConfirmedItem,
  DeliverableItem,
  MissingDecision,
  PriorityLevel,
  UnclearPhrase,
} from '../types/brief';
import { generateDiscoverySuggestions } from './discoverySuggestions';
import { conductOfflineResearch } from './researchEngine';

export interface AnalyzeOptions {
  template?: BriefTemplate;
  includeResearch?: boolean;
  priority?: PriorityLevel;
}

function makeId(prefix: string, index: number): string {
  return `${prefix}-${index + 1}`;
}

function findExactMatch(text: string, regex: RegExp): string | null {
  const match = text.match(regex);
  return match ? match[0] : null;
}

function extractSurroundingQuote(text: string, matchText: string): string {
  const idx = text.toLowerCase().indexOf(matchText.toLowerCase());
  if (idx === -1) return matchText;
  const start = Math.max(0, text.lastIndexOf(' ', Math.max(0, idx - 18)) + 1);
  const rawEnd = text.indexOf(' ', Math.min(text.length, idx + matchText.length + 22));
  const end = rawEnd === -1 ? text.length : rawEnd;
  const prefix = start > 0 ? '...' : '';
  const suffix = end < text.length ? '...' : '';
  return `${prefix}${text.slice(start, end).trim()}${suffix}`;
}

interface UnclearRule {
  pattern: RegExp;
  label: string;
  reason: string;
  clarificationNeeded: string;
  questionTopic: string;
  questionText: (quote: string) => string;
}

const UNCLEAR_RULES: UnclearRule[] = [
  {
    pattern: /\b(modern|sleek|clean|minimal(?:ist)?|fresh|nice|cool|professional|stunning|great|good-looking)\b/i,
    label: 'Subjective visual style',
    reason: 'Describes taste rather than concrete layout, brand, or visual standards.',
    clarificationNeeded: 'Reference 2–3 example sites, brand colors, or existing design guidelines.',
    questionTopic: 'Visual Direction',
    questionText: (q) => `When you say "${q}", could you share 2–3 reference sites or brand guidelines that reflect the look you want?`,
  },
  {
    pattern: /\b(quickly|fast|asap|soon|urgently?|right away|immediately|in a hurry|rush)\b/i,
    label: 'Unbounded urgency',
    reason: 'Signals speed without a calendar date, review turnaround, or launch milestone.',
    clarificationNeeded: 'Exact target launch date and how fast feedback/approvals will be returned.',
    questionTopic: 'Timeline & Launch Date',
    questionText: (q) => `What exact calendar date or week are you aiming for with "${q}", and is there a hard external deadline?`,
  },
  {
    pattern: /\b(next month|next week|this month|this week|end of month|if possible)\b/i,
    label: 'Relative or conditional timing',
    reason: 'Depends on unstated calendar anchors or conditional availability.',
    clarificationNeeded: 'Lock down an exact target date and milestone dates for design and content.',
    questionTopic: 'Timeline & Milestones',
    questionText: (q) => `Could you confirm the specific target date you have in mind for "${q}"?`,
  },
  {
    pattern: /\b(simple|basic|small|lightweight|standard|minimal scope|nothing fancy)\b/i,
    label: 'Ambiguous scope qualifier',
    reason: 'Clients and builders often disagree on what counts as "simple" or "standard".',
    clarificationNeeded: 'Explicit list of required pages, user actions, and exclusions.',
    questionTopic: 'Scope Boundaries',
    questionText: (q) => `To make sure we align on "${q}", which exact pages and interactions must be included in version one?`,
  },
  {
    pattern: /\b(maybe|probably|possibly|might|something like|kind of|sort of|etc\.?|and more|and stuff)\b/i,
    label: 'Uncommitted feature hedge',
    reason: 'Leaves optional features unresolved, which affects estimates and build order.',
    clarificationNeeded: 'Decide whether each hedged item is required for launch or deferred to phase two.',
    questionTopic: 'Feature Priority',
    questionText: (q) => `For "${q}", should we include that in the initial launch scope or keep it out of phase one?`,
  },
  {
    pattern: /\b(affordable|cheap|budget-friendly|reasonable|rough cost|ballpark)\b/i,
    label: 'Unspecified commercial range',
    reason: 'Signals price sensitivity without naming a target budget ceiling.',
    clarificationNeeded: 'Target budget range so scope options can be sized realistically.',
    questionTopic: 'Budget Range',
    questionText: (q) => `Do you have a target budget range in mind so we can tailor the scope around "${q}"?`,
  },
];

const NAMED_PAGE_PATTERN =
  /\b(home(?:\s*page)?|about(?:\s*us)?|contact(?:\s*us)?|pricing|features?|projects?|portfolio|services?|blog|shop|store|faq|testimonials?|case\s*studies|dashboard|login|sign\s*up|privacy|terms)\b/gi;

const FEATURE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bcontact\s*form\b|\blead\s*form\b|\binquiry\s*form\b/i, label: 'Contact / lead capture form' },
  { pattern: /\bnewsletter(?:\s*signup)?\b/i, label: 'Newsletter signup' },
  { pattern: /\bstripe\b|\bcheckout\b|\bpayment(?:s)?\b/i, label: 'Payment / checkout integration' },
  { pattern: /\bhubspot\b|\bcrm\b|\bmailchimp\b/i, label: 'CRM / marketing tool integration' },
  { pattern: /\bfilter(?:ing)?\b|\bsearch\b/i, label: 'Filtering or search functionality' },
  { pattern: /\bbooking\b|\bappointment\b|\bcalendar\b|\bscheduling\b/i, label: 'Booking / scheduling flow' },
  { pattern: /\blogin\b|\bsign\s*in\b|\bauth(?:entication)?\b|\buser\s*accounts?\b/i, label: 'User authentication / accounts' },
  { pattern: /\bdark\s*mode\b|\btheme\s*toggle\b/i, label: 'Dark mode support' },
  { pattern: /\bcms\b|\badmin\s*panel\b|\bmanage\s*content\b/i, label: 'Content management / admin editing' },
  { pattern: /\banalytics\b|\bseo\b/i, label: 'Analytics / SEO setup' },
];

const TECH_PATTERN = /\b(react|next\.?js|vue|svelte|wordpress|webflow|shopify|tailwind|html|css|node\.?js|figma)\b/i;

const EXPLICIT_DATE_PATTERN =
  /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|in\s+\d+\s+(?:days?|weeks?|months?)|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|q[1-4]\s+\d{4})\b/i;

const BUDGET_PATTERN =
  /(?:[$€£₹]\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?[kKmM])?|\b\d[\d,]*(?:\s?[kK])?\s?(?:usd|eur|gbp|inr|dollars?)\b)/i;

const CONTENT_OWNER_PATTERN =
  /\b((?:our|my|client|in-house)?\s*(?:copywriter|team|designer|we|i|you)\s+(?:will\s+)?(?:deliver|provide|supply|send|write|handle|have)\s+[^.,!?\n]{3,60}|copy\s+is\s+ready|content\s+is\s+ready|need\s+you\s+to\s+write\s+copy)\b/i;

const DEFINITION_OF_DONE_PATTERN =
  /\b(definition\s+of\s+done|acceptance\s+criteria|lighthouse|wcag|accessibility|browser\s+support|responsive\s+on|deployed\s+to|hosted\s+on|vercel|netlify|revisions?\s+included|qa\s+sign-off)\b/i;

export function analyzeRequestLocally(rawInput: string, options: AnalyzeOptions = {}): BriefDraft {
  const originalRequest = rawInput.trim();
  const now = new Date().toISOString();
  const template = options.template;
  const includeResearch = options.includeResearch !== false;

  if (!originalRequest) {
    throw new Error('Request text cannot be empty.');
  }

  const confirmed: ConfirmedItem[] = [];
  const unclear: UnclearPhrase[] = [];
  const missing: MissingDecision[] = [];
  const deliverables: DeliverableItem[] = [];
  const questions: ClientQuestion[] = [];

  // 1. Project Type & Domain
  const projectTypeMatch = findExactMatch(
    originalRequest,
    /\b((?:b2b\s+saas\s+marketing\s+)?website|(?:web|mobile)\s*app(?:lication)?|landing\s*page|e-?commerce\s*(?:site|store)|portfolio(?:\s*site)?|dashboard|redesign|web\s*portal)\b/i,
  );
  if (projectTypeMatch) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Project Type',
      statement: `Deliverable is a ${projectTypeMatch.toLowerCase()}.`,
      quote: projectTypeMatch,
    });
  }

  const domainMatch = findExactMatch(
    originalRequest,
    /\b(architecture\s+studio|b2b\s+saas|restaurant|bakery|agency|clinic|ecommerce|e-commerce|nonprofit|startup|law\s+firm|fitness\s+studio)\b/i,
  );
  if (domainMatch) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Business Context',
      statement: `Target business context is ${domainMatch}.`,
      quote: extractSurroundingQuote(originalRequest, domainMatch),
    });
  }

  // 2. Explicit Page Count & Named Pages
  const pageCountMatch = findExactMatch(originalRequest, /\b(\d+)\s*[-\s]?(?:pages?|screens?)\b/i);
  const namedPageMatches = Array.from(new Set((originalRequest.match(NAMED_PAGE_PATTERN) ?? []).map((p) => p.trim())));
  const hasPages = Boolean(pageCountMatch || namedPageMatches.length > 0);

  if (pageCountMatch && namedPageMatches.length > 0) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Pages & Structure',
      statement: `${pageCountMatch} specified: ${namedPageMatches.join(', ')}.`,
      quote: extractSurroundingQuote(originalRequest, namedPageMatches[0]),
    });
  } else if (pageCountMatch) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Pages & Structure',
      statement: `Total page count explicitly stated as ${pageCountMatch}.`,
      quote: extractSurroundingQuote(originalRequest, pageCountMatch),
    });
  } else if (namedPageMatches.length > 0) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Pages & Structure',
      statement: `Named pages requested: ${namedPageMatches.join(', ')}.`,
      quote: extractSurroundingQuote(originalRequest, namedPageMatches[0]),
    });
  }

  // 3. Explicit Features & Technology
  const confirmedFeatures: string[] = [];
  for (const feat of FEATURE_PATTERNS) {
    const m = findExactMatch(originalRequest, feat.pattern);
    if (m) {
      confirmedFeatures.push(feat.label);
      confirmed.push({
        id: makeId('conf', confirmed.length),
        category: 'Feature',
        statement: `${feat.label} requested.`,
        quote: extractSurroundingQuote(originalRequest, m),
      });
    }
  }

  const techMatch = findExactMatch(originalRequest, TECH_PATTERN);
  if (techMatch) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Technology',
      statement: `Build must use ${techMatch}.`,
      quote: extractSurroundingQuote(originalRequest, techMatch),
    });
  }

  // 4. Content & Assets Ownership
  const contentMatch = findExactMatch(originalRequest, CONTENT_OWNER_PATTERN);
  if (contentMatch) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Content & Assets',
      statement: `Content responsibility stated: ${contentMatch.trim()}.`,
      quote: contentMatch.trim(),
    });
  }

  // 5. Explicit Calendar Dates / Concrete Timeframes
  const dateMatches = originalRequest.match(new RegExp(EXPLICIT_DATE_PATTERN.source, 'gi')) ?? [];
  const firstDate = dateMatches[0];
  if (firstDate) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Timeline',
      statement: `Explicit date/milestone referenced (${dateMatches.join(', ')}).`,
      quote: extractSurroundingQuote(originalRequest, firstDate),
    });
  }

  // 6. Explicit Budget
  const budgetMatch = findExactMatch(originalRequest, BUDGET_PATTERN);
  if (budgetMatch) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Budget',
      statement: `Budget limit stated as ${budgetMatch}.`,
      quote: extractSurroundingQuote(originalRequest, budgetMatch),
    });
  }

  // 7. Definition of Done
  const dodMatch = findExactMatch(originalRequest, DEFINITION_OF_DONE_PATTERN);
  if (dodMatch) {
    confirmed.push({
      id: makeId('conf', confirmed.length),
      category: 'Definition of Done',
      statement: `Acceptance / technical standard stated (${dodMatch}).`,
      quote: extractSurroundingQuote(originalRequest, dodMatch),
    });
  }

  // 8. Scan Unclear Wording
  const seenUnclearPhrases = new Set<string>();
  for (const rule of UNCLEAR_RULES) {
    const regex = new RegExp(rule.pattern.source, 'gi');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(originalRequest)) !== null) {
      const exactPhrase = match[0];
      const norm = exactPhrase.toLowerCase();
      if (seenUnclearPhrases.has(norm)) continue;
      seenUnclearPhrases.add(norm);

      const quote = extractSurroundingQuote(originalRequest, exactPhrase);
      unclear.push({
        id: makeId('unclear', unclear.length),
        phrase: exactPhrase,
        quote,
        reason: rule.reason,
        clarificationNeeded: rule.clarificationNeeded,
      });

      questions.push({
        id: makeId('q', questions.length),
        topic: rule.questionTopic,
        question: rule.questionText(exactPhrase),
        priority: rule.questionTopic.includes('Timeline') ? 'high' : 'medium',
        included: true,
      });
    }
  }

  // 9. Audit Missing Decisions across core pillars
  if (!hasPages) {
    missing.push({
      id: makeId('miss', missing.length),
      area: 'Pages & Sitemap',
      impact: 'No page count or page list is specified.',
      whyItMatters: 'Guessing between a 1-page landing site and a 6-page site changes effort by 3–5x.',
      priority: 'high',
    });
    questions.push({
      id: makeId('q', questions.length),
      topic: 'Pages & Sitemap',
      question: 'Which specific pages or sections do you need (for example: Home, About, Services, Pricing, Contact)?',
      priority: 'high',
      included: true,
    });
  }

  if (confirmedFeatures.length === 0) {
    missing.push({
      id: makeId('miss', missing.length),
      area: 'Core Features & Functionality',
      impact: 'Does not specify what visitors or admins need to do on the site.',
      whyItMatters: 'Forms, bookings, logins, CMS editing, and payments require dedicated architecture and testing.',
      priority: 'high',
    });
    questions.push({
      id: makeId('q', questions.length),
      topic: 'Features & Actions',
      question: 'What must the website actually do for visitors and your team (forms, booking, payments, CMS editing, analytics)?',
      priority: 'high',
      included: true,
    });
  }

  if (!contentMatch) {
    missing.push({
      id: makeId('miss', missing.length),
      area: 'Content & Media Ownership',
      impact: 'Not stated who will write copy, supply photos, or provide brand assets.',
      whyItMatters: 'Missing copy and photography are the #1 cause of stalled freelance launches.',
      priority: 'high',
    });
    questions.push({
      id: makeId('q', questions.length),
      topic: 'Content & Assets',
      question: 'Will you provide finished text, logo files, and photography, or should copywriting and sourcing be included?',
      priority: 'high',
      included: true,
    });
  }

  if (dateMatches.length === 0) {
    missing.push({
      id: makeId('miss', missing.length),
      area: 'Target Deadline & Milestones',
      impact: 'No concrete launch date or review milestone is stated.',
      whyItMatters: 'Without an agreed date and feedback turnaround window, delivery expectations drift.',
      priority: 'high',
    });
    const alreadyAskedTimeline = questions.some((q) => q.topic.toLowerCase().includes('timeline'));
    if (!alreadyAskedTimeline) {
      questions.push({
        id: makeId('q', questions.length),
        topic: 'Deadline & Milestones',
        question: 'What is your target launch date, and when will final content and approvals be ready?',
        priority: 'high',
        included: true,
      });
    }
  }

  if (!dodMatch) {
    missing.push({
      id: makeId('miss', missing.length),
      area: 'Definition of Done & Handoff',
      impact: 'No acceptance criteria, hosting destination, or revision boundary is stated.',
      whyItMatters: 'Without a shared finish line, post-launch tweaks can blur into unpaid scope creep.',
      priority: 'medium',
    });
    questions.push({
      id: makeId('q', questions.length),
      topic: 'Definition of Done',
      question: 'What defines "done" for launch (mobile responsiveness, hosting/domain setup, SEO basics, number of revision rounds)?',
      priority: 'medium',
      included: true,
    });
  }

  if (!budgetMatch) {
    missing.push({
      id: makeId('miss', missing.length),
      area: 'Budget & Commercial Terms',
      impact: 'No target budget or payment constraint is included.',
      whyItMatters: 'Knowing budget bounds avoids proposing over-engineered solutions.',
      priority: 'medium',
    });
    const alreadyAskedBudget = questions.some((q) => q.topic.toLowerCase().includes('budget'));
    if (!alreadyAskedBudget) {
      questions.push({
        id: makeId('q', questions.length),
        topic: 'Budget',
        question: 'What budget range have you allocated for this project?',
        priority: 'medium',
        included: true,
      });
    }
  }

  // 10. Deliverables Checklist (strictly grounded: confirmed items vs discovery gates)
  if (unclear.length > 0 || missing.length > 0) {
    deliverables.push({
      id: makeId('del', deliverables.length),
      label: `Resolve ${missing.length} missing decision${missing.length === 1 ? '' : 's'} and clarify ${unclear.length} ambiguous phrase${unclear.length === 1 ? '' : 's'} before build starts`,
      basis: 'discovery',
      priority: 'high',
      completed: false,
    });
  }

  if (namedPageMatches.length > 0) {
    deliverables.push({
      id: makeId('del', deliverables.length),
      label: `Design and build confirmed pages (${namedPageMatches.join(', ')})`,
      basis: 'confirmed',
      priority: 'high',
      completed: false,
    });
  } else if (pageCountMatch) {
    deliverables.push({
      id: makeId('del', deliverables.length),
      label: `Build ${pageCountMatch} structure once exact page names are confirmed`,
      basis: 'confirmed',
      priority: 'high',
      completed: false,
    });
  } else {
    deliverables.push({
      id: makeId('del', deliverables.length),
      label: 'Confirm sitemap and page count with client before UI layout',
      basis: 'discovery',
      priority: 'high',
      completed: false,
    });
  }

  for (const feat of confirmedFeatures) {
    deliverables.push({
      id: makeId('del', deliverables.length),
      label: `Implement and test confirmed feature: ${feat}`,
      basis: 'confirmed',
      priority: 'high',
      completed: false,
    });
  }

  if (techMatch) {
    deliverables.push({
      id: makeId('del', deliverables.length),
      label: `Set up project repository and production build using ${techMatch}`,
      basis: 'confirmed',
      priority: 'medium',
      completed: false,
    });
  }

  if (contentMatch) {
    deliverables.push({
      id: makeId('del', deliverables.length),
      label: 'Integrate client-supplied copy and assets upon receipt',
      basis: 'confirmed',
      priority: 'medium',
      completed: false,
    });
  } else {
    deliverables.push({
      id: makeId('del', deliverables.length),
      label: 'Collect final copy, logo assets, and imagery from agreed owner',
      basis: 'discovery',
      priority: 'high',
      completed: false,
    });
  }

  deliverables.push({
    id: makeId('del', deliverables.length),
    label: 'Agree on Definition of Done (QA checklist, hosting target, and revision rounds)',
    basis: 'discovery',
    priority: 'medium',
    completed: false,
  });

  // Merge template starter items as discovery items if a template is active
  if (template && template.id !== 'none') {
    for (const del of template.starterDeliverables) {
      if (!deliverables.some((d) => d.label.toLowerCase() === del.label.toLowerCase())) {
        deliverables.push({
          id: makeId('del', deliverables.length),
          label: del.label,
          basis: 'discovery',
          priority: del.priority,
          completed: false,
        });
      }
    }
    for (const q of template.starterQuestions) {
      if (!questions.some((existing) => existing.question.toLowerCase() === q.question.toLowerCase())) {
        questions.push({
          id: makeId('q', questions.length),
          topic: q.topic,
          question: q.question,
          priority: q.priority,
          included: true,
        });
      }
    }
  }

  // Derive clean descriptive title without inventing scope or duplicating domain
  let title = 'Draft Project Brief';
  if (projectTypeMatch && domainMatch && !projectTypeMatch.toLowerCase().includes(domainMatch.toLowerCase())) {
    title = `${capitalizeWords(domainMatch)} ${capitalizeWords(projectTypeMatch)} Brief`;
  } else if (projectTypeMatch) {
    title = `${capitalizeWords(projectTypeMatch)} Brief`;
  } else {
    const firstWords = originalRequest.split(/\s+/).slice(0, 5).join(' ');
    title = `Brief: ${firstWords}${originalRequest.split(/\s+/).length > 5 ? '...' : ''}`;
  }

  const researchFindings = includeResearch ? conductOfflineResearch(originalRequest) : [];
  const discoverySuggestions = generateDiscoverySuggestions(missing, unclear);
  const briefPriority: PriorityLevel = options.priority ?? template?.defaultPriority ?? 'medium';

  return {
    id: `brief-${Date.now()}`,
    title,
    originalRequest,
    createdAt: now,
    updatedAt: now,
    engine: 'local',
    priority: briefPriority,
    templateId: template?.id ?? 'none',
    collaboratorEmails: [],
    confirmed,
    unclear,
    missing,
    deliverables,
    questions,
    researchFindings,
    discoverySuggestions,
  };
}

function capitalizeWords(str: string): string {
  return str.replace(/\b\w/g, (c) => c.toUpperCase());
}
