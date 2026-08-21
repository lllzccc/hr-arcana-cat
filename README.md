# HR HACKATHON GAME-LIKE STARTER

游戏化 Skill 卡牌 + 三回合 AI 分析报告的本地演示原型。默认端口 `3220`。

## 它能做什么

```txt
背包编辑 Skill → 上传并解析材料 → 选择多张卡牌 →
三回合调用 AI → 生成并保存 Markdown 报告 → 结算页查看报告
```

卡牌数值（消耗、伤害、动画）仅用于游戏展示，不参与 AI 业务计算。真正决定分析行为的是卡牌绑定的 Skill Prompt。

## 启动

开发模式：

```bash
npm install
npm run dev
```

然后打开：

```txt
http://localhost:3220
```

Windows 一键启动（standalone 构建）：

```txt
stop.bat
npm run build
start.bat
```

停止服务：

```txt
stop.bat
```

健康检查：`http://localhost:3220/api/health`

## 演示流程

1. 打开首页，开始挑战。
2. **点击左上角头像进入个人页**，配置 AI 模型与 API Key，并测试连接。
3. 打开背包 → 储备卡牌 → 编辑能力，修改 Prompt 并保存。
4. 上传材料（CSV / XLSX / PDF / TXT / MD，单文件 ≤ 20 MB）。
5. 完成装填后选择至少一张前台卡牌，填写策略指令，发动第一轮。
6. 回答澄清问题，发动第二轮。
7. 确认产出并发动第三轮，生成 Markdown 报告。
8. 结算页打开「分析报告」查看结果。

## AI 配置

入口：战场 **左上角头像 → 个人页**（`/profile`；`/settings` 会跳转到个人页）。

在个人页配置 OpenAI 兼容接口：

- 服务商 / 模型 / Base URL
- API Key

真实密钥只保存在：

```txt
config/local-ai-secrets.json
```

或环境变量 `AI_API_KEY`。密钥不会写入 SQLite、API 响应或报告快照。空 key 保存会保留已有密钥。

示例环境变量见 `.env.example`。

## 支持的材料格式

- `.csv` `.xlsx` `.pdf` `.txt` `.md`
- 单次最多 10 个文件
- 提取文本上限约 120,000 字
- 解析失败的材料不会参与开局

## 本地数据位置

- SQLite：`data/app.db`
- 上传原件：`uploads/hr-files/`
- 提取文本：`uploads/hr-files/extracted/`
- 私密 AI 密钥：`config/local-ai-secrets.json`
- 日志：`logs/`

### 重置本地演示数据

1. 运行 `stop.bat`
2. 删除或移走 `data/app.db`
3. 按需清理 `uploads/hr-files/` 与 `config/local-ai-secrets.json`
4. 重新 `npm run dev` 或 `start.bat`

## 测试

```bash
npm test
npm run typecheck
npm run lint
```

## 开发前先读

- `DESIGN.md`
- `ARCHITECTURE.md`
- `AGENTS.md`
- `docs/superpowers/specs/2026-07-30-skill-card-ai-report-design.md`
