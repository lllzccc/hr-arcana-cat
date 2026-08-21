# Task 1: Test Harness and Shared Game Types

**Files:**
- Modify: `package.json`
- Create: `src/lib/game-types.ts`
- Modify: `src/lib/capability-types.ts`

**Interfaces:**
- Produces: `SkillCard`, `SkillConfig`, `GameCardVisual`, `GameMaterial`, `GameRoundPhase`, `GameRun`, `RoundResult`
- Consumes: existing `Capability`, `CapabilityConfig`, and `CapabilityStatus`

- [ ] **Step 1: Add the test and parsing dependencies**

Run:

```powershell
npm install xlsx pdf-parse
npm install -D vitest @types/pdf-parse
```

Add scripts:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

- [ ] **Step 2: Define the shared types**

Create `src/lib/game-types.ts` with these stable shapes:

```ts
export type SkillCardKind = "ability" | "tool" | "knowledge";
export type GameRoundPhase = "strategy" | "clarify" | "output";
export type GameMaterialStatus = "parsing" | "ready" | "error";

export type GameCardVisual = {
  kind: SkillCardKind;
  cost: number;
  damage: number;
  artSheet: string;
  artPosition: string;
  iconKey: string;
};

export type SkillConfig = {
  role: string;
  prompt: string;
  materialRequirements: string[];
  steps: string[];
  outputRequirements: string[];
  guardrails: string[];
};

export type SkillCard = {
  id: string;
  name: string;
  description: string;
  version: number;
  status: "draft" | "published";
  visual: GameCardVisual;
  skill: SkillConfig;
  updatedAt: string;
};

export type GameMaterial = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  status: GameMaterialStatus;
  error: string | null;
  createdAt: string;
};

export type RoundResult = {
  phase: GameRoundPhase;
  attempt: number;
  summary: string;
  clarificationQuestion: string | null;
  confidence: "高" | "中" | "低";
  reportId: string | null;
};
```

Also define the plan's `GameRun` shared type consistently with these interfaces and the planned three-round lifecycle; avoid adding behavior.

Extend `CapabilityConfig` with optional game fields so existing stored capabilities remain valid:

```ts
export type CapabilityConfig = {
  purpose: string;
  scenarios: string[];
  runtimeRequirements: RuntimeRequirement[];
  method: string[];
  outputs: string[];
  knowledgeIds: string[];
  toolIds: string[];
  reviewRules: string[];
  game?: {
    visual: GameCardVisual;
    skill: SkillConfig;
  };
};
```

- [ ] **Step 3: Verify type safety**

Run:

```powershell
npm run typecheck
```

Expected: exit code `0`.
