# Task 3 Report: Private AI Configuration and Real Connection Test

Scope read: `AGENTS.md`, `DESIGN.md`, `ARCHITECTURE.md`, plan section `### Task 3`
(lines 327–439 of `docs/superpowers/plans/2026-07-30-skill-card-ai-report.md`,
up to but excluding `### Task 4`), and
`test-driven-development/SKILL.md`. No other task sections were read.

## Summary

Implemented private, real AI configuration and a real OpenAI-compatible
connection test:

- `src/lib/server/ai-config.ts` owns all secret handling: reading/writing
  `config/local-ai-secrets.json`, `AI_API_KEY` precedence, base-URL
  normalization/validation, API-key masking, and the real connection-test
  call with Chinese error mapping.
- The legacy `/api/config/ai` route and the new `/api/game/config/ai` +
  `/api/game/config/ai/test` routes all delegate to this single module — no
  duplicated secret or masking logic.
- `settings-client.tsx` now calls the real test route instead of a fake
  `setTimeout`, with its own loading/error/success state, while keeping the
  existing design system, components, and Simplified Chinese copy untouched
  otherwise.

## TDD Evidence

### RED (module missing)

Command:

```powershell
npx vitest run src/lib/server/__tests__/ai-config.test.ts
```

Result (before implementation):

```
FAIL  src/lib/server/__tests__/ai-config.test.ts [ src/lib/server/__tests__/ai-config.test.ts ]
Error: Cannot find package '@/lib/server/ai-config' imported from .../ai-config.test.ts
 ❯ src/lib/server/__tests__/ai-config.test.ts:7:1
Test Files  1 failed (1)
     Tests  no tests
```

This is the expected RED: the test file could not even resolve
`@/lib/server/ai-config` (and the `setTestConfigDir` export on
`@/lib/server/paths`), because neither existed yet. No production code
existed before this test was written and run.

### GREEN (after implementation)

Command:

```powershell
npx vitest run src/lib/server/__tests__/ai-config.test.ts
```

Result:

```
 ✓ ai-config > secret storage > stores the key only in the private secrets file
 ✓ ai-config > secret storage > preserves the existing key when an empty key is saved
 ✓ ai-config > secret storage > prefers the AI_API_KEY environment variable over the secrets file
 ✓ ai-config > secret storage > normalizes the base URL by stripping a trailing slash
 ✓ ai-config > secret storage > rejects a base URL without an http or https protocol
 ✓ ai-config > secret storage > rejects a blank model name
 ✓ ai-config > maskApiKey > masks a long key to its first and last four characters
 ✓ ai-config > maskApiKey > fully masks a short key
 ✓ ai-config > maskApiKey > returns an empty string for an empty key
 ✓ ai-config > testAiRuntimeConnection > calls the chat completions endpoint with a bounded probe request and returns success
 ✓ ai-config > testAiRuntimeConnection > never includes the API key in the returned success payload
 ✓ ai-config > testAiRuntimeConnection > maps a 401 response to an actionable Chinese message without leaking the key
 ✓ ai-config > testAiRuntimeConnection > maps a 403 response to the same API-key error message
 ✓ ai-config > testAiRuntimeConnection > maps a 404 response to a base-url/model-not-found message
 ✓ ai-config > testAiRuntimeConnection > maps a 429 response to a rate-limit message
 ✓ ai-config > testAiRuntimeConnection > maps an aborted/timed-out request to a timeout message
 ✓ ai-config > testAiRuntimeConnection > rejects without calling fetch when no API key is configured

Test Files  1 passed (1)
     Tests  17 passed (17)
```

All 17 tests cover: secret-only storage, empty-key preserves existing key,
env-var precedence over file, base URL normalization/validation, model
validation, key masking (long/short/empty), and the real connection-test
function's success path plus 401/403/404/429/timeout/no-key error mapping —
using an injected `fetchImpl` stub only, never real `fetch`/network.

### Full suite (regression check)

Command:

```powershell
npx vitest run
```

Result:

```
Test Files  4 passed (4)
     Tests  58 passed (58)
```

(17 new `ai-config` tests + 41 pre-existing tests from Task 1/2, all still
passing — no regressions.)

### Typecheck and lint

```powershell
npm run typecheck   # tsc --noEmit -> exit 0, no output
npm run lint        # eslint -> exit 0, no output
```

Both pass cleanly with no errors or warnings.

## Files Changed

- **Created** `src/lib/server/ai-config.ts` — `AiConfigInput`,
  `AiRuntimeConfig`, `AiPublicConfig`, `AiConnectionTestResult`,
  `AiConfigValidationError`, `AiConnectionError`, `maskApiKey`,
  `readAiRuntimeConfig`, `readAiPublicConfig`, `saveAiRuntimeConfig`,
  `testAiRuntimeConnection`.
- **Created** `src/lib/server/__tests__/ai-config.test.ts` — 17 tests, see
  above.
- **Modified** `src/lib/server/paths.ts` — added `setTestConfigDir` /
  `getConfigDir`, mirroring the existing `setTestDbPath` / `getDbPath`
  pattern, so tests can redirect the secrets file to a temp directory
  without ever touching the real `config/` folder.
- **Modified** `.gitignore` — added `config/local-ai-secrets.json`.
- **Modified** `src/app/api/config/ai/route.ts` — GET/POST now delegate to
  `readAiPublicConfig` / `saveAiRuntimeConfig` instead of doing their own
  SQLite writes and local `maskKey` duplicate; auth (`requireUser` +
  `requireRole(admin)`) and audit logging (`ai_config.save`) unchanged.
