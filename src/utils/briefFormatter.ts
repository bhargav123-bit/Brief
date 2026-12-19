import type { BriefDraft } from '../types/brief';

export function formatFullBriefMarkdown(brief: BriefDraft): string {
  const lines: string[] = [];
  lines.push(`# ${brief.title}`);
  lines.push(`_Priority: ${brief.priority.toUpperCase()} · Engine: ${brief.engine === 'gemini' ? 'Gemini AI' : 'Local Parser'}_`);
  lines.push('');
  lines.push('## Original Request (Verbatim)');
  lines.push(`> "${brief.originalRequest}"`);
  lines.push('');

  lines.push(`## Confirmed Requirements (${brief.confirmed.length})`);
  if (brief.confirmed.length === 0) {
    lines.push('- None explicitly stated yet. Clarify scope with the client before estimating.');
  } else {
    for (const item of brief.confirmed) {
      lines.push(`- **${item.category}**: ${item.statement} (Quoted: "${item.quote}")`);
    }
  }
  lines.push('');

  lines.push(`## Unclear Wording (${brief.unclear.length})`);
  if (brief.unclear.length === 0) {
    lines.push('- No subjective or ambiguous wording flagged.');
  } else {
    for (const item of brief.unclear) {
      lines.push(`- **"${item.phrase}"** (in "${item.quote}") — ${item.reason} Needs: ${item.clarificationNeeded}`);
    }
  }
  lines.push('');

  lines.push(`## Missing Decisions (${brief.missing.length})`);
  if (brief.missing.length === 0) {
    lines.push('- All core decision areas were addressed in the request.');
  } else {
    for (const item of brief.missing) {
      lines.push(`- **[${item.priority.toUpperCase()}] ${item.area}**: ${item.impact} (${item.whyItMatters})`);
    }
  }
  lines.push('');

  if (brief.researchFindings.length > 0) {
    lines.push(`## Research Findings & References (${brief.researchFindings.length})`);
    for (const finding of brief.researchFindings) {
      lines.push(`- **${finding.topic}**: ${finding.summary}`);
      for (const src of finding.sources) {
        lines.push(`  - Source: [${src.title}](${src.url})`);
      }
    }
    lines.push('');
  }

  if (brief.discoverySuggestions.length > 0) {
    lines.push(`## Requirement Discovery Suggestions (${brief.discoverySuggestions.length})`);
    for (const sug of brief.discoverySuggestions) {
      lines.push(`- **${sug.missingArea}** — Where to look: ${sug.whereToLook} Request: ${sug.artifactToRequest}`);
    }
    lines.push('');
  }

  lines.push(`## Deliverables Checklist (${brief.deliverables.length})`);
  for (const item of brief.deliverables) {
    const check = item.completed ? 'x' : ' ';
    const tag = item.basis === 'confirmed' ? 'Confirmed Scope' : 'Needs Sign-Off';
    lines.push(`- [${check}] [${item.priority.toUpperCase()}] ${item.label} _[${tag}]_`);
  }
  lines.push('');

  const activeQuestions = brief.questions.filter((q) => q.included);
  lines.push(`## Questions for the Client (${activeQuestions.length})`);
  if (activeQuestions.length === 0) {
    lines.push('- No client questions selected.');
  } else {
    activeQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. **[${q.priority.toUpperCase()}] ${q.topic}**: ${q.question}`);
    });
  }

  return lines.join('\n');
}

export function formatClientQuestionsEmail(brief: BriefDraft): string {
  const lines: string[] = [];
  lines.push('Hi,');
  lines.push('');
  lines.push('Thanks for sending over your request:');
  lines.push(`"${brief.originalRequest}"`);
  lines.push('');

  if (brief.confirmed.length > 0) {
    lines.push("Here is what I've noted as confirmed so far:");
    for (const item of brief.confirmed) {
      lines.push(`- ${item.statement}`);
    }
    lines.push('');
  }

  const activeQuestions = brief.questions.filter((q) => q.included);
  if (activeQuestions.length > 0) {
    lines.push('Before we lock scope, timeline, and pricing, could you please clarify a few quick details?');
    lines.push('');
    activeQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. [${q.topic}] ${q.question}`);
    });
    lines.push('');
  }

  lines.push('Once these are confirmed, I can share an exact schedule and deliverable plan.');
  lines.push('');
  lines.push('Best regards,');
  return lines.join('\n');
}
