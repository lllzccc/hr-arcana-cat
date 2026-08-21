"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Archive,
  Bot,
  BrainCircuit,
  BriefcaseBusiness,
  FileSpreadsheet,
  FileText,
  type LucideIcon,
  Radar,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
  Users,
  X
} from "lucide-react";
import type { CurrentUser } from "@/lib/auth-types";
import type { GameMaterial, GameRun, RoundResult, SkillCard, SkillCardKind, SkillOutputFormat } from "@/lib/game-types";
import { ReportDialog } from "@/components/game/report-dialog";
import { SkillCardEditorDialog } from "@/components/game/skill-card-editor-dialog";
import { SpriteActor } from "@/components/game/sprite-actor";
import { WireframeLayoutEditor } from "@/components/game/wireframe-layout-editor";
import { ACTOR_CLIP_MS, CHARGE_MS, type BossClip, type HeroClip } from "@/lib/actor-clips";
import {
  BATTLE_LAYOUT_IDS,
  DEFAULT_WIREFRAME_LAYOUT,
  START_LAYOUT_IDS,
  SETTLE_LAYOUT_IDS,
  layoutToCssVars,
  loadWireframeLayout,
  resetLayoutIds,
  saveWireframeLayout,
  WF_ART_H,
  WF_ART_W,
  type WireframeLayout
} from "@/lib/wireframe-layout";

type BattlePhase = "materials" | "strategy" | "clarify" | "output" | "victory";

type BattleCard = {
  id: string;
  name: string;
  kind: SkillCardKind;
  cost: number;
  damage: number;
  description: string;
  icon: LucideIcon;
  art: string;
  source: SkillCard;
};

type Props = {
  user: CurrentUser;
  initialSkills: SkillCard[];
};

const ICON_REGISTRY: Record<string, LucideIcon> = {
  target: Target,
  radar: Radar,
  "brain-circuit": BrainCircuit,
  "briefcase-business": BriefcaseBusiness,
  "shield-check": ShieldCheck,
  users: Users,
  "file-text": FileText,
  bot: Bot,
  "file-spreadsheet": FileSpreadsheet
};

const FRONT_CARD_LIMIT = 6;
const MAX_COMBAT_ROUNDS = 3;
const CAST_LAND_X = 1234;
const CAST_LAND_Y = 500;
const CAST_LAND_MS = 1050;
const CAST_RETURN_MS = 620;

type CastPhase = "fly" | "hold" | "return";

type CardBolt = {
  id: string;
  src: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  delay: number;
  spin: number;
};
const SKILL_CARD_ART: Record<string, string> = {
  identify: "/assets/cards/card-01.png?v=5",
  diagnose: "/assets/cards/card-02.png?v=5",
  attribution: "/assets/cards/card-03.png?v=5",
  action: "/assets/cards/card-04.png?v=5",
  standard: "/assets/cards/card-05.png?v=5",
  hrobot: "/assets/cards/card-06.png?v=5",
  leadership: "/assets/cards/card-07.png?v=5",
  org: "/assets/cards/card-08.png?v=5",
  cases: "/assets/cards/card-09.png?v=5",
  excel: "/assets/cards/card-10.png?v=5",
  chart: "/assets/cards/card-11.png?v=5",
  document: "/assets/cards/card-12.png?v=5"
};
const outputFormatLabel: Record<SkillOutputFormat, string> = {
  markdown: "Markdown 报告",
  html: "HTML 网页报告",
  pdf: "PDF 正式报告",
  spreadsheet: "Excel 数据表格"
};

function toBattleCard(skill: SkillCard): BattleCard {
  return {
    id: skill.id,
    name: skill.name,
    kind: skill.visual.kind,
    cost: skill.visual.cost,
    damage: skill.visual.damage,
    description: skill.description,
    icon: ICON_REGISTRY[skill.visual.iconKey] ?? Sparkles,
    art: SKILL_CARD_ART[skill.id] ?? `${skill.visual.artSheet}`,
    source: skill
  };
}

function TypeText({ text }: { text: string }) {
  const [visible, setVisible] = useState("");
  useEffect(() => {
    setVisible("");
    let i = 0;
    const timer = window.setInterval(() => {
      i += 1;
      setVisible(text.slice(0, i));
      if (i >= text.length) window.clearInterval(timer);
    }, 40);
    return () => window.clearInterval(timer);
  }, [text]);
  return <p className="wf-type">{visible}</p>;
}

