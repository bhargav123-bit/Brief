interface ContextSectionsProps {
  onLoadExample: () => void;
}

export function ContextSections({ onLoadExample }: ContextSectionsProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      {/* 01. Workflow */}
      <section id="workflow" className="border-t border-zinc-800/80 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            01. End-to-End Clarification Workflow
          </h2>
          <p className="mt-3 text-base leading-relaxed text-zinc-400">
            Designed for freelancers and small delivery teams receiving fragmented requests across chat threads and email.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          <div className="border-t border-zinc-800 pt-5">
            <p className="font-mono text-xs text-emerald-400">Step 01</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-zinc-100">Paste Raw Request</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Drop in the exact email, WhatsApp, or Slack message from your client without rewriting or cleaning it up first.
            </p>
          </div>

          <div className="border-t border-zinc-800 pt-5">
            <p className="font-mono text-xs text-emerald-400">Step 02</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-zinc-100">Separate Facts from Gaps</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              BriefReady quotes confirmed lines verbatim, flags subjective adjectives or vague timelines, and surfaces unstated decisions.
            </p>
          </div>

          <div className="border-t border-zinc-800 pt-5">
            <p className="font-mono text-xs text-emerald-400">Step 03</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-zinc-100">Edit &amp; Confirm Before Work</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Adjust deliverables, refine client questions, and copy the structured brief or reply email before quoting or starting design.
            </p>
          </div>
        </div>
      </section>

      {/* 02. Why Clarity Matters */}
      <section id="scope-standard" className="border-t border-zinc-800/80 py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl text-balance">
              02. Why Ambiguity Derails Small Teams
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              A 5-word message like &ldquo;Build a modern website quickly&rdquo; leaves five foundational decisions unspoken. Guessing them creates mismatched expectations around scope, content responsibility, and launch dates.
            </p>
            <button
              type="button"
              onClick={onLoadExample}
              className="mt-6 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors"
            >
              Inspect this example in Workspace
            </button>
          </div>

          <div className="lg:col-span-7 overflow-hidden rounded-xl border border-zinc-800 bg-[#111315]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-[#0B0D0F] text-xs font-medium text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Decision Pillar</th>
                  <th className="px-4 py-3">What &ldquo;Build a modern website quickly&rdquo; Leaves Out</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-zinc-300">
                <tr>
                  <td className="px-4 py-3 font-medium text-zinc-100">Pages &amp; Sitemap</td>
                  <td className="px-4 py-3 text-zinc-400">Does not specify 1 landing page vs. 6+ interior pages.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-zinc-100">Core Functionality</td>
                  <td className="px-4 py-3 text-zinc-400">Leaves out forms, booking, checkout, CMS, or authentication needs.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-zinc-100">Content Ownership</td>
                  <td className="px-4 py-3 text-zinc-400">Unclear whether client or builder supplies copy, logos, and imagery.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-zinc-100">Deadline &amp; Pace</td>
                  <td className="px-4 py-3 text-zinc-400">&ldquo;Quickly&rdquo; could mean 48 hours, 2 weeks, or next quarter.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-zinc-100">Definition of Done</td>
                  <td className="px-4 py-3 text-zinc-400">No agreed hosting target, QA standard, or revision limit.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 03. Responsible Design */}
      <section id="principles" className="border-t border-zinc-800/80 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            03. Responsible Design &amp; Human Oversight
          </h2>
          <p className="mt-3 text-base leading-relaxed text-zinc-400">
            BriefReady assists scoping without hiding uncertainty behind confident-sounding guesses.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          <div className="border-t border-zinc-800 pt-5">
            <h3 className="font-display text-base font-semibold text-zinc-100">No Invented Assumptions</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Unstated pages, dates, and features are placed under Missing Decisions rather than silently filled in as confirmed facts.
            </p>
          </div>
          <div className="border-t border-zinc-800 pt-5">
            <h3 className="font-display text-base font-semibold text-zinc-100">Privacy &amp; Zero-Integration Mode</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Works completely offline using the Local Parser with drafts saved only in your browser. Optional Gemini mode runs statelessly without server retention.
            </p>
          </div>
          <div className="border-t border-zinc-800 pt-5">
            <h3 className="font-display text-base font-semibold text-zinc-100">Human Review First</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Every requirement, deliverable, and client question remains editable so the freelancer or team lead makes the final call before sending.
            </p>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-800/80 py-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-xs text-zinc-500">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display font-semibold text-zinc-200">BriefReady</span>
          <span aria-hidden="true">·</span>
          <span>Created by Bhargav&apos;s team</span>
        </div>
        <div className="flex items-center gap-5">
          <a href="#workspace" className="hover:text-zinc-300 transition-colors">
            Workspace
          </a>
          <a href="#workflow" className="hover:text-zinc-300 transition-colors">
            Workflow
          </a>
          <a href="#principles" className="hover:text-zinc-300 transition-colors">
            Responsible Design
          </a>
        </div>
      </footer>
    </div>
  );
}
