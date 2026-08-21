"use client";

import { useMemo, useState } from "react";
import {
  Download,
  Filter,
  RefreshCw,
  Search,
  SlidersHorizontal
} from "lucide-react";
import type { CurrentUser } from "@/lib/auth-types";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldShell, Input, Select } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";

type RangeId = "7d" | "30d" | "quarter";

type DashboardPageProps = {
  user: CurrentUser;
};

const ranges: Array<{ id: RangeId; label: string }> = [
  { id: "7d", label: "近 7 天" },
  { id: "30d", label: "近 30 天" },
  { id: "quarter", label: "本季度" }
];

const overview = [
  {
    label: "员工覆盖",
    value: "248",
    unit: "人",
    change: "+12",
    tone: "success" as const,
    note: "employees.csv 已解析字段"
  },
  {
    label: "招聘中岗位",
    value: "12",
    unit: "个",
    change: "4 个高优先级",
    tone: "info" as const,
    note: "jobs.csv 与候选人池联动"
  },
  {
    label: "高潜人才",
    value: "36",
    unit: "人",
    change: "14.5%",
    tone: "success" as const,
    note: "人才盘点结果待复核"
  },
  {
    label: "需复核风险",
    value: "9",
    unit: "项",
    change: "中等置信度",
    tone: "warning" as const,
    note: "仅作为管理关注信号"
  }
];

const trendData: Record<RangeId, number[]> = {
  "7d": [42, 45, 44, 48, 51, 53, 57],
  "30d": [34, 38, 37, 42, 44, 49, 53, 56, 55, 61],
  quarter: [28, 31, 36, 39, 45, 51, 57, 63, 68, 74]
};

const funnel = [
  { label: "收到简历", value: 142, hint: "样例候选人池" },
  { label: "AI 初筛", value: 86, hint: "按岗位要求匹配" },
  { label: "HR 复核", value: 41, hint: "证据充足优先" },
  { label: "面试推进", value: 18, hint: "待业务确认" }
];

const matrix = [
  [4, 7, 5],
  [8, 16, 11],
  [3, 10, 6]
];

const matrixRows = ["高绩效", "稳定贡献", "需支持"];
const matrixColumns = ["当前角色", "可发展", "继任候选"];

const riskItems = [
  {
    name: "商业团队 HRBP 负荷",
    level: "需经理复核",
    tone: "warning" as const,
    score: 68,
    evidence: "敬业度反馈提到工作负荷压力，近两周会议密度上升。"
  },
  {
    name: "招聘顾问自动化缺口",
    level: "可行动",
    tone: "info" as const,
    score: 74,
    evidence: "Offer 接受率稳定，但重复筛选任务占用较多时间。"
  },
  {
    name: "关键岗位继任覆盖",
    level: "低证据",
    tone: "danger" as const,
    score: 42,
    evidence: "部分岗位缺少最近一次绩效或能力评价。"
  }
];

const insightRows = [
  {
    topic: "候选人匹配",
    owner: "招聘",
    status: "已生成",
    confidence: "高",
    next: "安排面试复核"
  },
  {
    topic: "人才盘点",
    owner: "HRBP",
    status: "需复核",
    confidence: "中",
    next: "补充经理评价"
  },
  {
    topic: "敬业度主题",
    owner: "组织发展",
    status: "已生成",
    confidence: "中",
    next: "导出管理摘要"
  },
  {
    topic: "学习路径",
    owner: "学习发展",
    status: "草稿",
    confidence: "需复核",
    next: "确认能力模型"
  }
];

