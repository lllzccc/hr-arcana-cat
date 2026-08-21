# Task 2 报告：Skill Seeds, Storage, and API

状态：**DONE**

> **文档结构说明（请先读这段）**：本报告按时间顺序记录了三轮工作——
> ① 首次实现（下方“TDD 过程”“测试用例清单”“修改/创建文件清单”“关键设计
> 决策”“自审checklist”“关注点”几节）；② 第一次复核修复（“复核修复追加”一
> 节，3 Important + 2 Minor）；③ 第二次复核修复（文末“第二次复核修复追加”
> 一节，2 Important + 1 报告 Minor）。
>
> 前两轮中一些“现状表述”（例如“PATCH 必须四字段齐全”“测试 9/9”）已被后续
> 轮次修改，为避免读者把历史快照误当作当前行为，下方相关段落已标注
> **[已变更，见后续轮次]**，RED/GREEN 命令输出本身作为历史证据保留不改。
> **当前最终行为、最终测试数量、最新文件清单，一律以文末“第二次复核修复
> 追加”一节的 GREEN 结果和文件清单为准。**

## 范围确认

仅执行 `docs/superpowers/plans/2026-07-30-skill-card-ai-report.md` 中 `### Task 2`
（Skill Seeds, Storage, and API）一节的需求，未读取其他任务正文。已先阅读
`AGENTS.md`、`DESIGN.md`、`ARCHITECTURE.md` 与 TDD skill 文档并遵循其约束。
Task 1 交付物（`src/lib/game-types.ts`、`CapabilityConfig.game`、Vitest 脚手架）
按“已完成”对待，未重新验证或改动其既有内容，仅做必要的新增（见下方“超出文件清单
的改动”）。

项目不是 Git 仓库；未执行任何 `git init` / 提交操作。

## TDD 过程

### RED（第一次）— 缺少 `@/` 别名

命令：

```powershell
npx vitest run src/lib/server/__tests__/game-skills.test.ts
```

结果（节选）：

```
FAIL  src/lib/server/__tests__/game-skills.test.ts [ src/lib/server/__tests__/game-skills.test.ts ]
Error: Cannot find package '@/lib/server/db' imported from .../game-skills.test.ts
 ❯ src/lib/server/__tests__/game-skills.test.ts:5:1
Test Files  1 failed (1)
     Tests  no tests
```

失败原因：测试文件在实现任何生产代码之前就已写好，此时 Vitest 尚未配置
`@/` 路径别名，模块解析失败，属预期的“缺失基础设施”失败。

### 最小基础设施改动：为 Vitest 补 `@/` 别名

按用户指示，为 `vitest.config.ts` 增加 `resolve.alias` 把 `@` 指向 `src`，
与 `tsconfig.json` 中的 `paths` 保持一致。这是运行任何引用 `@/lib/...` 的测试
文件的前提条件，属最小必要改动。

### RED（第二次）— 确认因模块缺失而失败

命令：

```powershell
npx vitest run src/lib/server/__tests__/game-skills.test.ts
```

结果（节选）：

```
FAIL  src/lib/server/__tests__/game-skills.test.ts [ src/lib/server/__tests__/game-skills.test.ts ]
Error: Cannot find package '@/lib/server/game-skills' imported from .../game-skills.test.ts
 ❯ src/lib/server/__tests__/game-skills.test.ts:7:1
Test Files  1 failed (1)
     Tests  no tests
```

别名解析成功后，失败原因精确定位到 `src/lib/server/game-skills.ts` 尚不存在，
与计划 Step 2 的预期完全一致（“Expected: FAIL because `game-skills.ts` does
not exist”）。此时未编写任何生产代码。

### GREEN — 实现

依次创建/修改以下文件后重新运行：

```powershell
npx vitest run src/lib/server/__tests__/game-skills.test.ts
```

结果：

```
Test Files  1 passed (1)
     Tests  9 passed (9)
```

### 项目级检查

```powershell
npm run typecheck   # exit code 0
npm run lint        # exit code 0
npx vitest run       # 全量测试：1 passed, 9 tests passed（本项目当前仅有此测试文件）
```

三项均通过，输出无错误或警告。

## 测试用例清单（首轮，历史记录）[已变更，见后续轮次]

> 以下 9 条是 `src/lib/server/__tests__/game-skills.test.ts` **首轮实现完成时**
> 的测试清单。第 2 条在“复核修复追加”一节中已被替换为覆盖全部 12 张卡的
> `matches the battle-workspace visual definition for every one of the
> twelve seeded cards`；两轮复核修复又陆续新增了“部分 PATCH 语义”“显式
> null 处理”“存储映射严格校验”等多个 `describe` 块。当前该文件的真实测试
> 数量、分组与断言内容以文末“第二次复核修复追加”一节列出的 GREEN 结果
> （测试文件数与用例总数）以及 `game-skills.test.ts` 源码本身为准，本节
> 只作历史存档。

1. `seeds the twelve visible battle cards once` —— 覆盖 Step 1 给定用例，验证
   `ensureGameSkillSeeds()` 幂等，重复调用不产生重复种子。（后续轮次保留）
2. `preserves the existing artwork path and position for each seeded card` ——
   验证 `diagnose` 卡的 `artSheet`/`artPosition`/`cost`/`damage` 与
   `battle-workspace.tsx` 原始数据、及计划 Step 3 示例完全一致。
   **[已被替换]**：见“复核修复追加”Minor #4，现改为逐一核对全部 12 张卡。
3. `increments the version when a skill is edited` —— 覆盖 Step 1 给定用例。
   （后续轮次保留）
4. `throws a not-found error for an unknown skill id` —— 未知 ID 抛
   `GameSkillNotFoundError`（对应 API 层 404）。（后续轮次保留）
5. `rejects a blank name` —— 空白名称抛 `GameSkillValidationError`。
   （后续轮次保留）
6. `rejects a blank prompt` —— 空白 `skill.prompt` 抛校验错误。
   （后续轮次保留）
7. `rejects an invalid visual kind` —— `visual.kind` 不在
   `ability|tool|knowledge` 时抛校验错误。（后续轮次保留）
8. `rejects arrays containing blank entries` —— `skill.steps` 等数组含空白项
   时抛校验错误。（后续轮次保留）
9. `exposes the local demo admin user for audit ownership` —— 验证
   `LOCAL_GAME_USER_ID === "demo-admin"` 且 `getLocalGameUser().id` 一致。
   （后续轮次保留）

每个测试均使用 `beforeEach`/`afterEach` 在系统临时目录（`os.tmpdir()`）下创建
独立的 SQLite 文件，通过 `setTestDbPath()` 覆盖数据库路径、`resetDbForTests()`
重置单例连接，测试结束后关闭连接、删除临时目录、并把覆盖路径重置为 `null`。
运行前后均核对 `data/app.db` 的 `LastWriteTime`（保持 `2026/7/22 16:21` 不变），
确认测试从未写入真实数据库。

## 12 张当前可见战斗卡牌种子（精确来源：`src/components/game/battle-workspace.tsx` 第 42–55 行）

