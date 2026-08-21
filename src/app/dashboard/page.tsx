import { redirect } from "next/navigation";
import { DashboardPage } from "@/components/hr/dashboard-page";
import { getCurrentUser } from "@/lib/server/auth";

export default async function DashboardRoute() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return <DashboardPage user={user} />;
}
