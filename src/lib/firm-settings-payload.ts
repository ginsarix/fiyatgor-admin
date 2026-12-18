import { filterEmptyFields } from "@/lib/utils";

/**
 * The settings page shows the firm's stored API key, so an empty one means it was cleared. Other
 * empty fields are left out, which keeps their stored values.
 */
export function firmSettingsPayload(
  data: Record<string, unknown> & { diaApiKey?: string },
) {
  return { ...filterEmptyFields(data), diaApiKey: data.diaApiKey ?? "" };
}
