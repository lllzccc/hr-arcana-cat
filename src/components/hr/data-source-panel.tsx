"use client";

import { Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";

type DataSourcePanelProps = {
  selectedFile: File | null;
  onFileChange: (file: File | null) => void;
};

export function DataSourcePanel({ selectedFile, onFileChange }: DataSourcePanelProps) {
  return (
    <Panel
      title="数据来源"
      description="上传本地 HR 数据，或使用内置的安全样例数据。"
    >
      <div className="stack">
        <div className="dropzone">
          <div className="cluster">
            <Upload size={18} aria-hidden="true" />
            <strong>本地 HR 文件</strong>
          </div>
          <input
            type="file"
            accept=".csv,.xlsx,.xls,.pdf,.doc,.docx,.txt"
            aria-label="上传 HR 文件"
            onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
          />
          <span className="help-text">
            支持 CSV、Excel、PDF、Word 和文本文件，适合演示工作流。
          </span>
        </div>

        {selectedFile ? (
          <div className="evidence-item">
            <div className="cluster">
              <Badge tone="info">Selected</Badge>
              <span className="mono">{selectedFile.name}</span>
            </div>
            <p className="help-text">
              {(selectedFile.size / 1024).toFixed(1)} KB。正式运行时会保存到本地 uploads 目录。
            </p>
          </div>
        ) : (
          <div className="evidence-item">
            <div className="cluster">
              <Badge>样例数据</Badge>
              <span>employees.csv, candidates.csv, jobs.csv</span>
            </div>
            <p className="help-text">
              评委想先看流程时，可以直接使用这组样例数据。
            </p>
          </div>
        )}

        <Button variant="secondary" type="button">
          查看数据字段
        </Button>
      </div>
    </Panel>
  );
}
