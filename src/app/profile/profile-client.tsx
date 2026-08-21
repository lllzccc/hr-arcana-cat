"use client";

import Link from "next/link";
import { ArrowLeft, Shield, Sparkles } from "lucide-react";
import type { CurrentUser } from "@/lib/auth-types";
import { PLAYER_AVATAR_ART } from "@/lib/card-art";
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
    <main className="arc-ledger">
      <div className="arc-ledger-backdrop" aria-hidden="true" />
      <div className="arc-ledger-frame">
        <header className="arc-ledger-top">
          <div>
            <span className="arc-kicker">HR Arcana · 个人营帐</span>
            <h1>出战档案</h1>
            <p>左页是身份，右页是军师契约。密钥只保存在本地，不会写入报告。</p>
          </div>
          <Link href="/" className="arc-btn arc-btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" />
            返回战场
          </Link>
        </header>

        <div className="arc-ledger-spread">
          <section className="arc-panel" aria-labelledby="profile-role-title">
            <header className="arc-panel-head">
              <div>
                <span>角色档案</span>
                <h2 id="profile-role-title">出战身份</h2>
                <p>头像取自卡牌库中的猫，点战场左上角即可回到本页。</p>
              </div>
            </header>
            <div className="game-profile-identity">
              <div className="game-profile-avatar">
                <img src={PLAYER_AVATAR_ART} alt="" />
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
      </div>
    </main>
  );
}