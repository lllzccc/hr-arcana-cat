"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Upload } from "lucide-react";
import type { SkillCard, SkillCardKind, SkillOutputFormat } from "@/lib/game-types";

export type SkillCardEditorDialogProps = {
  skill: SkillCard | null;
  readOnly: boolean;
  onClose: () => void;
  onSaved: (skill: SkillCard) => void;
};

function linesToList(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function listToLines(items: string[]) {
  return items.join("\n");
}

type EditorFormProps = {
  skill: SkillCard;
  readOnly: boolean;
  onClose: () => void;
  onSaved: (skill: SkillCard) => void;
};

type SourceMode = "manual" | "import";

function SkillCardEditorForm({ skill, readOnly, onClose, onSaved }: EditorFormProps) {
  const titleId = useId();
  const zipRef = useRef<HTMLInputElement>(null);
  const [sourceMode, setSourceMode] = useState<SourceMode>(
    skill.skill.importedFrom ? "import" : "manual"
  );
  const [name, setName] = useState(skill.name);
  const [description, setDescription] = useState(skill.description);
  const [kind, setKind] = useState<SkillCardKind>(skill.visual.kind);
  const [role, setRole] = useState(skill.skill.role);
  const [prompt, setPrompt] = useState(skill.skill.prompt);
  const [materialRequirements, setMaterialRequirements] = useState(
    listToLines(skill.skill.materialRequirements)
  );
  const [steps, setSteps] = useState(listToLines(skill.skill.steps));
  const [outputRequirements, setOutputRequirements] = useState(
    listToLines(skill.skill.outputRequirements)
  );
  const [guardrails, setGuardrails] = useState(listToLines(skill.skill.guardrails));
  const [defaultOutputFormat, setDefaultOutputFormat] = useState<SkillOutputFormat>(
    skill.skill.defaultOutputFormat || "markdown"
  );
  const [importedFrom, setImportedFrom] = useState(skill.skill.importedFrom);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving && !importing) {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving, importing, onClose]);

  function applySkillToForm(next: SkillCard) {
    setName(next.name);
    setDescription(next.description);
    setKind(next.visual.kind);
    setRole(next.skill.role);
    setPrompt(next.skill.prompt);
    setMaterialRequirements(listToLines(next.skill.materialRequirements));
    setSteps(listToLines(next.skill.steps));
    setOutputRequirements(listToLines(next.skill.outputRequirements));
    setGuardrails(listToLines(next.skill.guardrails));
    setDefaultOutputFormat(next.skill.defaultOutputFormat || "markdown");
    setImportedFrom(next.skill.importedFrom);
  }

  async function handleSave() {
    if (readOnly || saving || importing || sourceMode !== "manual") return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/game/skills/${skill.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          visual: {
            ...skill.visual,
            kind
          },
          skill: {
            role,
            prompt,
            materialRequirements: linesToList(materialRequirements),
            steps: linesToList(steps),
            outputRequirements: linesToList(outputRequirements),
            guardrails: linesToList(guardrails),
            defaultOutputFormat,
            importedFrom: undefined
          }
        })
      });
      const payload = (await response.json().catch(() => ({}))) as {
        skill?: SkillCard;
        message?: string;
      };
      if (!response.ok || !payload.skill) {
        setError(payload.message || "保存失败，请检查字段后重试。");
        return;
      }
      onSaved(payload.skill);
      onClose();
    } catch {
      setError("无法保存技能卡，请检查网络后重试。");
    } finally {
      setSaving(false);
    }
  }

  async function handleImportZip(file: File | null) {
    if (!file || readOnly || importing || saving || sourceMode !== "import") return;
    setImporting(true);
    setError(null);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(`/api/game/skills/${skill.id}/import`, {
        method: "POST",
        body: formData
      });
      const payload = (await response.json().catch(() => ({}))) as {
        skill?: SkillCard;
        notice?: string;
        message?: string;
      };
      if (!response.ok || !payload.skill) {
        setError(payload.message || "Skill ZIP 导入失败，请检查包内是否包含 SKILL.md。");
        return;
      }
      applySkillToForm(payload.skill);
      setNotice(payload.notice || "已导入并覆盖本卡 Skill。");
      onSaved(payload.skill);
    } catch {
      setError("无法导入 Skill ZIP，请检查网络后重试。");
    } finally {
      setImporting(false);
      if (zipRef.current) zipRef.current.value = "";
    }
  }

  return (
    <div className="skill-editor-overlay" role="presentation">
      <div
        className="skill-editor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="skill-editor-header">
          <div>
            <span>Skill 能力编辑</span>
            <h2 id={titleId}>{readOnly ? `查看：${skill.name}` : `编辑：${skill.name}`}</h2>
          </div>
          <button
            type="button"
            className="skill-editor-close"
            aria-label="关闭编辑器"
            onClick={onClose}
            disabled={saving || importing}
          >
            关闭
          </button>
        </header>

        <div className="skill-editor-body">
          <div className="skill-editor-mode-switch" role="tablist" aria-label="Skill 来源">
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === "manual"}
              className={sourceMode === "manual" ? "active" : ""}
              disabled={readOnly || saving || importing}
              onClick={() => {
                setSourceMode("manual");
                setError(null);
                setNotice(null);
              }}
            >
              手写 Skill
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === "import"}
              className={sourceMode === "import" ? "active" : ""}
              disabled={readOnly || saving || importing}
              onClick={() => {
                setSourceMode("import");
                setError(null);
                setNotice(null);
              }}
            >
              导入 Skill ZIP
            </button>
          </div>
          <p className="skill-editor-mode-hint">
            {sourceMode === "manual"
              ? "手写模式下直接编辑本卡能力内容并保存；不会使用 ZIP 包。"
              : "导入模式会用 ZIP 内的 SKILL.md 覆盖本卡能力；与手写二选一。"}
          </p>

          {sourceMode === "import" ? (
            <div className="skill-editor-import-panel">
              <input
                ref={zipRef}
                hidden
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                onChange={(event) => handleImportZip(event.target.files?.[0] || null)}
              />
              {importedFrom ? (
                <div className="skill-editor-import-source">
                  <strong>当前已连接导入 Skill</strong>
                  <span>
                    {importedFrom.fileName} · {importedFrom.skillPath}
                  </span>
                  <small>
                    调用这张卡牌时会自动带入 SKILL.md；已识别 {importedFrom.bundledFiles.length}{" "}
                    个包内文件。
                  </small>
                </div>
              ) : (
                <div className="skill-editor-import-empty">
                  <strong>尚未导入 Skill 包</strong>
                  <span>选择包含 SKILL.md 的 ZIP，将覆盖本卡的 Prompt 与执行约定。</span>
                </div>
              )}
              <button
                type="button"
                className="skill-editor-import-button"
                onClick={() => zipRef.current?.click()}
                disabled={readOnly || importing || saving}
              >
                <Upload size={15} />
                {importing ? "导入中…" : importedFrom ? "重新导入 ZIP" : "选择 Skill ZIP"}
              </button>
              {notice ? (
                <p className="skill-editor-notice" role="status">
                  {notice}
                </p>
              ) : null}
            </div>
          ) : (
            <>
              <label className="skill-editor-field">
                <span>名称</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={readOnly || saving}
                />
              </label>
              <label className="skill-editor-field">
                <span>描述</span>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  disabled={readOnly || saving}
                  rows={2}
                />
              </label>
              <label className="skill-editor-field">
                <span>类型</span>
                <select
                  value={kind}
                  onChange={(event) => setKind(event.target.value as SkillCardKind)}
                  disabled={readOnly || saving}
                >
                  <option value="ability">能力卡</option>
                  <option value="tool">工具卡</option>
                  <option value="knowledge">知识卡</option>
                </select>
              </label>
              <label className="skill-editor-field">
                <span>角色</span>
                <input
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  disabled={readOnly || saving}
                />
              </label>
              <label className="skill-editor-field">
                <span>Prompt</span>
                <textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  disabled={readOnly || saving}
                  rows={5}
                />
              </label>
              <label className="skill-editor-field">
                <span>材料要求（每行一项）</span>
                <textarea
                  value={materialRequirements}
                  onChange={(event) => setMaterialRequirements(event.target.value)}
                  disabled={readOnly || saving}
                  rows={3}
                />
              </label>
              <label className="skill-editor-field">
                <span>步骤（每行一项）</span>
                <textarea
                  value={steps}
                  onChange={(event) => setSteps(event.target.value)}
                  disabled={readOnly || saving}
                  rows={3}
                />
              </label>
              <label className="skill-editor-field">
                <span>输出要求（每行一项）</span>
                <textarea
                  value={outputRequirements}
                  onChange={(event) => setOutputRequirements(event.target.value)}
                  disabled={readOnly || saving}
                  rows={3}
                />
              </label>
              <label className="skill-editor-field skill-editor-output-contract">
                <span>默认产物格式</span>
                <select
                  value={defaultOutputFormat}
                  onChange={(event) =>
                    setDefaultOutputFormat(event.target.value as SkillOutputFormat)
                  }
                  disabled={readOnly || saving}
                >
                  <option value="markdown">Markdown 报告（.md）</option>
                  <option value="html">网页报告（.html）</option>
                  <option value="pdf">正式报告（.pdf）</option>
                  <option value="spreadsheet">数据表格（.xlsx）</option>
                </select>
                <small>对局产出阶段会把该格式作为默认交付契约，并在结算时用于核对。</small>
              </label>
              <label className="skill-editor-field">
                <span>护栏（每行一项）</span>
                <textarea
                  value={guardrails}
                  onChange={(event) => setGuardrails(event.target.value)}
                  disabled={readOnly || saving}
                  rows={3}
                />
              </label>
            </>
          )}
        </div>

        <footer className="skill-editor-footer">
          {error ? (
            <p className="skill-editor-error" role="alert">
              {error}
            </p>
          ) : (
            <p className="skill-editor-meta">
              版本 v{skill.version}
              {readOnly ? " · 对局进行中仅可查看" : ""}
              {sourceMode === "import" ? " · 导入后立即生效" : ""}
            </p>
          )}
          <div className="skill-editor-actions">
            <button
              type="button"
              className="skill-editor-secondary"
              onClick={onClose}
              disabled={saving || importing}
            >
              {readOnly || sourceMode === "import" ? "关闭" : "取消"}
            </button>
            {sourceMode === "manual" ? (
              <button
                type="button"
                className="skill-editor-primary"
                onClick={handleSave}
                disabled={readOnly || saving || importing}
              >
                {saving ? "保存中…" : "保存能力"}
              </button>
            ) : null}
          </div>
        </footer>
      </div>
    </div>
  );
}

export function SkillCardEditorDialog({
  skill,
  readOnly,
  onClose,
  onSaved
}: SkillCardEditorDialogProps) {
  if (!skill) return null;
  return (
    <SkillCardEditorForm
      key={`${skill.id}:${skill.version}:${skill.skill.importedFrom?.importedAt || "manual"}`}
      skill={skill}
      readOnly={readOnly}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
