import JSZip from "jszip";
import type { SkillOutputFormat } from "@/lib/game-types";
import { GameSkillValidationError, type ImportedGameSkillInput } from "@/lib/server/game-skills";

const MAX_ZIP_BYTES = 10 * 1024 * 1024;
const MAX_SKILL_BYTES = 1024 * 1024;

function frontmatterValue(markdown: string, key: string) {
  const match = markdown.match(/^---\s*[\r\n]+([\s\S]*?)[\r\n]+---/);
  if (!match) return null;
  const line = match[1]
    .split(/\r?\n/)
    .find((item) => item.trim().toLowerCase().startsWith(`${key}:`));
  return line ? line.slice(line.indexOf(":") + 1).trim().replace(/^['"]|['"]$/g, "") : null;
}

function inferFormat(markdown: string): SkillOutputFormat {
  const value = `${frontmatterValue(markdown, "output-format") || ""} ${markdown}`.toLowerCase();
  if (/\b(xlsx|spreadsheet|excel|csv)\b|表格/.test(value)) return "spreadsheet";
  if (/\bpdf\b/.test(value)) return "pdf";
  if (/\bhtml\b/.test(value)) return "html";
  return "markdown";
}

export type ParsedSkillZip = {
  inputs: ImportedGameSkillInput[];
  totalSkillFiles: number;
};

export async function parseSkillZip(
  file: File,
  options?: { maxSkills?: number; takeFirstOnly?: boolean }
): Promise<ParsedSkillZip> {
  if (!file.name.toLowerCase().endsWith(".zip")) {
    throw new GameSkillValidationError("目前只支持导入 ZIP 格式的 Skill 包。");
  }
  if (file.size > MAX_ZIP_BYTES) {
    throw new GameSkillValidationError("Skill ZIP 不能超过 10MB。");
  }

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entries = Object.values(zip.files).filter((entry) => !entry.dir);
  if (entries.length > 200) {
    throw new GameSkillValidationError("ZIP 文件数量过多，请精简后重试。");
  }

  let skillEntries = entries.filter((entry) => /(^|\/)skill\.md$/i.test(entry.name));
  if (!skillEntries.length) {
    throw new GameSkillValidationError("ZIP 中没有找到 SKILL.md。");
  }

  const totalSkillFiles = skillEntries.length;
  const maxSkills = options?.maxSkills ?? 20;
  if (!options?.takeFirstOnly && skillEntries.length > maxSkills) {
    throw new GameSkillValidationError(`一次最多导入 ${maxSkills} 个 Skill。`);
  }
  if (options?.takeFirstOnly) {
    skillEntries = skillEntries.slice(0, 1);
  }

  const inputs: ImportedGameSkillInput[] = [];
  for (const entry of skillEntries) {
    const markdown = await entry.async("string");
    if (!markdown.trim() || new TextEncoder().encode(markdown).length > MAX_SKILL_BYTES) {
      throw new GameSkillValidationError(`${entry.name} 为空或超过 1MB。`);
    }
    const folder = entry.name.includes("/")
      ? entry.name.slice(0, entry.name.lastIndexOf("/") + 1)
      : "";
    const heading = markdown.match(/^#\s+(.+)$/m)?.[1]?.trim();
    const name =
      frontmatterValue(markdown, "name") ||
      heading ||
      folder.replace(/\/$/, "").split("/").pop() ||
      "导入 Skill";
    const description =
      frontmatterValue(markdown, "description") || `从 ${entry.name} 导入的专业能力`;
    inputs.push({
      name,
      description,
      instructions: markdown,
      fileName: file.name,
      skillPath: entry.name,
      bundledFiles: entries
        .filter((item) => item.name.startsWith(folder))
        .map((item) => item.name)
        .slice(0, 100),
      defaultOutputFormat: inferFormat(markdown)
    });
  }

  return { inputs, totalSkillFiles };
}
