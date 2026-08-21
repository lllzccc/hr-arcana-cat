"use client";

import type { WorkflowId } from "@/lib/mock/hr-data";
import { workflows } from "@/lib/mock/hr-data";
import { FieldShell, Select, Textarea } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";

type WorkflowSelectorProps = {
  workflowId: WorkflowId;
  onWorkflowChange: (workflowId: WorkflowId) => void;
  question: string;
  onQuestionChange: (question: string) => void;
};

export function WorkflowSelector({
  workflowId,
  onWorkflowChange,
  question,
  onQuestionChange
}: WorkflowSelectorProps) {
  const active = workflows.find((workflow) => workflow.id === workflowId);

  return (
    <Panel
      title="分析任务"
      description="选择 HR 问题类型。比赛命题出来后，主要替换这里的任务和提示词。"
    >
      <div className="stack">
        <FieldShell label="分析类型">
          <Select
            value={workflowId}
            onChange={(event) => onWorkflowChange(event.target.value as WorkflowId)}
          >
            {workflows.map((workflow) => (
              <option key={workflow.id} value={workflow.id}>
                {workflow.name}
              </option>
            ))}
          </Select>
        </FieldShell>
        {active ? (
          <div className="evidence-item">
            <strong>{active.description}</strong>
            <p className="help-text">输出：{active.output}</p>
          </div>
        ) : null}
        <FieldShell
          label="业务问题"
          help="问题越具体，结果越容易和证据对应。"
        >
          <Textarea
            value={question}
            onChange={(event) => onQuestionChange(event.target.value)}
            placeholder="例如：为人力数据分析岗位筛选候选人，并指出面试风险。"
          />
        </FieldShell>
      </div>
    </Panel>
  );
}
