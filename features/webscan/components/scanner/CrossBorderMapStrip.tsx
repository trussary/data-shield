import React from "react";
import { ArrowRight, Globe2, ShieldAlert, CheckCircle2 } from "lucide-react";
import type { TrackerHop } from "@/features/webscan/types/scanner";
import { Badge } from "@/features/webscan/components/ui/Badge";

interface CrossBorderMapStripProps {
  domain: string;
  trackers: TrackerHop[];
}

export function CrossBorderMapStrip({ domain, trackers }: CrossBorderMapStripProps) {
  const crossBorderCount = trackers.filter((t) => t.firedBeforeOptIn && t.requiresTia).length;

  return (
    <div className="rounded-lg border border-hairline bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe2 className="h-4 w-4 text-obsidian" aria-hidden="true" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-obsidian">
            Luồng Dữ Liệu Xuyên Biên Giới &amp; Tracker Bên Thứ Ba
          </h2>
        </div>
        {crossBorderCount > 0 ? (
          <Badge variant="crimson">
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            {crossBorderCount} kết nối nước ngoài trước opt-in · Cần hồ sơ TIA
          </Badge>
        ) : (
          <Badge variant="emerald">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Không phát hiện tracker xuyên biên giới tự kích hoạt
          </Badge>
        )}
      </div>

      {trackers.length === 0 ? (
        <div className="mt-3 rounded-md border border-hairline bg-canvas px-3.5 py-2.5 text-xs text-obsidian-muted">
          Không ghi nhận kịch bản Meta, Google, TikTok hoặc OpenAI gửi dữ liệu ra nước ngoài tại lần tải đầu tiên của{" "}
          <span className="font-mono font-medium text-obsidian">{domain}</span>.
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2.5 lg:flex-row lg:items-center">
          {/* Origin Node: VN User */}
          <div className="flex shrink-0 items-center gap-2.5 rounded-md border border-obsidian bg-obsidian px-3 py-2 text-white">
            <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
              VN
            </span>
            <div className="leading-tight">
              <div className="text-xs font-semibold">Người dùng Việt Nam</div>
              <div className="font-mono text-[10px] text-white/75">{domain}</div>
            </div>
          </div>

          <ArrowRight
            className="hidden h-4 w-4 shrink-0 text-crimson lg:block"
            aria-hidden="true"
          />

          {/* Destination Hops */}
          <div className="grid flex-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {trackers.map((hop) => (
              <div
                key={hop.id}
                className="flex flex-col justify-between rounded-md border border-hairline bg-canvas px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-obsidian">
                    {hop.vendor}
                  </span>
                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      hop.requiresTia
                        ? "border-crimson/25 bg-crimson-soft text-crimson"
                        : "border-emerald/25 bg-emerald-soft text-emerald"
                    }`}
                  >
                    {hop.countryCode} · {hop.requiresTia ? "Pre-OptIn" : "Nội địa"}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-obsidian-muted">
                  <span className="truncate font-mono">{hop.endpoint}</span>
                  <span className="shrink-0 text-[10px] text-obsidian-subtle">
                    {hop.region}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
