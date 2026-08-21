export type WorkflowId =
  | "candidate-match"
  | "talent-review"
  | "attrition-risk"
  | "learning-path"
  | "engagement-summary";

export type WorkflowDefinition = {
  id: WorkflowId;
  name: string;
  description: string;
  output: string;
};

export const workflows: WorkflowDefinition[] = [
  {
    id: "candidate-match",
    name: "候选人匹配",
    description: "结合岗位要求对候选人排序，并给出可核查依据。",
    output: "排序表 + 面试关注点"
  },
  {
    id: "talent-review",
    name: "人才盘点",
    description: "把员工整理成可复核的人才评审视图。",
    output: "评分卡 + 评审备注"
  },
  {
    id: "attrition-risk",
    name: "离职风险",
    description: "识别可能需要保留关注的人群和原因。",
    output: "风险标签 + 管理动作"
  },
  {
    id: "learning-path",
    name: "学习路径",
    description: "把能力差距转成具体发展建议。",
    output: "差距分析 + 学习计划"
  },
  {
    id: "engagement-summary",
    name: "敬业度总结",
    description: "把员工文本反馈归纳成主题和证据。",
    output: "主题总结 + 证据列表"
  }
];

export const demoRows = [
  {
    name: "Avery Chen",
    role: "人力数据分析负责人",
    department: "人力资源",
    signal: "数据叙事能力强，经理提名进入继任池",
    confidence: "高"
  },
  {
    name: "Mina Patel",
    role: "招聘顾问",
    department: "招聘",
    signal: "Offer 接受率高，需要招聘自动化支持",
    confidence: "中"
  },
  {
    name: "Jordan Lee",
    role: "HRBP",
    department: "商业团队",
    signal: "近期工作负荷上升，敬业度反馈不一",
    confidence: "需复核"
  }
];

export const defaultEvidence = [
  {
    source: "employees.csv",
    fact: "连续两个绩效周期高于目标。",
    relevance: "支持高匹配或可进入下一步评审的建议。"
  },
  {
    source: "engagement-comments.csv",
    fact: "反馈中提到工作负荷压力和晋升路径不清晰。",
    relevance: "支持在做保留判断前先由经理复核。"
  },
  {
    source: "jobs.csv",
    fact: "岗位要求利益相关方管理能力和数据分析熟练度。",
    relevance: "作为候选人或员工匹配度判断的依据。"
  }
];
