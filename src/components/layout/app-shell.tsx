"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Brain,
  Blocks,
  FileText,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Shield,
  User,
  Users
} from "lucide-react";
import type { CurrentUser } from "@/lib/auth-types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type AppShellProps = {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  user: CurrentUser;
  children: React.ReactNode;
};

const navItems = [
  { label: "工作台", href: "/", icon: Brain },
  { label: "能力中心", href: "/capabilities", icon: Blocks },
  { label: "看板", href: "/dashboard", icon: LayoutDashboard },
  { label: "人员", href: "/", icon: Users },
  { label: "报告", href: "/", icon: FileText },
  { label: "洞察", href: "/", icon: BarChart3 },
  { label: "日志", href: "/logs", icon: ListChecks },
  { label: "个人页", href: "/profile", icon: User, adminOnly: false }
];

function roleLabel(role: CurrentUser["role"]) {
  return role === "admin" ? "管理员" : "普通用户";
}

export function AppShell({ title, subtitle, action, user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="HR HACKATHON home">
          <span className="brand-mark">HR</span>
          <span>
            <span className="brand-title">HR HACKATHON</span>
            <br />
            <span className="brand-subtitle">本地 AI 工作台</span>
          </span>
        </Link>
        <nav className="nav-section" aria-label="主导航">
          {navItems.filter((item) => !item.adminOnly || user.role === "admin").map((item) => {
            const Icon = item.icon;
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`nav-item ${active ? "active" : ""}`}
              >
                <Icon size={16} aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-avatar" aria-hidden="true">
              {user.role === "admin" ? <Shield size={15} /> : <Users size={15} />}
            </div>
            <div className="user-meta">
              <strong>{user.name}</strong>
              <span className="mono">{user.email}</span>
            </div>
          </div>
          <div className="cluster sidebar-actions">
            <Badge tone={user.role === "admin" ? "info" : "neutral"}>
              {roleLabel(user.role)}
            </Badge>
            <Button variant="ghost" type="button" onClick={logout}>
              <LogOut size={15} aria-hidden="true" />
              退出
            </Button>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div>
            <h1>{title}</h1>
            {subtitle ? <div className="topbar-meta">{subtitle}</div> : null}
          </div>
          {action}
        </header>
        {children}
      </main>
    </div>
  );
}
