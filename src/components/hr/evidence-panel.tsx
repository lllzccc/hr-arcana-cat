"use client";

import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";

export type Evidence = {
  source: string;
  fact: string;
  relevance: string;
};

type EvidencePanelProps = {
  evidence: Evidence[];
};

export function EvidencePanel({ evidence }: EvidencePanelProps) {
  return (
    <Panel
      title="证据"
      description="让 HR 决策中的 AI 输出可追溯、可复核。"
      action={<Badge tone="info">待复核</Badge>}
    >
      <div>
        {evidence.map((item) => (
          <article className="evidence-item" key={`${item.source}-${item.fact}`}>
            <div className="cluster">
              <Badge>{item.source}</Badge>
            </div>
            <p>{item.fact}</p>
            <p className="help-text">{item.relevance}</p>
          </article>
        ))}
      </div>
    </Panel>
  );
}
