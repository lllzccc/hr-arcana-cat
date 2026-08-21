import { NextResponse } from "next/server";
import { listGameSkills } from "@/lib/server/game-skills";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ skills: listGameSkills() });
}
