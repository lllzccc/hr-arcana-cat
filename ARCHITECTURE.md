# HR AI Hackathon Architecture Standard

This file defines the default technical architecture for projects built in this
workspace. The goal is to ship a local, portable, demo-ready HR AI web app
without spending hackathon time on deployment or packaging complexity.

## Product Shape

Default delivery format:

```txt
Local Web App + One-Click Startup Package
```

The app should run on the user's own computer through `localhost`. It should
not require a cloud server, Docker, Electron, Tauri, or a real installer unless
the user explicitly changes the plan.

Primary user flow:

```txt
1. Double-click the startup script.
2. Browser opens http://localhost:3210.
3. User logs in.
4. User configures an AI API key.
5. User uploads local HR data.
6. User runs an AI workflow.
7. User reviews evidence, results, and exported output.
```

## Architecture Principles

1. Optimize for hackathon speed.
   - Spend time on HR workflow, AI prompts, data views, and demo quality.
   - Do not spend time on advanced packaging, cloud deployment, or enterprise
     auth unless required by the prompt.

2. Keep everything local by default.
   - HR files stay in `uploads/`.
   - App metadata stays in SQLite.
   - Logs stay in `logs/`.
   - Configuration stays in `.env` and/or the local database.

3. Make the app portable.
   - The final folder should be copyable to another Windows machine.
   - The app should include or document the required Node runtime.
   - The startup script should launch the local server and open the browser.

4. Keep the backend thin.
   - Authentication, file upload, AI configuration, AI calls, parsing, and
     result persistence belong on the server side.
   - Business-specific workflows should remain easy to replace when the
     hackathon prompt is revealed.

## Recommended Stack

Use this unless there is a strong reason not to:

```txt
Frontend and backend: Next.js
Language: TypeScript
Database: SQLite
ORM: Prisma or Drizzle
File storage: local uploads folder
Runtime: local Node.js
Startup: Windows .bat script
UI: Tailwind, Radix, local components, Geist font
```

Avoid:

- Electron as the default.
- Tauri as the default.
- Cloud-only databases.
- Remote auth providers as the default.
- Docker as a requirement for judges or users.
- Complex microservice separation.

## Portable Folder Layout

The final demo package should look like this:

```txt
HR-AI-Workspace/
  start.bat
  stop.bat
  README.md
  app/
    .next/
    public/
    package.json
    next.config.*
    server.js or standalone output
  runtime/
    node.exe
  data/
    app.db
  uploads/
    hr-files/
    resumes/
    documents/
  logs/
    app.log
  config/
    app.json
  .env
```

During development, the project may use the normal Next.js structure. The
portable folder is the target delivery shape, not necessarily the source tree.

## Startup Behavior

The startup script should:

1. Resolve its own folder.
2. Ensure `data/`, `uploads/`, and `logs/` exist.
3. Use the bundled `runtime/node.exe` when available.
4. Fall back to system `node` only when the bundled runtime is missing.
5. Start the app on port `3210` by default.
6. Write logs to `logs/app.log`.
7. Wait for the health endpoint to respond.
8. Open `http://localhost:3210` in the default browser.

The script should be named clearly for non-technical users. A Chinese alias is
acceptable for demos, for example:

```txt
启动 HR AI 工作台.bat
```

## Stop Behavior

The stop script should shut down only the app process started by this package.
It should not kill all Node.js processes on the machine.

Preferred approach:

- Write the server process ID to `logs/app.pid`.
- `stop.bat` reads that PID and stops that process if it still exists.

## Port Policy

Default port:

```txt
3210
```

Rules:

- The app should read `PORT` from `.env`.
- The startup script should use `3210` when no port is configured.
- If the port is occupied, the script should tell the user clearly.
- Do not silently jump ports unless the browser-opening step uses the same
  detected port.

## Local Database Policy

Use SQLite for application state:

```txt
data/app.db
```

Store:

- Local users.
- AI provider configuration metadata.
- Uploaded file records.
- Parsed HR data.
- AI workflow runs.
- Generated results.
- Export records.
- Operation logs or audit events when useful.

Do not store large original documents directly in the database unless there is
a specific reason. Store files in `uploads/` and save references in SQLite.

## File Storage Policy

Use local folders:

```txt
uploads/hr-files/
uploads/resumes/
uploads/documents/
```

Rules:

- Preserve the original uploaded file when possible.
- Store parsed structured data separately.
- Keep file paths relative to the package root.
- Avoid absolute paths in database records.
- Validate file type and size before parsing.

## Authentication Policy

Default auth is local and simple.

Minimum:

- One local admin user.
- Login page.
- Session cookie.
- Protected dashboard routes.

Default demo account may be used during prototype work:

```txt
admin@example.com
admin123
```

If used, the UI or README must make clear that this is for local demo use.

Avoid:

- OAuth as the default.
- Multi-tenant auth.
- Complex role permission systems.

## AI Configuration Policy

The app must include a Settings page for AI configuration:

- Provider.
- Model.
- API Key.
- Base URL.
- Temperature or reasoning mode when relevant.
- Test connection action.

Rules:

- Never hard-code a real API key in source code.
- Prefer reading secrets from `.env`.
- If storing API keys in SQLite for demo convenience, mask them in the UI.
- Server-side code performs AI calls. The browser should not directly expose
  secrets.

## AI Workflow Policy

Every AI workflow should follow this shape:

```txt
Input data -> Validate -> Build prompt/context -> Call model -> Parse response
-> Save result -> Show evidence and next actions
```

Persist each AI run with:

- Workflow type.
- Input dataset or file references.
- Prompt version or workflow version.
- Model/provider.
- Status.
- Result JSON.
- Created time.
- Error message if failed.

## API Boundaries

Minimum server routes:

```txt
/api/health
/api/auth/login
/api/auth/logout
/api/config/ai
/api/files/upload
/api/files
/api/workflows/run
/api/workflows/:id
```

These names can change to fit the framework, but the responsibilities should
remain clear.

## Demo Data

Each project should include safe sample data:

```txt
sample-data/
  employees.csv
  candidates.csv
  jobs.csv
  engagement-comments.csv
```

Sample data must not contain real personal information. Use fictional names and
clearly synthetic records.

## Packaging Priority

Use this order:

```txt
P0: App runs locally in development.
P1: App runs locally from production build.
P2: start.bat opens the app reliably.
P3: Package includes Node runtime and sample data.
P4: Optional polish, README, icon, Chinese startup filename.
```

Do not start with Electron, Tauri, MSI, EXE installers, or code signing. Those
are optional after the product demo is strong.

## README Requirements

Each deliverable should include a short README with:

- What the app does.
- How to start it.
- Demo account.
- Where data is stored.
- How to configure AI.
- How to stop the app.
- How to reset local data.

Keep the README non-technical enough for HR judges.

## Development Checklist

Before calling a project demo-ready:

- `start.bat` starts the app.
- Browser opens to the correct local URL.
- `/api/health` responds.
- Login works.
- AI settings can be saved and tested.
- At least one local HR file can be uploaded.
- At least one AI workflow can run using sample data.
- Results are saved and can be reopened.
- Logs are written to `logs/`.
- The app can be stopped without killing unrelated processes.
- The UI follows `DESIGN.md`.

## Default Decision

When unsure, choose the simpler local option:

```txt
Next.js + SQLite + local files + one-click startup
```

The point is to deliver a credible HR AI product demo, not to build a complete
enterprise platform.
