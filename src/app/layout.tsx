import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./wireframe.css";

export const metadata: Metadata = {
  title: "HR HACKATHON · Wireframe",
  description: "游戏骨骼线框版：无外部 UI 素材，便于打磨流程后再换皮"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className={`${GeistSans.variable} ${GeistMono.variable}`}>
        {children}
      </body>
    </html>
  );
}
