"use client";

import Image from "next/image";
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
  Trophy,
  Upload,
  Users,
  X
} from "lucide-react";
import type { CurrentUser } from "@/lib/auth-types";
import type { GameMaterial, SkillCard, SkillCardKind, SkillOutputFormat } from "@/lib/game-types";
import { ReportDialog } from "@/components/game/report-dialog";
import { RewardSettlement } from "@/components/game/reward-settlement";
import { SkillCardEditorDialog } from "@/components/game/skill-card-editor-dialog";

type CardKind = SkillCardKind;
type BattlePhase = "materials" | "strategy" | "clarify" | "output" | "victory";

type BattleCard = {
  id: string;
  name: string;
  kind: CardKind;
  cost: number;
  damage: number;
  description: string;
  icon: LucideIcon;
  artSheet: string;
  artPosition: string;
  source: SkillCard;
};

type BattleWorkspaceProps = {
  user: CurrentUser;
  initialSkills: SkillCard[];
};

function AdviserTypeText({ text }: { text: string }) {
  const [visible, setVisible] = useState("");
  const [typing, setTyping] = useState(true);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setVisible(text);
      setTyping(false);
      return;
    }

    setVisible("");
    setTyping(true);
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setVisible(text.slice(0, index));
      if (index >= text.length) {
        window.clearInterval(timer);
        setTyping(false);
      }
    }, 48);

    return () => window.clearInterval(timer);
  }, [text]);

  return (
    <p>
      {visible}
      {typing ? <span className="adviser-type-caret" aria-hidden="true" /> : null}
    </p>
  );
}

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

function toBattleCard(skill: SkillCard): BattleCard {
  return {
    id: skill.id,
    name: skill.name,
    kind: skill.visual.kind,
    cost: skill.visual.cost,
    damage: skill.visual.damage,
    description: skill.description,
    icon: ICON_REGISTRY[skill.visual.iconKey] ?? Sparkles,
    artSheet: skill.visual.artSheet,
    artPosition: skill.visual.artPosition,
    source: skill
  };
}

const battleBackgrounds = [
  "/assets/game/sunny-battlefield.png",
  "/assets/game/backgrounds/coastal-fortress-day.png",
  "/assets/game/backgrounds/mountain-camp-dusk.png"
];

const kindLabel: Record<CardKind, string> = {
  ability: "能力卡",
  tool: "工具卡",
  knowledge: "知识卡"
};

const outputFormatLabel: Record<SkillOutputFormat, string> = {
  markdown: "Markdown 报告",
  html: "HTML 网页报告",
  pdf: "PDF 正式报告",
  spreadsheet: "Excel 数据表格"
};

