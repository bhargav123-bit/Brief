import type { BriefTemplate } from '../types/brief';

export const BUILTIN_TEMPLATES: BriefTemplate[] = [
  {
    id: 'none',
    name: 'No Template (Pure Extraction)',
    description: 'Extract only from the pasted message without adding preset checklist items.',
    defaultPriority: 'medium',
    starterDeliverables: [],
    starterQuestions: [],
  },
  {
    id: 'saas-marketing',
    name: 'SaaS Marketing Website',
    description: 'Adds discovery baselines for conversion tracking, pricing tier clarity, and CMS handoff.',
    defaultPriority: 'high',
    starterDeliverables: [
      { label: 'Audit conversion goals and lead capture routing (CRM / email)', priority: 'high' },
      { label: 'Confirm responsive breakpoints and Core Web Vitals launch baseline', priority: 'medium' },
    ],
    starterQuestions: [
      {
        topic: 'Analytics & CRM',
        question: 'Which analytics tool or CRM should form submissions and CTA clicks connect to at launch?',
        priority: 'high',
      },
    ],
  },
  {
    id: 'portfolio-studio',
    name: 'Studio / Portfolio Showcase',
    description: 'Adds asset sizing, case study structure, and photography credit checks.',
    defaultPriority: 'medium',
    starterDeliverables: [
      { label: 'Confirm project case-study structure and image resolution standards', priority: 'medium' },
      { label: 'Verify domain DNS transfer window and SSL setup', priority: 'low' },
    ],
    starterQuestions: [
      {
        topic: 'Case Study Media',
        question: 'How many portfolio projects are launching on day one, and do you have high-res images ready?',
        priority: 'high',
      },
    ],
  },
  {
    id: 'ecommerce-store',
    name: 'E-Commerce Storefront',
    description: 'Covers product catalog CSVs, tax/shipping rules, and payment gateway onboarding.',
    defaultPriority: 'high',
    starterDeliverables: [
      { label: 'Verify product catalog schema, SKUs, and tax/shipping zones', priority: 'high' },
      { label: 'Test live payment gateway sandbox and order confirmation emails', priority: 'high' },
    ],
    starterQuestions: [
      {
        topic: 'Catalog & Shipping',
        question: 'How many SKUs will launch initially, and which shipping regions and tax rules apply?',
        priority: 'high',
      },
    ],
  },
  {
    id: 'web-app-mvp',
    name: 'Web App / Dashboard MVP',
    description: 'Adds user role boundaries, data persistence, and staging acceptance checks.',
    defaultPriority: 'high',
    starterDeliverables: [
      { label: 'Define user roles, permissions, and authentication method', priority: 'high' },
      { label: 'Prepare staging environment for client acceptance sign-off', priority: 'medium' },
    ],
    starterQuestions: [
      {
        topic: 'User Roles',
        question: 'Which distinct user roles need access in v1, and what actions are restricted per role?',
        priority: 'high',
      },
    ],
  },
];
