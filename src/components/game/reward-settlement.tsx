"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";

type Hotspot = {
  id: string;
  label: string;
  left: string;
  top: string;
  width: string;
  height: string;
  action?: "primary" | "secondary" | "report" | "merged";
};

const hotspots: Hotspot[] = [
  { id: "analysis-report", label: "查看分析报告", left: "19.62%", top: "59.92%", width: "19.23%", height: "17.76%", action: "report" },
  { id: "risk-roster", label: "查看风险名单", left: "39.55%", top: "59.92%", width: "20.00%", height: "17.76%", action: "merged" },
  { id: "action-plan", label: "查看行动方案", left: "59.87%", top: "59.92%", width: "20.45%", height: "17.76%", action: "merged" },
  { id: "next-battle", label: "进入下一战", left: "37.05%", top: "80.85%", width: "24.49%", height: "9.23%", action: "primary" },
  { id: "return-main-city", label: "返回主城", left: "63.78%", top: "83.33%", width: "9.62%", height: "5.46%", action: "secondary" }
];

export type RewardSettlementProps = {
  reportId: string;
  onOpenReport: () => void;
  onNextBattle: () => void;
  onReturnHome: () => void;
};

function hotspotStyle(hotspot: Hotspot): CSSProperties {
  return {
    left: hotspot.left,
    top: hotspot.top,
    width: hotspot.width,
    height: hotspot.height
  };
}

export function RewardSettlement({
  reportId,
  onOpenReport,
  onNextBattle,
  onReturnHome
}: RewardSettlementProps) {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="reward-settlement-overlay" role="dialog" aria-modal="true" aria-labelledby="settlement-title">
      <h2 id="settlement-title" className="sr-only">大胜奖励结算</h2>
      <div className="reward-settlement-scene">
        <Image
          className="reward-settlement-screen"
          src="/assets/reward-settlement-final/static/reward-screen-locked.png"
          alt=""
          width={1560}
          height={1008}
          priority
        />
        {hotspots.map((hotspot) => {
          const isPrimary = hotspot.action === "primary";
          const isSecondary = hotspot.action === "secondary";
          return (
            <button
              key={hotspot.id}
              type="button"
              className={[
                "settlement-hotspot",
                isPrimary || isSecondary ? "settlement-action-hotspot" : "settlement-card-hotspot",
                isPrimary ? "settlement-primary-hotspot" : "",
                isSecondary ? "settlement-secondary-hotspot" : ""
              ]
                .filter(Boolean)
                .join(" ")}
              style={hotspotStyle(hotspot)}
              aria-label={hotspot.label}
              onClick={() => {
                if (hotspot.action === "report") {
                  if (!reportId) {
                    setNotice("报告尚未生成，请返回重试对局。");
                    return;
                  }
                  setNotice(null);
                  onOpenReport();
                  return;
                }
                if (hotspot.action === "merged") {
                  setNotice("首版已合并在分析报告中");
                  return;
                }
                if (hotspot.action === "primary") {
                  onNextBattle();
                  return;
                }
                onReturnHome();
              }}
            />
          );
        })}
        {notice ? (
          <p className="settlement-notice" role="status">
            {notice}
          </p>
        ) : null}
      </div>
    </div>
  );
}
