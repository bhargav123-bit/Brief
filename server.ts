import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const BRIEF_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short factual brief title based only on stated project type/domain.' },
    priority: { type: 'string', enum: ['high', 'medium', 'low'] },
    confirmed: {
      type: 'array',
      description: 'Facts explicitly stated in the request with exact verbatim quotes. Never invent unstated scope.',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          statement: { type: 'string' },
          quote: { type: 'string' },
        },
        required: ['category', 'statement', 'quote'],
      },
    },
    unclear: {
      type: 'array',
      description: 'Subjective, vague, or unbounded phrases quoted verbatim from the request.',
      items: {
        type: 'object',
        properties: {
          phrase: { type: 'string' },
          quote: { type: 'string' },
          reason: { type: 'string' },
          clarificationNeeded: { type: 'string' },
        },
        required: ['phrase', 'quote', 'reason', 'clarificationNeeded'],
      },
    },
    missing: {
      type: 'array',
      description: 'Missing decisions such as pages, features, content ownership, deadline, definition of done, or budget.',
      items: {
        type: 'object',
        properties: {
          area: { type: 'string' },
          impact: { type: 'string' },
          whyItMatters: { type: 'string' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['area', 'impact', 'whyItMatters', 'priority'],
      },
    },
    deliverables: {
      type: 'array',
      description: 'Actionable checklist items separating confirmed scope from discovery items.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          basis: { type: 'string', enum: ['confirmed', 'discovery'] },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['label', 'basis', 'priority'],
      },
    },
    questions: {
      type: 'array',
      description: 'Targeted questions for the client to resolve unclear wording and missing decisions.',
      items: {
        type: 'object',
        properties: {
          topic: { type: 'string' },
          question: { type: 'string' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['topic', 'question', 'priority'],
      },
    },
    discoverySuggestions: {
      type: 'array',
      description: 'Practical places and client artifacts to check to uncover missing requirements.',
      items: {
        type: 'object',
        properties: {
          missingArea: { type: 'string' },
          whereToLook: { type: 'string' },
          artifactToRequest: { type: 'string' },
          suggestedQuestion: { type: 'string' },
        },
        required: ['missingArea', 'whereToLook', 'artifactToRequest', 'suggestedQuestion'],
      },
    },
  },
  required: ['title', 'priority', 'confirmed', 'unclear', 'missing', 'deliverables', 'questions', 'discoverySuggestions'],
};

const SYSTEM_INSTRUCTION = [
  'You are BriefReady, a disciplined scoping assistant for freelancers and small product teams.',
  'Analyze the pasted client project request with strict honesty:',
  '1. Never invent or guess unstated pages, features, timelines, content owners, budgets, or acceptance criteria as facts.',
  '2. Every item in "confirmed" must be explicitly stated in the original request and include an exact verbatim quote.',
  '3. Every vague or subjective term (like "modern", "quickly", "clean", "ASAP", "simple", "maybe") must go into "unclear" with its exact verbatim quote and why it creates ambiguity.',
  '4. Check for missing decisions across: Pages & Sitemap, Core Features & Functionality, Content & Media Ownership, Target Deadline & Milestones, Definition of Done & Handoff, and Budget. Assign realistic priority ("high", "medium", or "low").',
  '5. In "deliverables", mark discovery/clarification steps as basis="discovery" and explicitly confirmed build tasks as basis="confirmed".',
  '6. Generate clear, polite client questions targeting each ambiguity and missing decision.',
  '7. Populate "discoverySuggestions" with practical sources (existing site, analytics, brand Drive, registrar, CRM) where the missing decisions can be uncovered.',
].join(' ');

function normalizePriority(val: unknown, fallback: 'high' | 'medium' | 'low' = 'medium'): 'high' | 'medium' | 'low' {
  if (val === 'high' || val === 'medium' || val === 'low') return val;
  return fallback;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/analyze', async (req, res) => {
    const requestText = typeof req.body?.requestText === 'string' ? req.body.requestText.trim() : '';
    const researchBeforeResults = req.body?.researchBeforeResults !== false;
    const templateId = typeof req.body?.templateId === 'string' ? req.body.templateId : 'none';
    const templateContext = typeof req.body?.templateContext === 'string' ? req.body.templateContext.trim() : '';

    if (!requestText) {
      res.status(400).json({ error: 'Please paste a client project request before analyzing.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in Settings > Secrets. Add a Gemini API key or switch to the Local Parser.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const researchFindings: Array<{
        id: string;
        topic: string;
        summary: string;
        sources: Array<{ title: string; url: string }>;
      }> = [];
      let researchSummaryForPrompt = '';

      if (researchBeforeResults) {
        const researchInteraction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: `Before drafting a project scope brief for this client message, research relevant technical standards, compliance considerations, or platform documentation that affect scoping:\n\n"${requestText}"\n\nProvide 2-3 concise factual scoping insights grounded in official web sources.`,
          tools: [{ type: 'google_search' }],
          store: false,
        });

        const citationsMap = new Map<string, { title: string; url: string }>();
        for (const step of researchInteraction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'text') {
                for (const ann of block.annotations ?? []) {
                  if (ann.type === 'url_citation' && ann.url && !citationsMap.has(ann.url)) {
                    citationsMap.set(ann.url, {
                      title: ann.title || ann.url,
                      url: ann.url,
                    });
                  }
                }
              }
            }
          }
        }

        const researchText = researchInteraction.output_text?.trim() || '';
        const sources = Array.from(citationsMap.values()).slice(0, 6);
        if (researchText || sources.length > 0) {
          researchSummaryForPrompt = researchText;
          researchFindings.push({
            id: 'res-gemini-1',
            topic: 'Grounded Technical & Scoping Research',
            summary: researchText.slice(0, 600),
            sources,
          });
        }
      }

      const promptParts = [
        `Analyze this client project request and return the structured draft brief JSON:\n\n"""\n${requestText}\n"""`,
      ];
      if (templateContext) {
        promptParts.push(`Selected project template context (add starter checks only as discovery items, never as confirmed facts): ${templateContext}`);
      }
      if (researchSummaryForPrompt) {
        promptParts.push(`Pre-analysis research context (use only to sharpen questions and discovery suggestions, never as confirmed client facts):\n${researchSummaryForPrompt}`);
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: promptParts.join('\n\n'),
        system_instruction: SYSTEM_INSTRUCTION,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BRIEF_SCHEMA,
        },
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawOutput);
      const now = new Date().toISOString();

      res.json({
        id: `brief-${Date.now()}`,
        title: parsed.title || 'Draft Project Brief',
        originalRequest: requestText,
        createdAt: now,
        updatedAt: now,
        engine: 'gemini',
        priority: normalizePriority(parsed.priority, 'medium'),
        templateId,
        collaboratorEmails: [],
        confirmed: (parsed.confirmed ?? []).map((item: { category: string; statement: string; quote: string }, i: number) => ({
          id: `conf-${i + 1}`,
          category: item.category,
          statement: item.statement,
          quote: item.quote,
        })),
        unclear: (
          parsed.unclear ?? []
        ).map((item: { phrase: string; quote: string; reason: string; clarificationNeeded: string }, i: number) => ({
          id: `unclear-${i + 1}`,
          phrase: item.phrase,
          quote: item.quote,
          reason: item.reason,
          clarificationNeeded: item.clarificationNeeded,
        })),
        missing: (
          parsed.missing ?? []
        ).map((item: { area: string; impact: string; whyItMatters: string; priority?: unknown }, i: number) => ({
          id: `miss-${i + 1}`,
          area: item.area,
          impact: item.impact,
          whyItMatters: item.whyItMatters,
          priority: normalizePriority(item.priority, 'high'),
        })),
        deliverables: (
          parsed.deliverables ?? []
        ).map((item: { label: string; basis: 'confirmed' | 'discovery'; priority?: unknown }, i: number) => ({
          id: `del-${i + 1}`,
          label: item.label,
          basis: item.basis === 'confirmed' ? 'confirmed' : 'discovery',
          priority: normalizePriority(item.priority, 'medium'),
          completed: false,
        })),
        questions: (
          parsed.questions ?? []
        ).map((item: { topic: string; question: string; priority?: unknown }, i: number) => ({
          id: `q-${i + 1}`,
          topic: item.topic,
          question: item.question,
          priority: normalizePriority(item.priority, 'medium'),
          included: true,
        })),
        researchFindings,
        discoverySuggestions: (
          parsed.discoverySuggestions ?? []
        ).map(
          (
            item: {
              missingArea: string;
              whereToLook: string;
              artifactToRequest: string;
              suggestedQuestion: string;
            },
            i: number,
          ) => ({
            id: `disc-${i + 1}`,
            missingArea: item.missingArea,
            whereToLook: item.whereToLook,
            artifactToRequest: item.artifactToRequest,
            suggestedQuestion: item.suggestedQuestion,
          }),
        ),
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === 'number' ? errObj.status : 500;
      const message =
        errObj?.message || 'Unable to reach Gemini API. Verify your GEMINI_API_KEY in Settings > Secrets or use the Local Parser.';
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BriefReady server listening on http://localhost:${PORT}`);
  });
}

startServer();