| id | name | kind | cost | damage | description | artSheet |
|---|---|---|---|---|---|---|
| identify | 人才识别 | ability | 2 | 18 | 识别高风险人才及关键群体 | `/assets/game/cards/individual/talent-identify.png` |
| diagnose | 风险诊断 | ability | 3 | 24 | 分析流失风险与驱动因素 | `/assets/game/cards/individual/risk-diagnosis.png` |
| attribution | 原因归因 | ability | 2 | 20 | 定位关键流失驱动因素 | `/assets/game/cards/individual/cause-attribution.png` |
| action | 干预建议 | ability | 2 | 20 | 生成管理者干预方案 | `/assets/game/cards/individual/intervention.png` |
| standard | 人才标准 | knowledge | 2 | 15 | 按内部人才标准校准结论 | `/assets/game/cards/individual/talent-standard.png` |
| leadership | 领导力模型 | knowledge | 2 | 15 | 调用公司领导力模型 | `/assets/game/cards/individual/leadership-model.png` |
| org | 组织诊断 | knowledge | 2 | 16 | 使用组织诊断框架 | `/assets/game/cards/individual/org-diagnosis.png` |
| cases | 历史案例 | knowledge | 1 | 12 | 参考历史干预案例 | `/assets/game/cards/individual/history-cases.png` |
| hrobot | HRobot数据 | tool | 1 | 12 | 连接组织与人才数据 | `/assets/game/cards/individual/hrobot-data.png` |
| excel | Excel解析 | tool | 1 | 10 | 解析表格与指标字段 | `/assets/game/cards/individual/excel-parser.png` |
| chart | 图表生成 | tool | 1 | 10 | 生成分析图表 | `/assets/game/cards/individual/chart-generator.png` |
| document | 文档生成 | tool | 1 | 10 | 生成正式交付文档 | `/assets/game/cards/individual/document-generator.png` |

所有卡牌的 `artPosition` 均为 `center`（与原 UI 一致）。每张卡另配一套
`iconKey`（如 `target`、`radar`、`brain-circuit` 等，取自原 lucide 图标名的
kebab-case 形式）及一份具体、领域相关的 `SkillConfig`（`role`、`prompt`、
`materialRequirements`、`steps`、`outputRequirements`、`guardrails`），内容
围绕 HR 人才风险分析场景编写，不是占位文本。

`battle-workspace.tsx` 本身未做任何修改（未触碰与 Task 2 无关的 UI）。

## 修改/创建文件清单

按计划文件清单：

- 创建 `src/lib/server/local-user.ts` —— 导出 `LOCAL_GAME_USER_ID = "demo-admin"`
  与 `getLocalGameUser()`，按 Step 3 给定实现。
- 创建 `src/lib/server/game-skills.ts` —— 导出
  `ensureGameSkillSeeds()`、`listGameSkills()`、`updateGameSkill()`，以及
  `GameSkillNotFoundError`（`status = 404`）、`GameSkillValidationError`
  （`status = 400`）两个错误类型供 API 层 catch 后转换状态码。
- 创建 `src/lib/server/__tests__/game-skills.test.ts` —— 见上文测试清单。
- 修改 `src/lib/server/capabilities.ts` —— `listCapabilities()` 的 SQL 增加
  `WHERE json_extract(capabilities.config_json, '$.game') IS NULL`，理由见
  下方“关键设计决策”。
- 创建 `src/app/api/game/skills/route.ts` —— `GET` 返回
  `{ skills: listGameSkills() }`。
- 创建 `src/app/api/game/skills/[id]/route.ts` —— `PATCH` 只接受
  `name`/`description`/`visual`/`skill` 四个字段，未知字段返回 400；未知
  ID 返回 404；成功后以 `LOCAL_GAME_USER_ID` 写入审计日志并返回
  `{ skill }`。**[首轮语义，已变更]**：首轮实现要求这四个字段必须**同时
  全部提供**才算合法请求；这一限制已在“复核修复追加”Important #1 中改为
  “任意非空子集”，并在“第二次复核修复追加”Important #1 中进一步明确
  “显式 `null` 视为提供了非法值而非未提交”，当前行为以文末最新一轮为准。

超出计划文件清单、但为完成任务所需的最小改动：

- 修改 `vitest.config.ts` —— 补 `@/` 别名（用户已明确允许，原因：测试与
  生产代码统一使用 `@/lib/...` 导入，Vitest 默认不识别 tsconfig `paths`）。
- 修改 `src/lib/server/paths.ts` —— 新增 `setTestDbPath()` / `getDbPath()`，
  用可空的模块内覆盖变量替代原来的常量 `dbPath`。原因：Task 2 的 Step 1 明确
  要求“Use a test-only database path override exposed by `paths.ts` or a
  database factory”，这是实现“测试用临时数据库、绝不碰 `data/app.db`”这一硬
  性要求的必要基础设施。
- 修改 `src/lib/server/db.ts` —— `getDb()` 改为调用 `getDbPath()`；新增
  `resetDbForTests()` 以关闭并清空缓存的单例连接，使每个测试用例都能针对全新
  的临时数据库文件重新打开连接。原因同上，且不改变生产路径下的行为（生产环境
  从未调用 `setTestDbPath`/`resetDbForTests`，`getDbPath()` 默认值与原
  `dbPath` 常量等价）。
- 修改 `src/lib/game-types.ts` —— 新增
  `EditableSkillCard = Pick<SkillCard, "name" | "description" | "visual" | "skill">`。
  原因：计划的 Interfaces 一节明确要求
  `updateGameSkill(id: string, patch: EditableSkillCard): SkillCard`，该类型
  需要一个存放位置；放在 `game-types.ts` 与 `SkillCard` 同源，供
  `game-skills.ts` 与两个 API 路由共用，未改动该文件中任何既有类型的定义。

## 关键设计决策

1. **复用 `capabilities` 表存储游戏技能卡**：Task 1 已在
   `CapabilityConfig` 上新增可选的 `game: { visual, skill }` 字段，这强烈暗示
   12 张战斗卡牌应复用同一张 `capabilities` 表（同一套 schema、`config_json`
   列），而不是新建表。`ensureGameSkillSeeds()` 向该表 `INSERT OR IGNORE`
   12 行，`id` 直接取战斗卡牌原始 ID（`identify`、`diagnose` 等），`owner_id`
   固定为 `LOCAL_GAME_USER_ID`（依赖 `getDb()` 初始化时已 seed 的
   `demo-admin` 用户，满足外键约束）。
   - 这解释了计划为什么要求“Modify: `capabilities.ts`”：为避免这 12 张游戏
     技能卡污染既有“能力管理”功能的列表，`listCapabilities()` 的查询新增了
     `WHERE json_extract(config_json, '$.game') IS NULL` 过滤，把两类数据在
     同一张表内清晰分开，同时不需要新建表或迁移脚本。
2. **`updateGameSkill` 的字段更新语义**[首轮决策，已变更，见后续轮次]：
   首轮实现中 `EditableSkillCard` 要求四个字段都存在（非 `Partial`），PATCH
   路由因此也要求请求体必须同时提供全部四个字段，否则返回 400——这与计划
   Step 1 示例中 `updateGameSkill` 始终传入完整 patch 对象的用法一致，但不
   支持局部更新。该限制已在“复核修复追加”Important #1 中改为
   `Partial<Pick<...>>`（任意非空子集，按 own-property 与已有记录合并后
   整体校验），并在“第二次复核修复追加”Important #1 中修正了合并逻辑对
   显式 `null` 的处理。**当前实际语义以文末最新一轮说明为准，不再是本条
   最初描述的“四字段必须齐全”。**
3. **错误到状态码的映射**：`game-skills.ts` 抛出的
   `GameSkillNotFoundError`/`GameSkillValidationError` 都带 `status` 属性，
   与仓库里 `AuthError` 的既有模式一致；API 路由 `catch` 后据此返回
   404/400，未知/其他异常继续 `throw`，遵循仓库其余路由（如
   `capabilities/[id]/route.ts`）的错误处理约定。
4. **未在游戏路由中加 `requireUser()`**：计划中 Task 2 的 Interfaces 部分
   只描述 `GET`/`PATCH` 直接调用 `listGameSkills`/`updateGameSkill`，审计
   owner 固定绑定 `LOCAL_GAME_USER_ID`，未提及会话鉴权。按字面实现，未添加
   `requireUser()` 检查。如果产品需求是"仍需登录态才能访问游戏技能配置"，
   需要在后续任务中明确并补充。

