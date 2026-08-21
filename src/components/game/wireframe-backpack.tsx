"use client";

import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/field";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/segmented";
import type { GameMaterial, SkillCard, SkillCardKind } from "@/lib/game-types";

export type BackpackCard = {
  id: string;
  name: string;
  description: string;
  kind: SkillCardKind;
  art: string;
  source: SkillCard;
};

type Props = {
  tab: "materials" | "cards";
  onTabChange: (tab: "materials" | "cards") => void;
  onClose: () => void;
  materials: GameMaterial[];
  uploading: boolean;
  canConfirmMaterials: boolean;
  showConfirmMaterials: boolean;
  onAddFiles: () => void;
  onAddSamples: () => void;
  onRemoveMaterial: (id: string) => void;
  onConfirmMaterials: () => void;
  canRemoveMaterials: boolean;
  cards: BackpackCard[];
  frontCardIds: string[];
  cardsLocked: boolean;
  notice: string | null;
  onToggleFront: (id: string) => void;
  onEditCard: (skill: SkillCard) => void;
};

const KIND_LABEL: Record<SkillCardKind, string> = {
  ability: "能力",
  tool: "工具",
  knowledge: "知识"
};

function materialStatusLabel(material: GameMaterial) {
  if (material.status === "ready") return "已解析，可参与开局";
  if (material.status === "parsing") return "解析中…";
  return material.error || "解析失败";
}

function MaterialsPage({
  materials,
  uploading,
  canConfirmMaterials,
  showConfirmMaterials,
  onAddFiles,
  onAddSamples,
  onRemoveMaterial,
  onConfirmMaterials,
  canRemoveMaterials
}: Pick<
  Props,
  | "materials"
  | "uploading"
  | "canConfirmMaterials"
  | "showConfirmMaterials"
  | "onAddFiles"
  | "onAddSamples"
  | "onRemoveMaterial"
  | "onConfirmMaterials"
  | "canRemoveMaterials"
>) {
  const readyCount = materials.filter((item) => item.status === "ready").length;

  return (
    <>
      <header className="arc-page-head">
        <div>
          <span className="arc-kicker">Vol. I</span>
          <h2>魔法资料</h2>
        </div>
        <p className="arc-count">
          {materials.length} / 10 · 可用 {readyCount}
        </p>
      </header>
      <div className="arc-page-body">
        <p className="arc-lede">装入示例材料，或上传本地 CSV / XLSX / PDF / TXT / MD。解析成功后才能开局。</p>
        <div className="arc-actions">
          <Button disabled={uploading || materials.length >= 10} onClick={onAddSamples}>
            装入示例
          </Button>
          <Button disabled={uploading || materials.length >= 10} onClick={onAddFiles}>
            <Upload size={14} />
            {uploading ? "装入中…" : "添加材料"}
          </Button>
        </div>
        {materials.length ? (
          <ul className="arc-file-list">
            {materials.map((material) => (
              <li key={material.id} className={`arc-file is-${material.status}`}>
                <div>
                  <strong>{material.originalName}</strong>
                  <small>{materialStatusLabel(material)}</small>
                </div>
                <Button size="sm" disabled={!canRemoveMaterials} onClick={() => onRemoveMaterial(material.id)}>
                  移除
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="arc-empty">
            <strong>资料格还是空的</strong>
            <span>把文件拖到右下角资料书，或在这里添加。没有可用材料时无法进入第一轮。</span>
          </div>
        )}
        {showConfirmMaterials ? (
          <Button variant="primary" disabled={!canConfirmMaterials || uploading} onClick={onConfirmMaterials}>
            确认材料，进入第一轮
          </Button>
        ) : null}
      </div>
    </>
  );
}

function CardsPage({
  cards,
  frontCardIds,
  cardsLocked,
  notice,
  onToggleFront,
  onEditCard
}: Pick<Props, "cards" | "frontCardIds" | "cardsLocked" | "notice" | "onToggleFront" | "onEditCard">) {
  return (
    <>
      <header className="arc-page-head">
        <div>
          <span className="arc-kicker">Vol. II</span>
          <h2>卡牌库</h2>
        </div>
        <p className="arc-count">上阵 {frontCardIds.length} / 6</p>
      </header>
      <div className="arc-page-body">
        <p className="arc-lede">勾选上阵后会出现在战场底部。点「编辑能力」会保存到已有 Skill 接口。</p>
        {notice ? <p className="arc-note">{notice}</p> : null}
        <div className="arc-card-grid">
          {cards.map((card) => {
            const onFront = frontCardIds.includes(card.id);
            return (
              <Card key={card.id} className={onFront ? "is-front" : ""}>
                <img src={card.art} alt="" />
                <CardHeader>
                  <span>{KIND_LABEL[card.kind]}</span>
                  <CardTitle>{card.name}</CardTitle>
                  <CardDescription>{card.description}</CardDescription>
                </CardHeader>
                <CardFooter>
                  <Checkbox
                    label="上阵"
                    checked={onFront}
                    disabled={cardsLocked}
                    onChange={() => onToggleFront(card.id)}
                  />
                  <Button size="sm" onClick={() => onEditCard(card.source)}>
                    编辑能力
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>
    </>
  );
}

export function WireframeBackpack({
  tab,
  onTabChange,
  onClose,
  materials,
  uploading,
  canConfirmMaterials,
  showConfirmMaterials,
  onAddFiles,
  onAddSamples,
  onRemoveMaterial,
  onConfirmMaterials,
  canRemoveMaterials,
  cards,
  frontCardIds,
  cardsLocked,
  notice,
  onToggleFront,
  onEditCard
}: Props) {
  const materialsProps = {
    materials,
    uploading,
    canConfirmMaterials,
    showConfirmMaterials,
    onAddFiles,
    onAddSamples,
    onRemoveMaterial,
    onConfirmMaterials,
    canRemoveMaterials
  };
  const cardsProps = { cards, frontCardIds, cardsLocked, notice, onToggleFront, onEditCard };

  return (
    <Dialog open onClose={onClose} labelledBy="wf-book-title">
      <DialogContent className="is-spread">
        <header className="arc-head">
          <div>
            <span className="arc-kicker">HR Arcana · Grimoire</span>
            <h2 id="wf-book-title" className="arc-title">
              行囊秘典
            </h2>
            <p className="arc-lede">左页装材料，右页检视卡牌。两卷同时摊开，不必来回切页。</p>
          </div>
          <Button variant="secondary" aria-label="关闭行囊" onClick={onClose}>
            <X size={16} />
            合上
          </Button>
        </header>

        <div className="arc-volume-bar">
          <Segmented
            label="秘典分卷"
            value={tab}
            onValueChange={onTabChange}
            options={[
              { value: "materials", label: "魔法资料", count: materials.length },
              { value: "cards", label: "卡牌库", count: cards.length }
            ]}
          />
        </div>

        <div className="arc-spread">
          <section
            className={`arc-page arc-page-left ${tab === "materials" ? "" : "is-dim"}`}
            onClick={() => onTabChange("materials")}
          >
            <MaterialsPage {...materialsProps} />
          </section>
          <div className="arc-spine" aria-hidden="true" />
          <section
            className={`arc-page arc-page-right ${tab === "cards" ? "" : "is-dim"}`}
            onClick={() => onTabChange("cards")}
          >
            <CardsPage {...cardsProps} />
          </section>
        </div>

        <div className="arc-mobile-page">
          {tab === "materials" ? <MaterialsPage {...materialsProps} /> : <CardsPage {...cardsProps} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}