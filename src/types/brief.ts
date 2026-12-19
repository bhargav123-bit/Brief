export type AnalysisEngine = 'local' | 'gemini';
export type PriorityLevel = 'high' | 'medium' | 'low';

export interface ConfirmedItem {
  id: string;
  category: string;
  statement: string;
  quote: string;
}

export interface UnclearPhrase {
  id: string;
  phrase: string;
  quote: string;
  reason: string;
  clarificationNeeded: string;
}

export interface MissingDecision {
  id: string;
  area: string;
  impact: string;
  whyItMatters: string;
  priority: PriorityLevel;
}

export interface DeliverableItem {
  id: string;
  label: string;
  basis: 'confirmed' | 'discovery';
  priority: PriorityLevel;
  completed: boolean;
}

export interface ClientQuestion {
  id: string;
  topic: string;
  question: string;
  priority: PriorityLevel;
  included: boolean;
}

export interface ResearchSource {
  title: string;
  url: string;
}

export interface ResearchFinding {
  id: string;
  topic: string;
  summary: string;
  sources: ResearchSource[];
}

export interface DiscoverySuggestion {
  id: string;
  missingArea: string;
  whereToLook: string;
  artifactToRequest: string;
  suggestedQuestion: string;
}

export interface BriefDraft {
  id: string;
  title: string;
  originalRequest: string;
  createdAt: string;
  updatedAt: string;
  engine: AnalysisEngine;
  priority: PriorityLevel;
  templateId: string;
  collaboratorEmails: string[];
  ownerId?: string;
  ownerEmail?: string;
  confirmed: ConfirmedItem[];
  unclear: UnclearPhrase[];
  missing: MissingDecision[];
  deliverables: DeliverableItem[];
  questions: ClientQuestion[];
  researchFindings: ResearchFinding[];
  discoverySuggestions: DiscoverySuggestion[];
}

export interface BriefTemplate {
  id: string;
  name: string;
  description: string;
  defaultPriority: PriorityLevel;
  starterDeliverables: Array<{ label: string; priority: PriorityLevel }>;
  starterQuestions: Array<{ topic: string; question: string; priority: PriorityLevel }>;
}

export interface BriefComment {
  id: string;
  briefId: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  sectionTag: 'General' | 'Confirmed' | 'Unclear' | 'Missing' | 'Deliverables' | 'Questions';
  body: string;
  createdAt: string;
}

export interface DiffToken {
  text: string;
  status: 'unchanged' | 'added' | 'removed';
}

export interface ChangeComparisonResult {
  originalText: string;
  updatedText: string;
  diffTokens: DiffToken[];
  addedConfirmed: ConfirmedItem[];
  removedConfirmed: ConfirmedItem[];
  newUnclear: UnclearPhrase[];
  resolvedUnclear: UnclearPhrase[];
  resolvedMissing: MissingDecision[];
  remainingMissing: MissingDecision[];
  summary: string;
}

export interface SampleRequest {
  id: string;
  label: string;
  channel: string;
  summary: string;
  text: string;
}

export interface ChatMessage {
  id: string;
  role: 'client' | 'briefready';
  text: string;
  timestamp: string;
  summary?: string;
}

export interface ChatThread {
  id: string;
  title: string;
  briefId: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
  ownerId?: string;
}