## 自审checklist

- [x] 先写测试，运行并观察到因模块缺失而失败（RED），且失败原因与计划预期
      一致，而非语法错误。
- [x] 首轮实现后聚焦测试全部通过（9/9，**此为首轮历史数值**；经过两轮
      复核修复后测试文件已拆分为 3 个、用例已增至更多条，最终数值见文末
      “第二次复核修复追加”一节的 GREEN 结果），且无警告/错误输出。
- [x] `npm run typecheck` 与 `npm run lint` 均 exit code 0。
- [x] 测试使用系统临时目录中的独立 SQLite 文件，未创建/修改
      `data/app.db`（前后 `LastWriteTime` 均为 `2026/7/22 16:21`，未变化）。
- [x] 12 张种子卡牌的 `id`/`name`/`kind`/`cost`/`damage`/`description`/
      `artSheet`/`artPosition` 均与 `battle-workspace.tsx` 原始数据逐一核对
      一致，未凭空编造视觉参数。
- [x] PATCH 只接受 `name`/`description`/`visual`/`skill`，非法字段 400、
      未知 ID 404，审计写入的 `userId` 固定为 `LOCAL_GAME_USER_ID`
      （`demo-admin`）。
- [x] 未修改 `battle-workspace.tsx` 或任何与 Task 2 无关的 UI 文件。
- [x] 未初始化 Git、未执行任何提交。
- [x] 仅读取了计划文件中 `### Task 2` 一节（约第 202–324 行），未读取
      Task 1/Task 3 等其他任务正文用于本次实现（仅在探索既有代码库时确认了
      Task 1 已交付的 `game-types.ts`/`capability-types.ts` 实际内容，以核对
      其接口）。

## 关注点 / 待人工确认

1. `capabilities.ts` 的过滤条件依赖 SQLite 的 `json_extract` 函数（
   `better-sqlite3` 默认内置 JSON1 扩展，本仓库其它模块未见相关使用先例）。
   已通过测试和 `npm run lint`/`npm run typecheck` 验证可用，但如果未来更换
   SQLite 驱动或禁用 JSON1 扩展，需要相应调整查询方式。
2. ~~PATCH 路由目前要求四个字段必须同时提供（非增量式局部更新）；若后续 UI
   编辑器只想提交变化字段，需要在专门任务里调整 `updateGameSkill` 签名为
   `Partial<EditableSkillCard>` 并处理合并逻辑。~~
   **[已解决]**：见“复核修复追加”Important #1——`EditableSkillCard` 已改为
   `Partial<Pick<...>>`，PATCH 支持任意非空子集；“第二次复核修复追加”
   Important #1 进一步修正了显式 `null` 的处理。此项关注点已不再适用。
3. 未给 `GET /api/game/skills`、`PATCH /api/game/skills/:id` 添加会话鉴权
   （`requireUser()`），严格按计划字面接口实现；如产品侧期望这两个路由也
   需要登录态保护，需要明确后再补充。
4. `src/lib/server/db.ts`、`src/lib/server/paths.ts`、
   `src/lib/game-types.ts` 三个文件不在计划给出的 Task 2 文件清单中，但为
   满足“测试必须用临时数据库”和"`updateGameSkill` 需要 `EditableSkillCard`
   类型"这两项明确要求而做了最小必要改动，已在上文逐一说明原因，请复核是否
   符合预期。

---

## 复核修复追加（3 Important + 2 Minor）

状态：**DONE**

本节记录对 Task 2 复核提出的 5 项问题的修复过程。严格按 TDD 执行：每个问题先
新增/调整能复现缺陷的失败测试，运行确认 RED，再实现最小修复，最后跑聚焦测试、
`typecheck`、`lint`。测试同样全部通过 `setTestDbPath()` / `resetDbForTests()`
使用系统临时目录下的独立 SQLite 文件，全程未创建或修改 `data/app.db`
（修复前后 `LastWriteTime` 均保持 `2026/7/22 16:21` 不变）。未修改任何与本次
修复无关的 UI，未初始化 Git、未提交。

### Important #1：PATCH 语义改为“任意非空子集，合并后完整校验”

**新增/调整的失败测试**（`src/lib/server/__tests__/game-skills.test.ts` 内新增
`describe("partial patch semantics", ...)` 块）：

- `accepts a patch containing only the name field and leaves other fields untouched`
- `accepts a patch containing only the skill field`
- `rejects an empty patch object`
- `rejects a patch containing an unknown field`
- `still rejects an unknown id when the patch itself is a valid partial subset`

**RED 命令与结果**：

```powershell
npx vitest run src/lib/server/__tests__/game-skills.test.ts
```

```
Test Files  1 failed (1)
     Tests  8 failed | 11 passed (19)
```

与本问题直接相关的 3 个失败（均为真实缺陷复现，而非语法/环境问题）：

- `accepts a patch containing only the name field ...` →
  `GameSkillValidationError: 技能卡描述不能为空。`（旧版
  `updateGameSkill` 要求 `EditableSkillCard` 四字段齐全，缺失
  `description` 时在校验阶段直接抛错，无法完成“只改名称”的部分更新）。
- `accepts a patch containing only the skill field` →
  `GameSkillValidationError: 技能卡名称不能为空。`（同上，缺失
  `name` 时抛错）。
- `still rejects an unknown id when the patch itself is a valid partial subset` →
  断言期望 `GameSkillNotFoundError`，实际收到
  `GameSkillValidationError: 技能卡描述不能为空。`（旧版在做“字段是否完整”
  校验时先于“ID 是否存在”校验触发，掩盖了本应返回的 404 语义）。

另外两个新增测试（`rejects an empty patch object`、
`rejects a patch containing an unknown field`）在旧版代码下**已经通过**——
原因是旧版 `validatePatch` 恰好也会因为“必填字段缺失”而抛出
`GameSkillValidationError`，只是抛错原因文案不对（例如空对象 `{}` 会被
误判为“名称不能为空”，而不是“请提供至少一个字段”）。这两个测试作为修复后
的回归测试保留，报告中如实说明其并非本次修复的 RED 证据。

**实现**：

- `src/lib/game-types.ts`：`EditableSkillCard` 由
  `Pick<SkillCard, "name"|"description"|"visual"|"skill">` 改为
  `Partial<Pick<SkillCard, "name"|"description"|"visual"|"skill">>`。
- `src/lib/server/game-skills.ts`：
  - 新增 `assertValidPatchShape()`：只校验 PATCH 输入的“形状”——必须是非
    数组的普通对象、至少含一个字段、且字段名只能是
    `name|description|visual|skill` 之一，不在此阶段校验字段内容（避免误
    把“调用方没传的字段”当成“传了空值”）。
  - `updateGameSkill()` 改为：形状校验 → 按 `id` 查找现有记录（不存在则
    404）→ 把 `patch` 中出现的字段与当前卡片对应字段合并
    （`patch.x ?? existing.x`）→ 对合并后的完整对象做与之前等价的完整
    校验（`assertCompleteSkillCardFields`，见 Important #3）→ 校验通过后
    才写库、`version + 1`。
- `src/app/api/game/skills/[id]/route.ts`：移除路由自身重复的
  “四字段是否齐全”“未知字段列表”校验代码，只保留 JSON 解析失败和
  请求体非普通对象两个 HTTP 层面的前置检查，其余全部字段级校验统一委托给
  `updateGameSkill()` 内部逻辑，避免同一套规则在路由与服务层各写一份、
  日后走样。

### Important #2：通用 capability 更新入口必须无法修改游戏 Skill 记录

**新增的存储层回归测试**（新文件
`src/lib/server/__tests__/capabilities-game-isolation.test.ts`）：

