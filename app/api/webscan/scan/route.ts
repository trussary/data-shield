import { NextRequest, NextResponse } from "next/server";
import type { PresetId } from "@/features/webscan/types/scanner";
import { getPresetReport } from "@/features/webscan/lib/pdpd-rules-2026";
import { scanWebsiteUrl } from "@/features/webscan/lib/url-scanner";

const VALID_PRESETS: ReadonlySet<string> = new Set(["ecommerce", "dental", "edtech"]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const presetParam = searchParams.get("preset");
  const urlParam = searchParams.get("url");
  const deepScanParam = searchParams.get("deepScan");
  const deepScan = deepScanParam === null ? true : deepScanParam !== "false";

  if (presetParam && VALID_PRESETS.has(presetParam)) {
    return NextResponse.json(getPresetReport(presetParam as PresetId), { status: 200 });
  }

  if (urlParam && urlParam.trim().length > 0) {
    const report = await scanWebsiteUrl(urlParam, { deepScan });
    return NextResponse.json(report, { status: 200 });
  }

  return NextResponse.json(getPresetReport("ecommerce"), { status: 200 });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      url?: string;
      presetId?: string;
      deepScan?: boolean;
    };

    if (body.presetId && VALID_PRESETS.has(body.presetId)) {
      return NextResponse.json(getPresetReport(body.presetId as PresetId), { status: 200 });
    }

    if (typeof body.url === "string" && body.url.trim().length > 0) {
      const deepScan = typeof body.deepScan === "boolean" ? body.deepScan : true;
      const report = await scanWebsiteUrl(body.url, { deepScan });
      return NextResponse.json(report, { status: 200 });
    }

    return NextResponse.json(
      { error: "Vui lòng nhập URL website hợp lệ để quét tuân thủ." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu yêu cầu không hợp lệ." },
      { status: 400 }
    );
  }
}
