import { redirect } from "next/navigation";
import { CapabilityCenter } from "@/components/hr/capability-center";
import { capabilityResources } from "@/lib/capability-types";
import { getCurrentUser } from "@/lib/server/auth";
import { listCapabilities } from "@/lib/server/capabilities";

export default async function CapabilitiesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <CapabilityCenter user={user} initialCapabilities={listCapabilities()} resources={capabilityResources} />;
}
