"use client";

import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";

export type AnalysisResult = {
  summary: string;
  confidence: "高" | "中" | "需复核";
  scores: Array<{
    label: string;
    value: number;
    note: string;
  }>;
  rows: Array<{
    name: string;
    role: string;
    recommendation: string;
    risk: string;
    confidence: string;
  }>;
  actions: string[];
};

type ResultWorkspaceProps = {
  result: AnalysisResult | null;
  running: boolean;
};

export function ResultWorkspace({ result, running }: ResultWorkspaceProps) {
  return (
    <Panel
      title="结果工作区"
      description="可替换为排序、风险、人才盘点或报告视图。"
      action={result ? <Badge tone="success">已本地保存</Badge> : null}
    >
      {running ? (
        <div className="stack" aria-label="Loading analysis result">
          <Skeleton height={28} />
          <Skeleton height={84} />
          <Skeleton height={220} />
        </div>
      ) : result ? (
        <div className="stack">
          <div className="cluster">
            <Badge tone={result.confidence === "高" ? "success" : "warning"}>
              {result.confidence}
            </Badge>
            <span className="help-text">建议人工复核后再采取行动。</span>
          </div>
          <p>{result.summary}</p>

          <div className="result-grid">
            {result.scores.map((score) => (
              <div key={score.label} className="score-card">
                <div className="score-value">{score.value}</div>
                <strong>{score.label}</strong>
                <p className="help-text">{score.note}</p>
              </div>
            ))}
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>姓名</th>
                  <th>角色</th>
                  <th>建议</th>
                  <th>风险</th>
                  <th>置信度</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.name}>
                    <td>{row.name}</td>
                    <td>{row.role}</td>
                    <td>{row.recommendation}</td>
                    <td>{row.risk}</td>
                    <td>{row.confidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="evidence-item">
            <strong>下一步动作</strong>
            <ul>
              {result.actions.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <EmptyState
          title="还没有分析结果"
          description="选择数据来源和分析任务后运行分析。结果会在这里展示评分、建议和下一步动作。"
        />
      )}
    </Panel>
  );
}
