# HR AI Hackathon Design Standard

This file is the design source of truth for projects built in this folder.
When creating or changing a web app here, read this file first and keep the
implementation aligned with it.

## Design Intent

Build a product tool, not a marketing page.

The target user is an HR professional, HRBP, recruiter, or manager making
people-related decisions under time pressure. The interface should feel calm,
precise, trustworthy, and fast to operate. AI output must be explainable,
editable, and easy to verify against source data.

Reference mood:

> Vercel Geist discipline applied to an HR AI command center: quiet surfaces,
> sharp typography, dense information, clear states, and no decorative noise.

## Core Principles

1. Use Impeccable as the quality gate.
   - Product UI serves the task.
   - Familiar controls are preferred.
   - Every important state is designed: default, hover, focus, active,
     disabled, loading, empty, error.
   - No generic AI visual tropes: no gradient text, no glassmorphism by
     default, no decorative blobs, no huge SaaS metric hero.

2. Use Vercel Geist as the visual source.
   - Treat Geist as a design language and component reference.
   - Do not rely on an unavailable or unstable `@vercel/geistcn` npm package.
   - Copy Geist component ideas into local components when useful.
   - Keep typography, spacing, borders, contrast, and interaction close to
     Geist's product style.

3. Build local, reusable components.
   - Actual app components live in `src/components/ui`.
   - Prefer Radix primitives, shadcn-style composition, Tailwind, and local
     tokens.
   - The app must remain usable if external design documentation is offline.

4. Keep AI decisions inspectable.
   - Every recommendation needs a reason.
   - Every score needs contributing factors.
   - Every generated plan needs next actions.
   - Every uncertain output needs a confidence or review signal.

5. Default to Simplified Chinese.
   - The primary UI language is Chinese.
   - Keep technical identifiers, model names, file paths, and API labels in
     English when that is clearer.
   - Demo copy should be understandable to HR users without engineering
     background.

## Recommended Stack

Use the simplest stack that can ship quickly during the hackathon:

- React with Next.js or Vite.
- TypeScript.
- Tailwind CSS.
- Radix primitives for accessible behavior.
- shadcn-style local components.
- `geist` package for Geist Sans and Geist Mono.
- Geist-style icons when available; otherwise use Lucide icons with consistent
  sizing and stroke.

Avoid introducing a large UI framework unless the competition template already
requires it.

## Project Structure

Use this structure for web apps created in this folder:

```txt
src/
  app/ or pages/
  components/
    ui/
      button.tsx
      input.tsx
      select.tsx
      tabs.tsx
      table.tsx
      badge.tsx
      dialog.tsx
      drawer.tsx
      empty-state.tsx
      skeleton.tsx
      ai-panel.tsx
      score-card.tsx
      risk-tag.tsx
      evidence-list.tsx
    layout/
      app-shell.tsx
      sidebar.tsx
      topbar.tsx
      detail-panel.tsx
    hr/
      candidate-card.tsx
      employee-profile.tsx
      talent-matrix.tsx
      jd-panel.tsx
      interview-kit.tsx
  lib/
    ai/
    data/
    mock/
  styles/
    globals.css
```

If the framework uses a different routing convention, keep the same component
and library boundaries.

## Tokens

Use CSS variables as the bridge between Geist-style design and implementation.
Prefer OKLCH values for new color tokens.

```css
:root {
  color-scheme: light;

  --bg: oklch(1 0 0);
  --surface: oklch(0.985 0 0);
  --surface-raised: oklch(1 0 0);
  --surface-muted: oklch(0.965 0 0);

  --ink: oklch(0.145 0 0);
  --ink-muted: oklch(0.43 0 0);
  --ink-subtle: oklch(0.56 0 0);
  --border: oklch(0.90 0 0);
  --border-strong: oklch(0.78 0 0);

  --primary: oklch(0.145 0 0);
  --primary-ink: oklch(1 0 0);
  --ai-accent: oklch(0.62 0.16 350);
  --focus: oklch(0.56 0.18 255);

  --success: oklch(0.56 0.13 150);
  --warning: oklch(0.72 0.14 80);
  --danger: oklch(0.58 0.18 25);
  --info: oklch(0.58 0.15 245);

  --radius-xs: 4px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;

  --shadow-sm: 0 1px 2px oklch(0 0 0 / 0.08);
  --shadow-md: 0 8px 24px oklch(0 0 0 / 0.08);
}
```

