import { NextRequest, NextResponse } from "next/server";
import {
  buildChecklistForScenario,
  createSeedTicketsForScenario,
  SCENARIOS,
} from "@/features/dsar/lib/scenarios";
import {
  addWorkingDaysVN,
  addWorkingHoursVN,
  computeVerificationHash,
} from "@/features/dsar/lib/sla";
import {
  getRequestTypeMeta,
  type DsarTicket,
  type IdentityVerificationMethod,
  type RequestTypeId,
  type ScenarioId,
} from "@/features/dsar/lib/types";

// Keep in-memory store local to module (no non-HTTP exports in route.ts)
const globalStore = globalThis as unknown as {
  __dsarTicketsByScenario?: Record<ScenarioId, DsarTicket[]>;
  __dsarCounter?: number;
};

function getStore(): Record<ScenarioId, DsarTicket[]> {
  if (!globalStore.__dsarTicketsByScenario) {
    const now = Date.now();
    globalStore.__dsarTicketsByScenario = {
      dental: createSeedTicketsForScenario("dental", now),
      fintech: createSeedTicketsForScenario("fintech", now),
      edtech: createSeedTicketsForScenario("edtech", now),
    };
  }
  return globalStore.__dsarTicketsByScenario;
}

function nextTicketNumber(): number {
  if (!globalStore.__dsarCounter) {
    globalStore.__dsarCounter = 410;
  }
  globalStore.__dsarCounter += 1;
  return globalStore.__dsarCounter;
}

function isValidScenario(value: unknown): value is ScenarioId {
  return value === "dental" || value === "fintech" || value === "edtech";
}

function isValidRequestType(value: unknown): value is RequestTypeId {
  return (
    value === "withdraw_marketing" ||
    value === "delete_data" ||
    value === "export_copy" ||
    value === "rectify_data"
  );
}

function isValidVerification(
  value: unknown
): value is IdentityVerificationMethod {
  return (
    value === "zalo_otp" ||
    value === "zalo_otp_cccd" ||
    value === "guardian_vneid"
  );
}

