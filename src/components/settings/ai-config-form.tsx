"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldShell, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";

export type AiConfigFormValues = {
  provider: string;
  model: string;
  baseUrl: string;
  apiKeyMasked?: string;
};

type AiConfigFormProps = {
  initialConfig: AiConfigFormValues;
};

/**
 * Local-demo AI config form. Uses `/api/game/config/ai*` so it works without
 * cookie login (server-owned demo-admin boundary).
 */
export function AiConfigForm({ initialConfig }: AiConfigFormProps) {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [provider, setProvider] = useState(initialConfig.provider);
  const [model, setModel] = useState(initialConfig.model);
  const [baseUrl, setBaseUrl] = useState(initialConfig.baseUrl);
  const [apiKey, setApiKey] = useState("");
  const [apiKeyMasked, setApiKeyMasked] = useState(initialConfig.apiKeyMasked ?? "");
  const [error, setError] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState<string | null>(null);

  async function saveSettings() {
    if (saving) return;
    setSaving(true);
    setSaved(false);
    setError(null);
    setTestMessage(null);
    try {
      const response = await fetch("/api/game/config/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, model, baseUrl, apiKey })
      });
      const payload = (await response.json().catch(() => ({}))) as {
        config?: { apiKeyMasked?: string };
        message?: string;
      };

      if (!response.ok) {
        setError(payload.message || "无法保存 AI 设置。");
        return;
      }

      setApiKey("");
      setApiKeyMasked(payload.config?.apiKeyMasked ?? "");
      setSaved(true);
    } catch {
      setError("无法保存 AI 设置，请检查网络后重试。");
    } finally {
      setSaving(false);
    }
  }

  async function testConnection() {
    if (testing || saving) return;
    setTesting(true);
    setError(null);
    setTestMessage(null);
    try {
      const response = await fetch("/api/game/config/ai/test", { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };

      if (!response.ok || !payload.ok) {
        setError(payload.message || "连接测试失败，请检查配置后重试。");
        return;
      }

      setTestMessage(payload.message || "连接成功。");
    } catch {
      setError("无法连接模型服务，请检查网络后重试。");
    } finally {
      setTesting(false);
    }
  }

  return (
    <section className="arc-panel" id="ai-settings" aria-labelledby="ai-settings-title">
      <header className="arc-panel-head">
        <div>
          <span>军师契约</span>
          <h2 id="ai-settings-title">AI 模型设置</h2>
          <p>演示前配置一次即可。密钥只保存在本地私密文件，不会写入数据库或报告。</p>
        </div>
        {saved ? <span className="game-profile-badge">已保存</span> : null}
      </header>

      <div className="game-profile-fields">
        <FieldShell label="服务商">
          <Segmented
            label="服务商"
            value={provider}
            onValueChange={setProvider}
            options={[
              { value: "openai-compatible", label: "OpenAI 兼容" },
              { value: "azure-openai", label: "Azure" },
              { value: "local", label: "本地" }
            ]}
          />
        </FieldShell>
        <FieldShell label="模型">
          <Input value={model} onChange={(event) => setModel(event.target.value)} />
        </FieldShell>
        <FieldShell label="Base URL">
          <Input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} />
        </FieldShell>
        <FieldShell
          label="API Key"
          help={
            apiKeyMasked
              ? `当前已保存：${apiKeyMasked}。留空保存将继续使用该密钥。`
              : "尚未保存密钥。留空保存将使用 AI_API_KEY 环境变量（如已配置），否则为空。不要把真实密钥提交到代码里。"
          }
        >
          <Input
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            type="password"
            placeholder="sk-..."
            autoComplete="off"
          />
        </FieldShell>

        {error ? (
          <div className="game-profile-alert" role="alert">
            {error}
          </div>
        ) : null}

        <div className="game-profile-actions">
          <Button variant="primary" onClick={saveSettings} loading={saving} disabled={testing}>
            {saving ? "保存中…" : "保存设置"}
          </Button>
          <Button variant="secondary" onClick={testConnection} loading={testing} disabled={saving}>
            {testing ? "测试中…" : "测试连接"}
          </Button>
          {saved ? (
            <span className="game-profile-status">
              <CheckCircle2 size={15} aria-hidden="true" />
              配置已可用于三回合分析。
            </span>
          ) : null}
          {testMessage ? (
            <span className="game-profile-status">
              <CheckCircle2 size={15} aria-hidden="true" />
              {testMessage}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
