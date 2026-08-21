"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Shield, Sparkles } from "lucide-react";
import type { CurrentUser } from "@/lib/auth-types";
import { AiConfigForm, type AiConfigFormValues } from "@/components/settings/ai-config-form";

type ProfileClientProps = {
  user: CurrentUser;
  initialConfig: AiConfigFormValues;
};

function roleLabel(role: CurrentUser["role"]) {
  return role === "admin" ? "本地管理员" : "演示用户";
}

export function ProfileClient({ user, initialConfig }: ProfileClientProps) {
  return (
    <main className="game-profile-shell">
      <div className="game-profile-backdrop" aria-hidden="true" />
      <div className="game-profile-frame">
        <header className="game-profile-topbar">
          <div>
            <span className="game-profile-eyebrow">超级 HR · 个人营帐</span>
            <h1>个人页</h1>
            <p>配置军师所用的 AI 模型。不含其他工作台入口。</p>
          </div>
          <Link href="/" className="game-profile-back">
            <ArrowLeft size={16} aria-hidden="true" />
            返回战场
          </Link>
        </header>

        <section className="game-profile-panel" aria-labelledby="profile-role-title">
          <header className="game-profile-panel-header">
            <div>
              <span>角色档案</span>
              <h2 id="profile-role-title">出战身份</h2>
              <p>从战场左上角头像进入本页。</p>
            </div>
          </header>
          <div className="game-profile-identity">
            <div className="game-profile-avatar">
              <Image
                src="/assets/game/super-hr-protagonist.png"
                alt=""
                width={96}
                height={128}
                priority
              />
            </div>
            <div>
              <p className="game-profile-kicker">超级 HR</p>
              <h3>{user.name}</h3>
              <p className="game-profile-meta">{user.email}</p>
              <div className="game-profile-tags">
                <span>
                  <Shield size={12} aria-hidden="true" />
                  {roleLabel(user.role)}
                </span>
                <span>
                  <Sparkles size={12} aria-hidden="true" />
                  本地单用户模式
                </span>
              </div>
            </div>
          </div>
        </section>

        <AiConfigForm initialConfig={initialConfig} />
      </div>
    </main>
  );
}