Rules:

- Background is pure white unless the product brief gives a stronger reason.
- Primary actions are near-black by default, Geist-style.
- `--ai-accent` is reserved for AI-specific highlights, confidence markers,
  active insights, and selected analysis. Do not use it as decoration.
- Semantic colors are for states only: success, warning, danger, info.
- Body text must meet at least 4.5:1 contrast; important text should target
  7:1.

## Typography

Use one UI family:

- Primary font: Codex-like system UI stack: Geist Sans for Latin glyphs, then
  platform UI fonts for Chinese such as Microsoft YaHei UI, Microsoft YaHei,
  PingFang SC, and Noto Sans CJK SC.
- Monospace font: Geist Mono for IDs, model traces, structured snippets, and
  compact data.

Type scale:

```txt
12px  metadata, helper labels
13px  compact controls, table cells
14px  default body, buttons, inputs
16px  section headings, important body
20px  page subheadings
24px  page titles
```

Rules:

- Product UI uses fixed rem sizes, not viewport-scaled headings.
- Do not use display fonts in labels, tables, buttons, or form controls.
- Use weight, spacing, and position for hierarchy before adding color.
- Keep prose line length around 65 to 75 characters.

## Layout

Default app shell:

```txt
left sidebar | main workspace | optional right detail panel
top toolbar  | task content   | evidence / profile / settings
```

Preferred patterns:

- Left navigation for modules: Dashboard, Recruiting, Talent, Engagement,
  Reports, Settings.
- Top toolbar for current workflow: data source, filters, run analysis,
  export.
- Main area for tables, matrices, ranked lists, and AI analysis.
- Right panel for selected person, evidence, recommendation details, or
  follow-up actions.

Rules:

- Do not put UI cards inside other cards.
- Use cards only for repeated items, modals, and framed tools.
- Data tables should be dense, scan-friendly, and keyboard accessible.
- Detail views should be inline panels or drawers before using modals.
- Use stable dimensions for boards, score cards, filters, and toolbars so
  text and loading states do not shift layout.

## Component Standards

All shared components must support:

- `default`
- `hover`
- `focus-visible`
- `active`
- `disabled`
- `loading`, when the component triggers async work
- `error`, when the component receives user input or remote data

Buttons:

- Use icon buttons for tool actions such as refresh, download, filter, search,
  expand, collapse, copy, and settings.
- Use text buttons for clear commands such as "Run analysis", "Export report",
  "Save changes", and "Generate interview kit".
- Primary button: filled near-black.
- Secondary button: white or muted surface with border.
- Destructive button: only for irreversible actions.

Forms:

- Labels are visible.
- Placeholder text does not replace labels.
- Validation messages are specific and placed close to the field.
- Long configuration flows should use inline sections, not modal stacks.

Tables:

- Include sorting, filtering, row selection, and empty states when relevant.
- Use sticky headers for long result sets.
- Keep row actions predictable and icon-led.
- Show source, confidence, or last-updated metadata when AI results are shown.

Badges and tags:

- Use small rounded pills for status only.
- Examples: `High fit`, `Needs review`, `Flight risk`, `Ready now`,
  `Missing evidence`, `AI generated`.
- Avoid decorative tags that do not change interpretation.

## HR AI Components

Every HR AI app should reuse or implement these patterns when relevant:

### AI Panel

Purpose: show generated analysis, reasoning, and next actions.

Must include:

- Result summary.
- Reasons or evidence.
- Confidence or review status.
- Action buttons: copy, regenerate, export, apply.
- A clear loading skeleton.
- A clear error state with retry.

### Score Card

Purpose: show a candidate, employee, role, or team score.

Must include:

- Score value.
- Score label.
- Top positive factors.
- Top risk factors.
- Link to evidence.

Do not show scores without explanation.

### Evidence List

Purpose: make AI output auditable.

Must include:

- Source name or data field.
- Extracted fact.
- Relevance to the recommendation.
- Timestamp or dataset version when available.

### Risk Tag

Purpose: mark people-related risk without overclaiming.

