# Workspace Instructions

For any web app, HR AI tool, dashboard, or frontend component created or edited
inside this workspace, read `DESIGN.md` and `ARCHITECTURE.md` first. Follow
them as the design and technical source of truth.

Key defaults:

- Treat Vercel Geist as the visual reference.
- Default to Simplified Chinese UI and HR-friendly Chinese copy.
- Use a Codex-like product font stack: Geist/system Latin fonts with Chinese UI
  font fallbacks such as Microsoft YaHei UI, Microsoft YaHei, PingFang SC, and
  Noto Sans CJK SC.
- Use local reusable components under `src/components/ui`.
- Prefer TypeScript, Tailwind, Radix primitives, shadcn-style composition, and
  the `geist` font package.
- Keep HR AI output explainable with evidence, confidence, and next actions.
- Follow the quality gates, component states, accessibility rules, and banned
  patterns listed in `DESIGN.md`.
- Default to a local web app with one-click startup: Next.js, SQLite, local
  uploads, local logs, and `start.bat` / `stop.bat`.
- Do not introduce Electron, Tauri, Docker, cloud-only databases, or installer
  packaging unless explicitly requested.
