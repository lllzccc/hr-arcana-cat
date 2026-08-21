import { redirect } from "next/navigation";

/** Settings now live inside the game profile page. */
export default function SettingsPage() {
  redirect("/profile#ai-settings");
}
