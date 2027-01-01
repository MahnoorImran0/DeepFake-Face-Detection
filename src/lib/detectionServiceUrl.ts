const DEFAULT_DETECTION_SERVICE_URL = "http://127.0.0.1:8000";

function stripKnownEndpoint(pathname: string) {
  return pathname.replace(/\/predict(?:\/(?:upload|features))?\/?$/, "") || "/";
}

export function getDetectionServiceUrl() {
  const raw = process.env.DETECTION_SERVICE_URL || DEFAULT_DETECTION_SERVICE_URL;
  const trimmed = raw.trim();

  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split("/").filter(Boolean);

    if (
      url.hostname === "huggingface.co" &&
      parts[0] === "spaces" &&
      parts[1] &&
      parts[2]
    ) {
      return `https://${parts[1].toLowerCase()}-${parts[2].toLowerCase()}.hf.space`;
    }

    url.search = "";
    url.hash = "";
    url.pathname = stripKnownEndpoint(url.pathname).replace(/\/$/, "");

    return url.toString().replace(/\/$/, "");
  } catch {
    return trimmed.replace(/\/$/, "");
  }
}