export function WireframeBattleWorkspace({ user, initialSkills }: Props) {
  const [skills, setSkills] = useState(initialSkills);
  const [editingSkill, setEditingSkill] = useState<SkillCard | null>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [starting, setStarting] = useState(false);
  const [materials, setMaterials] = useState<GameMaterial[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const [phase, setPhase] = useState<BattlePhase>("materials");
  const [selected, setSelected] = useState<string[]>([]);
  const [frontCardIds, setFrontCardIds] = useState<string[]>(["identify", "diagnose", "attribution", "action", "standard", "hrobot"]);
  const [bossHp, setBossHp] = useState(100);
  const [turn, setTurn] = useState(1);
  const [running, setRunning] = useState(false);
  const [damage, setDamage] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [command, setCommand] = useState("结合离职数据和人才盘点，识别高风险人才并分析主要流失原因");
  const [clarification, setClarification] = useState("核心岗位与高潜人才");
  const [outputs, setOutputs] = useState<string[]>(["分析报告"]);
  const [backpackOpen, setBackpackOpen] = useState(false);
  const [backpackTab, setBackpackTab] = useState<"materials" | "cards">("materials");
  const [backpackNotice, setBackpackNotice] = useState<string | null>(null);
  const [backpackDragging, setBackpackDragging] = useState(false);
  const [rewardOpen, setRewardOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportGenerating, setReportGenerating] = useState(false);
  const [cardCasting, setCardCasting] = useState(false);
  const [castPhase, setCastPhase] = useState<CastPhase | null>(null);
  const [castFlight, setCastFlight] = useState<Record<string, { x: number; y: number; delay: number }>>({});
  const [heroClip, setHeroClip] = useState<HeroClip>("idle");
  const [bossClip, setBossClip] = useState<BossClip>("idle");
  const [cardsLocked, setCardsLocked] = useState(false);
  const [bolts, setBolts] = useState<CardBolt[]>([]);
  const [layout, setLayout] = useState<WireframeLayout>(DEFAULT_WIREFRAME_LAYOUT);
  const [layoutEditing, setLayoutEditing] = useState(true);
  const [lockAspect, setLockAspect] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const startArtRef = useRef<HTMLDivElement>(null);
  const settleArtRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const bossRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const cards = skills.map(toBattleCard);
  const frontCards = frontCardIds.map((id) => cards.find((c) => c.id === id)).filter(Boolean) as BattleCard[];
  const selectedCards = cards.filter((c) => selected.includes(c.id));
  const readyMaterials = materials.filter((m) => m.status === "ready");
  const spellText = phase === "clarify" ? clarification : command;
  const hasStrategyCommand = command.trim().length > 0;

  const skipLayoutSave = useRef(true);

  useEffect(() => {
    setLayout(loadWireframeLayout());
  }, []);

  useEffect(() => {
    if (skipLayoutSave.current) {
      skipLayoutSave.current = false;
      return;
    }
    saveWireframeLayout(layout);
  }, [layout]);

  const phaseNotice =
    phase === "materials"
      ? "战前准备：请向材料行囊添加任务材料"
      : phase === "strategy"
        ? "第一轮：选择卡牌并补充分析策略"
        : phase === "clarify"
          ? "第二轮：回答 AI 的澄清问题"
          : phase === "output"
            ? "第三轮：确认最终产出物与格式"
            : "挑战已解决";

  const actionLabel =
    phase === "strategy" ? "发动第一轮" : phase === "clarify" ? "确认并发动第二轮" : "确认产出并决胜";

  const actionDisabled =
    running
    || uploading
    || phase === "materials"
    || (phase === "strategy" && (!selectedCards.length || !hasStrategyCommand))
    || (phase === "clarify" && !clarification.trim())
    || (phase === "output" && !outputs.length)
    || phase === "victory"
    || turn > MAX_COMBAT_ROUNDS;

  function toggleCard(card: BattleCard) {
    if (running || cardsLocked || phase !== "strategy") return;
    setSelected((cur) => (cur.includes(card.id) ? cur.filter((id) => id !== card.id) : [...cur, card.id]));
  }

  function toggleFrontCard(cardId: string) {
    if (cardsLocked || running) {
      setBackpackNotice("本场已选定卡牌，对局中不可更换。");
      return;
    }
    setBackpackNotice(null);
    setFrontCardIds((cur) => {
      if (cur.includes(cardId)) {
        if (cur.length <= 1) {
          setBackpackNotice("前台至少保留 1 张卡牌。");
          return cur;
        }
        setSelected((active) => active.filter((id) => id !== cardId));
        return cur.filter((id) => id !== cardId);
      }
      if (cur.length >= FRONT_CARD_LIMIT) {
        setBackpackNotice(`前台最多上阵 ${FRONT_CARD_LIMIT} 张。`);
        return cur;
      }
      return [...cur, cardId];
    });
  }

  async function addFileBatch(files: File[]) {
    if (uploading) return;
    const remaining = 10 - materials.length;
    if (remaining <= 0) {
      setError("最多上传 10 份材料。");
      return;
    }
    const batch = files.slice(0, remaining);
    if (!batch.length) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      for (const file of batch) formData.append("file", file);
      const response = await fetch("/api/game/materials", {
        method: "POST",
        body: formData
      });
      const payload = (await response.json().catch(() => ({}))) as {
        materials?: GameMaterial[];
        message?: string;
      };
      if (!response.ok || !payload.materials) {
        setError(payload.message || "材料上传失败，请检查文件类型后重试。");
        return;
      }
      setMaterials((cur) => [...cur, ...payload.materials!].slice(0, 10));
      const failed = payload.materials.filter((item) => item.status === "error");
      if (failed.length) {
        setError(
          `有 ${failed.length} 份材料解析失败：${failed
            .map((item) => `${item.originalName}（${item.error || "未知错误"}）`)
            .join("；")}`
        );
      }
    } catch {
      setError("无法装入材料，请重试。");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function addFiles(list: FileList | null) {
    if (!list) return;
    await addFileBatch(Array.from(list));
  }

  async function addSampleMaterials() {
    await addFileBatch([
      new File(["姓名,岗位,流失风险\n张三,产品经理,高\n李四,设计师,中\n王五,研发骨干,高\n"], "离职名单-2025Q2.csv", { type: "text/csv" }),
      new File(["# 核心岗位说明书\n覆盖产品、设计、研发骨干岗位的职责与保留要点。"], "核心岗位说明书.md", { type: "text/markdown" })
    ]);
  }

  function resetBattle() {
    setGameStarted(false);
    setStarting(false);
    setBossHp(100);
    setTurn(1);
    setPhase("materials");
    setMaterials([]);
    setError(null);
    setRunId(null);
    setReportId(null);
    setReportGenerating(false);
    setLogs([]);
    setSelected([]);
    setFrontCardIds(["identify", "diagnose", "attribution", "action", "standard", "hrobot"]);
    setBackpackOpen(false);
    setBackpackDragging(false);
    setRewardOpen(false);
    setReportOpen(false);
    setRunning(false);
    setCardCasting(false);
    setCastPhase(null);
    setCastFlight({});
    setHeroClip("idle");
    setBossClip("idle");
    setCardsLocked(false);
    setBolts([]);
    setCommand("结合离职数据和人才盘点，识别高风险人才并分析主要流失原因");
    setClarification("核心岗位与高潜人才");
    setOutputs(["分析报告"]);
  }

  async function startGame() {
    if (starting) return;
    setStarting(true);
    setError(null);
    try {
      const response = await fetch("/api/game/skills");
      const payload = (await response.json().catch(() => ({}))) as {
        skills?: SkillCard[];
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message || "无法进入对局，请检查本地服务后重试。");
      }
      if (Array.isArray(payload.skills) && payload.skills.length) {
        setSkills(payload.skills);
      }
      setGameStarted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "无法进入对局。");
    } finally {
      setStarting(false);
    }
  }

  async function fetchGameRun(id: string): Promise<GameRun> {
    const response = await fetch(`/api/game/runs/${id}`);
    const payload = (await response.json().catch(() => ({}))) as { run?: GameRun; message?: string };
    if (!response.ok || !payload.run) {
      throw new Error(payload.message || "无法读取对局记录。");
    }
    return payload.run;
  }

  async function postGameRound(
    id: string,
    body: { phase: "strategy" | "clarify" | "output"; clarification?: string; outputs?: string[] }
  ): Promise<RoundResult> {
    const response = await fetch(`/api/game/runs/${id}/rounds`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const payload = (await response.json().catch(() => ({}))) as {
      result?: RoundResult;
      run?: GameRun;
      message?: string;
    };
    if (!response.ok || !payload.result) {
      throw new Error(payload.message || "分析报告生成失败，请重试。");
    }
    return payload.result;
  }

  async function ensureBattleReportId(): Promise<string> {
    if (reportId) return reportId;

    let activeRunId = runId;
    if (!activeRunId) {
      const skillIds = selected.length ? selected : frontCardIds;
      const runResponse = await fetch("/api/game/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: command,
          skillIds,
          materialIds: readyMaterials.map((item) => item.id)
        })
      });
      const runPayload = (await runResponse.json().catch(() => ({}))) as {
        run?: GameRun;
        message?: string;
      };
      if (!runResponse.ok || !runPayload.run) {
        throw new Error(runPayload.message || "无法创建分析对局，请先完成材料装填。");
      }
      activeRunId = runPayload.run.id;
      setRunId(activeRunId);
    }

    let run = await fetchGameRun(activeRunId);
    if (run.reportId) return run.reportId;

    while (run.status === "active" && run.phase !== "victory" && !run.reportId) {
      const result = await postGameRound(
        activeRunId,
        run.phase === "strategy"
          ? { phase: "strategy" }
          : run.phase === "clarify"
            ? { phase: "clarify", clarification: clarification || "核心岗位与高潜人才" }
            : { phase: "output", outputs }
      );
      if (result.reportId) return result.reportId;
      run = await fetchGameRun(activeRunId);
    }

    if (run.reportId) return run.reportId;
    throw new Error("分析报告尚未生成，请稍后重试。");
  }

  async function openSettlementReport() {
    if (layoutEditing || reportGenerating) return;
    setError(null);
    if (reportId) {
      setReportOpen(true);
      return;
    }
    setReportGenerating(true);
    try {
      const id = await ensureBattleReportId();
      setReportId(id);
      setReportOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "分析报告生成失败。");
    } finally {
      setReportGenerating(false);
    }
  }

  function completeMaterialLoading() {
    if (running || uploading || phase !== "materials" || !readyMaterials.length) return;
    setPhase("strategy");
    setSelected([]);
    setCommand("");
    setError(null);
    setBackpackOpen(false);
    setLogs([
      `已装填 ${readyMaterials.length} 份可用材料`,
      "材料解析完成，可选择 Skill 卡牌"
    ]);
  }

  function waitMs(ms: number) {
    return new Promise<void>((resolve) => {
      window.setTimeout(resolve, ms);
    });
  }

  function waitForClick() {
    return new Promise<void>((resolve) => {
      const onDown = () => {
        window.removeEventListener("pointerdown", onDown, true);
        resolve();
      };
      window.addEventListener("pointerdown", onDown, true);
    });
  }

  async function playCardFlipUntilClick() {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const board = boardRef.current;
    if (reduceMotion || !selectedCards.length || !board) return;

    const boardBox = board.getBoundingClientRect();
    const targetX = boardBox.left + (CAST_LAND_X / WF_ART_W) * boardBox.width;
    const targetY = boardBox.top + (CAST_LAND_Y / WF_ART_H) * boardBox.height;
    const next: Record<string, { x: number; y: number; delay: number }> = {};

    selectedCards.forEach((card, index) => {
      const node = cardRefs.current[card.id];
      if (!node) return;
      const box = node.getBoundingClientRect();
      const stack = (index - (selectedCards.length - 1) / 2) * 16;
      next[card.id] = {
        x: targetX - (box.left + box.width / 2) + stack,
        y: targetY - (box.top + box.height / 2),
        delay: index * 70
      };
    });

    if (!Object.keys(next).length) return;

    const lastDelay = Math.max(0, ...Object.values(next).map((item) => item.delay));
    setCastFlight(next);
    setCardCasting(true);
    setCastPhase("fly");
    await waitMs(CAST_LAND_MS + lastDelay);
    setCastPhase("hold");
    await waitMs(80);
    await waitForClick();
  }

  async function playCardReturn() {
    setCastPhase("return");
    await waitMs(CAST_RETURN_MS);
    setCastPhase(null);
    setCardCasting(false);
    setCastFlight({});
  }

  function launchCardBolts() {
    const board = boardRef.current?.getBoundingClientRect();
    const hero = heroRef.current?.getBoundingClientRect();
    const boss = bossRef.current?.getBoundingClientRect();
    if (!board || !hero || !boss || !selectedCards.length) {
      setBolts([]);
      return;
    }
    const fromX = hero.left + hero.width * 0.72 - board.left;
    const fromY = hero.top + hero.height * 0.32 - board.top;
    const toX = boss.left + boss.width * 0.48 - board.left;
    const toY = boss.top + boss.height * 0.38 - board.top;
    setBolts(
      selectedCards.map((card, index) => {
        const spread = (index - (selectedCards.length - 1) / 2) * 36;
        return {
          id: `${card.id}-${index}`,
          src: card.art,
          fromX,
          fromY: fromY + spread * 0.15,
          toX: toX + spread,
          toY,
          delay: index * 80,
          spin: 16 + index * 8
        };
      })
    );
  }

  async function executeTurn() {
    if (running || uploading || phase === "materials") return;
    if (phase === "strategy" && (!selectedCards.length || !hasStrategyCommand)) return;
    if (phase === "clarify" && !clarification.trim()) return;
    if (phase === "output" && !outputs.length) return;
    if (phase === "victory" || turn > MAX_COMBAT_ROUNDS) return;

    const currentPhase = phase;
    setRunning(true);
    setCardsLocked(true);
    setError(null);
    setHeroClip("idle");
    setBossClip("idle");
    try {
      const apiTask = (async () => {
        let activeRunId = runId;
        if (currentPhase === "strategy") {
          const runResponse = await fetch("/api/game/runs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              instruction: command,
              skillIds: selected,
              materialIds: readyMaterials.map((item) => item.id)
            })
          });
          const runPayload = (await runResponse.json().catch(() => ({}))) as {
            run?: { id: string };
            message?: string;
          };
          if (!runResponse.ok || !runPayload.run) {
            throw new Error(runPayload.message || "无法创建分析对局，请重试。");
          }
          activeRunId = runPayload.run.id;
          setRunId(activeRunId);
        }
        if (!activeRunId) throw new Error("对局尚未创建，请从第一轮重新发动。");

        const roundBody =
          currentPhase === "strategy"
            ? { phase: "strategy" as const }
            : currentPhase === "clarify"
              ? { phase: "clarify" as const, clarification }
              : { phase: "output" as const, outputs };

        const roundResponse = await fetch(`/api/game/runs/${activeRunId}/rounds`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(roundBody)
        });
        const roundPayload = (await roundResponse.json().catch(() => ({}))) as {
          result?: {
            summary: string;
            clarificationQuestion: string | null;
            confidence: string;
            reportId: string | null;
          };
          message?: string;
        };
        if (!roundResponse.ok || !roundPayload.result) {
          throw new Error(roundPayload.message || "本回合分析失败，请重试。");
        }
        return roundPayload.result;
      })();

      await playCardFlipUntilClick();
      void playCardReturn();
      setHeroClip("charge");
      await waitMs(CHARGE_MS);
      setHeroClip("attack");
      setBossClip("hit");
      launchCardBolts();
      const dealt = currentPhase === "output" ? 34 : 33;
      setDamage(dealt);
      setBossHp((hp) => Math.max(0, hp - dealt));
      await waitMs(ACTOR_CLIP_MS);
      setBolts([]);

      const finale = turn >= MAX_COMBAT_ROUNDS;
      let result: {
        summary: string;
        clarificationQuestion: string | null;
        confidence: string;
        reportId: string | null;
      } | null = null;
      try {
        result = await apiTask;
        const castLine = spellText.trim() ? `施法：${spellText.trim()}` : null;
        setLogs((cur) => [
          ...cur,
          ...(castLine ? [castLine] : []),
          result.summary,
          `置信度：${result.confidence}`,
          ...(currentPhase === "strategy" && result.clarificationQuestion ? [`澄清：${result.clarificationQuestion}`] : [])
        ]);
      } catch (apiErr) {
        setError(apiErr instanceof Error ? apiErr.message : "本回合分析失败。");
      }

      if (finale) {
        setBossClip("defeat");
        await waitMs(ACTOR_CLIP_MS);
        setHeroClip("victory");
        if (result?.reportId) setReportId(result.reportId);
        setPhase("victory");
        setSelected([]);
        await waitMs(ACTOR_CLIP_MS);
        setRewardOpen(true);
        return;
      }

      setTurn((value) => value + 1);
      setHeroClip("idle");
      setBossClip("idle");
      if (result && currentPhase === "strategy") {
        setClarification(result.clarificationQuestion || "核心岗位与高潜人才");
        setPhase("clarify");
        setCommand("");
      } else if (result && currentPhase === "clarify") {
        setPhase("output");
        setCommand("");
        setOutputs(Array.from(new Set(selectedCards.map((card) => outputFormatLabel[card.source.skill.defaultOutputFormat || "markdown"]))));
      }
    } catch (err) {
      setHeroClip("idle");
      setBossClip("idle");
      setCardCasting(false);
      setCastPhase(null);
      setCastFlight({});
      setBolts([]);
      if (turn === 1 && currentPhase === "strategy") setCardsLocked(false);
      setError(err instanceof Error ? err.message : "本回合执行失败。");
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="wf-shell">
      {!gameStarted ? (
        <div className={`wf-start ${layoutEditing ? "is-editing" : ""}`} role="dialog" aria-modal="true" aria-label="HR ARCANA 猫之洞察">
          <div className="wf-start-art" ref={startArtRef} style={layoutToCssVars(layout) as CSSProperties}>
            <img className="wf-start-bg" src="/assets/ui/title-screen.png?v=2" alt="" />
            <button
              type="button"
              className="wf-start-enter"
              aria-label="开始洞察"
              disabled={starting}
              onClick={() => void startGame()}
            >
              <img src="/assets/ui/start-enter.png?v=2" alt="" />
            </button>
            <WireframeLayoutEditor
              boardRef={startArtRef}
              layout={layout}
              enabled={layoutEditing}
              lockAspect={lockAspect}
              ids={START_LAYOUT_IDS}
              defaultSelected="startEnter"
              onChange={setLayout}
              onToggle={setLayoutEditing}
              onLockAspect={setLockAspect}
              onReset={() => setLayout((prev) => resetLayoutIds(prev, START_LAYOUT_IDS))}
            />
          </div>
        </div>
      ) : null}

      <input
        ref={fileRef}
        hidden
        multiple
        type="file"
        accept=".csv,.xlsx,.pdf,.txt,.md"
        onChange={(e) => addFiles(e.target.files)}
      />

      <div
        ref={boardRef}
        className={`wf-board ${phase === "materials" ? "focus-pack" : "focus-play"} ${layoutEditing ? "is-editing" : ""} ${castPhase ? "is-casting-cards" : ""}`}
        style={layoutToCssVars(layout) as CSSProperties}
      >
        <header className="wf-top">
          <Link href="/profile" className="wf-brand" aria-label="打开个人页">
            <span>超级HR</span>
            <small>{user.name}</small>
          </Link>
          <div className="wf-meters" aria-label="对局状态">
            <p><b>{readyMaterials.length}</b><small>材料</small></p>
            <p><b>{Math.min(turn, MAX_COMBAT_ROUNDS)}/{MAX_COMBAT_ROUNDS}</b><small>回合</small></p>
            <p><b>{phase === "materials" ? "备战" : phase === "strategy" ? "策略" : phase === "clarify" ? "澄清" : phase === "output" ? "产出" : "胜利"}</b><small>洞察</small></p>
          </div>
        </header>

        <section
            ref={stageRef}
            className="wf-stage"
          />

          {layoutEditing || (!running && phase !== "victory") ? (
            <aside className="wf-tip" aria-live="polite" aria-label="军师提示">
              <TypeText text={phaseNotice} />
            </aside>
          ) : null}

          <div className="wf-hero wf-actor" ref={heroRef}>
            <div className="wf-sprite">
              <SpriteActor side="hero" clip={heroClip} alt="正义猫" />
            </div>
          </div>
          <div className="wf-boss wf-actor" ref={bossRef}>
            <div className="wf-sprite">
              <SpriteActor side="boss" clip={bossClip} alt="反派猫" />
            </div>
            {bossClip === "hit" ? <em className="wf-dmg">-{damage}</em> : null}
          </div>
          {bolts.length ? (
            <div className="wf-bolts" aria-hidden="true">
              {bolts.map((bolt) => (
                <img
                  key={bolt.id}
                  className="wf-bolt"
                  src={bolt.src}
                  alt=""
                  style={{
                    "--from-x": `${bolt.fromX}px`,
                    "--from-y": `${bolt.fromY}px`,
                    "--to-x": `${bolt.toX}px`,
                    "--to-y": `${bolt.toY}px`,
                    "--delay": `${bolt.delay}ms`,
                    "--spin": `${bolt.spin}deg`
                  } as CSSProperties}
                />
              ))}
            </div>
          ) : null}

          <section className={`wf-dock ${phase !== "materials" ? "hot" : ""}`}>
            <div className="wf-dock-fit">
              <div className={`wf-cards ${phase !== "materials" ? "hot" : ""}`} aria-label="上阵卡牌">
              {frontCards.map((card, index) => {
                const on = selected.includes(card.id);
                const flight = castFlight[card.id];
                const casting = Boolean(flight && castPhase);
                return (
                  <button
                    key={card.id}
                    ref={(node) => {
                      cardRefs.current[card.id] = node;
                    }}
                    type="button"
                    className={`wf-card ${on ? "selected" : ""} ${flight && castPhase === "fly" ? "is-casting" : ""} ${flight && castPhase === "hold" ? "is-held" : ""} ${flight && castPhase === "return" ? "is-returning" : ""}`}
                    aria-label={`${card.name}，消耗 ${card.cost}，伤害 ${card.damage}`}
                    aria-pressed={on}
                    disabled={phase !== "strategy" || running || cardsLocked}
                    style={{
                      zIndex: casting ? 82 : on ? 8 : index + 1,
                      "--cast-x": `${flight?.x ?? 0}px`,
                      "--cast-y": `${flight?.y ?? 0}px`,
                      "--cast-delay": `${flight?.delay ?? 0}ms`
                    } as CSSProperties}
                    onClick={() => toggleCard(card)}
                  >
                    <span className="wf-card-face">
                      <img className="wf-card-art" src={card.art} alt="" />
                    </span>
                    <span className="wf-card-back" aria-hidden="true">
                      <img className="wf-card-art" src="/assets/cards/card-back.png?v=5" alt="" />
                    </span>
                  </button>
                );
              })}
              </div>
            </div>
          </section>

        <aside className={`wf-cast ${phase !== "materials" ? "hot" : ""}`} aria-label="施法区">
            <div className="wf-cast-fit">
              <img className="wf-cast-art" src="/assets/ui/spell-panel.png?v=7" alt="" />
              <label className="sr-only" htmlFor="wf-cast-input">施法内容</label>
              <textarea
                id="wf-cast-input"
                className="wf-cast-input"
                value={spellText}
                disabled={running || phase === "victory" || phase === "materials"}
                onChange={(e) => {
                  if (phase === "clarify") setClarification(e.target.value);
                  else setCommand(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !actionDisabled) {
                    e.preventDefault();
                    void executeTurn();
                  }
                }}
              />
              <button
                type="button"
                className="wf-cast-send"
                aria-label={phase === "materials" ? "打开背包" : running ? "施法中" : actionLabel}
                disabled={phase !== "materials" && actionDisabled}
                onClick={() => {
                  if (phase === "materials") {
                    setBackpackTab("materials");
                    setBackpackOpen(true);
                    return;
                  }
                  void executeTurn();
                }}
              >
                <Send size={16} />
              </button>
            </div>
          </aside>

          <button
            type="button"
            className="wf-crystal"
            aria-label={running ? "施法中" : actionLabel}
            disabled={actionDisabled}
            onClick={() => {
              void executeTurn();
            }}
          >
            <img className="wf-crystal-art" src="/assets/ui/cast-crystal.png?v=2" alt="" />
          </button>

          <button
            type="button"
            className={`wf-pocket ${phase === "materials" ? "hot" : ""} ${backpackDragging ? "is-dragging" : ""} ${backpackOpen ? "is-open" : ""}`}
            aria-label={`打开背包，已装填 ${materials.length} 份材料，上阵 ${frontCardIds.length} 张卡牌`}
            onClick={() => {
              setBackpackTab("materials");
              setBackpackOpen(true);
            }}
            onDragEnter={(event) => {
              event.preventDefault();
              setBackpackDragging(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setBackpackDragging(true);
              event.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={() => setBackpackDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setBackpackDragging(false);
              if (!event.dataTransfer.files?.length) return;
              setBackpackTab("materials");
              setBackpackOpen(true);
              void addFiles(event.dataTransfer.files);
            }}
          >
            <span className="wf-pocket-fit">
              <img className="wf-pocket-art" src="/assets/ui/materials-book.png?v=4" alt="" />
            </span>
          </button>
          <WireframeLayoutEditor
            boardRef={boardRef}
            layout={layout}
            enabled={layoutEditing && gameStarted && !rewardOpen}
            lockAspect={lockAspect}
            ids={BATTLE_LAYOUT_IDS}
            defaultSelected="dock"
            onChange={setLayout}
            onToggle={setLayoutEditing}
            onLockAspect={setLockAspect}
            onReset={() => setLayout((prev) => resetLayoutIds(prev, BATTLE_LAYOUT_IDS))}
          />
      </div>

      {error && !backpackOpen ? (
        <div className="wf-toast" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>关闭</button>
        </div>
      ) : null}

      {backpackOpen ? (
        <div className="wf-modal" role="dialog" aria-modal="true">
          <section className="wf-drawer">
            <header>
              <h2>超级HR背包</h2>
              <button type="button" aria-label="关闭" onClick={() => setBackpackOpen(false)}><X size={18} /></button>
            </header>
            <nav>
              <button type="button" className={backpackTab === "materials" ? "active" : ""} onClick={() => setBackpackTab("materials")}>
                <FileText size={14} /> 材料 <span>{materials.length}</span>
              </button>
              <button type="button" className={backpackTab === "cards" ? "active" : ""} onClick={() => setBackpackTab("cards")}>
                <Archive size={14} /> 卡牌 <span>{cards.length}</span>
              </button>
            </nav>
            {backpackTab === "materials" ? (
              <div className="wf-drawer-body">
                <div className="wf-row">
                  <p>可装入示例材料，或上传本地文件。卡牌选择后会走对局接口施法。</p>
                  <div className="wf-row-actions">
                    <button
                      type="button"
                      className="wf-btn"
                      disabled={uploading || materials.length >= 10}
                      onClick={() => void addSampleMaterials()}
                    >
                      装入示例
                    </button>
                    <button type="button" className="wf-btn" disabled={uploading || materials.length >= 10} onClick={() => fileRef.current?.click()}>
                      <Upload size={14} /> {uploading ? "装入中…" : "添加材料"}
                    </button>
                  </div>
                </div>
                {materials.map((material) => (
                  <div className="wf-list-item" key={material.id}>
                    <div>
                      <strong>{material.originalName}</strong>
                      <small>{material.status === "ready" ? "已解析" : material.error || material.status}</small>
                    </div>
                    <button type="button" disabled={phase !== "materials"} onClick={() => setMaterials((cur) => cur.filter((x) => x.id !== material.id))}>移除</button>
                  </div>
                ))}
                {phase === "materials" ? (
                  <button type="button" className="wf-btn primary" disabled={!readyMaterials.length || uploading} onClick={completeMaterialLoading}>
                    确认材料，进入第一轮
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="wf-drawer-body">
                {backpackNotice ? <p className="wf-note">{backpackNotice}</p> : null}
                <div className="wf-card-grid">
                  {cards.map((card) => {
                    const onFront = frontCardIds.includes(card.id);
                    return (
                      <div className="wf-card-edit" key={card.id}>
                        <label>
                          <input type="checkbox" checked={onFront} disabled={cardsLocked || running} onChange={() => toggleFrontCard(card.id)} />
                          上阵
                        </label>
                        <img className="wf-card-thumb" src={card.art} alt="" />
                        <strong>{card.name}</strong>
                        <small>{card.description}</small>
                        <button type="button" className="wf-btn" onClick={() => setEditingSkill(card.source)}>编辑</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {rewardOpen ? (
        <div className={`wf-settle ${layoutEditing ? "is-editing" : ""}`} role="dialog" aria-modal="true" aria-label="战斗胜利">
          <div className="wf-settle-art" ref={settleArtRef} style={layoutToCssVars(layout) as CSSProperties}>
            <img className="wf-settle-bg" src="/assets/ui/victory-settle.png?v=1" alt="" />
            <button
              type="button"
              className="wf-settle-hot report"
              aria-label="查看报告"
              aria-busy={reportGenerating}
              disabled={reportGenerating}
              onClick={() => void openSettlementReport()}
            />
            <button
              type="button"
              className="wf-settle-hot back"
              aria-label="返回据点"
              onClick={() => resetBattle()}
            />
            <button
              type="button"
              className="wf-settle-hot next"
              aria-label="继续探索"
              onClick={() => {
                resetBattle();
                setGameStarted(true);
              }}
            />
            {reportGenerating ? <p className="wf-settle-status">正在生成分析报告…</p> : null}
            <WireframeLayoutEditor
              boardRef={settleArtRef}
              layout={layout}
              enabled={layoutEditing}
              lockAspect={lockAspect}
              ids={SETTLE_LAYOUT_IDS}
              defaultSelected="settleReport"
              onChange={setLayout}
              onToggle={setLayoutEditing}
              onLockAspect={setLockAspect}
              onReset={() => setLayout((prev) => resetLayoutIds(prev, SETTLE_LAYOUT_IDS))}
            />
          </div>
        </div>
      ) : null}

      {reportOpen && reportId ? (
        <ReportDialog reportId={reportId} onClose={() => setReportOpen(false)} />
      ) : null}
      {editingSkill ? (
        <SkillCardEditorDialog
          skill={editingSkill}
          readOnly={false}
          onClose={() => setEditingSkill(null)}
          onSaved={(next) => {
            setSkills((cur) => cur.map((s) => (s.id === next.id ? next : s)));
            setEditingSkill(null);
          }}
        />
      ) : null}
    </main>
  );
}