- `rejects updateCapability on a game skill record and leaves config.game intact`
- `still allows updateCapability on a genuine general capability`（正向回归，
  确认隔离逻辑没有误伤普通能力记录）

**RED 命令与结果**：

```powershell
npx vitest run src/lib/server/__tests__/capabilities-game-isolation.test.ts
```

```
Test Files  1 failed (1)
     Tests  1 failed | 1 passed (2)
```

失败详情：`expect(updated).toBe(false)` 实际收到 `true` —— 旧版
`updateCapability()` 对任意 `id` 一视同仁执行 `UPDATE`，如果调用方传入的
`config` 里不含 `game` 字段（模拟一个不了解游戏卡牌存在的通用能力编辑器），
该记录的 `config.game` 会被整体覆盖丢失，且函数返回 `true`（成功），完全没有
隔离。第二个正向回归测试在旧版下已能通过（因为旧版本来就没有额外限制普通
能力的更新），保留作为“修复没有误伤正常路径”的证据。

**实现**：`src/lib/server/capabilities.ts` 的 `updateCapability()` 在执行
`UPDATE` 前先查出当前行的 `config_json`；若记录不存在，或其
`config.game` 存在（即这是一条游戏技能卡记录），直接返回 `false`，不执行
任何写入。由于现有 `PATCH /api/capabilities/[id]` 路由早已把
`updateCapability` 返回 `false` 映射为 `404 未找到该能力`
（见 `src/app/api/capabilities/[id]/route.ts:24`，本次未改动该文件），
这一隔离天然让通用能力接口对游戏技能卡表现为“未找到”，且因为根本不执行
`UPDATE`，`config.game` 不可能被移除。

### Important #3：数据库到 SkillCard 映射必须复用严格校验

**新增的失败测试**（`game-skills.test.ts` 内新增
`describe("strict validation on database-to-SkillCard mapping", ...)` 块，
均先调用 `ensureGameSkillSeeds()` 播种，再直接用 `getDb()` 对 `identify`
这一行做“绕过 `updateGameSkill` 的原始 SQL 篡改”，模拟历史脏数据或手工改库）：

- `throws instead of silently returning a card with a corrupted blank name`
- `throws instead of silently returning a card with a corrupted blank prompt`
- `throws instead of silently returning a card with an invalid stored visual kind`
- `throws instead of silently returning a card with a blank entry in a stored array`
- `throws instead of silently returning a card missing a required skill field`

**RED 命令与结果**：同一次运行（见 Important #1 的命令输出，两组新测试在
同一个文件、同一次 `vitest run` 中一起报告），5 个用例全部失败，失败信息均为：

```
AssertionError: expected function to throw an error, but it didn't
```

即旧版 `mapGameSkillRow()` 只检查了 `raw.game` 是否存在，之后直接把
`raw.game.visual`/`raw.game.skill` 断言（`as`）成合法类型并原样返回，对
空名称、空白 `prompt`、非法 `kind`、数组含空白项、缺失必填字段等损坏数据
完全不做任何校验，`listGameSkills()`/`updateGameSkill()` 会静默把损坏数据
当作正常 `SkillCard` 返回给调用方。

**实现**：把原本只在 PATCH 路径使用的字段校验函数
（`validateVisual`/`validateSkill`/`assertNonBlankString`/
`assertNonBlankArray`）抽出一个新的共享入口
`assertCompleteSkillCardFields(fields, contextId?)`，分别在两处调用：

1. `updateGameSkill()`：对“已有记录字段 + 本次 patch 合并后”的完整候选对象
   做校验，校验通过才允许写库（这是 Important #1 合并逻辑的一部分）。
2. `mapGameSkillRow()`：**任何**从数据库读出来、准备返回给调用方的
   `SkillCard`，无论是走 `listGameSkills()` 还是 `updateGameSkill()` 内部
   读取“更新前的现有记录”，都必须先通过同一套完整校验；一旦检测到空名称
   /空描述/空 prompt/非法 kind/负数/空白数组项/字段缺失，立即抛出带有
   具体技能卡 ID 的 `GameSkillValidationError`，不会把损坏数据静默返回。

### Minor #4：逐一核对 12 张 seed 的 ID 与完整 visual

**做法**：把原来只检查 `diagnose` 一张卡的
`preserves the existing artwork path and position for each seeded card`
测试，替换为
`matches the battle-workspace visual definition for every one of the twelve seeded cards`：
在测试文件顶部维护一份 `EXPECTED_SEED_VISUALS`（12 个 id → 完整
`GameCardVisual`，含 `kind`/`cost`/`damage`/`iconKey`/`artSheet`/
`artPosition`），测试中先断言 `listGameSkills()` 返回的 id 集合与期望 id
集合完全一致（排序后 `toEqual`），再逐一对每个 id 做
`expect(card.visual).toEqual(EXPECTED_SEED_VISUALS[id])`，覆盖全部 12 张
卡而不仅是 `diagnose`。

**RED 说明（如实记录）**：这一项是测试覆盖面的补强，而非修复代码缺陷——
`game-skills.ts` 里的 12 条 seed 数据本身在 Task 2 首次实现时就已经是从
`battle-workspace.tsx` 逐条抄录的正确数据。运行该新测试时（见 Important #1
命令输出的同一次 `vitest run`），它在**未修改任何生产代码**的情况下就已
通过（19 个测试里失败的 8 个都是 Important #1/#3 的用例，这个新测试属于
通过的 11 个之一）。因此本项没有产生新的 RED 失败；测试本身现在充当针对
将来任何一张卡视觉参数被误改的回归防护。

### Minor #5：新增路由级聚焦测试

**新增文件**：`src/app/api/game/skills/[id]/__tests__/route.test.ts`，直接
`import { PATCH } from "@/app/api/game/skills/[id]/route"`，用真实的
`Request` 对象与 `{ params: Promise.resolve({ id }) }` 调用 handler，不启动
任何 HTTP 服务器。测试同样通过 `setTestDbPath()`/`resetDbForTests()` 使用
临时数据库，并在 `beforeEach` 里调用 `ensureGameSkillSeeds()`。

用例：

- `accepts a partial patch containing only name and returns the merged card`
- `rejects a patch with an unknown field with 400`
- `rejects an empty object with 400`
- `returns 404 for an unknown id even with a valid partial patch`
- `writes an audit log entry owned by demo-admin on a successful partial patch`

**RED 命令与结果**：

```powershell
npx vitest run "src/app/api/game/skills/[id]/__tests__/route.test.ts"
```

```
Test Files  1 failed (1)
     Tests  3 failed | 2 passed (5)
```

3 个失败均直接复现 Important #1 在路由层的表现：

- `accepts a partial patch containing only name ...` → 期望 `200`，实际
  `400`（旧版路由要求四字段齐全，只传 `name` 会被拒绝）。
- `returns 404 for an unknown id even with a valid partial patch` → 期望
  `404`，实际 `400`（同上，`{ name: "x" }` 在到达
  `updateGameSkill`/ID 存在性检查之前就先被“字段不全”挡下）。
- `writes an audit log entry owned by demo-admin ...` → 期望 `200`，实际
  `400`（同上，请求在写审计日志之前就被拒绝，因此这一断言也一并失败）。

`rejects a patch with an unknown field with 400`、`rejects an empty object with 400`
两个用例在旧版路由下已经通过（旧版本来就有独立的“未知字段”和“四字段是否
齐全”检查，只是理由与新语义不完全一致），如实记录为非 RED 的规范化测试。

**实现**：见 Important #1 中对 `[id]/route.ts` 的改动说明；路由改为直接把
请求体交给 `updateGameSkill()`，由其统一完成形状校验、合并、内容校验，
路由只负责 JSON 解析失败和请求体非对象两类 HTTP 层前置检查，以及把
`GameSkillNotFoundError`/`GameSkillValidationError` 映射为 404/400。

