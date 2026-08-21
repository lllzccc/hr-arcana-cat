import { NextResponse } from "next/server";
import { GameRunNotFoundError, getGameRun } from "@/lib/server/game-runs";
import { LocalGameAdminError, requireLocalGameAdmin } from "@/lib/server/local-user";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    requireLocalGameAdmin();
    const { id } = await context.params;
    const run = getGameRun(id);
    return NextResponse.json({ run });
  } catch (error) {
    if (error instanceof LocalGameAdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof GameRunNotFoundError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
