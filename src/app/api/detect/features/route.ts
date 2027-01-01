import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDetectionServiceUrl } from "@/lib/detectionServiceUrl";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);

    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized. Please log in to analyze a video." },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const serviceUrl = getDetectionServiceUrl();
    const isHfSpace = new URL(serviceUrl).hostname.endsWith(".hf.space");
    const targetUrl = new URL(
      isHfSpace ? "/gradio_api/predict/features" : "/predict/features",
      serviceUrl
    );

    const res = await fetch(targetUrl, {
      method: "POST",
      body: formData,
      headers: {
        Origin: targetUrl.origin,
        Referer: `${targetUrl.origin}/`,
      },
      signal: AbortSignal.timeout(300_000),
    });

    const text = await res.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!res.ok) {
      return NextResponse.json(
        {
          message:
            (data?.detail as string) ||
            (data?.message as string) ||
            `Detection service failed with status ${res.status}`,
        },
        { status: res.status }
      );
    }

    if (!data) {
      return NextResponse.json(
        { message: "Detection service returned an invalid response." },
        { status: 502 }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not reach detection service";

    return NextResponse.json(
      {
        message:
          message.includes("fetch") ||
          message.includes("ECONNREFUSED") ||
          message.includes("Failed to parse URL")
            ? "Could not reach the detection service. Run npm run detection-service in a separate terminal."
            : message,
      },
      { status: 503 }
    );
  }
}