- **Created** `src/app/api/game/config/ai/route.ts` — GET returns
  `readAiPublicConfig()`; POST validates the body shape, calls
  `saveAiRuntimeConfig`, and writes a `game.ai_config.save` audit log owned
  by `LOCAL_GAME_USER_ID`, matching the pattern in
  `src/app/api/game/skills/[id]/route.ts`.
- **Created** `src/app/api/game/config/ai/test/route.ts` — POST reads the
  current runtime config and calls `testAiRuntimeConnection` against the
  real `fetch`, mapping `AiConnectionError` to a JSON error response with
  the error's own HTTP status.
- **Modified** `src/app/settings/settings-client.tsx` — `testConnection()`
  now calls `POST /api/game/config/ai/test` instead of `setTimeout`; added a
  dedicated `testMessage` state (separate from `saved`) so save-success and
  test-success feedback don't get conflated; kept existing loading (`Button
  loading={testing}`), error (`role="alert"` panel), and focus (global
  `:focus-visible` rules on `.button`/`.field`/`.select`) states and all
  existing Simplified Chinese copy.

## Secret Isolation Self-Review

- API key precedence is exactly `AI_API_KEY` env var → `config/local-ai-secrets.json`
  → `""`, implemented once in `readAiRuntimeConfig` and reused everywhere
  else (`readAiPublicConfig`, `saveAiRuntimeConfig`, both API routes).
- The only place a raw API key is ever written to disk is
  `writeSecretApiKey`, which writes solely to
  `{configDir}/local-ai-secrets.json`. `configDir` resolves via
  `getConfigDir()`, which tests override with `setTestConfigDir` to a
  `fs.mkdtempSync` temp directory — verified the real project `config/`
  folder still only contains the pre-existing `app.json` after the full
  test run (checked via `Get-ChildItem config`).
- SQLite's `ai_config.api_key_masked` column (pre-existing column, unchanged
  schema) only ever receives `maskApiKey(effectiveKey)` — a fixed
  `first4...last4` fragment or `********`, never the raw key. Verified by a
  dedicated test asserting the column value does not contain the raw test
  key.
- `AiConnectionTestResult` (`{ ok, model, message }`) and every
  `AiConnectionError` message are built from fixed Chinese strings plus the
  model name / HTTP status only — never string-interpolated with
  `config.apiKey`. Verified by tests that catch the 401 error and assert
  `error.message` does not contain the injected fake key.
- The connection-test unit tests never call real `fetch`: `fetchImpl` is a
  required, explicitly-typed parameter of `testAiRuntimeConnection`, and
  every test passes a `vi.fn()` stub. The "no API key configured" test also
  asserts the stub was never invoked, so a misconfigured/empty key can never
  reach the network.
- Grepped the ai-config test file and implementation: no `console.log`/
  `console.error` of the key, no key written into `logs/`, no key placed in
  any exported type that reaches an API response or a run/report snapshot
  (out of scope for Task 3, but the shared `AiPublicConfig`/
  `AiConnectionTestResult` shapes returned by the new routes never include a
  raw key field).

## Manual/Behavioral Notes

- `POST /api/game/config/ai/test` takes no request body — it always tests
  the currently *saved* runtime config (env var or secrets file), matching
  the existing UI flow (Save, then Test) and avoiding ever needing to POST a
  raw key back over the wire for a test-only call.
- [已变更] Old and new AI config POST routes both use shared
  `parseAiConfigInput()`: reject unknown fields, illegal JSON, non-objects,
  missing fields, and wrong types with stable 400s. No silent coercion of
  numeric `apiKey` to empty string.
- [已变更] `src/app/settings/page.tsx` now uses `readAiPublicConfig()` so
  SSR initial config matches runtime precedence (env / secrets file / empty)
  and never passes a raw key to the client.

## Review Fix Append (post-interrupt resume)

Review Important items fixed before session interrupt; verified on resume:

1. **Local admin boundary for `/api/game/config/ai*`** — `requireLocalGameAdmin()`
   resolves server-owned `demo-admin` and checks `role === "admin"` without
   cookie/session auth (preserves local single-user game loop). Legacy
   `/api/config/ai` still uses `requireUser` + `requireRole("admin")`.
2. **Clear plaintext key after save** — `SettingsClient` sets `apiKey` to `""`
   on successful save; connection test uses saved/runtime key server-side.
3. **Unified public config for SSR** — settings page uses `readAiPublicConfig()`.
4. **Strict request parsing** — shared `parseAiConfigInput` +
   `assertEmptyAiConnectionTestBody` on both old/new routes; route tests cover
   unknown fields, bad types, illegal JSON → 400.
5. **Save UX** — independent `saving` state, disabled/loading buttons,
   try/catch network errors, anti double-submit.
6. **Help copy** — empty key keeps saved secret; if none, falls back to
   `AI_API_KEY` / empty.
7. **Route tests added** —
   `api/config/ai/__tests__/route.test.ts`,
   `api/game/config/ai/__tests__/route.test.ts`,
   `api/game/config/ai/test/__tests__/route.test.ts`
   (fetch stubbed; sentinel keys never appear in responses).

### Resume verification (2026-07-31)

```powershell
npx vitest run src/lib/server/__tests__/ai-config.test.ts src/app/api/game/config/ai/__tests__/route.test.ts src/app/api/config/ai/__tests__/route.test.ts
# 3 files, 65 passed

npx vitest run   # 8 files, 113 passed
npm run typecheck  # exit 0
npm run lint       # exit 0
```

## Concerns / Follow-ups for Later Tasks

- `testAiRuntimeConnection`'s 15s timeout is a fixed constant; if a future
  task wants it configurable (e.g. via `AiConfigInput`), that's a small,
  additive change to `ai-config.ts`.
- The connection-test route does not persist an audit log entry (unlike
  save, which logs `game.ai_config.save` / `ai_config.save`). This matches
  the plan's interface list but could be added later if needed.
