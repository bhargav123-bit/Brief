import type { ResearchFinding } from '../types/brief';

export function conductOfflineResearch(requestText: string): ResearchFinding[] {
  const lower = requestText.toLowerCase();
  const findings: ResearchFinding[] = [];

  if (/\b(stripe|checkout|payment|e-?commerce|store|shop)\b/i.test(lower)) {
    findings.push({
      id: 'res-payments',
      topic: 'Payment & Checkout Compliance',
      summary:
        'Hosted checkout flows (such as Stripe Checkout) reduce PCI-DSS scope compared to custom card forms, and require webhook verification plus refund/tax configuration before launch.',
      sources: [
        { title: 'Stripe Checkout Documentation', url: 'https://docs.stripe.com/payments/checkout' },
        { title: 'PCI Security Standards Overview', url: 'https://www.pcisecuritystandards.org/' },
      ],
    });
  }

  if (/\b(hubspot|crm|lead\s*form|contact\s*form|newsletter)\b/i.test(lower)) {
    findings.push({
      id: 'res-forms',
      topic: 'Lead Capture & CRM Routing',
      summary:
        'Lead forms need explicit spam protection, consent checkboxes where GDPR/CCPA applies, and field-mapping tests against the target CRM or mailbox before sign-off.',
      sources: [
        { title: 'HubSpot Forms API Reference', url: 'https://developers.hubspot.com/docs/api/marketing/forms' },
        { title: 'GDPR Consent Requirements Checklist', url: 'https://gdpr.eu/checklist/' },
      ],
    });
  }

  if (/\b(auth|login|sign\s*in|account|dashboard|web\s*app)\b/i.test(lower)) {
    findings.push({
      id: 'res-security',
      topic: 'Authentication & Access Control',
      summary:
        'Web apps with accounts should define role boundaries, session handling, and passwordless/OAuth login expectations up front to prevent late authorization rewrites.',
      sources: [
        { title: 'OWASP Authentication Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html' },
      ],
    });
  }

  // Always include foundational web quality & SEO scoping references for website/web projects
  findings.push({
    id: 'res-web-baseline',
    topic: 'Accessibility, SEO & Performance Baseline',
    summary:
      'Production websites should agree on WCAG 2.2 AA contrast/keyboard standards, semantic metadata for search indexing, and mobile Core Web Vitals targets as part of Definition of Done.',
    sources: [
      { title: 'W3C WCAG 2.2 Quick Reference', url: 'https://www.w3.org/WAI/WCAG22/quickref/' },
      { title: 'Google Search Central SEO Starter Guide', url: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide' },
      { title: 'web.dev Core Web Vitals Guide', url: 'https://web.dev/articles/vitals' },
    ],
  });

  return findings;
}
