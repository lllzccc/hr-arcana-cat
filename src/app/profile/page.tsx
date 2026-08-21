import { ProfileClient } from "./profile-client";
import { readAiPublicConfig } from "@/lib/server/ai-config";
import { getLocalGameUser } from "@/lib/server/local-user";

export default function ProfilePage() {
  const user = getLocalGameUser();
  const config = readAiPublicConfig();

  return (
    <ProfileClient
      user={user}
      initialConfig={{
        provider: config.provider,
        model: config.model,
        baseUrl: config.baseUrl,
        apiKeyMasked: config.apiKeyMasked
      }}
    />
  );
}
