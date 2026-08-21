"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import type { GameReport } from "@/lib/game-types";

export type ReportDialogProps = {
  reportId: string;
  onClose: () => void;
  initialReport?: GameReport | null;
};

type Block =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "code"; text: string };

function splitCells(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string) {
  return /^\s*\|?[\s:-]+\|[\s|:-]+\|?\s*$/.test(line);
}

function parseMarkdownBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.startsWith("```")) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index]?.startsWith("```")) {
        codeLines.push(lines[index] ?? "");
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ type: "code", text: codeLines.join("\n") });
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading?.[1] && heading[2]) {
      const level = Math.min(3, heading[1].length) as 1 | 2 | 3;
      blocks.push({
        type: "heading",
        level,
        text: heading[2].trim()
      });
      index += 1;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items: string[] = [];
      while (index < lines.length) {
        const itemLine = lines[index] ?? "";
        const match = ordered
          ? itemLine.match(/^\s*\d+\.\s+(.+)$/)
          : itemLine.match(/^\s*[-*]\s+(.+)$/);
        if (!match) break;
        items.push(match[1].trim());
        index += 1;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    if (line.includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1] ?? "")) {
      const headers = splitCells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && (lines[index] ?? "").includes("|")) {
        rows.push(splitCells(lines[index] ?? ""));
        index += 1;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    const paragraph: string[] = [line.trim()];
    index += 1;
    while (index < lines.length) {
      const next = lines[index] ?? "";
      if (
        !next.trim() ||
        next.startsWith("#") ||
        next.startsWith("```") ||
        /^\s*[-*]\s+/.test(next) ||
        /^\s*\d+\.\s+/.test(next) ||
        next.includes("|")
      ) {
        break;
      }
      paragraph.push(next.trim());
      index += 1;
    }
    blocks.push({ type: "paragraph", text: paragraph.join(" ") });
  }

  return blocks;
}

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    return <span key={index}>{part}</span>;
  });
}

function MarkdownView({ markdown }: { markdown: string }) {
  const blocks = parseMarkdownBlocks(markdown);
  return (
    <div className="report-markdown">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          if (block.level === 1) return <h3 key={index}>{renderInline(block.text)}</h3>;
          if (block.level === 2) return <h4 key={index}>{renderInline(block.text)}</h4>;
          return <h5 key={index}>{renderInline(block.text)}</h5>;
        }
        if (block.type === "list") {
          const ListTag = block.ordered ? "ol" : "ul";
          return (
            <ListTag key={index}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{renderInline(item)}</li>
              ))}
            </ListTag>
          );
        }
        if (block.type === "table") {
          return (
            <div className="report-table-wrap" key={index}>
              <table>
                <thead>
                  <tr>
                    {block.headers.map((header, headerIndex) => (
                      <th key={headerIndex}>{renderInline(header)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex}>{renderInline(cell)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.type === "code") {
          return (
            <pre key={index}>
              <code>{block.text}</code>
            </pre>
          );
        }
        return <p key={index}>{renderInline(block.text)}</p>;
      })}
    </div>
  );
}

function ReportDialogBody({
  reportId,
  titleId,
  onClose,
  onRetry,
  initialReport
}: {
  reportId: string;
  titleId: string;
  onClose: () => void;
  onRetry: () => void;
  initialReport?: GameReport | null;
}) {
  const [report, setReport] = useState<GameReport | null>(initialReport ?? null);
  const [loading, setLoading] = useState(!initialReport);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialReport) {
      setReport(initialReport);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;

    void fetch(`/api/game/reports/${reportId}`)
      .then(async (response) => {
        const payload = (await response.json().catch(() => ({}))) as {
          report?: GameReport;
          message?: string;
        };
        if (cancelled) return;
        if (!response.ok || !payload.report) {
          setError(payload.message || "无法加载分析报告。");
          setReport(null);
          return;
        }
        setReport(payload.report);
      })
      .catch(() => {
        if (cancelled) return;
        setError("无法加载分析报告，请检查网络后重试。");
        setReport(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reportId, initialReport]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="report-dialog-overlay" role="presentation">
      <div className="report-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="report-dialog-header">
          <div>
            <span>分析报告</span>
            <h2 id={titleId}>{report?.title || "HR AI 分析报告"}</h2>
          </div>
          <button type="button" className="report-dialog-close" onClick={onClose} aria-label="关闭报告">
            关闭
          </button>
        </header>
        <div className="report-dialog-body">
          {loading ? (
            <div className="report-skeleton" aria-busy="true" aria-live="polite">
              <div /><div /><div /><div />
            </div>
          ) : null}
          {error ? (
            <div className="report-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={onRetry}>
                重新加载
              </button>
            </div>
          ) : null}
          {!loading && !error && report ? <MarkdownView markdown={report.markdown} /> : null}
        </div>
      </div>
    </div>
  );
}

export function ReportDialog({ reportId, onClose, initialReport }: ReportDialogProps) {
  const titleId = useId();
  const [reloadToken, setReloadToken] = useState(0);

  return (
    <ReportDialogBody
      key={`${reportId}:${reloadToken}`}
      reportId={reportId}
      titleId={titleId}
      initialReport={initialReport}
      onClose={onClose}
      onRetry={() => setReloadToken((value) => value + 1)}
    />
  );
}
