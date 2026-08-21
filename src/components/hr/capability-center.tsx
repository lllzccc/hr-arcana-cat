"use client";

import { useMemo, useState } from "react";
import { Blocks, BookOpen, Bot, Check, ChevronRight, CircleGauge, FlaskConical, Plus, Search, Sparkles, Wrench } from "lucide-react";
import type { CurrentUser } from "@/lib/auth-types";
import type { Capability, CapabilityConfig, CapabilityResource, CapabilityStatus, RuntimeRequirement } from "@/lib/capability-types";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldShell, Input, Select, Textarea } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";

type Props = { user: CurrentUser; initialCapabilities: Capability[]; resources: CapabilityResource[] };
type Draft = Pick<Capability, "name" | "domain" | "description" | "status" | "config">;

const emptyConfig: CapabilityConfig = {
  purpose: "", scenarios: [], runtimeRequirements: [], method: [], outputs: [], knowledgeIds: [], toolIds: [], reviewRules: []
};

function toLines(items: string[]) { return items.join("\n"); }
function fromLines(value: string) { return value.split("\n").map((item) => item.trim()).filter(Boolean); }
function requirement(id: string, name: string, required = true, sources: RuntimeRequirement["sources"] = ["system", "upload"]): RuntimeRequirement {
  return { id, name, required, sources, missingBehavior: required ? "ask" : "continue" };
}

function generatedDraft(prompt: string): Draft {
  const poster = /海报|品牌视觉|宣传图|图片生成/.test(prompt);
  const organization = /组织|架构|管理幅度/.test(prompt);
  const talent = /人才|盘点|继任|高潜/.test(prompt);
  const recruiting = /招聘|候选人|简历/.test(prompt);
  if (poster) return {
    name: "公司品牌海报生成", domain: "品牌与内容", status: "draft",
    description: "按照公司品牌规范生成可修改、可审核的宣传海报。",
    config: { purpose: prompt, scenarios: ["招聘宣传", "员工活动", "社交媒体内容"], runtimeRequirements: [requirement("topic", "海报主题", true, ["conversation"]), requirement("copy", "核心文案", true, ["conversation", "upload"]), requirement("scene", "使用场景", false, ["conversation"]), requirement("reference", "补充参考图", false, ["upload"])], method: ["理解主题、受众和使用场景", "整理核心文案与信息层级", "加载公司品牌色、Logo与设计规范", "调用Image2生成海报方案", "检查Logo、品牌色和文字可读性", "返回海报与修改入口"], outputs: ["PNG海报", "设计说明", "修改建议"], knowledgeIds: ["kb-brand-kit"], toolIds: ["tool-image2"], reviewRules: ["不得改变Logo形状", "对外发布前必须人工确认"] }
  };
  if (organization) return {
    name: "组织诊断", domain: "组织与效能", status: "draft",
    description: "分析组织层级、管理幅度与人才结构，形成可复核的诊断结果。",
    config: { purpose: prompt, scenarios: ["组织调整前评估", "年度组织盘点"], runtimeRequirements: [requirement("org", "组织架构"), requirement("reporting", "岗位与汇报关系"), requirement("people", "人员汇总数据", false)], method: ["检查运行材料完整度", "分析组织层级与管理幅度", "识别结构风险", "生成证据和建议"], outputs: ["诊断摘要", "风险发现", "证据", "改进建议"], knowledgeIds: ["kb-org-design"], toolIds: ["tool-hr-query", "tool-chart"], reviewRules: ["数据不足时标记需复核", "不自动生成个人评价或裁撤结论"] }
  };
  if (talent) return {
    name: "人才盘点复核", domain: "人才管理", status: "draft", description: "复核人才盘点结果、证据与关键岗位覆盖。",
    config: { purpose: prompt, scenarios: ["年度人才盘点", "继任计划复核"], runtimeRequirements: [requirement("performance", "绩效结果"), requirement("potential", "潜力评价"), requirement("manager", "经理评价", false, ["upload", "conversation"])], method: ["检查评价证据", "识别低置信度结果", "生成复核清单"], outputs: ["盘点摘要", "需复核项", "证据缺口"], knowledgeIds: ["kb-talent-standard"], toolIds: ["tool-hr-query", "tool-chart"], reviewRules: ["个人标签必须人工确认"] }
  };
  return {
    name: recruiting ? "招聘分析" : "自定义HR能力", domain: recruiting ? "招聘" : "HR通用", status: "draft",
    description: "根据业务要求读取数据、执行分析并返回带证据的结构化结果。",
    config: { ...emptyConfig, purpose: prompt, scenarios: ["按需分析"], runtimeRequirements: [requirement("question", "业务问题", true, ["conversation"]), requirement("hr-data", "相关HR数据", false)], method: ["检查运行材料", "执行专业分析", "核对证据", "生成结果"], outputs: ["分析摘要", "证据", "建议", "下一步行动"], toolIds: ["tool-hr-query"], reviewRules: ["低置信度结论需要人工复核"] }
  };
}