function linePoints(values: number[]) {
  const width = 420;
  const height = 136;
  const min = Math.min(...values) - 4;
  const max = Math.max(...values) + 4;
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((value - min) / (max - min)) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function rangeLabel(range: RangeId) {
  return ranges.find((item) => item.id === range)?.label ?? "近 30 天";
}

export function DashboardPage({ user }: DashboardPageProps) {
  const [range, setRange] = useState<RangeId>("30d");
  const [team, setTeam] = useState("all");
  const [query, setQuery] = useState("");
  const [onlyReview, setOnlyReview] = useState(false);

  const points = useMemo(() => linePoints(trendData[range]), [range]);
  const filteredInsights = insightRows.filter((item) => {
    const textMatch = `${item.topic}${item.owner}${item.status}`
      .toLowerCase()
      .includes(query.trim().toLowerCase());
    const reviewMatch = onlyReview ? item.status === "需复核" : true;
    return textMatch && reviewMatch;
  });

  return (
    <AppShell
      title="数据看板"
      subtitle={`${rangeLabel(range)} / ${team === "all" ? "全部业务线" : team} / 安全样例数据`}
      user={user}
      action={
        <div className="cluster">
          <Button variant="secondary" type="button">
            <RefreshCw size={16} aria-hidden="true" />
            刷新数据
          </Button>
          <Button variant="secondary" type="button">
            <Download size={16} aria-hidden="true" />
            导出视图
          </Button>
        </div>
      }
    >
      <div className="dashboard-layout">
        <Panel
          title="看板筛选"
          description="预设数据范围、业务线、关键字和复核视图，后续可直接接真实数据。"
          action={<Badge tone="info">Demo 数据</Badge>}
        >
          <div className="dashboard-toolbar">
            <div className="segmented" aria-label="时间范围">
              {ranges.map((item) => (
                <button
                  className={`segment ${range === item.id ? "active" : ""}`}
                  key={item.id}
                  type="button"
                  onClick={() => setRange(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <FieldShell label="业务线">
              <Select value={team} onChange={(event) => setTeam(event.target.value)}>
                <option value="all">全部业务线</option>
                <option value="商业团队">商业团队</option>
                <option value="产品技术">产品技术</option>
                <option value="职能团队">职能团队</option>
              </Select>
            </FieldShell>
            <FieldShell label="搜索">
              <div className="input-with-icon">
                <Search size={15} aria-hidden="true" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索主题、责任团队或状态"
                />
              </div>
            </FieldShell>
            <label className="checkbox-row">
              <input
                checked={onlyReview}
                onChange={(event) => setOnlyReview(event.target.checked)}
                type="checkbox"
              />
              只看需复核
            </label>
            <Button variant="ghost" type="button">
              <SlidersHorizontal size={16} aria-hidden="true" />
              更多条件
            </Button>
          </div>
        </Panel>

        <section className="metric-grid" aria-label="关键指标">
          {overview.map((item) => (
            <article className="metric-card" key={item.label}>
              <div className="metric-card-header">
                <span>{item.label}</span>
                <Badge tone={item.tone}>{item.change}</Badge>
              </div>
              <div className="metric-value">
                {item.value}
                <span>{item.unit}</span>
              </div>
              <p>{item.note}</p>
            </article>
          ))}
        </section>

        <div className="dashboard-grid">
          <Panel
            title="人才供给趋势"
            description="模拟展示候选人、员工数据被 AI 工作流处理后的可用信号数量。"
            action={<Badge>自动刷新</Badge>}
          >
            <div className="chart-shell">
              <svg
                aria-label="人才供给趋势折线图"
                className="line-chart"
                role="img"
                viewBox="0 0 420 156"
              >
                <line x1="0" x2="420" y1="18" y2="18" />
                <line x1="0" x2="420" y1="72" y2="72" />
                <line x1="0" x2="420" y1="126" y2="126" />
                <polyline points={points} />
                {trendData[range].map((value, index) => {
                  const [x, y] = points.split(" ")[index].split(",");
                  return (
                    <circle
                      cx={x}
                      cy={y}
                      key={`${value}-${index}`}
                      r={index === trendData[range].length - 1 ? 4 : 3}
                    />
                  );
                })}
              </svg>
              <div className="chart-legend">
                <span>
                  <i className="legend-dot" />
                  可用 HR 信号
                </span>
                <strong>{trendData[range].at(-1)} 项</strong>
              </div>
            </div>
          </Panel>

          <Panel
            title="招聘漏斗"
            description="用于预设候选人筛选、复核和面试推进的图表样式。"
            action={<Badge tone="success">可解释</Badge>}
          >
            <div className="bar-list" aria-label="招聘漏斗">
              {funnel.map((item) => (
                <div className="bar-row" key={item.label}>
                  <div className="bar-row-header">
                    <strong>{item.label}</strong>
                    <span className="mono">{item.value}</span>
                  </div>
                  <div className="bar-track">
                    <span style={{ width: `${(item.value / funnel[0].value) * 100}%` }} />
                  </div>
                  <p className="help-text">{item.hint}</p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel
            title="人才九宫格"
            description="预设人才盘点的矩阵视图，每个格子都可替换为人员列表或详情抽屉。"
            action={<Badge tone="warning">需复核</Badge>}
          >
            <div className="matrix-wrap">
              <div className="matrix-axis matrix-axis-y">绩效</div>
              <div className="talent-matrix" aria-label="人才九宫格">
                {matrix.flatMap((row, rowIndex) =>
                  row.map((count, columnIndex) => (
                    <button className="matrix-cell" key={`${rowIndex}-${columnIndex}`} type="button">
                      <span>{count}</span>
                      <small>
                        {matrixRows[rowIndex]} / {matrixColumns[columnIndex]}
                      </small>
                    </button>
                  ))
                )}
              </div>
              <div className="matrix-axis matrix-axis-x">潜力</div>
            </div>
          </Panel>

          <Panel
            title="风险与证据"
            description="只表达需要关注的信号，不做过度判断。"
            action={<Filter size={16} aria-hidden="true" />}
          >
            <div className="risk-list">
              {riskItems.map((item) => (
                <article className="risk-item" key={item.name}>
                  <div className="risk-item-header">
                    <strong>{item.name}</strong>
                    <Badge tone={item.tone}>{item.level}</Badge>
                  </div>
                  <div className="risk-meter" aria-label={`${item.name} 分数 ${item.score}`}>
                    <span style={{ width: `${item.score}%` }} />
                  </div>
                  <p>{item.evidence}</p>
                </article>
              ))}
            </div>
          </Panel>

          <Panel
            title="AI 信息流"
            description="预留给生成结果、任务状态、负责人和下一步动作。"
            action={<Badge>4 条</Badge>}
          >
            <div className="table-wrap">
              <table className="table dashboard-table">
                <thead>
                  <tr>
                    <th>主题</th>
                    <th>负责人</th>
                    <th>状态</th>
                    <th>置信度</th>
                    <th>下一步</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInsights.map((row) => (
                    <tr key={row.topic}>
                      <td>{row.topic}</td>
                      <td>{row.owner}</td>
                      <td>
                        <Badge tone={row.status === "需复核" ? "warning" : "neutral"}>
                          {row.status}
                        </Badge>
                      </td>
                      <td>{row.confidence}</td>
                      <td>{row.next}</td>
                    </tr>
                  ))}
                  {!filteredInsights.length ? (
                    <tr>
                      <td colSpan={5}>没有符合当前筛选条件的信息。</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </AppShell>
  );
}
