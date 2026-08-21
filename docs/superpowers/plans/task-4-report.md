# Task 4 Report: Material Parsing, Persistence, and Upload API

**Status:** DONE  
**Completed:** 2026-07-31

## Summary

Implemented bounded material parsing (CSV/XLSX/PDF/TXT/MD), SQLite schema migration for parse metadata, isolated upload path overrides for tests, `saveGameMaterial` / `listGameMaterials`, and `POST /api/game/materials` with local admin binding.

## TDD Evidence

### RED

```powershell
npx vitest run src/lib/server/__tests__/material-parser.test.ts
```

```
FAIL ... Cannot find package '@/lib/server/material-parser'
```

### GREEN

```powershell
npx vitest run src/lib/server/__tests__/material-parser.test.ts
# Test Files 1 passed | Tests 12 passed

npm run typecheck  # exit 0
npm run lint       # exit 0
npx vitest run     # 9 files, 125 passed
```

## Files

| File | Action |
|------|--------|
| `src/lib/server/material-parser.ts` | Created |
| `src/lib/server/game-materials.ts` | Created |
| `src/lib/server/__tests__/material-parser.test.ts` | Created |
| `src/lib/server/db.ts` | Modified — parse columns via `addColumnIfMissing`; folders use get* uploads helpers |
| `src/lib/server/paths.ts` | Modified — `setTestUploadsDir` / resolve helpers |
| `src/app/api/game/materials/route.ts` | Created |

## Behavior

- Allowlist: `.csv` `.xlsx` `.pdf` `.txt` `.md`
- Caps: 20 MB/file, 120_000 extracted chars, 10 files/request
- Extracted text stored at `uploads/hr-files/extracted/{id}.txt` (relative path in SQLite)
- Failed parse → `status: "error"` with Chinese message; siblings in multi-upload still processed unless hard validation (size/count) rejects the request
- Game route uses `requireLocalGameAdmin()` (no cookie session)
- Tests use temp DB + temp uploads; never touch real `data/app.db` / production uploads

## Concerns

- Multi-upload currently aborts the whole request on size validation for a single file (returns 400); parse failures still persist per-file as `error` and continue. If product wants soft-skip for oversized siblings, adjust later.
- Blank-text PDF and garbage PDF share similar Chinese guidance; encrypted PDFs surface through the same unreadable path via `pdf-parse` v2.
