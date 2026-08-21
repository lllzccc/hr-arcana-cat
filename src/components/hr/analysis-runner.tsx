"use client";

import { Play, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";

type AnalysisRunnerProps = {
  running: boolean;
  completed: boolean;
  onRun: () => void;
  onReset: () => void;
};

const steps = [
  "校验数据",
  "识别 HR 信号",
  "生成结果",
  "附加证据"
];

export function AnalysisRunner({
  running,
  completed,
  onRun,
  onReset
}: AnalysisRunnerProps) {
  return (
    <Panel
      title="AI 执行"
      description="当前是轻量后端骨架，后续可接入真实模型和工具调用。"
      action={
        <Badge tone={completed ? "success" : running ? "info" : "neutral"}>
          {completed ? "已生成" : running ? "运行中" : "就绪"}
        </Badge>
      }
    >
      <div className="stack">
        <div className="step-list" aria-live="polite">
          {steps.map((step, index) => (
            <div
              key={step}
              className={`step-item ${
                running || completed || index === 0 ? "active" : ""
              }`}
            >
              <span className="step-dot" aria-hidden="true" />
              {step}
            </div>
          ))}
        </div>
        <div className="cluster">
          <Button variant="primary" onClick={onRun} loading={running}>
            <Play size={16} aria-hidden="true" />
            运行分析
          </Button>
          <Button variant="ghost" onClick={onReset} disabled={running}>
            <RotateCcw size={16} aria-hidden="true" />
            重置
          </Button>
        </div>
      </div>
    </Panel>
  );
}