### GREEN：修复后聚焦测试、typecheck、lint

```powershell
npx vitest run src/lib/server/__tests__/game-skills.test.ts src/lib/server/__tests__/capabilities-game-isolation.test.ts "src/app/api/game/skills/[id]/__tests__/route.test.ts"
```

```
Test Files  3 passed (3)
     Tests  26 passed (26)
```

```powershell
npm run typecheck
```

```
exit code 0
```

```powershell
npm run lint
```

```
exit code 0
```

```powershell
npx vitest run
```

```
Test Files  3 passed (3)
     Tests  26 passed (26)
```

修复前后均核对了 `data/app.db` 的 `LastWriteTime`（`2026/7/22 16:21`），
测试全程未创建或修改真实数据库文件。

### 修复涉及文件清单

- 修改 `src/lib/game-types.ts` —— `EditableSkillCard` 改为
  `Partial<Pick<SkillCard, "name"|"description"|"visual"|"skill">>`。
- 修改 `src/lib/server/game-skills.ts` —— 新增
  `assertValidPatchShape()`/`assertCompleteSkillCardFields()`；
  `updateGameSkill()` 改为“形状校验 → 查找 → 合并 → 完整校验 → 保存”；
  `mapGameSkillRow()` 改为读取时也执行 `assertCompleteSkillCardFields()`。
- 修改 `src/lib/server/capabilities.ts` —— `updateCapability()` 增加
  “目标记录若含 `config.game` 则视为不存在”的隔离检查。
- 修改 `src/app/api/game/skills/[id]/route.ts` —— 移除与
  `game-skills.ts` 重复的字段校验代码，改为把请求体原样交给
  `updateGameSkill()`。
- 修改 `src/lib/server/__tests__/game-skills.test.ts` —— 替换单卡校验为
  12 卡完整校验；新增“部分 PATCH 语义”与“存储映射严格校验”两个
  `describe` 块，共新增 13 条测试。
- 新增 `src/lib/server/__tests__/capabilities-game-isolation.test.ts` ——
  2 条测试，覆盖 Important #2。
- 新增 `src/app/api/game/skills/[id]/__tests__/route.test.ts` —— 5 条
  路由级测试，覆盖 Minor #5。

### 本轮自审 checklist

- [x] 5 个问题（3 Important + 2 Minor）逐一先写/扩展失败测试，运行确认
      RED（Minor #4 除外，如实说明原因：它是测试覆盖面补强而非缺陷修复，
      新测试在未改动生产代码时即已通过）。
- [x] 每个真实缺陷的 RED 失败原因都已在上文列出（错误类型、错误消息、
      期望值与实际值）。
- [x] 修复后聚焦测试（`game-skills.test.ts` +
      `capabilities-game-isolation.test.ts` +
      `[id]/__tests__/route.test.ts`）共 26/26 通过，`npm run typecheck`
      与 `npm run lint` 均 exit code 0，全量 `npx vitest run` 同样
      26/26 通过。
- [x] 路由级测试通过直接调用 Next.js route handler
      （真实 `Request` + `{ params: Promise<...> }`）验证，未启动任何
      HTTP 服务器。
- [x] 所有测试继续使用 `setTestDbPath()`/`resetDbForTests()` 指向系统
      临时目录下的独立 SQLite 文件；修复前后 `data/app.db` 的
      `LastWriteTime` 均未变化。
- [x] 未修改 `battle-workspace.tsx` 或任何与本次修复无关的 UI。
- [x] 未初始化 Git、未执行任何提交。

### 本轮关注点 / 待人工确认

1. `updateGameSkill` 的合并语义是“顶层字段可选，但 `visual`/`skill` 一旦
   提供就必须是完整对象”（例如只想改 `visual.cost` 也必须传完整的
   `visual`）。这是对复核意见“任意非空子集”最直接的理解（子集是指
   `name|description|visual|skill` 这四个顶层字段的子集，而非这两个对象
   内部字段的深度局部更新）。如果产品需要 `visual`/`skill` 内部字段级的
   深度 partial 合并，需要另行确认并调整合并逻辑。
2. `capabilities.ts` 的隔离检查与游戏技能卡的存储方案一样，依赖
   `json_extract(config_json, '$.game')`；如后续把游戏技能卡迁移到独立表，
   需要同步更新/移除这一检查。
3. `mapGameSkillRow` 现在对任何读操作都做完整校验，这意味着如果历史脏数据
   已经写入过（例如未来有其他代码路径绕过 `updateGameSkill` 直接改库），
   `listGameSkills()` 会直接抛错而不是“跳过坏记录、返回其余正常记录”。
   当前测试与实现均按“快速失败、避免带病数据流入前端”设计；如果产品更
   希望“容错跳过单张坏卡”，需要专门任务调整为按卡片捕获异常再过滤。

---

## 第二次复核修复追加（2 Important + 1 报告 Minor）

状态：**DONE**

本节记录对上一轮修复结果的第二次复核提出的 3 项问题的修复过程。同样严格按
TDD 执行：先新增能复现缺陷的失败测试，运行确认 RED，再实现最小修复，最后跑
聚焦测试、`typecheck`、`lint`、全量 `vitest`。测试继续通过
`setTestDbPath()`/`resetDbForTests()` 使用系统临时目录下的独立 SQLite 文件，
全程未创建或修改 `data/app.db`（修复前后 `LastWriteTime` 均保持
`2026/7/22 16:21` 不变）。未修改任何与本次修复无关的 UI，未初始化 Git、
未提交。**本节是全文档当前最终行为的权威来源。**

### Important #1：显式 `null` 不能被当作“未提交”

**背景缺陷**：上一轮 `updateGameSkill` 的合并逻辑是
`patch.name ?? existing.name`（对 `description`/`visual`/`skill` 同理）。
`??` 是"空值合并"，对 `null` 和 `undefined` 一视同仁——如果调用方显式传
`{ name: null }`，`patch.name ?? existing.name` 会把 `null` 当成“没传”，
直接退回到已存储的旧值，既不会校验 `null` 本身，也不会因为字段非法而报错，
还会照常执行写库、`version + 1`，完全掩盖了调用方传了一个非法值这一事实。

**新增的失败测试**：

- `src/lib/server/__tests__/game-skills.test.ts`：在 `describe("partial patch semantics", ...)` 内新增
  `it.each(["name", "description", "visual", "skill"])("rejects an explicit null for %s instead of treating it as omitted", ...)`，
  对四个字段逐一验证：传 `{ [field]: null }` 必须抛
  `GameSkillValidationError`，且抛错后该卡片的 `version` 与全部字段必须
  与调用前完全一致（`toEqual(before)`），证明没有发生任何写库。
- `src/app/api/game/skills/[id]/__tests__/route.test.ts`：新增
  `rejects an explicit null field with 400 and writes no audit log entry`，
  通过真实 `PATCH` 请求发送 `{ name: null }`，断言响应状态码为 `400`，
  且 `audit_logs` 表中不存在任何 `action = 'game.skill.update'` 的记录
  （证明失败发生在写审计日志之前）。

**RED 命令与结果**：

```powershell
npx vitest run src/lib/server/__tests__/game-skills.test.ts
```

```
Test Files  1 failed (1)
      Tests  4 failed | 19 passed (23)
```

4 个失败均为 `AssertionError: expected function to throw an error, but it didn't`
（`name`/`description`/`visual`/`skill` 各一次）——旧版 `??` 合并逻辑对
显式 `null` 完全不报错，函数正常返回而不是抛出。

```powershell
npx vitest run "src/app/api/game/skills/[id]/__tests__/route.test.ts"
```

