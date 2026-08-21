import type { GameCardVisual, SkillConfig } from "./game-types";

export type CapabilityStatus = "draft" | "published";

export type RuntimeRequirement = {
  id: string;
  name: string;
  required: boolean;
  sources: Array<"upload" | "system" | "conversation">;
  missingBehavior: "block" | "ask" | "continue";
};

export type CapabilityConfig = {
  purpose: string;
  scenarios: string[];
  runtimeRequirements: RuntimeRequirement[];
  method: string[];
  outputs: string[];
  knowledgeIds: string[];
  toolIds: string[];
  reviewRules: string[];
  game?: {
    visual: GameCardVisual;
    skill: SkillConfig;
  };
};

export type Capability = {
  id: string;
  name: string;
  domain: string;
  description: string;
  status: CapabilityStatus;
  version: number;
  ownerId: string;
  ownerName: string;
  config: CapabilityConfig;
  createdAt: string;
  updatedAt: string;
};

export type CapabilityResource = {
  id: string;
  name: string;
  description: string;
  type: "knowledge" | "tool";
  status: "available" | "request";
  source: string;
};

export const capabilityResources: CapabilityResource[] = [
  {
    id: "kb-brand-kit",
    name: "公司品牌资源",
    description: "品牌色、字体、Logo文件与品牌使用规范。",
    type: "knowledge",
    status: "available",
    source: "品牌资源中心"
  },
  {
    id: "kb-org-design",
    name: "组织设计规范",
    description: "组织层级、管理幅度与岗位设置的内部规范。",
    type: "knowledge",
    status: "available",
    source: "组织知识中心"
  },
  {
    id: "kb-talent-standard",
    name: "人才盘点标准",
    description: "绩效、潜力、关键岗位与复核口径。",
    type: "knowledge",
    status: "available",
    source: "HR制度库"
  },
  {
    id: "kb-industry-benchmark",
    name: "行业组织基准",
    description: "管理幅度与人才结构的外部对标资料。",
    type: "knowledge",
    status: "request",
    source: "待管理员接入"
  },
  {
    id: "tool-image2",
    name: "Image2图像生成",
    description: "根据提示词、尺寸和参考资源生成品牌视觉。",
    type: "tool",
    status: "available",
    source: "Image2 MCP"
  },
  {
    id: "tool-hr-query",
    name: "HR数据查询",
    description: "读取组织、岗位和人员汇总数据。",
    type: "tool",
    status: "available",
    source: "HRobot连接器"
  },
  {
    id: "tool-chart",
    name: "图表生成",
    description: "生成组织结构图、趋势图与九宫格。",
    type: "tool",
    status: "available",
    source: "系统MCP"
  },
  {
    id: "tool-report",
    name: "报告导出",
    description: "将结构化结果导出为管理层报告。",
    type: "tool",
    status: "available",
    source: "本地报告服务"
  }
];