Use careful language:

- Prefer "Potential attrition risk" over "Will resign".
- Prefer "Needs manager review" over "Bad performer".
- Prefer "Low evidence" over "Unreliable".

### Talent Matrix

Purpose: show performance and potential.

Rules:

- Use clear axis labels.
- Make every person selectable.
- Show count per cell.
- Provide explanation for placement.
- Support "review needed" state for uncertain placement.

## AI Output UX

AI output must never appear as unexplained magic.

For every generated recommendation, show:

- What the AI concluded.
- Why it concluded that.
- What data it used.
- What the user can do next.
- Whether human review is required.

Use these labels consistently:

```txt
Recommended
Needs review
Low confidence
Missing data
Generated
Edited
Applied
```

Avoid overconfident language:

- Do not say "the best candidate" unless the scoring criteria are visible.
- Do not say "this employee will leave".
- Do not say "objective assessment" for AI-generated judgment.

## Copy

Use direct product language:

- "Run analysis"
- "Generate interview kit"
- "Compare candidates"
- "Review evidence"
- "Export report"
- "Save scoring rules"

Avoid vague phrases:

- "Unlock insights"
- "Transform HR"
- "Supercharge teams"
- "Leverage AI"
- "Next-generation talent intelligence"

Error messages should say what happened and what to do next.

Example:

```txt
Could not analyze this file. Upload a CSV with name, role, department, and
performance columns, then run analysis again.
```

## Motion

Motion is functional:

- 150ms to 250ms transitions.
- Use motion for state change, expansion, loading, and feedback.
- Do not use page-load choreography.
- Respect `prefers-reduced-motion`.

## Responsive Behavior

Desktop-first for hackathon demos, but not desktop-only.

Breakpoints:

- Wide desktop: sidebar, main workspace, right detail panel.
- Laptop: sidebar can collapse, right panel becomes drawer.
- Tablet: filters move into a toolbar drawer, tables become horizontally
  scrollable.
- Mobile: single-column workflow, primary actions sticky at bottom when needed.

Rules:

- Text must not overflow buttons, table cells, panels, or cards.
- Use icons with tooltips where labels would crowd the UI.
- Data-heavy views must remain navigable on a laptop projector resolution.

## Accessibility

Minimum requirements:

- Keyboard reachable controls.
- Visible focus states.
- Sufficient text contrast.
- Proper labels for inputs.
- `aria-label` for icon-only buttons.
- No color-only meaning for status or risk.
- Skeletons or inline loading states instead of indefinite spinners.

## Implementation Checklist

Before considering a UI feature done:

- It uses local `src/components/ui` components where possible.
- It follows the tokens in this file.
- It works with Geist Sans and Geist Mono.
- It has loading, empty, and error states.
- It has accessible labels and focus states.
- AI recommendations include evidence or reasoning.
- Tables and panels do not shift layout during loading.
- It has been checked at desktop and mobile widths.
- It does not use banned visual patterns.

## Banned Patterns

Do not use:

- Gradient text.
- Decorative glassmorphism.
- Decorative blobs, orbs, or background noise.
- Nested cards.
- Hero sections as the first screen of a product tool.
- Huge marketing metrics as the primary layout.
- Tiny uppercase eyebrow labels on every section.
- Repeated identical icon-card grids.
- Modals as the default way to show details.
- Unexplained AI scores or recommendations.

## Geist Usage Policy

Use the Vercel Geist website as a reference for:

- Component anatomy.
- Spacing.
- Typography.
- Icons.
- Grid behavior.
- Product restraint.

Do not depend on Geist documentation being available during the hackathon.
If a Geist component example is useful, recreate it locally with project
tokens and accessible primitives.

Preferred local path:

```txt
src/components/ui/<component>.tsx
```

Each local component should be small, composable, typed, and easy to restyle
through tokens.

## Final Demo Standard

The demo should make the product understandable in 60 seconds:

1. Select or upload HR data.
2. Run an AI workflow.
3. See ranked or structured results.
4. Inspect evidence and reasoning.
5. Take an action: export, generate, apply, or follow up.

The interface should look like a serious tool an HR team could trust tomorrow,
even if the data and AI layer are mocked for the hackathon.