```
Test Files  1 failed (1)
      Tests  1 failed | 5 passed (6)
```

失败详情：`expect(response.status).toBe(400)` 实际收到 `200` —— 旧版路由
把 `{ name: null }` 原样交给 `updateGameSkill`，其内部把 `null` 静默替换成
旧值后正常完成更新并返回 `200`。

**实现**：

- `src/lib/server/game-skills.ts` 新增 `hasOwnField(obj, key)`（基于
  `Object.prototype.hasOwnProperty.call`），把合并逻辑从
  `patch.x ?? existing.x` 改为
  `hasOwnField(patch, "x") ? patch.x : existing.x`：只要调用方在请求体里
  显式写了这个键（无论值是不是 `null`），就一律取调用方提供的值参与后续
  校验，不会因为值恰好是 `null`/`undefined` 而回退到旧值。
- `assertCompleteSkillCardFields()` 的参数类型从
  `{ name: unknown; description: unknown; visual: GameCardVisual; skill: SkillConfig }`
  放宽为全 `unknown`（`validateVisual`/`validateSkill` 同步改为接受
  `unknown` 并在内部做 `typeof`/结构检查后再强转），因为合并后的候选值
  在类型系统层面不再能保证是"已经过校验的旧值"——`null` 这类非法值现在会
  真正流入这几个校验函数，被 `typeof value !== "string"` /
  `typeof input !== "object"` 等检查捕获并抛出
  `GameSkillValidationError`，而不是被 TypeScript 类型标注掩盖。
  `assertCompleteSkillCardFields` 改用
  `asserts fields is CompleteSkillCardFields` 断言签名，校验通过后调用方
  （`updateGameSkill`/`mapGameSkillRow`）仍能拿到强类型的
  `{ name: string; description: string; visual: GameCardVisual; skill: SkillConfig }`。
- 由于校验发生在 `db.prepare(...UPDATE...).run(...)` 之前，抛错时函数
  提前返回，`version` 不会自增、也不会执行写库；路由层的 `writeAuditLog`
  在 `updateGameSkill` 之后才调用，因此异常路径下也不会写审计日志——这两点
  均由新增测试直接断言验证，而不是仅凭代码走查推断。

### Important #2：通用 capability create/update 都不得注入 `config.game`

**背景**：上一轮只处理了“已有游戏技能卡记录不能被通用能力接口修改”
（`updateCapability` 对已存在 `config.game` 的记录返回 `false`）。这一轮
复核指出还有另一个方向的漏洞：一条**原本没有** `game` 字段的普通能力，
在通过 `createCapability`（新建）或 `updateCapability`（更新一条本来就是
普通能力的记录）时，如果调用方传入的 `config` 里带了 `game` 字段（不论是
恶意还是编辑器 bug 导致），旧代码会把整个 `config` 原样 `JSON.stringify`
存库，`game` 字段被完整保留，等于凭空"伪造"出一张能通过
`json_extract(config_json,'$.game') IS NOT NULL` 检测、进而出现在
`listGameSkills()` 里的假游戏技能卡——而这条记录完全没有经过
`game-skills.ts` 里 `assertCompleteSkillCardFields` 等任何校验。

**新增的存储层回归测试**（
`src/lib/server/__tests__/capabilities-game-isolation.test.ts`，新增
共享的 `injectedGameFragment` 测试夹具）：

- `strips an injected config.game field when creating a new general capability`
- `strips an injected config.game field when updating a genuine general capability`

（保留上一轮已有的
`rejects updateCapability on a game skill record and leaves config.game intact`
与 `still allows updateCapability on a genuine general capability` 两个
用例，作为“既有隔离逻辑没有被本轮改动破坏”的回归证据。）

**RED 命令与结果**：

```powershell
npx vitest run src/lib/server/__tests__/capabilities-game-isolation.test.ts
```

```
Test Files  1 failed (1)
      Tests  2 failed | 2 passed (4)
```

两个失败详情一致：

```
AssertionError: expected { Object (visual, skill) } to be undefined
```

即 `expect(savedConfig.game).toBeUndefined()` 实际拿到了完整的伪造
`game` 对象——旧版 `createCapability`/`updateCapability` 都是直接
`JSON.stringify(input.config)`，从不检查也不剥离调用方传入的 `game`
字段。已有的两个正向/隔离测试在本轮改动前后均保持通过，未受影响。

**实现**：在 `src/lib/server/capabilities.ts` 新增私有函数
`stripGameField(config)`：如果 `config.game` 存在，就浅拷贝一份配置对象
并 `delete` 掉 `game` 键后返回，否则原样返回。`createCapability` 与
`updateCapability` 在 `JSON.stringify` 之前统一调用
`stripGameField(input.config)`。效果：

- 新建的普通能力：无论调用方是否传了 `game`，落库的 `config_json` 一定
  不含 `game`，因此永远不会被 `listGameSkills()` 的过滤条件命中。
- 更新一条**本来就不是**游戏技能卡的普通能力：即使调用方在这次更新里
  夹带了 `game` 字段，也会被剥离后再存库，普通能力的正常更新路径（改名、
  改描述、改状态、`version + 1`）不受影响，只是 `game` 字段本身被拒绝
  持久化。
- 结合上一轮的“已有游戏技能卡记录直接返回 `false`”隔离，现在
  `config.game` 在通用 capability 的创建/更新入口上是双向封堵的：
  既不能覆盖/抹除已有游戏记录的 `game`，也不能凭空为普通记录新造一个
  `game`。全仓库里唯一会写入合法 `config.game` 的路径只剩
  `game-skills.ts` 的 `ensureGameSkillSeeds()`/`updateGameSkill()`。

最初实现 `stripGameField` 时用了对象解构
`const { game: _ignoredGame, ...rest } = config`，`npm run lint` 报出
`'_ignoredGame' is assigned a value but never used` 警告；改为
“浅拷贝 + `delete`”写法后警告消失，`lint`/`typecheck` 均恢复 exit code 0
（过程记录，非缺陷，未单独跑 RED）。

### 报告 Minor：清理前半部分已过时的现状表述

按要求对本文件**前半部分**（首轮实现记录）做了如下清理，全部为非代码改动：

- 在文档最开头加了一段“文档结构说明”，说明本报告分三轮追加、如何区分
  历史快照与当前最终状态。
- “测试用例清单”一节标题改为“测试用例清单（首轮，历史记录）
  [已变更，见后续轮次]”，并在列表前加说明段落，第 2 条标注
  `[已被替换]` 并指向 Minor #4。
- “修改/创建文件清单”里描述 `[id]/route.ts` 的条目，去掉容易被误读为
  “当前仍然如此”的“四字段齐全”表述，改为标注 **[首轮语义，已变更]**
  并指向后续两轮的 Important #1。
- “关键设计决策”第 2 条标题加上 **[首轮决策，已变更，见后续轮次]**，
  正文改为清楚区分“首轮是什么样”和“现在实际是什么样”，并在结尾加粗
  强调“当前实际语义以文末最新一轮说明为准”。
- “自审checklist”里“实现后聚焦测试全部通过（9/9）”一条，标注这是首轮
  历史数值，并指向文末最新 GREEN 结果。
- “关注点 / 待人工确认”第 2 条（“PATCH 路由目前要求四个字段必须同时
  提供……”）整条加删除线标记为历史内容，并标注 **[已解决]**、指向
  “复核修复追加”Important #1。

未删除任何历史 RED/GREEN 命令输出或原始失败信息——这些是审计证据，按要求
原样保留；只修正/标注了会让读者误以为"当前仍然如此"的现状性描述。

### GREEN：本轮修复后聚焦测试、typecheck、lint、全量 vitest

