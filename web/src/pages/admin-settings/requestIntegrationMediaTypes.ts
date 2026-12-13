import type { RequestIntegration } from "@/api/types";

const SERVICE_MEDIA_TYPES: Record<string, string[]> = {
  radarr: ["movie"],
  sonarr: ["series"],
};

/** Capabilities that take one media type whatever their config says. */
const CAPABILITY_MEDIA_TYPES: Record<string, string[]> = {
  lidarr: ["music"],
};

export function supportedMediaTypesForConfig(
  pluginConfig: Record<string, unknown>,
  source?: RequestIntegration | null,
  capabilityID?: string,
): string[] {
  const byCapability = CAPABILITY_MEDIA_TYPES[(capabilityID ?? "").trim().toLowerCase()];
  if (byCapability) return [...byCapability];
  const serviceKind =
    typeof pluginConfig.service_kind === "string"
      ? pluginConfig.service_kind.trim().toLowerCase()
      : "";
  const derived = SERVICE_MEDIA_TYPES[serviceKind];
  if (derived) return [...derived];
  return [...(source?.supported_media_types ?? [])];
}
