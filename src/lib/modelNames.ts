const MODEL_DISPLAY_NAMES: Record<string, string> = {
  "v1.0": "Core",
  "v2.0": "Plus",
  "v3.0": "Vision",
  "v4.0": "Ultra",
};

export function getModelDisplayName(version: string): string {
  return MODEL_DISPLAY_NAMES[version] ?? version;
}