```powershell
npx vitest run src/lib/server/__tests__/game-skills.test.ts src/lib/server/__tests__/capabilities-game-isolation.test.ts "src/app/api/game/skills/[id]/__tests__/route.test.ts"
```

```
Test Files  3 passed (3)
      Tests  33 passed (33)
```

```powershell
npm run typecheck
```

```
exit code 0
```

```powershell
npm run lint
```

```
exit code 0
```

```powershell
npx vitest run
```

```
Test Files  3 passed (3)
      Tests  33 passed (33)
```

修复前后均核对了 `data/app.db` 的 `LastWriteTime`（`2026/7/22 16:21`），
测试全程未创建或修改真实数据库文件。**这是本报告当前最终、权威的测试
数量与检查结果**：3 个测试文件、33 条测试全部通过，`typecheck`/`lint`
均 exit code 0。

### 本轮修复涉及文件清单

- 修改 `src/lib/server/game-skills.ts` —— 新增 `hasOwnField()`；
  `updateGameSkill()` 的合并逻辑从 `??` 改为按 own-property 判断字段是否
  提供；`validateVisual`/`validateSkill`/`assertCompleteSkillCardFields`
  的参数类型放宽为 `unknown` 并改用 `asserts ... is ...` 断言签名，使显式
  `null`/非法类型也能被同一套校验捕获。
- 修改 `src/lib/server/capabilities.ts` —— 新增 `stripGameField()`；
  `createCapability()`/`updateCapability()` 在写库前都会调用它剥离调用方
  可能传入的 `config.game`。
- 修改 `src/lib/server/__tests__/game-skills.test.ts` —— 新增
  `it.each` 参数化用例，覆盖四个字段的显式 `null` 场景（4 条）。
- 修改 `src/app/api/game/skills/[id]/__tests__/route.test.ts` —— 新增
  “显式 null 返回 400 且不写审计日志”用例（1 条）。
- 修改 `src/lib/server/__tests__/capabilities-game-isolation.test.ts` ——
  新增共享的 `injectedGameFragment` 夹具，及创建/更新两条“剥离注入的
  game 字段”回归测试（2 条）。
- 修改 `docs/superpowers/plans/task-2-report.md` —— 清理前半部分过时的
  现状表述（见“报告 Minor”），并追加本节。

### 本轮自审 checklist

- [x] Important #1、#2 均先新增能复现缺陷的失败测试，运行确认 RED（命令与
      失败信息见上文），再实现最小修复。
- [x] 修复后聚焦测试（`game-skills.test.ts` +
      `capabilities-game-isolation.test.ts` +
      `[id]/__tests__/route.test.ts`）共 33/33 通过，`npm run typecheck`
      与 `npm run lint` 均 exit code 0，全量 `npx vitest run` 同样
      33/33 通过。
- [x] 显式 `null` 场景验证了“不递增版本、不写审计”：`game-skills.test.ts`
      断言卡片在异常抛出后与调用前完全一致（含 `version`）；路由测试
      断言 `audit_logs` 表里没有对应记录。
- [x] `createCapability`/`updateCapability` 的回归测试验证了“剥离
      `game` 字段后普通能力的正常创建/更新路径仍然成功”（`updated` 为
      `true`/返回新 `id`），没有因为封堵注入而误伤正常路径。
- [x] 所有测试继续使用 `setTestDbPath()`/`resetDbForTests()` 指向系统
      临时目录下的独立 SQLite 文件；修复前后 `data/app.db` 的
      `LastWriteTime` 均未变化。
- [x] 报告 Minor：已清理前半部分“必须四字段”“9/9”等现状表述，改为清楚
      标注历史轮次与当前最终状态的指向关系，未删除任何原始 RED/GREEN
      证据。
- [x] 未修改 `battle-workspace.tsx` 或任何与本次修复无关的 UI。
- [x] 未初始化 Git、未执行任何提交。

### 本轮关注点 / 待人工确认

1. `stripGameField` 目前是"静默剥离"（不报错、不通知调用方），选择这个
   方案而非"检测到 `game` 字段就报 400 拒绝整个请求"，是为了不影响
   `POST /api/capabilities`、`PATCH /api/capabilities/[id]` 这两个既有
   路由现在的错误处理契约（它们目前没有为"不支持的字段"返回特定错误码的
   设计）。如果产品希望调用方在尝试注入 `game` 时收到明确的错误提示而不是
   被静默忽略，需要另行设计这两个路由的校验与错误响应格式。
2. `hasOwnField`/`Object.keys` 目前只在 PATCH 请求体的**顶层**四个字段上
   做 own-property 判断；`visual`/`skill` 内部字段仍然是"整体提供、整体
   校验"，没有对内部字段做逐一的 own-property 语义（例如
   `{ visual: { cost: null } }` 会在 `validateVisual` 里因为
   `typeof cost !== "number"` 而报错，这与"提供值必须验证"的要求一致，
   但如果产品希望 `visual`/`skill` 内部也支持"未提供的内部字段维持原值"
   这种更深层次的局部合并，需要专门任务扩展合并逻辑）。
3. 两次复核加起来，`game-skills.ts`/`capabilities.ts` 的校验与隔离逻辑已
   经比较分散在多个函数里（`assertValidPatchShape`、
   `assertCompleteSkillCardFields`、`stripGameField`、
   `updateCapability` 里的存在性+`game`判断）。目前测试覆盖充分且全部
   通过，但如果后续还要新增更多"谁能写哪些字段"的规则，建议先做一次
   小范围重构，把这些规则集中到一处更容易审查的地方，而不是继续逐点
   打补丁。

---

## 第三次复核修复追加（1 Important：`stripGameField` 的 truthy 判断漏洞）

状态：**DONE**

本节记录对上一轮 `stripGameField` 实现的第三次复核提出的 1 项问题的修复
过程。同样严格按 TDD 执行：先新增参数化的失败测试覆盖全部 falsy 值，运行
确认 RED，再实现最小修复，最后跑聚焦测试、`typecheck`、`lint`、全量
`vitest`。测试继续通过 `setTestDbPath()`/`resetDbForTests()` 使用系统临时
目录下的独立 SQLite 文件，全程未创建或修改 `data/app.db`（修复前后
`LastWriteTime` 均保持 `2026/7/22 16:21` 不变）。未修改任何与本次修复无关
的 UI，未初始化 Git、未提交。**本节是全文档当前最终、权威的行为与测试
数量来源，取代上一节末尾的“33/33”。**

### 背景缺陷

上一轮 `stripGameField` 是这样写的：

```ts
function stripGameField(config: CapabilityConfig): CapabilityConfig {
  if (!config.game) return config;
  ...
}
```

`if (!config.game)` 是**真值判断**，不是“这个键存不存在”的判断。如果调用方
传入的 `config.game` 是 `false`、`0`、`""`、`null` 这类“键存在但值是 falsy”
的情况，`!config.game` 同样为 `true`，函数会直接原样返回**未做任何剥离**的
原始 `config`——`game` 键连同这个 falsy 值会被完整写入 `config_json`。这会
污染依赖 `json_extract(config_json, '$.game')` 的查询：

- 对 `game: false`/`game: 0`/`game: ""` 这三种值，SQLite 的
  `json_extract` 会返回非 SQL NULL 的结果（`0`、`0`、空字符串），使得
  `json_extract(config_json,'$.game') IS NOT NULL` 判定为真——这条**本来
  是普通能力**的记录会被 `listGameSkills()` 的查询误当作游戏技能卡捞出来，
  再交给 `mapGameSkillRow()` 处理；`mapGameSkillRow` 里
  `if (!raw.game) throw ...` 同样是真值判断，`raw.game` 是 `false`/`0`/
  `""` 时同样为真，直接抛出 `GameSkillValidationError`——由于
  `listGameSkills()` 对查询结果整体 `.map()`，任何一行抛错都会让**整个
  函数**抛错，导致真正的 12 张游戏卡也无法读取。
