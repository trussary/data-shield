"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  buildChecklistForScenario,
  createSeedConnectors,
  createSeedConsents,
  createSeedDataMap,
  createSeedTicketsForScenario,
  SCENARIOS,
} from "./scenarios";
import {
  addWorkingDaysVN,
  addWorkingHoursVN,
  computeVerificationHash,
} from "./sla";
import {
  getRequestTypeMeta,
  type BrandConfig,
  type ConsentRecord,
  type DataMapSource,
  type DsarTicket,
  type IdentityVerificationMethod,
  type RequestTypeId,
  type ScenarioId,
  type VnConnector,
} from "./types";

const STORAGE_KEY = "dsar_48h_desk_state_v2";
const BROADCAST_CHANNEL_NAME = "dsar_48h_desk_sync_v2";

interface PersistedState {
  scenarioId: ScenarioId;
  brandsByScenario: Record<ScenarioId, BrandConfig>;
  ticketsByScenario: Record<ScenarioId, DsarTicket[]>;
  connectorsByScenario: Record<ScenarioId, VnConnector[]>;
  consentsByScenario: Record<ScenarioId, ConsentRecord[]>;
  dataMapByScenario: Record<ScenarioId, DataMapSource[]>;
  dpoPlanActive: "none" | "saas" | "dpo_outsourced";
  updatedAt: number;
}

interface SyncMessage {
  type: "STATE_SYNC";
  senderId: string;
  payload: PersistedState;
}

interface SubmitDsarInput {
  requestType: RequestTypeId;
  customerName: string;
  zaloPhone: string;
  note: string;
  verificationMethod?: IdentityVerificationMethod;
  guardianName?: string;
}

interface DsarContextValue {
  scenarioId: ScenarioId;
  brand: BrandConfig;
  tickets: DsarTicket[];
  connectors: VnConnector[];
  consents: ConsentRecord[];
  dataMap: DataMapSource[];
  allTicketsByScenario: Record<ScenarioId, DsarTicket[]>;
  nowMs: number;
  selectedTicketId: string | null;
  lastSubmittedTicketId: string | null;
  dpoPlanActive: "none" | "saas" | "dpo_outsourced";
  syncStatus: "live" | "syncing";
  setScenarioId: (id: ScenarioId) => void;
  updateBrand: (next: BrandConfig) => void;
  setSelectedTicketId: (id: string | null) => void;
  setLastSubmittedTicketId: (id: string | null) => void;
  submitCustomerRequest: (input: SubmitDsarInput) => Promise<DsarTicket>;
  toggleChecklistItem: (ticketId: string, itemId: string) => void;
  selectAllChecklistItems: (ticketId: string) => void;
  extendTicketSla: (ticketId: string, reason: string) => Promise<DsarTicket | null>;
  completeAndSignTicket: (
    ticketId: string,
    legalRetentionNote?: string
  ) => Promise<DsarTicket | null>;
  toggleConnector: (connectorId: string) => void;
  pingConnector: (connectorId: string) => number;
  recordNewConsent: (input: {
    customerName: string;
    zaloPhone: string;
    channel: ConsentRecord["channel"];
    purposes: string[];
  }) => ConsentRecord;
  toggleDataMapSource: (sourceId: string) => void;
  resetCurrentScenario: () => void;
  activatePlan: (plan: "saas" | "dpo_outsourced") => void;
}

const DsarContext = createContext<DsarContextValue | null>(null);

function createInitialBrands(): Record<ScenarioId, BrandConfig> {
  return {
    dental: { ...SCENARIOS.dental.defaultBrand },
    fintech: { ...SCENARIOS.fintech.defaultBrand },
    edtech: { ...SCENARIOS.edtech.defaultBrand },
  };
}

function createInitialTickets(
  anchorMs: number
): Record<ScenarioId, DsarTicket[]> {
  return {
    dental: createSeedTicketsForScenario("dental", anchorMs),
    fintech: createSeedTicketsForScenario("fintech", anchorMs),
    edtech: createSeedTicketsForScenario("edtech", anchorMs),
  };
}

