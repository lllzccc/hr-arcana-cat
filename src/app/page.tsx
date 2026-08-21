import { WireframeBattleWorkspace } from "@/components/game/wireframe-battle-workspace";
import type { CurrentUser } from "@/lib/auth-types";
import { ensureGameSkillSeeds, listGameSkills } from "@/lib/server/game-skills";

const demoPlayer: CurrentUser = {
  id: "super-hr-player",
  email: "player@super-hr.local",
  name: "超级HR",
  role: "admin",
  lastLoginAt: null
};

export default function Home() {
  ensureGameSkillSeeds();
  const skills = listGameSkills();
  return <WireframeBattleWorkspace user={demoPlayer} initialSkills={skills} />;
}