- 同时，这条记录在 `listCapabilities()`
  （`WHERE json_extract(config_json,'$.game') IS NULL`）里会被错误地
  排除，从“普通能力管理”列表里消失，即使它本该是一条正常的普通能力。
- 对 `game: null`，虽然 SQLite 的 `json_extract` 对 JSON `null` 通常也
  返回 SQL NULL（不一定触发上面两条查询异常），但存储层面 `"game":null`
  这个键仍然被持久化下来，本质上仍然是“注入了 `config.game`”，与
  “通用能力绝不能持有 `game` 字段”的要求相悖，且依赖 SQLite 对
  JSON null 与缺失键的具体处理方式属于脆弱假设，不应作为安全边界。

### 新增的失败测试

`src/lib/server/__tests__/capabilities-game-isolation.test.ts` 新增：

```ts
describe.each([false, 0, "", null])("a falsy but present config.game value (%j)", (falsyGameValue) => {
  it("is still stripped when creating a new general capability", () => { ... });
  it("is still stripped when updating a genuine general capability", () => { ... });
});
```

对 `false`/`0`/`""`/`null` 四个 falsy 值分别覆盖 `createCapability` 与
`updateCapability` 两条入口，每个用例断言：

1. 落库的 `config_json` 里 `Object.prototype.hasOwnProperty.call(savedConfig, "game")` 必须为 `false`（键本身被彻底剥离，而不是只判断值是否为真）。
2. `listGameSkills()` 调用不抛错（`not.toThrow()`），且不包含这条被注入的记录。
3. `listCapabilities()`（create 用例）/ 更新后仍能在 `listCapabilities()` 里查到该记录（update 用例），证明普通能力没有被这条 falsy `game` 污染而“消失”。
4. 调用方原始的 `maliciousConfig` 对象在函数调用后仍然
   `hasOwnProperty("game") === true` 且 `maliciousConfig.game === falsyGameValue`
   （值原封不动）——证明 `stripGameField` 只操作内部的浅拷贝，绝不修改
   调用方传入的对象。

### RED 命令与结果

```powershell
npx vitest run src/lib/server/__tests__/capabilities-game-isolation.test.ts
```

```
Test Files  1 failed (1)
      Tests  8 failed | 4 passed (12)
```

8 个失败（`false`/`0`/`""`/`null` × create/update 各一次），失败信息统一为：

```
AssertionError: expected true to be false // Object.is equality
- false
+ true
 ❯ ...expect(Object.prototype.hasOwnProperty.call(savedConfig, "game"))...
```

即旧版 `if (!config.game) return config;` 对全部四个 falsy 值都直接原样
返回，`game` 键完整保留在落库的 `config_json` 里，`hasOwnProperty` 检查
理应为 `false`（已剥离）却实际拿到 `true`（未剥离）。原本已有的 4 条测试
（`rejects updateCapability on a game skill record...`、
`still allows updateCapability on a genuine general capability`、
两条“真值 `game` 对象被剥离”用例）不受影响，继续通过。

### 实现

`src/lib/server/capabilities.ts` 的 `stripGameField()` 把判断条件从
`if (!config.game)`（真值判断）改为
`if (!Object.prototype.hasOwnProperty.call(config, "game"))`（键存在性
判断）：只要调用方的 `config` 对象上存在自有的 `game` 属性——不论其值是
`{visual, skill}`、`false`、`0`、`""`、`null` 还是其他任何值——都会走到
“浅拷贝 + `delete rest.game`”这条剥离路径；只有当 `game` 键完全不存在时
才原样返回输入对象（此时返回同一个引用是安全的，因为没有任何字段需要
剥离，也不会被后续代码修改）。函数其余部分（浅拷贝、`delete`、返回新
对象）保持不变，因此“不修改调用方原始对象”的性质在本次修复前后一致
成立，只是判断条件从“值真假”改成了“键是否存在”。

### GREEN：本轮修复后聚焦测试、typecheck、lint、全量 vitest

```powershell
npx vitest run src/lib/server/__tests__/capabilities-game-isolation.test.ts
```

```
Test Files  1 passed (1)
      Tests  12 passed (12)
```

```powershell
npx vitest run
```

```
Test Files  3 passed (3)
      Tests  41 passed (41)
```

```powershell
npm run typecheck
```

```
exit code 0
```

```powershell
npm run lint
```

```
exit code 0
```

修复前后均核对了 `data/app.db` 的 `LastWriteTime`（`2026/7/22 16:21`），
测试全程未创建或修改真实数据库文件。**这是本报告当前最终、权威的测试
数量与检查结果**：3 个测试文件、41 条测试全部通过，`typecheck`/`lint`
均 exit code 0（`game-skills.test.ts` 23 条 + 路由测试
`[id]/__tests__/route.test.ts` 6 条 + `capabilities-game-isolation.test.ts`
12 条 = 41 条）。

### 本轮修复涉及文件清单

- 修改 `src/lib/server/capabilities.ts` —— `stripGameField()` 的判断条件
  由 `if (!config.game)` 改为
  `if (!Object.prototype.hasOwnProperty.call(config, "game"))`。
- 修改 `src/lib/server/__tests__/capabilities-game-isolation.test.ts` ——
  新增 `describe.each([false, 0, "", null])` 参数化测试块，共 8 条新用例
  （4 个 falsy 值 × create/update）。

### 本轮自审 checklist

- [x] 先用参数化测试（`describe.each([false, 0, "", null])`）覆盖全部四个
      falsy 值，运行确认 RED（8/8 按预期失败，失败原因是
      `hasOwnProperty` 检查为 `true` 而非期望的 `false`，而非语法或环境
      错误）。
- [x] 修复后聚焦测试 12/12 通过，全量 `npx vitest run` 41/41 通过，
      `npm run typecheck`、`npm run lint` 均 exit code 0。
- [x] 新测试同时验证了“不修改调用方对象”（`maliciousConfig` 在调用后
      `game` 键与值原样保留）以及“不污染查询”（`listGameSkills()` 不
      抛错、`listCapabilities()` 里普通能力不消失）。
- [x] 所有测试继续使用 `setTestDbPath()`/`resetDbForTests()` 指向系统
      临时目录下的独立 SQLite 文件；修复前后 `data/app.db` 的
      `LastWriteTime` 均未变化。
- [x] 未修改 `battle-workspace.tsx` 或任何与本次修复无关的 UI。
- [x] 未初始化 Git、未执行任何提交。

### 本轮关注点 / 待人工确认

1. 本轮修复后，`stripGameField` 的剥离条件已经是“键是否存在”而非“值是否
   为真”，与 `updateGameSkill` 里 Important #1（显式 `null` 处理）使用的
   `hasOwnField`/own-property 判断风格一致；但两者是两个独立实现
   （`capabilities.ts` 的 `stripGameField` 与 `game-skills.ts` 的
   `hasOwnField`），仅逻辑等价、代码未合并抽取到共享工具函数。如果后续
   还有第三处需要“区分未提供 vs 显式提供 falsy/null 值”的场景，建议提取
   一个共享的 `hasOwnProperty` 小工具，避免第三次重复实现同一逻辑。
2. 本次未额外验证 SQLite `json_extract` 对 `game: null` 与“键缺失”两种
   情况在查询层面的具体返回值差异（报告正文中的推测基于 JSON1 扩展的一般
   行为）；由于修复后 `game` 键在这两种输入下都会被彻底剥离、根本不会
   写入 `config_json`，这一差异在当前实现下已不影响实际行为，仅供后续
   排查类似问题时参考。