function createInitialConnectors(): Record<ScenarioId, VnConnector[]> {
  return {
    dental: createSeedConnectors("dental"),
    fintech: createSeedConnectors("fintech"),
    edtech: createSeedConnectors("edtech"),
  };
}

function createInitialConsents(
  anchorMs: number
): Record<ScenarioId, ConsentRecord[]> {
  return {
    dental: createSeedConsents("dental", anchorMs),
    fintech: createSeedConsents("fintech", anchorMs),
    edtech: createSeedConsents("edtech", anchorMs),
  };
}

function createInitialDataMap(): Record<ScenarioId, DataMapSource[]> {
  return {
    dental: createSeedDataMap("dental"),
    fintech: createSeedDataMap("fintech"),
    edtech: createSeedDataMap("edtech"),
  };
}

function normalizeDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

// Fixed deterministic SSR anchor to prevent hydration mismatch before client mount
const SSR_ANCHOR_MS = Date.parse("2026-12-13T05:55:00.000Z");

export function DsarProvider({ children }: { children: React.ReactNode }) {
  const senderIdRef = useRef<string>(
    `tab-${Math.random().toString(36).slice(2, 10)}`
  );
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [scenarioId, setScenarioIdState] = useState<ScenarioId>("dental");
  const [brandsByScenario, setBrandsByScenario] = useState<
    Record<ScenarioId, BrandConfig>
  >(() => createInitialBrands());
  const [ticketsByScenario, setTicketsByScenario] = useState<
    Record<ScenarioId, DsarTicket[]>
  >(() => createInitialTickets(SSR_ANCHOR_MS));
  const [connectorsByScenario, setConnectorsByScenario] = useState<
    Record<ScenarioId, VnConnector[]>
  >(() => createInitialConnectors());
  const [consentsByScenario, setConsentsByScenario] = useState<
    Record<ScenarioId, ConsentRecord[]>
  >(() => createInitialConsents(SSR_ANCHOR_MS));
  const [dataMapByScenario, setDataMapByScenario] = useState<
    Record<ScenarioId, DataMapSource[]>
  >(() => createInitialDataMap());
  const [dpoPlanActive, setDpoPlanActive] = useState<
    "none" | "saas" | "dpo_outsourced"
  >("dpo_outsourced");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [lastSubmittedTicketId, setLastSubmittedTicketId] = useState<
    string | null
  >(null);
  const [nowMs, setNowMs] = useState<number>(SSR_ANCHOR_MS);
  const [syncStatus, setSyncStatus] = useState<"live" | "syncing">("live");

  const persistAndBroadcast = useCallback((next: PersistedState) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in private browsing
    }
    try {
      channelRef.current?.postMessage({
        type: "STATE_SYNC",
        senderId: senderIdRef.current,
        payload: next,
      } satisfies SyncMessage);
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, []);

  const applyPersistedState = useCallback((parsed: PersistedState) => {
    setScenarioIdState(parsed.scenarioId ?? "dental");
    if (parsed.brandsByScenario) setBrandsByScenario(parsed.brandsByScenario);
    if (parsed.ticketsByScenario) setTicketsByScenario(parsed.ticketsByScenario);
    if (parsed.connectorsByScenario) {
      setConnectorsByScenario(parsed.connectorsByScenario);
    }
    if (parsed.consentsByScenario) {
      setConsentsByScenario(parsed.consentsByScenario);
    }
    if (parsed.dataMapByScenario) {
      setDataMapByScenario(parsed.dataMapByScenario);
    }
    if (parsed.dpoPlanActive) setDpoPlanActive(parsed.dpoPlanActive);
  }, []);

  // Hydrate from localStorage & re-anchor timers on client mount
  useEffect(() => {
    const clientNow = Date.now();
    setNowMs(clientNow);

    let loadedFromStorage = false;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (
          parsed &&
          parsed.ticketsByScenario &&
          parsed.brandsByScenario &&
          parsed.connectorsByScenario &&
          parsed.consentsByScenario &&
          parsed.dataMapByScenario
        ) {
          applyPersistedState(parsed);
          loadedFromStorage = true;
        }
      }
    } catch {
      // Fallback to fresh seeds
    }

    if (!loadedFromStorage) {
      const freshTickets = createInitialTickets(clientNow);
      const freshConsents = createInitialConsents(clientNow);
      const freshConnectors = createInitialConnectors();
      const freshDataMap = createInitialDataMap();
      const freshBrands = createInitialBrands();

      setTicketsByScenario(freshTickets);
      setConsentsByScenario(freshConsents);
      setConnectorsByScenario(freshConnectors);
      setDataMapByScenario(freshDataMap);
      setBrandsByScenario(freshBrands);

      const initialPersisted: PersistedState = {
        scenarioId: "dental",
        brandsByScenario: freshBrands,
        ticketsByScenario: freshTickets,
        connectorsByScenario: freshConnectors,
        consentsByScenario: freshConsents,
        dataMapByScenario: freshDataMap,
        dpoPlanActive: "dpo_outsourced",
        updatedAt: clientNow,
      };
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(initialPersisted)
        );
      } catch {
        // Ignore
      }
    }

    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        const msg = event.data;
        if (
          msg &&
          msg.type === "STATE_SYNC" &&
          msg.senderId !== senderIdRef.current &&
          msg.payload
        ) {
          applyPersistedState(msg.payload);
        }
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as PersistedState;
        if (parsed && parsed.ticketsByScenario && parsed.brandsByScenario) {
          applyPersistedState(parsed);
        }
      } catch {
        // Ignore malformed storage data
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", handleStorage);
      channel?.close();
      channelRef.current = null;
    };
  }, [applyPersistedState]);

  const commitState = useCallback(
    (overrides: Partial<PersistedState>) => {
      const nextScenario = overrides.scenarioId ?? scenarioId;
      const nextBrands = overrides.brandsByScenario ?? brandsByScenario;
      const nextTickets = overrides.ticketsByScenario ?? ticketsByScenario;
      const nextConnectors =
        overrides.connectorsByScenario ?? connectorsByScenario;
      const nextConsents = overrides.consentsByScenario ?? consentsByScenario;
      const nextDataMap = overrides.dataMapByScenario ?? dataMapByScenario;
      const nextPlan = overrides.dpoPlanActive ?? dpoPlanActive;

      setScenarioIdState(nextScenario);
      setBrandsByScenario(nextBrands);
      setTicketsByScenario(nextTickets);
      setConnectorsByScenario(nextConnectors);
      setConsentsByScenario(nextConsents);
      setDataMapByScenario(nextDataMap);
      setDpoPlanActive(nextPlan);

      persistAndBroadcast({
        scenarioId: nextScenario,
        brandsByScenario: nextBrands,
        ticketsByScenario: nextTickets,
        connectorsByScenario: nextConnectors,
        consentsByScenario: nextConsents,
        dataMapByScenario: nextDataMap,
        dpoPlanActive: nextPlan,
        updatedAt: Date.now(),
      });
    },
    [
      scenarioId,
      brandsByScenario,
      ticketsByScenario,
      connectorsByScenario,
      consentsByScenario,
      dataMapByScenario,
      dpoPlanActive,
      persistAndBroadcast,
    ]
  );

  const setScenarioId = useCallback(
    (id: ScenarioId) => {
      setSelectedTicketId(null);
      setLastSubmittedTicketId(null);
      commitState({ scenarioId: id });
    },
    [commitState]
  );

  const updateBrand = useCallback(
    (next: BrandConfig) => {
      const updatedBrands = {
        ...brandsByScenario,
        [scenarioId]: {
          brandName:
            next.brandName.trim() || SCENARIOS[scenarioId].defaultBrand.brandName,
          subdomain:
            next.subdomain.trim() || SCENARIOS[scenarioId].defaultBrand.subdomain,
        },
      };
      commitState({ brandsByScenario: updatedBrands });
    },
    [brandsByScenario, scenarioId, commitState]
  );

  const submitCustomerRequest = useCallback(
    async (input: SubmitDsarInput): Promise<DsarTicket> => {
      setSyncStatus("syncing");
      const now = Date.now();
      const scenario = SCENARIOS[scenarioId];
      const reqMeta = getRequestTypeMeta(input.requestType);
      const { deadlineMs, skippedWeekendHours } = addWorkingHoursVN(now, 48);
      const { deadlineMs: fulfillmentMs } = addWorkingDaysVN(
        now,
        reqMeta.fulfillmentWorkingDays
      );
      const createdAt = new Date(now).toISOString();
      const deadlineAt = new Date(deadlineMs).toISOString();
      const fulfillmentDeadlineAt = new Date(fulfillmentMs).toISOString();

      const vnDate = new Date(now + 7 * 3600 * 1000);
      const yy = String(vnDate.getUTCFullYear()).slice(-2);
      const mm = String(vnDate.getUTCMonth() + 1).padStart(2, "0");
      const suffix = String(Math.floor(400 + Math.random() * 580));
      const code = `DSAR-${yy}${mm}-${suffix}`;
      const id = `${scenarioId}-${now}-${suffix}`;

      const verificationMethod: IdentityVerificationMethod =
        input.verificationMethod ??
        (scenarioId === "edtech"
          ? "guardian_vneid"
          : input.requestType === "delete_data" ||
            input.requestType === "export_copy"
          ? "zalo_otp_cccd"
          : "zalo_otp");

      const optimisticTicket: DsarTicket = {
        id,
        code,
        scenarioId,
        requestType: input.requestType,
        customerName: input.customerName.trim() || scenario.defaultDemoName,
        zaloPhone: input.zaloPhone.trim(),
        note: input.note.trim() || scenario.defaultNotesByType[input.requestType],
        status: "open",
        createdAt,
        deadlineAt,
        fulfillmentDeadlineAt,
        fulfillmentWorkingDays: reqMeta.fulfillmentWorkingDays,
        verificationMethod,
        guardianName: input.guardianName?.trim() || undefined,
        skippedWeekendHours,
        clockAnchorMs: now,
        initialRemainingSeconds: 48 * 3600,
        autoReceiptSeconds: 3,
        autoStoppedMarketing: reqMeta.autoStopsMarketing,
        sensitiveTag:
          input.requestType === "delete_data" || scenarioId === "edtech"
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

      const nextTicketsMap: Record<ScenarioId, DsarTicket[]> = {
        ...ticketsByScenario,
        [scenarioId]: [optimisticTicket, ...ticketsByScenario[scenarioId]],
      };

      // Live Consent Ledger & Connector Sync!
      // When customer withdraws marketing or requests deletion, automatically update Consent Ledger & increment connected opt-out counters
      let nextConsentsMap = consentsByScenario;
      let nextConnectorsMap = connectorsByScenario;

      if (reqMeta.autoStopsMarketing) {
        const phoneDigits = normalizeDigits(optimisticTicket.zaloPhone);
        const existingConsents = consentsByScenario[scenarioId];
        let matched = false;
        const updatedConsents = existingConsents.map((c) => {
          if (normalizeDigits(c.zaloPhone) === phoneDigits) {
            matched = true;
            return {
              ...c,
              status: "revoked" as const,
              revokedAt: createdAt,
              linkedTicketCode: optimisticTicket.code,
            };
          }
          return c;
        });

        if (!matched) {
          updatedConsents.unshift({
            id: `cs-live-${now}`,
            receiptCode: `CR-${yy}${mm}-${suffix}`,
            customerName: optimisticTicket.customerName,
            zaloPhone: optimisticTicket.zaloPhone,
            channel: "Zalo Mini App",
            purposes: ["Quảng cáo ZNS", "Telesales chăm sóc"],
            status: "revoked",
            grantedAt: new Date(now - 30 * 86400_000).toISOString(),
            revokedAt: createdAt,
            linkedTicketCode: optimisticTicket.code,
            proofHash: computeVerificationHash(
              `CR-${optimisticTicket.code}|${phoneDigits}`
            ),
          });
        }

        nextConsentsMap = {
          ...consentsByScenario,
          [scenarioId]: updatedConsents,
        };

        nextConnectorsMap = {
          ...connectorsByScenario,
          [scenarioId]: connectorsByScenario[scenarioId].map((conn) =>
            conn.connected && conn.autoOptOut
              ? { ...conn, syncedCount: conn.syncedCount + 1 }
              : conn
          ),
        };
      }

      setLastSubmittedTicketId(optimisticTicket.id);
      commitState({
        ticketsByScenario: nextTicketsMap,
        consentsByScenario: nextConsentsMap,
        connectorsByScenario: nextConnectorsMap,
      });

      try {
        await fetch("/api/dsar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: optimisticTicket.id,
            code: optimisticTicket.code,
            scenarioId,
            requestType: optimisticTicket.requestType,
            customerName: optimisticTicket.customerName,
            zaloPhone: optimisticTicket.zaloPhone,
            note: optimisticTicket.note,
            verificationMethod: optimisticTicket.verificationMethod,
            guardianName: optimisticTicket.guardianName,
          }),
        });
      } catch {
        // Optimistic local state + BroadcastChannel remains authoritative offline
      } finally {
        setSyncStatus("live");
      }

      return optimisticTicket;
    },
    [
      scenarioId,
      ticketsByScenario,
      consentsByScenario,
      connectorsByScenario,
      commitState,
    ]
  );

  const toggleChecklistItem = useCallback(
    (ticketId: string, itemId: string) => {
      const nowIso = new Date().toISOString();
      let toggledChecked = true;

      const updatedList = ticketsByScenario[scenarioId].map((ticket) => {
        if (ticket.id !== ticketId) return ticket;
        const nextChecklist = ticket.checklist.map((item) => {
          if (item.id !== itemId) return item;
          toggledChecked = !item.checked;
          return {
            ...item,
            checked: toggledChecked,
            completedAt: toggledChecked ? nowIso : undefined,
          };
        });
        return {
          ...ticket,
          status:
            ticket.status === "completed"
              ? "completed"
              : nextChecklist.some((c) => c.checked)
              ? ("in_progress" as const)
              : ("open" as const),
          checklist: nextChecklist,
        };
      });

      commitState({
        ticketsByScenario: {
          ...ticketsByScenario,
          [scenarioId]: updatedList,
        },
      });

      void fetch("/api/dsar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_checklist",
          scenarioId,
          ticketId,
          checklistItemId: itemId,
          checked: toggledChecked,
        }),
      }).catch(() => undefined);
    },
    [scenarioId, ticketsByScenario, commitState]
  );

  const selectAllChecklistItems = useCallback(
    (ticketId: string) => {
      const nowIso = new Date().toISOString();
      const updatedList = ticketsByScenario[scenarioId].map((ticket) => {
        if (ticket.id !== ticketId) return ticket;
        return {
          ...ticket,
          status:
            ticket.status === "completed"
              ? "completed"
              : ("in_progress" as const),
          checklist: ticket.checklist.map((item) => ({
            ...item,
            checked: true,
            completedAt: item.completedAt ?? nowIso,
          })),
        };
      });

      commitState({
        ticketsByScenario: {
          ...ticketsByScenario,
          [scenarioId]: updatedList,
        },
      });
    },
    [scenarioId, ticketsByScenario, commitState]
  );

  const extendTicketSla = useCallback(
    async (ticketId: string, reason: string): Promise<DsarTicket | null> => {
      setSyncStatus("syncing");
      const nowIso = new Date().toISOString();
      let extendedTicket: DsarTicket | null = null;

      const updatedList = ticketsByScenario[scenarioId].map((ticket) => {
        if (ticket.id !== ticketId) return ticket;
        const addedWorkingDays = ticket.fulfillmentWorkingDays;
        const baseMs = Date.parse(ticket.fulfillmentDeadlineAt);
        const { deadlineMs: nextMs } = addWorkingDaysVN(
          baseMs,
          addedWorkingDays
        );
        const newFulfillmentDeadlineAt = new Date(nextMs).toISOString();

        const updated: DsarTicket = {
          ...ticket,
          fulfillmentDeadlineAt: newFulfillmentDeadlineAt,
          extension: {
            extendedAt: nowIso,
            addedWorkingDays,
            reason:
              reason.trim() ||
              "Khối lượng dữ liệu lớn tại nhiều chi nhánh theo NĐ 356/2025/NĐ-CP.",
            previousFulfillmentDeadlineAt: ticket.fulfillmentDeadlineAt,
            newFulfillmentDeadlineAt,
            zaloNotifiedAt: nowIso,
          },
        };
        extendedTicket = updated;
        return updated;
      });

      commitState({
        ticketsByScenario: {
          ...ticketsByScenario,
          [scenarioId]: updatedList,
        },
      });

      try {
        await fetch("/api/dsar", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "extend_sla",
            scenarioId,
            ticketId,
            extensionReason: reason,
          }),
        });
      } catch {
        // Optimistic update already synced
      } finally {
        setSyncStatus("live");
      }

      return extendedTicket;
    },
    [scenarioId, ticketsByScenario, commitState]
  );

  const completeAndSignTicket = useCallback(
    async (
      ticketId: string,
      legalRetentionNote?: string
    ): Promise<DsarTicket | null> => {
      setSyncStatus("syncing");
      const nowIso = new Date().toISOString();
      const scenario = SCENARIOS[scenarioId];
      const brandName = brandsByScenario[scenarioId].brandName;
      const cleanRetention = legalRetentionNote?.trim() || undefined;
      let completedTicket: DsarTicket | null = null;

      const updatedList = ticketsByScenario[scenarioId].map((ticket) => {
        if (ticket.id !== ticketId) return ticket;
        const completedChecklist = ticket.checklist.map((item) => ({
          ...item,
          checked: true,
          completedAt: item.completedAt ?? nowIso,
        }));

        const updated: DsarTicket = {
          ...ticket,
          status: "completed",
          isLiveArrival: false,
          checklist: completedChecklist,
          certificate: {
            certificateCode: `BBX-${ticket.code}`,
            signedAt: nowIso,
            signedByDpo: scenario.dpoName,
            dpoQualification: scenario.dpoQualification,
            brandName,
            legalBasis: "Nghị định 356/2025/NĐ-CP & Luật 91/2025/QH15",
            verificationHash: computeVerificationHash(
              `${ticket.code}|${nowIso}|${brandName}|${ticket.zaloPhone}`
            ),
            systemsPurged: completedChecklist.map((c) => c.systemName),
            zaloDeliveredAt: nowIso,
            a05ArchiveStatus: "archived",
            legalRetentionNote: cleanRetention,
          },
        };
        completedTicket = updated;
        return updated;
      });

      commitState({
        ticketsByScenario: {
          ...ticketsByScenario,
          [scenarioId]: updatedList,
        },
      });

      try {
        await fetch("/api/dsar", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "complete_ticket",
            scenarioId,
            ticketId,
            brandName,
            legalRetentionNote: cleanRetention,
          }),
        });
      } catch {
        // Optimistic update already synced locally
      } finally {
        setSyncStatus("live");
      }

      return completedTicket;
    },
    [scenarioId, brandsByScenario, ticketsByScenario, commitState]
  );

  const toggleConnector = useCallback(
    (connectorId: string) => {
      const updated = connectorsByScenario[scenarioId].map((c) =>
        c.id === connectorId ? { ...c, connected: !c.connected } : c
      );
      commitState({
        connectorsByScenario: {
          ...connectorsByScenario,
          [scenarioId]: updated,
        },
      });
    },
    [scenarioId, connectorsByScenario, commitState]
  );

  const pingConnector = useCallback(
    (connectorId: string): number => {
      const latency = 28 + Math.floor(Math.random() * 34);
      const updated = connectorsByScenario[scenarioId].map((c) =>
        c.id === connectorId
          ? { ...c, connected: true, lastLatencyMs: latency }
          : c
      );
      commitState({
        connectorsByScenario: {
          ...connectorsByScenario,
          [scenarioId]: updated,
        },
      });
      return latency;
    },
    [scenarioId, connectorsByScenario, commitState]
  );

  const recordNewConsent = useCallback(
    (input: {
      customerName: string;
      zaloPhone: string;
      channel: ConsentRecord["channel"];
      purposes: string[];
    }): ConsentRecord => {
      const now = Date.now();
      const suffix = String(Math.floor(700 + Math.random() * 290));
      const receiptCode = `CR-2612-${suffix}`;
      const record: ConsentRecord = {
        id: `cs-${now}`,
        receiptCode,
        customerName: input.customerName.trim(),
        zaloPhone: input.zaloPhone.trim(),
        channel: input.channel,
        purposes: input.purposes,
        status: "granted",
        grantedAt: new Date(now).toISOString(),
        proofHash: computeVerificationHash(
          `${receiptCode}|${input.zaloPhone}|${now}`
        ),
      };

      commitState({
        consentsByScenario: {
          ...consentsByScenario,
          [scenarioId]: [record, ...consentsByScenario[scenarioId]],
        },
      });
      return record;
    },
    [scenarioId, consentsByScenario, commitState]
  );

  const toggleDataMapSource = useCallback(
    (sourceId: string) => {
      const updated = dataMapByScenario[scenarioId].map((s) =>
        s.id === sourceId ? { ...s, enabled: !s.enabled } : s
      );
      commitState({
        dataMapByScenario: {
          ...dataMapByScenario,
          [scenarioId]: updated,
        },
      });
    },
    [scenarioId, dataMapByScenario, commitState]
  );

  const resetCurrentScenario = useCallback(() => {
    const now = Date.now();
    const fresh = createSeedTicketsForScenario(scenarioId, now);
    setSelectedTicketId(null);
    setLastSubmittedTicketId(null);
    commitState({
      ticketsByScenario: {
        ...ticketsByScenario,
        [scenarioId]: fresh,
      },
      consentsByScenario: {
        ...consentsByScenario,
        [scenarioId]: createSeedConsents(scenarioId, now),
      },
      connectorsByScenario: {
        ...connectorsByScenario,
        [scenarioId]: createSeedConnectors(scenarioId),
      },
      dataMapByScenario: {
        ...dataMapByScenario,
        [scenarioId]: createSeedDataMap(scenarioId),
      },
    });
    void fetch("/api/dsar", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_scenario", scenarioId }),
    }).catch(() => undefined);
  }, [
    scenarioId,
    ticketsByScenario,
    consentsByScenario,
    connectorsByScenario,
    dataMapByScenario,
    commitState,
  ]);

  const activatePlan = useCallback(
    (plan: "saas" | "dpo_outsourced") => {
      commitState({ dpoPlanActive: plan });
    },
    [commitState]
  );

  const value = useMemo<DsarContextValue>(
    () => ({
      scenarioId,
      brand: brandsByScenario[scenarioId],
      tickets: ticketsByScenario[scenarioId],
      connectors: connectorsByScenario[scenarioId],
      consents: consentsByScenario[scenarioId],
      dataMap: dataMapByScenario[scenarioId],
      allTicketsByScenario: ticketsByScenario,
      nowMs,
      selectedTicketId,
      lastSubmittedTicketId,
      dpoPlanActive,
      syncStatus,
      setScenarioId,
      updateBrand,
      setSelectedTicketId,
      setLastSubmittedTicketId,
      submitCustomerRequest,
      toggleChecklistItem,
      selectAllChecklistItems,
      extendTicketSla,
      completeAndSignTicket,
      toggleConnector,
      pingConnector,
      recordNewConsent,
      toggleDataMapSource,
      resetCurrentScenario,
      activatePlan,
    }),
    [
      scenarioId,
      brandsByScenario,
      ticketsByScenario,
      connectorsByScenario,
      consentsByScenario,
      dataMapByScenario,
      nowMs,
      selectedTicketId,
      lastSubmittedTicketId,
      dpoPlanActive,
      syncStatus,
      setScenarioId,
      updateBrand,
      submitCustomerRequest,
      toggleChecklistItem,
      selectAllChecklistItems,
      extendTicketSla,
      completeAndSignTicket,
      toggleConnector,
      pingConnector,
      recordNewConsent,
      toggleDataMapSource,
      resetCurrentScenario,
      activatePlan,
    ]
  );

  return <DsarContext.Provider value={value}>{children}</DsarContext.Provider>;
}

export function useDsarStore(): DsarContextValue {
  const ctx = useContext(DsarContext);
  if (!ctx) {
    throw new Error("useDsarStore must be used inside DsarProvider");
  }
  return ctx;
}
