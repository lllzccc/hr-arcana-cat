"use client";

import { useMemo, useState } from "react";
import { Download, Settings } from "lucide-react";
import Link from "next/link";
import type { CurrentUser } from "@/lib/auth-types";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/layout/app-shell";
import { DataSourcePanel } from "@/components/hr/data-source-panel";
import { WorkflowSelector } from "@/components/hr/workflow-selector";
import { AnalysisRunner } from "@/components/hr/analysis-runner";
import {
  type AnalysisResult,
  ResultWorkspace
} from "@/components/hr/result-workspace";
import { EvidencePanel, type Evidence } from "@/components/hr/evidence-panel";
import {
  defaultEvidence,
  type WorkflowId,
  workflows
} from "@/lib/mock/hr-data";

type WorkflowWorkspaceProps = {
  user: CurrentUser;
};

export function WorkflowWorkspace({ user }: WorkflowWorkspaceProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [workflowId, setWorkflowId] = useState<WorkflowId>("candidate-match");
  const [question, setQuestion] = useState(
    "为人力数据分析岗位筛选候选人，并指出需要面试复核的风险。"
  );
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [evidence, setEvidence] = useState<Evidence[]>(defaultEvidence);
  const [error, setError] = useState<string | null>(null);

  const workflow = useMemo(
    () => workflows.find((item) => item.id === workflowId),
    [workflowId]
  );

  async function runAnalysis() {
    setRunning(true);
    setError(null);

    try {
      let uploadedFileId: string | null = null;

      if (selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        const uploadResponse = await fetch("/api/files/upload", {
          method: "POST",
          body: formData
        });

        if (!uploadResponse.ok) {
          throw new Error("无法上传所选文件。");
        }

        const uploadJson = (await uploadResponse.json()) as { id: string };
        uploadedFileId = uploadJson.id;
      }

      const response = await fetch("/api/workflows/run", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workflowId,
          question,
          fileId: uploadedFileId
        })
      });

      if (!response.ok) {
        throw new Error("无法运行分析任务。");
      }

      const payload = (await response.json()) as {
        result: AnalysisResult;
        evidence: Evidence[];
      };

      setResult(payload.result);
      setEvidence(payload.evidence);
    } catch (runError) {
      setError(
        runError instanceof Error
          ? runError.message
          : "无法运行分析。请检查本地服务后重试。"
      );
    } finally {
      setRunning(false);
    }
  }

  function reset() {
    setResult(null);
    setEvidence(defaultEvidence);
    setError(null);
  }

  return (
    <AppShell
      title="HR AI 工作流"
      subtitle={
        workflow
          ? `${workflow.name} / 本地数据 / 可解释结果`
          : "本地数据 / 可解释结果"
      }
      action={
        <div className="cluster">
          {user.role === "admin" ? (
            <Link href="/settings">
              <Button variant="secondary">
                <Settings size={16} aria-hidden="true" />
                AI 设置
              </Button>
            </Link>
          ) : null}
          <Button variant="secondary" disabled={!result}>
            <Download size={16} aria-hidden="true" />
            导出报告
          </Button>
        </div>
      }
      user={user}
    >
      <div className="workspace">
        <div className="stack">
          <DataSourcePanel
            selectedFile={selectedFile}
            onFileChange={setSelectedFile}
          />
          <WorkflowSelector
            workflowId={workflowId}
            onWorkflowChange={setWorkflowId}
            question={question}
            onQuestionChange={setQuestion}
          />
          <AnalysisRunner
            running={running}
            completed={Boolean(result)}
            onRun={runAnalysis}
            onReset={reset}
          />
          {error ? (
            <div className="evidence-item" role="alert">
              <strong>分析失败</strong>
              <p className="help-text">{error}</p>
            </div>
          ) : null}
        </div>
        <ResultWorkspace result={result} running={running} />
        <EvidencePanel evidence={evidence} />
      </div>
    </AppShell>
  );
}
