import type { SampleRequest } from '../types/brief';

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'vague-chat',
    label: 'Vague 5-word chat',
    channel: 'Chat message',
    summary: 'Leaves out pages, features, content owner, deadline, and done criteria',
    text: 'Build a modern website quickly',
  },
  {
    id: 'studio-dm',
    label: 'Half-scoped studio DM',
    channel: 'WhatsApp / Slack',
    summary: 'Names three pages, hedges on features, gives an unclear timeline',
    text: 'Hey! Can you put together a clean website for our architecture studio? We need Home, Projects, and Contact pages, maybe a newsletter signup and project filter. Hoping to launch before our trade show next month if possible. Let me know rough cost!',
  },
  {
    id: 'saas-email',
    label: 'Detailed client email',
    channel: 'Email thread',
    summary: 'Explicit pages, integrations, copy owner, launch date, and budget cap',
    text: 'Hi team, we need a 5-page B2B SaaS marketing website (Home, Features, Pricing, About, Contact) built with React. It must include a Stripe checkout link on Pricing, a HubSpot lead form on Contact, and dark mode support. Our copywriter will deliver final text and brand SVGs by October 12, and we target launch on November 6, 2026. Budget cap is $4,500.',
  },
];
