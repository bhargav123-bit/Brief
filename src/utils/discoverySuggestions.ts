import type { DiscoverySuggestion, MissingDecision, UnclearPhrase } from '../types/brief';

const SUGGESTION_BY_AREA: Record<
  string,
  { whereToLook: string; artifactToRequest: string; suggestedQuestion: string }
> = {
  'Pages & Sitemap': {
    whereToLook:
      'Check the client’s existing website navigation, Google Analytics top-landing-page report, or sales pitch deck.',
    artifactToRequest: 'List of required top-level navigation links or a rough bulleted sitemap.',
    suggestedQuestion: 'Do you have an existing site, pitch deck, or navigation outline we should mirror for the page list?',
  },
  'Core Features & Functionality': {
    whereToLook:
      'Review recent customer support emails, booking tools (Calendly/Acuity), and existing CRM/spreadsheet workflows.',
    artifactToRequest: 'Links to tools currently handling leads, bookings, payments, or newsletters.',
    suggestedQuestion: 'Which existing tools (forms, calendar, CRM, payment processor) does your team currently rely on?',
  },
  'Content & Media Ownership': {
    whereToLook:
      'Look in the client’s Google Drive / Notion brand folder, LinkedIn company page, or recent brochure PDFs.',
    artifactToRequest: 'Shared folder with logo SVGs, brand guidelines, product photos, and draft copy.',
    suggestedQuestion: 'Can you share your current brand folder, logo files, or recent brochure so we know what content already exists?',
  },
  'Target Deadline & Milestones': {
    whereToLook:
      'Ask about external business triggers such as trade shows, ad campaigns, investor demos, or seasonal launches.',
    artifactToRequest: 'Hard event date and confirmation of who will review drafts within 48 hours.',
    suggestedQuestion: 'Is your launch tied to an external event or campaign date, and who handles design approvals?',
  },
  'Definition of Done & Handoff': {
    whereToLook:
      'Inspect the client’s domain registrar (Cloudflare/Namecheap/GoDaddy) and hosting account access.',
    artifactToRequest: 'Hosting destination, browser/device priorities, and agreed post-launch revision count.',
    suggestedQuestion: 'Where will the site be hosted, and what checks must pass for your team to sign off on launch?',
  },
  'Budget & Commercial Terms': {
    whereToLook:
      'Check past agency invoices or internal ROI targets (e.g., value per qualified lead or order).',
    artifactToRequest: 'Target budget bracket or phased MVP vs. phase-two split.',
    suggestedQuestion: 'If we split this into a fast phase-one launch and optional phase-two add-ons, what budget range fits phase one?',
  },
};

export function generateDiscoverySuggestions(
  missing: MissingDecision[],
  unclear: UnclearPhrase[],
): DiscoverySuggestion[] {
  const suggestions: DiscoverySuggestion[] = [];

  for (const item of missing) {
    const match = SUGGESTION_BY_AREA[item.area];
    if (match) {
      suggestions.push({
        id: `disc-${suggestions.length + 1}`,
        missingArea: item.area,
        whereToLook: match.whereToLook,
        artifactToRequest: match.artifactToRequest,
        suggestedQuestion: match.suggestedQuestion,
      });
    }
  }

  if (unclear.some((u) => /modern|sleek|clean|minimal|professional|nice/i.test(u.phrase))) {
    suggestions.push({
      id: `disc-${suggestions.length + 1}`,
      missingArea: 'Visual Style Reference',
      whereToLook:
        'Check the client’s competitor bookmarks, Dribbble/Awwwards inspiration, or existing social media brand assets.',
      artifactToRequest: '2–3 live reference URLs noting what they like (layout, typography, or tone) on each.',
      suggestedQuestion: 'Could you share 2–3 competitor or peer websites whose visual style feels closest to what you want?',
    });
  }

  return suggestions;
}
