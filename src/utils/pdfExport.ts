import { jsPDF } from 'jspdf';
import type { BriefDraft } from '../types/brief';

export function exportBriefToPdf(brief: BriefDraft): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const addHeading = (text: string) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(16, 120, 68);
    doc.text(text, margin, y);
    y += 16;
  };

  const addParagraph = (text: string, fontSize = 10, color: [number, number, number] = [30, 35, 42]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentWidth) as string[];
    ensureSpace(lines.length * (fontSize + 4) + 6);
    doc.text(lines, margin, y);
    y += lines.length * (fontSize + 4) + 6;
  };

  // Title & Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(brief.title, contentWidth) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 22 + 4;

  addParagraph(
    `BriefReady (${brief.engine === 'gemini' ? 'Gemini AI' : 'Local Parser'}) · Priority: ${brief.priority.toUpperCase()} · ${brief.confirmed.length} confirmed · ${brief.unclear.length} unclear · ${brief.missing.length} missing`,
    9,
    [100, 116, 139],
  );
  y += 4;

  // Original Request
  addHeading('Original Request (Verbatim)');
  addParagraph(`"${brief.originalRequest}"`, 10, [51, 65, 85]);

  // Confirmed Requirements
  addHeading(`Confirmed Requirements (${brief.confirmed.length})`);
  if (brief.confirmed.length === 0) {
    addParagraph('None explicitly stated yet.');
  } else {
    for (const item of brief.confirmed) {
      addParagraph(`• [${item.category}] ${item.statement} (Quoted: "${item.quote}")`);
    }
  }

  // Unclear Wording
  addHeading(`Unclear Wording (${brief.unclear.length})`);
  if (brief.unclear.length === 0) {
    addParagraph('No subjective or ambiguous phrasing flagged.');
  } else {
    for (const item of brief.unclear) {
      addParagraph(`• "${item.phrase}" — ${item.reason} Needs: ${item.clarificationNeeded}`);
    }
  }

  // Missing Decisions
  addHeading(`Missing Decisions (${brief.missing.length})`);
  if (brief.missing.length === 0) {
    addParagraph('All core decision pillars addressed.');
  } else {
    for (const item of brief.missing) {
      addParagraph(`• [${item.priority.toUpperCase()}] ${item.area}: ${item.impact} (${item.whyItMatters})`);
    }
  }

  // Research Before Results
  if (brief.researchFindings.length > 0) {
    addHeading(`Research Findings & References (${brief.researchFindings.length})`);
    for (const finding of brief.researchFindings) {
      const refs = finding.sources.map((s) => `${s.title} (${s.url})`).join('; ');
      addParagraph(`• ${finding.topic}: ${finding.summary}${refs ? ` Sources: ${refs}` : ''}`);
    }
  }

  // Requirement Discovery Suggestions
  if (brief.discoverySuggestions.length > 0) {
    addHeading(`Requirement Discovery Suggestions (${brief.discoverySuggestions.length})`);
    for (const sug of brief.discoverySuggestions) {
      addParagraph(`• ${sug.missingArea} — Where to look: ${sug.whereToLook} Request: ${sug.artifactToRequest}`);
    }
  }

  // Deliverables Checklist
  addHeading(`Deliverables Checklist (${brief.deliverables.length})`);
  for (const del of brief.deliverables) {
    const check = del.completed ? '[x]' : '[ ]';
    const tag = del.basis === 'confirmed' ? 'Confirmed Scope' : 'Needs Sign-Off';
    addParagraph(`${check} [${del.priority.toUpperCase()}] ${del.label} (${tag})`);
  }

  // Client Questions
  const activeQuestions = brief.questions.filter((q) => q.included);
  addHeading(`Questions for the Client (${activeQuestions.length})`);
  activeQuestions.forEach((q, idx) => {
    addParagraph(`${idx + 1}. [${q.priority.toUpperCase()} · ${q.topic}] ${q.question}`);
  });

  const safeSlug = brief.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  doc.save(`${safeSlug || 'project-brief'}.pdf`);
}
