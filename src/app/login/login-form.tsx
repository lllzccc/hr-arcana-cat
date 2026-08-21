"use client";

import { FormEvent, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldShell, Input } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";

export function LoginForm() {
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(payload.message || "登录失败，请检查账号和密码。");
      }

      window.location.href = "/";
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "登录失败，请检查账号和密码。"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel
      title="登录 HR HACKATHON"
      description="本地演示账号，支持管理员和普通用户两种角色。"
    >
      <form className="stack" onSubmit={submit}>
        <FieldShell label="邮箱">
          <Input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            autoComplete="email"
            required
          />
        </FieldShell>
        <FieldShell label="密码" help="管理员：admin123；普通用户：user123">
          <Input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete="current-password"
            required
          />
        </FieldShell>
        {error ? (
          <div className="evidence-item login-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="cluster">
          <Button variant="primary" type="submit" loading={loading}>
            进入工作台
            <ArrowRight size={16} aria-hidden="true" />
          </Button>
          <button
            className="text-link"
            type="button"
            onClick={() => {
              setEmail("user@example.com");
              setPassword("user123");
              setError(null);
            }}
          >
            使用普通用户
          </button>
        </div>
      </form>
    </Panel>
  );
}