export function BattleWorkspace({ user, initialSkills }: BattleWorkspaceProps) {
  const [skills, setSkills] = useState(initialSkills);
  const [editingSkill, setEditingSkill] = useState<SkillCard | null>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [battleBackgroundIndex, setBattleBackgroundIndex] = useState(0);
  const [materials, setMaterials] = useState<GameMaterial[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const [phase, setPhase] = useState<BattlePhase>("materials");
  const [selected, setSelected] = useState<string[]>([]);
  const [bossHp, setBossHp] = useState(100);
  const [turn, setTurn] = useState(1);
  const [running, setRunning] = useState(false);
  const [attackActive, setAttackActive] = useState(false);
  const [heroFrame, setHeroFrame] = useState(1);
  const [bossFrame, setBossFrame] = useState(0);
  const [hit, setHit] = useState(false);
  const [damage, setDamage] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [command, setCommand] = useState("结合离职数据和人才盘点，识别高风险人才并分析主要流失原因");
  const [rewardOpen, setRewardOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [clarification, setClarification] = useState("核心岗位与高潜人才");
  const [outputs, setOutputs] = useState<string[]>(["分析报告"]);
  const [frontCardIds, setFrontCardIds] = useState(["identify", "diagnose", "attribution", "action", "standard", "hrobot"]);
  const [backpackOpen, setBackpackOpen] = useState(false);
  const [backpackTab, setBackpackTab] = useState<"materials" | "cards">("materials");
  const [backpackDragging, setBackpackDragging] = useState(false);
  const [backpackNotice, setBackpackNotice] = useState<string | null>(null);
  const [phaseFlash, setPhaseFlash] = useState(0);
  const [displayedLogs, setDisplayedLogs] = useState<string[]>([]);
  const [combatPlaying, setCombatPlaying] = useState(false);
  const [gatherFrame, setGatherFrame] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const logScrollRef = useRef<HTMLDivElement>(null);
  const readyMaterials = materials.filter((item) => item.status === "ready");

  const cards = skills.map(toBattleCard);
  const editorReadOnly =
    running || phase === "strategy" || phase === "clarify" || phase === "output";
  const selectedCards = cards.filter((card) => selected.includes(card.id));
  const frontCards = frontCardIds
    .map((id) => cards.find((card) => card.id === id))
    .filter((card): card is BattleCard => Boolean(card));
  const FRONT_CARD_LIMIT = 6;
  useEffect(() => {
    const resetHand = () => {
      if (handRef.current) handRef.current.scrollLeft = 0;
    };
    resetHand();
    const frame = requestAnimationFrame(resetHand);
    const timer = window.setTimeout(resetHand, 180);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [phase]);

  useEffect(() => {
    setPhaseFlash((value) => value + 1);
  }, [phase]);

  useEffect(() => {
    if (!logs.length) {
      setDisplayedLogs([]);
      return;
    }
    const latest = logs[logs.length - 1] ?? "";
    const prior = logs.slice(0, -1);
    if (!latest || latest.length < 80) {
      setDisplayedLogs(logs);
      return;
    }
    setDisplayedLogs([...prior, ""]);
    let index = 0;
    const step = Math.max(12, Math.ceil(latest.length / 36));
    const timer = window.setInterval(() => {
      index = Math.min(latest.length, index + step);
      setDisplayedLogs([...prior, latest.slice(0, index)]);
      if (index >= latest.length) window.clearInterval(timer);
    }, 45);
    return () => window.clearInterval(timer);
  }, [logs]);

  useEffect(() => {
    const node = logScrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: running ? "auto" : "smooth" });
  }, [displayedLogs, running]);

  useEffect(() => {
    if (!attackActive) return;
    const timer = window.setInterval(() => {
      setHeroFrame((frame) => frame >= 8 ? 1 : frame + 1);
    }, 120);
    return () => window.clearInterval(timer);
  }, [attackActive]);

  useEffect(() => {
    const gathering = running && !combatPlaying && !attackActive;
    if (!gathering) {
      setGatherFrame(0);
      return;
    }
    const timer = window.setInterval(() => {
      setGatherFrame((frame) => (frame + 1) % 8);
    }, 110);
    return () => window.clearInterval(timer);
  }, [running, combatPlaying, attackActive]);

  useEffect(() => {
    for (let frame = 0; frame <= 7; frame += 1) {
      const image = new window.Image();
      image.src = `/assets/game/wokou-combat/frame-${String(frame).padStart(2, "0")}.png`;
    }
    for (let frame = 0; frame <= 7; frame += 1) {
      const image = new window.Image();
      image.src = `/assets/game/hero-energy-gather-alpha/frame-${String(frame).padStart(2, "0")}.png`;
    }
    for (let frame = 1; frame <= 8; frame += 1) {
      const image = new window.Image();
      image.src = `/assets/game/hero-combat/frame-${String(frame).padStart(2, "0")}.png`;
    }
    battleBackgrounds.forEach((src) => {
      const image = new window.Image();
      image.src = src;
    });
  }, []);

  useEffect(() => {
    if (!hit) return;

    const frames = phase === "output"
      ? [0, 1, 2, 3, 4, 5, 6, 7]
      : [0, 1, 2, 3, 2, 1, 0];
    let index = -1;
    const playNextFrame = () => {
      index += 1;
      if (index >= frames.length) {
        window.clearInterval(timer);
        setBossFrame(phase === "output" ? 7 : 0);
        return;
      }
      setBossFrame(frames[index]);
    };
    const timer = window.setInterval(playNextFrame, 115);
    const starter = window.setTimeout(playNextFrame, 0);
    return () => {
      window.clearTimeout(starter);
      window.clearInterval(timer);
    };
  }, [hit, phase, bossHp]);

  const hasStrategyCommand = command.trim().length > 0;

  function toggleCard(card: BattleCard) {
    if (running || phase !== "strategy") return;
    setSelected((current) =>
      current.includes(card.id)
        ? current.filter((id) => id !== card.id)
        : [...current, card.id]
    );
  }

  function toggleFrontCard(cardId: string) {
    if (editorReadOnly) return;
    setBackpackNotice(null);
    setFrontCardIds((current) => {
      if (current.includes(cardId)) {
        if (current.length <= 1) {
          setBackpackNotice("前台至少保留 1 张卡牌。");
          return current;
        }
        setSelected((active) => active.filter((id) => id !== cardId));
        return current.filter((id) => id !== cardId);
      }
      if (current.length >= FRONT_CARD_LIMIT) {
        setBackpackNotice(`前台最多上阵 ${FRONT_CARD_LIMIT} 张，请先取消勾选再替换。`);
        return current;
      }
      return [...current, cardId];
    });
  }

  async function addFiles(list: FileList | null) {
    if (!list || uploading) return;
    const remaining = 10 - materials.length;
    if (remaining <= 0) {
      setError("最多上传 10 份材料。请先移除部分材料后再试。");
      return;
    }

    const batch = Array.from(list).slice(0, remaining);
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
      setMaterials((current) => [...current, ...payload.materials!].slice(0, 10));
      const failed = payload.materials.filter((item) => item.status === "error");
      if (failed.length) {
        setError(
          `有 ${failed.length} 份材料解析失败：${failed
            .map((item) => `${item.originalName}（${item.error || "未知错误"}）`)
            .join("；")}`
        );
      }
    } catch {
      setError("无法上传材料，请检查网络后重试。");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function resetBattle() {
    setGameStarted(false);
    setBossHp(100);
    setBossFrame(0);
    setTurn(1);
    setPhase("materials");
    setMaterials([]);
    setUploading(false);
    setError(null);
    setRunId(null);
    setReportId(null);
    setLogs([]);
    setSelected([]);
    setFrontCardIds(["identify", "diagnose", "attribution", "action", "standard", "hrobot"]);
    setBackpackOpen(false);
    setBackpackNotice(null);
    setDisplayedLogs([]);
    setCombatPlaying(false);
    setRewardOpen(false);
    setReportOpen(false);
    setAttackActive(false);
    setRunning(false);
    setBattleBackgroundIndex((current) => (current + 1) % battleBackgrounds.length);
    setCommand("结合离职数据和人才盘点，识别高风险人才并分析主要流失原因");
    setClarification("核心岗位与高潜人才");
    setOutputs(["分析报告"]);
    if (handRef.current) handRef.current.scrollTo({ left: 0, behavior: "smooth" });
  }

  function startGame() {
    setGameStarted(true);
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
      materials.some((item) => item.status === "error")
        ? "部分材料解析失败，已自动排除"
        : "材料解析完成，可选择 Skill 卡牌"
    ]);
  }

  function playSuccessfulAttack(currentPhase: BattlePhase) {
    return new Promise<void>((resolve) => {
      const dealt = currentPhase === "output" ? 34 : 33;
      setCombatPlaying(true);
      setDamage(dealt);
      setHeroFrame(1);
      setBossFrame(0);
      window.setTimeout(() => setAttackActive(true), 180);
      window.setTimeout(() => {
        setHit(true);
        setBossHp((hp) => Math.max(0, hp - dealt));
      }, 730);
      window.setTimeout(() => setHit(false), 1430);
      window.setTimeout(() => {
        setAttackActive(false);
        setHeroFrame(1);
        setTurn((value) => value + 1);
        resolve();
      }, 1780);
    });
  }

  async function executeTurn() {
    if (running || uploading || phase === "materials") return;

    if (phase === "strategy" && (!selectedCards.length || !hasStrategyCommand)) return;
    if (phase === "clarify" && !clarification.trim()) return;
    if (phase === "output" && !outputs.length) return;
    if (phase === "victory") return;

    setRunning(true);
    setError(null);

    try {
      let activeRunId = runId;
      if (phase === "strategy") {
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

      if (!activeRunId) {
        throw new Error("对局尚未创建，请从第一轮重新发动。");
      }

      const roundBody =
        phase === "strategy"
          ? { phase: "strategy" as const }
          : phase === "clarify"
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

      const result = roundPayload.result;
      await playSuccessfulAttack(phase);

      setLogs((current) => [
        ...current,
        result.summary,
        `置信度：${result.confidence}`
      ]);

      if (phase === "strategy") {
        if (result.clarificationQuestion) {
          setClarification(result.clarificationQuestion);
        }
        setPhase("clarify");
        setCommand("请确认本轮重点分析范围");
      } else if (phase === "clarify") {
        setPhase("output");
        setCommand("请确认最终产出物、格式和要求");
        setOutputs(Array.from(new Set(selectedCards.map((card) => outputFormatLabel[card.source.skill.defaultOutputFormat || "markdown"]))));
      } else {
        if (result.reportId) setReportId(result.reportId);
        setPhase("victory");
        setSelected([]);
        setRewardOpen(true);
      }
      setCombatPlaying(false);
    } catch (err) {
      setAttackActive(false);
      setHit(false);
      setCombatPlaying(false);
      setHeroFrame(1);
      setError(err instanceof Error ? err.message : "本回合执行失败，请重试。");
    } finally {
      setRunning(false);
    }
  }

  const phaseNotice = running
    ? "AI 正在执行本轮分析"
    : phase === "materials"
      ? "战前准备：请向材料行囊添加任务材料"
      : phase === "strategy"
        ? "第一轮：选择卡牌并补充分析策略"
        : phase === "clarify"
          ? "第二轮：回答 AI 的澄清问题"
          : phase === "output"
            ? "第三轮：确认最终产出物与格式"
            : "挑战已解决";

  const actionLabel = phase === "strategy"
      ? "发动第一轮"
      : phase === "clarify"
        ? "确认并发动第二轮"
        : "确认产出并决胜";

  const actionDisabled = running
    || uploading
    || combatPlaying
    || phase === "materials"
    || (phase === "strategy" && (!selectedCards.length || !hasStrategyCommand))
    || (phase === "clarify" && !clarification.trim())
    || (phase === "output" && !outputs.length)
    || phase === "victory";

  const showAdviser = !combatPlaying && !attackActive && !hit && !running;
  const gathering = running && !combatPlaying && !attackActive;
  const adviserFocus =
    gameStarted && showAdviser && !backpackOpen && phase !== "victory";
  const backpackSpotlight = adviserFocus && phase === "materials";
  const interactiveSpotlight =
    gameStarted
    && !backpackOpen
    && phase !== "materials"
    && phase !== "victory"
    && !combatPlaying
    && !attackActive;
  const cardSpotlight = interactiveSpotlight;
  const commandSpotlight = interactiveSpotlight;
  const heroArtSrc = gathering
    ? `/assets/game/hero-energy-gather-alpha/frame-${String(gatherFrame).padStart(2, "0")}.png`
    : `/assets/game/hero-combat/frame-${String(heroFrame).padStart(2, "0")}.png`;

  return (
    <main className="pixel-game-shell">
      {!gameStarted ? (
        <div className="game-start-screen" role="dialog" aria-modal="true" aria-labelledby="game-start-title">
          <div className="game-start-static-art" aria-hidden="true" />
          <h1 id="game-start-title" className="sr-only">超级 HR</h1>
          <button className="game-start-button" type="button" onClick={startGame} aria-label="开始挑战">
            <Image src="/assets/game/start-button-cutout.png" alt="" fill priority sizes="(max-width: 700px) 62vw, 28vw" />
          </button>
          <p className="game-start-hint">点击开始挑战</p>
        </div>
      ) : null}
      <header className="game-hud">
        <Link
          href="/profile"
          className="player-hud player-hud-link"
          aria-label="打开个人页，配置 AI 模型"
        >
          <div className="pixel-portrait">
            <Image src="/assets/game/super-hr-protagonist.png" alt="" width={64} height={96} priority />
          </div>
          <div>
            <div className="hud-title">
              超级HR <span>LV.12</span>
            </div>
            <div className="hud-subtitle">{user.name} · 点击进入个人页</div>
            <div className="xp-track">
              <span style={{ width: "68%" }} />
            </div>
          </div>
        </Link>
        <section className="achievement-hud">
          <div>
            <Trophy size={20} />
            <strong>7</strong>
            <span>连续完成</span>
          </div>
          <div>
            <Sparkles size={20} />
            <strong>18</strong>
            <span>成就徽章</span>
          </div>
        </section>
      </header>

      <input
        ref={fileRef}
        hidden
        multiple
        type="file"
        accept=".csv,.xlsx,.pdf,.txt,.md,text/csv,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={(event) => addFiles(event.target.files)}
      />
      {error && !backpackOpen ? (
        <div className="battle-error battle-error-toast" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            重试前先关闭
          </button>
        </div>
      ) : null}

      <div className="battle-layout">
        <section
          className={`battle-stage battle-background-${battleBackgroundIndex} ${attackActive ? "is-attacking" : ""} ${hit ? "is-hit" : ""} ${adviserFocus ? "has-adviser-focus" : ""} ${interactiveSpotlight ? "has-interactive-spotlight" : ""} ${gathering ? "is-gathering" : ""}`}
          aria-label="战斗执行区"
          style={{ "--battle-background": `url("${battleBackgrounds[battleBackgroundIndex]}")` } as CSSProperties}
        >
          {adviserFocus ? <div className="adviser-focus-veil" aria-hidden="true" /> : null}
          <section className="challenge-hud" aria-label="挑战状态">
            <div className="boss-track"><span style={{ width: `${bossHp}%` }} /></div>
            <div className="boss-count">问题剩余度 {bossHp} / 100 · 第 {turn} 轮</div>
          </section>
          <div className="stage-skyline" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          {showAdviser && phase === "materials" ? (
            <div
              key={`materials-${phaseFlash}`}
              className={`material-adviser-hint adviser-entrance ${adviserFocus ? "adviser-spotlight" : ""}`}
              role="region"
              aria-label="军师提示"
              aria-live="polite"
            >
              <Image
                className="adviser-dialogue-art"
                src="/assets/adviser-dialog-v2/adviser-hint-panel-blank-v2-alpha.png"
                alt=""
                fill
                sizes="(max-width: 820px) 88vw, 42vw"
                draggable={false}
              />
              <div className="adviser-hint-copy">
                <AdviserTypeText text={phaseNotice} />
              </div>
            </div>
          ) : null}
          {showAdviser && phase === "strategy" ? (
            <div
              key={`strategy-${phaseFlash}`}
              className={`combat-dialogue dialogue-hint adviser-entrance ${adviserFocus ? "adviser-spotlight" : ""}`}
              role="region"
              aria-label="军师提示"
              aria-live="polite"
            >
              <Image
                className="adviser-dialogue-art"
                src="/assets/adviser-dialog-v2/adviser-hint-panel-blank-v2-alpha.png"
                alt=""
                fill
                sizes="(max-width: 820px) 88vw, 42vw"
                draggable={false}
              />
              <div className="adviser-hint-copy">
                <AdviserTypeText text={phaseNotice} />
              </div>
            </div>
          ) : null}
          {showAdviser && phase === "output" ? (
            <div
              key={`output-${phaseFlash}`}
              className={`combat-dialogue dialogue-hint adviser-entrance ${adviserFocus ? "adviser-spotlight" : ""}`}
              role="region"
              aria-label="军师提示"
              aria-live="polite"
            >
              <Image
                className="adviser-dialogue-art"
                src="/assets/adviser-dialog-v2/adviser-hint-panel-blank-v2-alpha.png"
                alt=""
                fill
                sizes="(max-width: 820px) 88vw, 42vw"
                draggable={false}
              />
              <div className="adviser-hint-copy adviser-output-copy">
                <AdviserTypeText text={phaseNotice} />
                <div className="adviser-text-options" aria-label="选择最终产出物">
                  {Object.values(outputFormatLabel).map((option) => (
                    <button
                      aria-pressed={outputs.includes(option)}
                      className={outputs.includes(option) ? "active" : ""}
                      key={option}
                      type="button"
                      onClick={() => setOutputs((current) => current.includes(option) ? current.filter((item) => item !== option) : [...current, option])}
                    >{option}</button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          {showAdviser && phase === "clarify" ? (
            <div
              key={`clarify-${phaseFlash}`}
              className={`combat-dialogue dialogue-clarify adviser-entrance ${adviserFocus ? "adviser-spotlight" : ""}`}
              role="region"
              aria-label="军师提示"
              aria-live="polite"
            >
              <Image
                className="adviser-dialogue-art"
                src="/assets/adviser-dialog-v2/adviser-choice-panel-first-active-alpha.png"
                alt=""
                fill
                sizes="(max-width: 820px) 94vw, 54vw"
                draggable={false}
              />
              <div className="adviser-dialogue-content">
                <AdviserTypeText text={phaseNotice} />
                <div className="dialogue-actions" aria-label="选择重点分析范围">
                  {["核心岗位与高潜人才", "全体员工", "指定部门"].map((option) => (
                    <button aria-pressed={clarification === option} className={clarification === option ? "active" : ""} key={option} type="button" onClick={() => setClarification(option)}>{option}</button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          <div className={`hero-unit ${gathering ? "is-gathering-hero" : ""}`} aria-label="超级HR角色">
            <div className="character-art hero-art">
              <Image
                src={heroArtSrc}
                alt="超级HR谋士"
                width={444}
                height={444}
                priority
              />
            </div>
          </div>
          <div className="data-shot" aria-hidden="true"><span /><span /><span /><span /><span /></div>
          <div className="boss-unit" aria-label="关键人才流失危机">
            {hit ? <div className="damage-float">-{damage}</div> : null}
            <div className="character-art boss-art">
              <Image
                src={`/assets/game/wokou-combat/frame-${String(bossFrame).padStart(2, "0")}.png`}
                alt="关键人才流失危机敌人"
                width={418}
                height={471}
                priority
              />
            </div>
          </div>
          <button
            className={`battle-backpack ${backpackDragging ? "is-dragging" : ""} ${backpackSpotlight ? "adviser-spotlight-backpack" : ""}`}
            type="button"
            aria-label={`打开背包，已装填 ${materials.length} 份材料，前台 ${frontCardIds.length} 张卡牌`}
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
              addFiles(event.dataTransfer.files);
            }}
          >
            <span className="backpack-callout">拖入任务材料</span>
            <Image src="/assets/game/super-hr-backpack.png" alt="" width={1280} height={1280} priority />
            <strong>背包</strong>
            <small>材料 {materials.length}/10 · 上阵 {frontCardIds.length}/{FRONT_CARD_LIMIT}</small>
          </button>
          <section className={`card-dock phase-${phase} ${cardSpotlight ? "adviser-spotlight-cards" : ""}`} aria-label="能力卡牌">
            <div
              className="card-hand"
              ref={handRef}
            >
              {frontCards.map((card, index) => {
                const Icon = card.icon;
                const isSelected = selected.includes(card.id);
                const fanOffset = index - (frontCards.length - 1) / 2;
                const cardStyle = {
                  "--card-sheet": `url(${card.artSheet})`,
                  "--card-position": card.artPosition,
                  "--fan-angle": `${fanOffset * 2.2}deg`,
                  "--fan-drop": `${Math.abs(fanOffset) * 4.6}px`
                } as CSSProperties;
                return (
                  <button
                    className={`battle-card illustrated-card card-${card.kind} ${isSelected ? "selected" : ""}`}
                    key={card.id}
                    type="button"
                    onClick={() => toggleCard(card)}
                    aria-pressed={isSelected}
                    disabled={phase !== "strategy" || running}
                    style={cardStyle}
                  >
                    <span className="card-sheet-art" aria-hidden="true" />
                    <span className="card-kind">{kindLabel[card.kind]}</span>
                    <span className="card-art"><Icon size={30} /></span>
                    <strong>{card.name}</strong>
                    <small>{card.description}</small>
                    <span className="card-damage">解决度 +{card.damage}</span>
                  </button>
                );
              })}
            </div>
          </section>
          <div className="stage-ground" />
        </section>

      </div>

      <div
        className={`battle-ui-canvas ${
          phase === "materials" && adviserFocus
            ? "is-adviser-dimmed"
            : commandSpotlight
              ? "adviser-ui-interactive"
              : ""
        }`}
        aria-label="战斗界面状态"
      >
        <section className="battle-record-art-panel" aria-label="战斗记录">
          <Image className="battle-record-panel-image" src="/assets/battle-ui/battle-record-panel.png" alt="" width={291} height={789} priority />
          <strong className="battle-confidence-value">{Math.min(94, 62 + logs.length * 4)}%</strong>
          <p className="battle-current-topic">关键人才流失危机：识别高风险人才并分析主要流失原因</p>
          <div className="battle-log-overlay" ref={logScrollRef} aria-live="polite">
            {displayedLogs.map((log, index) => (
              <p key={`log-${index}`} className={index === displayedLogs.length - 1 ? "is-latest" : undefined}>
                <em>{index + 1}.</em> {log}
              </p>
            ))}
            {running ? <p className="battle-log-running">正在推演本轮分析，记录同步滚入…</p> : null}
          </div>
        </section>

        <section className="battle-command-art-bar" aria-label="军师指令栏">
          <Image className="battle-command-bar-image" src="/assets/battle-ui/command-bar-base.png" alt="" width={1715} height={128} priority />
          <label className="sr-only" htmlFor="battle-command">军师指令</label>
          <input
            id="battle-command"
            className="battle-command-input"
            value={command}
            placeholder={phase === "strategy" ? "补充本轮分析策略后才能发动第一轮" : undefined}
            onChange={(event) => setCommand(event.target.value)}
          />
          <div className="battle-material-count">{readyMaterials.length}份材料可用</div>
        </section>

        <button
          className="submit-order-button"
          type="button"
          aria-label={phase === "materials" ? "打开背包确认" : actionLabel}
          onClick={() => {
            if (phase === "materials") {
              setBackpackTab("materials");
              setBackpackOpen(true);
              return;
            }
            executeTurn();
          }}
          disabled={phase !== "materials" && actionDisabled}
        >
          <Image src="/assets/battle-ui/submit-order-button.png" alt="" width={560} height={182} priority />
        </button>
      </div>

      {backpackOpen ? (
        <div className="backpack-overlay" role="dialog" aria-modal="true" aria-labelledby="backpack-title">
          <section className="backpack-drawer">
            <header>
              <div><span>任务行囊</span><h2 id="backpack-title">超级HR背包</h2></div>
              <button type="button" aria-label="关闭卡牌背包" onClick={() => setBackpackOpen(false)}><X size={18} /></button>
            </header>
            <nav className="backpack-tabs" aria-label="背包分类">
              <button className={backpackTab === "materials" ? "active" : ""} type="button" onClick={() => setBackpackTab("materials")}>
                <FileText size={16} />任务材料 <span>{materials.length}</span>
              </button>
              <button className={backpackTab === "cards" ? "active" : ""} type="button" onClick={() => setBackpackTab("cards")}>
                <Archive size={16} />储备卡牌 <span>{cards.length}</span>
              </button>
            </nav>
            {backpackTab === "materials" ? (
              <div className="backpack-materials">
                <div className="backpack-material-actions">
                  <p>支持 CSV / XLSX / PDF / TXT / MD。解析成功后才会参与三回合分析。</p>
                  <button
                    className="pixel-secondary"
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading || materials.length >= 10}
                  >
                    <Upload size={15} />{uploading ? "上传中…" : "添加材料"}
                  </button>
                </div>
                {error ? (
                  <div className="battle-error" role="alert">
                    <span>{error}</span>
                    <button type="button" onClick={() => setError(null)}>知道了</button>
                  </div>
                ) : null}
                {materials.length ? (
                  <div className="backpack-material-list">
                    {materials.map((material) => (
                      <div className="backpack-material" key={material.id}>
                        <FileText size={20} />
                        <div>
                          <strong>{material.originalName}</strong>
                          <span>
                            {material.status === "ready"
                              ? "已解析"
                              : material.status === "parsing"
                                ? "解析中"
                                : material.error || "解析失败"}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`移除 ${material.originalName}`}
                          onClick={() =>
                            setMaterials((items) => items.filter((item) => item.id !== material.id))
                          }
                          disabled={running || uploading || phase !== "materials"}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <button
                    className="backpack-empty"
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                  >
                    <Upload size={24} />
                    <strong>将材料拖到战场背包</strong>
                    <span>也可以点击这里选择文件</span>
                  </button>
                )}
                {phase === "materials" ? (
                  <div className="backpack-confirm-row">
                    <span>
                      {readyMaterials.length
                        ? `${readyMaterials.length} 份材料可用，确认后进入选卡与策略补充。`
                        : uploading
                          ? "正在上传并解析材料…"
                          : "请上传并成功解析至少一份材料。"}
                    </span>
                    <button
                      className="execute-button backpack-confirm-button"
                      type="button"
                      onClick={completeMaterialLoading}
                      disabled={!readyMaterials.length || running || uploading}
                    >
                      <Send size={16} />完成装填
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="backpack-cards-panel">
                <div className="backpack-cards-toolbar">
                  <div>
                    <p>勾选要带到战斗前台的卡牌，最多 {FRONT_CARD_LIMIT} 张；可随时替换与编辑。</p>
                    <small>Skill ZIP 请在单卡「编辑能力」中导入，与手写内容二选一。</small>
                  </div>
                  <strong>
                    已上阵 {frontCardIds.length}/{FRONT_CARD_LIMIT}
                  </strong>
                </div>
                {backpackNotice ? (
                  <div className="backpack-skill-import-notice" role="status">
                    {backpackNotice}
                  </div>
                ) : null}
                <div className="backpack-card-scroll" role="list" aria-label="全部储备卡牌">
                  {cards.map((card) => {
                    const onFront = frontCardIds.includes(card.id);
                    return (
                      <article
                        key={card.id}
                        className={`backpack-card-item ${onFront ? "is-front" : ""}`}
                        role="listitem"
                      >
                        <label className="backpack-card-check">
                          <input
                            type="checkbox"
                            checked={onFront}
                            disabled={editorReadOnly || (!onFront && frontCardIds.length >= FRONT_CARD_LIMIT)}
                            onChange={() => toggleFrontCard(card.id)}
                          />
                          <span>{onFront ? "已上阵" : "上阵"}</span>
                        </label>
                        <span
                          className="backpack-card-art"
                          style={{ backgroundImage: `url(${card.artSheet})` }}
                          aria-hidden="true"
                        />
                        <strong>{card.name}</strong>
                        <small>
                          {kindLabel[card.kind]} · v{card.source.version}
                        </small>
                        <span className="backpack-card-output">
                          默认产物：{card.source.skill.defaultOutputFormat || "markdown"}
                        </span>
                        <div className="backpack-card-actions">
                          <button type="button" onClick={() => setEditingSkill(card.source)}>
                            编辑能力
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      ) : null}

      <SkillCardEditorDialog
        skill={editingSkill}
        readOnly={editorReadOnly}
        onClose={() => setEditingSkill(null)}
        onSaved={(next) => {
          setSkills((current) => current.map((item) => (item.id === next.id ? next : item)));
        }}
      />

      {rewardOpen && reportId ? (
        <RewardSettlement
          reportId={reportId}
          onOpenReport={() => setReportOpen(true)}
          onNextBattle={resetBattle}
          onReturnHome={resetBattle}
        />
      ) : null}

      {reportOpen && reportId ? (
        <ReportDialog reportId={reportId} onClose={() => setReportOpen(false)} />
      ) : null}
    </main>
  );
}