export async function GET(request: NextRequest) {
  const scenarioParam = request.nextUrl.searchParams.get("scenario");
  const store = getStore();

  if (scenarioParam && isValidScenario(scenarioParam)) {
    return NextResponse.json({
      scenario: scenarioParam,
      tickets: store[scenarioParam],
      serverTime: new Date().toISOString(),
    });
  }

  return NextResponse.json({
    ticketsByScenario: store,
    serverTime: new Date().toISOString(),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      scenarioId?: unknown;
      requestType?: unknown;
      customerName?: unknown;
      zaloPhone?: unknown;
      note?: unknown;
      id?: unknown;
      code?: unknown;
      verificationMethod?: unknown;
      guardianName?: unknown;
    };

    const scenarioId: ScenarioId = isValidScenario(body.scenarioId)
      ? body.scenarioId
      : "dental";
    const requestType: RequestTypeId = isValidRequestType(body.requestType)
      ? body.requestType
      : "withdraw_marketing";

    const zaloPhone =
      typeof body.zaloPhone === "string" ? body.zaloPhone.trim() : "";
    if (!zaloPhone) {
      return NextResponse.json(
        { error: "Vui lòng nhập số điện thoại Zalo." },
        { status: 400 }
      );
    }

    const scenario = SCENARIOS[scenarioId];
    const reqMeta = getRequestTypeMeta(requestType);
    const customerName =
      typeof body.customerName === "string" &&
      body.customerName.trim().length > 0
        ? body.customerName.trim()
        : scenario.defaultDemoName;
    const note =
      typeof body.note === "string" && body.note.trim().length > 0
        ? body.note.trim()
        : scenario.defaultNotesByType[requestType];

    const nowMs = Date.now();
    const { deadlineMs, skippedWeekendHours } = addWorkingHoursVN(nowMs, 48);
    const { deadlineMs: fulfillmentMs } = addWorkingDaysVN(
      nowMs,
      reqMeta.fulfillmentWorkingDays
    );
    const createdAt = new Date(nowMs).toISOString();
    const deadlineAt = new Date(deadlineMs).toISOString();
    const fulfillmentDeadlineAt = new Date(fulfillmentMs).toISOString();

    const seq = nextTicketNumber();
    const vnDate = new Date(nowMs + 7 * 3600 * 1000);
    const yy = String(vnDate.getUTCFullYear()).slice(-2);
    const mm = String(vnDate.getUTCMonth() + 1).padStart(2, "0");

    const code =
      typeof body.code === "string" && body.code.trim().length > 0
        ? body.code.trim()
        : `DSAR-${yy}${mm}-${seq}`;
    const id =
      typeof body.id === "string" && body.id.trim().length > 0
        ? body.id.trim()
        : `${scenarioId}-${nowMs}-${seq}`;

    const verificationMethod: IdentityVerificationMethod = isValidVerification(
      body.verificationMethod
    )
      ? body.verificationMethod
      : scenarioId === "edtech"
      ? "guardian_vneid"
      : "zalo_otp";

    const guardianName =
      typeof body.guardianName === "string" &&
      body.guardianName.trim().length > 0
        ? body.guardianName.trim()
        : undefined;

    const ticket: DsarTicket = {
      id,
      code,
      scenarioId,
      requestType,
      customerName,
      zaloPhone,
      note,
      status: "open",
      createdAt,
      deadlineAt,
      fulfillmentDeadlineAt,
      fulfillmentWorkingDays: reqMeta.fulfillmentWorkingDays,
      verificationMethod,
      guardianName,
      skippedWeekendHours,
      clockAnchorMs: nowMs,
      initialRemainingSeconds: 48 * 3600,
      autoReceiptSeconds: 3,
      autoStoppedMarketing: reqMeta.autoStopsMarketing,
      sensitiveTag:
        requestType === "delete_data" || scenarioId === "edtech"
          ? scenario.sensitiveDefaultTag
          : undefined,
      checklist: buildChecklistForScenario(
        scenarioId,
        reqMeta.autoStopsMarketing,
        false,
        createdAt
      ),
      isLiveArrival: true,
    };

    const store = getStore();
    store[scenarioId] = [
      ticket,
      ...store[scenarioId].filter((t) => t.id !== ticket.id),
    ];

    return NextResponse.json(
      { ticket, serverTime: createdAt },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu yêu cầu không hợp lệ." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?:
        | "toggle_checklist"
        | "complete_ticket"
        | "extend_sla"
        | "reset_scenario";
      scenarioId?: unknown;
      ticketId?: unknown;
      checklistItemId?: unknown;
      checked?: unknown;
      brandName?: unknown;
      legalRetentionNote?: unknown;
      extensionReason?: unknown;
    };

    const scenarioId: ScenarioId = isValidScenario(body.scenarioId)
      ? body.scenarioId
      : "dental";
    const store = getStore();

    if (body.action === "reset_scenario") {
      store[scenarioId] = createSeedTicketsForScenario(scenarioId, Date.now());
      return NextResponse.json({ tickets: store[scenarioId] });
    }

    const ticketId = typeof body.ticketId === "string" ? body.ticketId : "";
    const list = store[scenarioId];
    const index = list.findIndex((t) => t.id === ticketId);

    if (index === -1) {
      return NextResponse.json(
        { error: "Không tìm thấy yêu cầu DSAR." },
        { status: 404 }
      );
    }

    const current = list[index];
    const nowIso = new Date().toISOString();

    if (
      body.action === "toggle_checklist" &&
      typeof body.checklistItemId === "string"
    ) {
      const updatedChecklist = current.checklist.map((item) =>
        item.id === body.checklistItemId
          ? {
              ...item,
              checked:
                typeof body.checked === "boolean"
                  ? body.checked
                  : !item.checked,
              completedAt:
                typeof body.checked === "boolean"
                  ? body.checked
                    ? nowIso
                    : undefined
                  : !item.checked
                  ? nowIso
                  : undefined,
            }
          : item
      );

      const updated: DsarTicket = {
        ...current,
        status:
          current.status === "completed"
            ? "completed"
            : updatedChecklist.some((c) => c.checked)
            ? "in_progress"
            : "open",
        checklist: updatedChecklist,
      };

      list[index] = updated;
      return NextResponse.json({ ticket: updated });
    }

    if (body.action === "extend_sla") {
      const reason =
        typeof body.extensionReason === "string" &&
        body.extensionReason.trim().length > 0
          ? body.extensionReason.trim()
          : "Khối lượng dữ liệu lớn cần đối soát đa chi nhánh theo NĐ 356/2025/NĐ-CP.";
      const addedWorkingDays = current.fulfillmentWorkingDays;
      const baseFulfillmentMs = Date.parse(current.fulfillmentDeadlineAt);
      const { deadlineMs: extendedMs } = addWorkingDaysVN(
        baseFulfillmentMs,
        addedWorkingDays
      );
      const newFulfillmentDeadlineAt = new Date(extendedMs).toISOString();

      const updated: DsarTicket = {
        ...current,
        fulfillmentDeadlineAt: newFulfillmentDeadlineAt,
        extension: {
          extendedAt: nowIso,
          addedWorkingDays,
          reason,
          previousFulfillmentDeadlineAt: current.fulfillmentDeadlineAt,
          newFulfillmentDeadlineAt,
          zaloNotifiedAt: nowIso,
        },
      };

      list[index] = updated;
      return NextResponse.json({ ticket: updated });
    }

    if (body.action === "complete_ticket") {
      const scenario = SCENARIOS[scenarioId];
      const brandName =
        typeof body.brandName === "string" && body.brandName.trim().length > 0
          ? body.brandName.trim()
          : scenario.defaultBrand.brandName;

      const completedChecklist = current.checklist.map((item) => ({
        ...item,
        checked: true,
        completedAt: item.completedAt ?? nowIso,
      }));

      const legalRetentionNote =
        typeof body.legalRetentionNote === "string" &&
        body.legalRetentionNote.trim().length > 0
          ? body.legalRetentionNote.trim()
          : undefined;

      const certificate = {
        certificateCode: `BBX-${current.code}`,
        signedAt: nowIso,
        signedByDpo: scenario.dpoName,
        dpoQualification: scenario.dpoQualification,
        brandName,
        legalBasis: "Nghị định 356/2025/NĐ-CP & Luật 91/2025/QH15",
        verificationHash: computeVerificationHash(
          `${current.code}|${nowIso}|${brandName}|${current.zaloPhone}`
        ),
        systemsPurged: completedChecklist.map((c) => c.systemName),
        zaloDeliveredAt: nowIso,
        a05ArchiveStatus: "archived" as const,
        legalRetentionNote,
      };

      const updated: DsarTicket = {
        ...current,
        status: "completed",
        isLiveArrival: false,
        checklist: completedChecklist,
        certificate,
      };

      list[index] = updated;
      return NextResponse.json({ ticket: updated });
    }

    return NextResponse.json(
      { error: "Hành động không hợp lệ." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Không thể cập nhật yêu cầu DSAR." },
      { status: 400 }
    );
  }
}