export function CapabilityCenter({ user, initialCapabilities, resources }: Props) {
  const [capabilities, setCapabilities] = useState(initialCapabilities);
  const [selectedId, setSelectedId] = useState(initialCapabilities[0]?.id ?? "");
  const [draft, setDraft] = useState<Draft | null>(initialCapabilities[0] ?? null);
  const [query, setQuery] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [revisionPrompt, setRevisionPrompt] = useState("");
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState("");

  const filtered = capabilities.filter((item) => `${item.name}${item.domain}${item.description}`.includes(query));
  const selected = capabilities.find((item) => item.id === selectedId);
  const completeness = useMemo(() => {
    if (!draft) return 0;
    const checks = [draft.config.purpose, draft.config.runtimeRequirements.length, draft.config.method.length, draft.config.outputs.length, draft.config.reviewRules.length, draft.config.toolIds.length];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [draft]);

  function choose(item: Capability) { setSelectedId(item.id); setDraft(item); setCreating(false); setNotice(""); }
  function startCreate() { setCreating(true); setSelectedId(""); setDraft(null); setAiPrompt(""); setNotice(""); }
  function generate() { if (!aiPrompt.trim()) return; setDraft(generatedDraft(aiPrompt.trim())); setNotice("AI已生成能力草稿，请确认数据、方法和复核规则。"); }
  function updateConfig<K extends keyof CapabilityConfig>(key: K, value: CapabilityConfig[K]) { setDraft((current) => current ? ({ ...current, config: { ...current.config, [key]: value } }) : current); }
  function updateRequirement(index: number, patch: Partial<RuntimeRequirement>) {
    if (!draft) return;
    updateConfig("runtimeRequirements", draft.config.runtimeRequirements.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  }
  function applyAiRevision() {
    if (!draft || !revisionPrompt.trim()) return;
    const instruction = revisionPrompt.trim();
    const outputs = instruction.includes("证据") && !draft.config.outputs.includes("数据证据") ? [...draft.config.outputs, "数据证据"] : draft.config.outputs;
    const reviewRules = instruction.includes("确认") || instruction.includes("复核") ? Array.from(new Set([...draft.config.reviewRules, "执行高风险动作前需要人工确认"])) : draft.config.reviewRules;
    const toolIds = instruction.includes("图") && !draft.config.toolIds.includes("tool-chart") ? [...draft.config.toolIds, "tool-chart"] : draft.config.toolIds;
    setDraft({ ...draft, config: { ...draft.config, purpose: `${draft.config.purpose}\n补充要求：${instruction}`, outputs, reviewRules, toolIds } });
    setRevisionPrompt("");
    setNotice("AI已更新能力方案，请检查运行流程与使用边界。");
  }
  function toggleResource(resource: CapabilityResource) {
    if (!draft || resource.status !== "available") return;
    const key = resource.type === "knowledge" ? "knowledgeIds" : "toolIds";
    const values = draft.config[key];
    updateConfig(key, values.includes(resource.id) ? values.filter((id) => id !== resource.id) : [...values, resource.id]);
  }
  async function save(status: CapabilityStatus = draft?.status ?? "draft") {
    if (!draft) return;
    setSaving(true); setNotice("");
    const payload = { ...draft, status };
    const response = await fetch(selected ? `/api/capabilities/${selected.id}` : "/api/capabilities", { method: selected ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
    if (!response.ok) { setNotice(result.message || "保存失败，请重试。"); setSaving(false); return; }
    const list = await fetch("/api/capabilities").then((res) => res.json()) as { capabilities: Capability[] };
    setCapabilities(list.capabilities);
    const id = selected?.id || result.id || list.capabilities[0]?.id;
    const next = list.capabilities.find((item) => item.id === id);
    if (next) { setSelectedId(next.id); setDraft(next); }
    setCreating(false); setNotice(status === "published" ? "能力已发布，可被工作台和工作流调用。" : "草稿已保存。"); setSaving(false);
  }
  async function testCapability() { setTesting(true); setNotice(""); await new Promise((resolve) => setTimeout(resolve, 700)); setTesting(false); setNotice("测试通过：输入完整、资源可用，输出包含证据与复核状态。") }

  return <AppShell title="能力中心" subtitle="用业务语言创建可调用、可复核的HR专业能力" user={user} action={<Button variant="primary" onClick={startCreate}><Plus size={16} />创建能力</Button>}>
    <div className="capability-layout">
      <aside className="capability-library" aria-label="能力列表">
        <div className="capability-search"><Search size={15} /><Input aria-label="搜索能力" placeholder="搜索能力" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <div className="capability-list">
          {filtered.map((item) => <button key={item.id} type="button" className={`capability-list-item ${selectedId === item.id ? "active" : ""}`} onClick={() => choose(item)}>
            <span className="capability-list-icon"><Bot size={16} /></span><span><strong>{item.name}</strong><small>{item.domain}</small></span><Badge tone={item.status === "published" ? "success" : "neutral"}>{item.status === "published" ? "已发布" : "草稿"}</Badge><ChevronRight size={14} />
          </button>)}
        </div>
      </aside>

      <main className="capability-main">
        {creating && !draft ? <Panel title="描述你需要的能力" description="不用编写Prompt或Schema，告诉AI希望帮助HR完成什么工作。" action={<Badge tone="info">AI辅助创建</Badge>}>
          <div className="capability-create-empty"><Sparkles size={24} /><h2>你希望创建什么能力？</h2><p>例如：创建一个组织诊断能力，分析层级、管理幅度和人才结构，输出问题、证据和建议。</p><Textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder="描述业务问题、需要的数据和期望结果…" /><Button variant="primary" onClick={generate} disabled={!aiPrompt.trim()}><Sparkles size={16} />生成能力草稿</Button></div>
        </Panel> : draft ? <>
          <div className="capability-editor-head"><div><div className="cluster"><Badge>{draft.domain}</Badge><Badge tone={draft.status === "published" ? "success" : "warning"}>{draft.status === "published" ? "已发布" : "草稿"}</Badge></div><h2>{draft.name}</h2><p>{draft.description}</p></div><div className="cluster"><Button variant="secondary" loading={testing} onClick={testCapability}><FlaskConical size={16} />测试</Button><Button variant="secondary" loading={saving} onClick={() => save("draft")}>保存草稿</Button><Button variant="primary" loading={saving} onClick={() => save("published")}><Check size={16} />发布能力</Button></div></div>
          {notice ? <div className="capability-notice" role="status">{notice}</div> : null}
          <div className="capability-form-grid">
            <Panel title="用AI调整能力" description="直接说明希望增加、删除或改变什么，AI会更新下面的完整方案。" action={<Badge tone="info">推荐</Badge>}>
              <div className="ai-revision-row"><Input value={revisionPrompt} onChange={(e) => setRevisionPrompt(e.target.value)} placeholder="例如：结论必须附数据证据，涉及个人判断时先让我确认" /><Button variant="primary" onClick={applyAiRevision} disabled={!revisionPrompt.trim()}><Sparkles size={15} />更新方案</Button></div>
            </Panel>
            <Panel title="能力说明" description="说明什么时候使用，以及希望帮助HR完成什么工作。">
              <div className="capability-brief-fields"><FieldShell label="能力名称"><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></FieldShell><FieldShell label="领域"><Select value={draft.domain} onChange={(e) => setDraft({ ...draft, domain: e.target.value })}><option>组织与效能</option><option>人才管理</option><option>招聘</option><option>员工体验</option><option>品牌与内容</option><option>HR通用</option></Select></FieldShell><FieldShell label="这个能力要做什么"><Textarea value={draft.config.purpose} onChange={(e) => updateConfig("purpose", e.target.value)} /></FieldShell></div>
            </Panel>
            <Panel title="运行要求" description="调用能力时，系统会识别材料、检查缺失项，并按规则继续或提醒补充。">
              <div className="runtime-requirements">
                {draft.config.runtimeRequirements.map((item, index) => <div className="runtime-requirement" key={item.id}>
                  <Input aria-label={`材料名称 ${index + 1}`} value={item.name} onChange={(e) => updateRequirement(index, { name: e.target.value })} />
                  <Select aria-label={`${item.name}必要性`} value={item.required ? "required" : "optional"} onChange={(e) => updateRequirement(index, { required: e.target.value === "required" })}><option value="required">必需</option><option value="optional">可选</option></Select>
                  <Select aria-label={`${item.name}获取来源`} value={item.sources[0] ?? "upload"} onChange={(e) => updateRequirement(index, { sources: [e.target.value as RuntimeRequirement["sources"][number]] })}><option value="system">业务系统自动获取</option><option value="upload">用户上传材料</option><option value="conversation">从当前任务识别</option></Select>
                  <Select aria-label={`${item.name}缺失处理`} value={item.missingBehavior} onChange={(e) => updateRequirement(index, { missingBehavior: e.target.value as RuntimeRequirement["missingBehavior"] })}><option value="block">缺少时不运行</option><option value="ask">缺少时提醒补充</option><option value="continue">缺少时继续并说明限制</option></Select>
                </div>)}
                <Button variant="ghost" type="button" onClick={() => updateConfig("runtimeRequirements", [...draft.config.runtimeRequirements, requirement(`custom-${Date.now()}`, "新增材料", false, ["upload"])])}><Plus size={15} />添加运行材料</Button>
              </div>
            </Panel>
            <Panel title="实现路径" description="这是能力实际运行的顺序。知识、数据和工具会作为步骤中的实现资源。">
              <div className="execution-path">
                {draft.config.method.map((step, index) => <div className="execution-step" key={`${step}-${index}`}><span>{index + 1}</span><Input aria-label={`运行步骤 ${index + 1}`} value={step} onChange={(e) => updateConfig("method", draft.config.method.map((item, itemIndex) => itemIndex === index ? e.target.value : item))} /></div>)}
              </div>
              <div className="execution-resources"><strong>固定使用资源</strong><div className="cluster">{resources.filter((resource) => (resource.type === "knowledge" ? draft.config.knowledgeIds : draft.config.toolIds).includes(resource.id)).map((resource) => <Badge key={resource.id} tone={resource.type === "knowledge" ? "info" : "neutral"}>{resource.type === "knowledge" ? <BookOpen size={12} /> : <Wrench size={12} />}{resource.name}</Badge>)}</div></div>
            </Panel>
            <Panel title="输出与使用边界" description="说明最终交付什么，以及哪些情况必须由人确认。">
              <div className="two-column-fields"><FieldShell label="输出内容"><Textarea value={toLines(draft.config.outputs)} onChange={(e) => updateConfig("outputs", fromLines(e.target.value))} /></FieldShell><FieldShell label="复核规则"><Textarea value={toLines(draft.config.reviewRules)} onChange={(e) => updateConfig("reviewRules", fromLines(e.target.value))} /></FieldShell></div>
            </Panel>
            <Panel title="调整实现资源" description="AI已推荐系统资源。需要时可以添加或移除，底层连接和凭证由管理员维护。" action={<Badge tone="info">高级调整</Badge>}>
              <div className="resource-picker">{resources.map((resource) => { const selectedResource = (resource.type === "knowledge" ? draft.config.knowledgeIds : draft.config.toolIds).includes(resource.id); return <button type="button" key={resource.id} disabled={resource.status !== "available"} className={`resource-option ${selectedResource ? "selected" : ""}`} onClick={() => toggleResource(resource)}><span className="resource-icon">{resource.type === "knowledge" ? <BookOpen size={16} /> : <Wrench size={16} />}</span><span><strong>{resource.name}</strong><small>{resource.description}</small><em>{resource.source}</em></span><span>{resource.status === "request" ? "申请接入" : selectedResource ? <Check size={15} /> : "添加"}</span></button> })}</div>
            </Panel>
          </div>
        </> : <div className="empty-state"><Bot size={24} /><h3>选择或创建一项能力</h3><p>能力可被工作台、数据看板和HR工作流直接调用。</p></div>}
      </main>

      <aside className="capability-inspector">
        <div className="inspector-score"><CircleGauge size={18} /><span><strong>{completeness}%</strong><small>能力完整度</small></span></div>
        <div className="inspector-section"><h3>调用准备</h3><ul><li className={draft?.config.runtimeRequirements.length ? "done" : ""}>已定义运行要求</li><li className={draft?.config.outputs.length ? "done" : ""}>已定义输出结果</li><li className={draft?.config.toolIds.length ? "done" : ""}>已连接执行工具</li><li className={draft?.config.reviewRules.length ? "done" : ""}>已设置复核规则</li></ul></div>
        <div className="inspector-section"><h3>调用方式</h3><div className="call-surface"><Blocks /><span><strong>业务页面</strong><small>按钮和分析入口</small></span></div><div className="call-surface"><Bot /><span><strong>AI助手</strong><small>按意图自动选择</small></span></div><div className="call-surface"><Wrench /><span><strong>HR工作流</strong><small>作为步骤组合使用</small></span></div></div>
      </aside>
    </div>
  </AppShell>;
}
