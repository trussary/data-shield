'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRightLeft,
  Banknote,
  BookOpenCheck,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileDiff,
  FilePlus2,
  FileText,
  Link2,
  Lock,
  Plus,
  QrCode,
  Scale,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  buildBulkZaloMessage,
  computeContractView,
  CONTRACT_TYPE_LABELS,
  copyTextToClipboard,
  formatShortMoney,
  formatVND,
} from '@/features/contract-shield/lib/format';
import { CONTRACT_LAW_PACKS } from '@/features/contract-shield/lib/vn-law-knowledge';
import { readJsonResponse } from '@/features/contract-shield/lib/http';
import {
  buildPatchedTxt,
  buildRedlineHtml,
  generateAddendumDocxBlob,
  generatePatchedDocxBlob,
  generateRedlineDocxBlob,
} from '@/features/contract-shield/lib/export-docx';
import {
  DEFAULT_PLAYBOOK_PRESETS,
  evaluatePlaybookAgainstContract,
  getActivePlaybookRuleStrings,
  PLAYBOOK_STORAGE_KEY,
  type PlaybookRule,
} from '@/features/contract-shield/lib/playbook';
import type {
  ClauseViewItem,
  ContractClause,
  ContractDocument,
  HistoryEntry,
  MissingClauseAlert,
  PaymentPlan,
  Perspective,
  ZaloTone,
} from '@/features/contract-shield/lib/types';
import { SafetyGauge } from './ui/safety-gauge';
import { ContractPaper } from './contract-paper';
import { HotspotCard } from './hotspot-card';
import { ContractUploader, ContractUploadForm } from './contract-uploader';
import { DiffChecker } from './diff-checker';
import { PaymentModal } from './payment-modal';
import { LawyerUpsellCard } from './lawyer-upsell-card';
import { HistoryDrawer } from './history-drawer';
import { ExportShareSheet } from './export-share-sheet';
import { AuditInsightsPanel } from './audit-insights-panel';
import { PresignChecklistPanel } from './presign-checklist-panel';
import { ContractCopilotDrawer } from './contract-copilot-drawer';
import { PlaybookDrawer } from './playbook-drawer';
import { TemplateBuilder } from './template-builder';

const HISTORY_STORAGE_KEY = 'hds_contract_history_v1';
const UNLOCKED_IDS_STORAGE_KEY = 'hds_unlocked_contracts_v1';
const PRO_CREDITS_STORAGE_KEY = 'hds_pro_credits_v1';
const EDITS_STORAGE_KEY = 'hds_workspace_edits_v1';

type WorkspaceMode = 'scanner' | 'compare' | 'templates';
type MobileTab = 'hotspots' | 'paper' | 'compare' | 'templates';
type HotspotFilter = 'all' | 'danger' | 'unfixed' | 'patched';

export function WorkspaceClient({ embedded = false }: { embedded?: boolean } = {}) {
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('scanner');
  const [mobileTab, setMobileTab] = useState<MobileTab>('hotspots');
  const [contracts, setContracts] = useState<ContractDocument[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [perspective, setPerspective] = useState<Perspective>('sideB');

  // Progressive disclosure states
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [hotspotFilter, setHotspotFilter] = useState<HotspotFilter>('all');

  // Patching, Direct User Edits & Inserted Missing Clauses
  const [patchedMap, setPatchedMap] = useState<Record<string, boolean>>({});
  const [customEditsMap, setCustomEditsMap] = useState<Record<string, string>>({});
  const [insertedMissingIds, setInsertedMissingIds] = useState<Record<string, boolean>>({});
  const [isScanning, setIsScanning] = useState(false);

  // Paywall & Pro Credits
  const [unlockedIds, setUnlockedIds] = useState<Record<string, boolean>>({});
  const [proCredits, setProCredits] = useState<number>(0);
  const [showQRModal, setShowQRModal] = useState(false);

  // Drawers & Modals
  const [showUploader, setShowUploader] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showExportSheet, setShowExportSheet] = useState(false);
  const [showCopilot, setShowCopilot] = useState(false);
  const [showPlaybook, setShowPlaybook] = useState(false);
  const [playbookRules, setPlaybookRules] = useState<PlaybookRule[]>(DEFAULT_PLAYBOOK_PRESETS);
  const [playbookHydrated, setPlaybookHydrated] = useState(false);
  const [copilotInitialPrompt, setCopilotInitialPrompt] = useState<string | null>(null);
  const [restorePrivacyOnExport, setRestorePrivacyOnExport] = useState(true);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);

  // Copy, Share & Toast feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedBulk, setCopiedBulk] = useState(false);
  const [sharingLink, setSharingLink] = useState(false);
  const [lastShareUrl, setLastShareUrl] = useState<string | null>(null);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [editsHydrated, setEditsHydrated] = useState(false);

  const leftRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const rightRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const runLaser = useCallback(() => {
    setIsScanning(true);
    setTimeout(() => setIsScanning(false), 850);
  }, []);

  // Hydrate localStorage history, unlock states, and ?unlock= token
  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (savedHistory) {
        const parsed = JSON.parse(savedHistory) as HistoryEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setHistoryEntries(parsed);
          const recentDocs = parsed.slice(0, 5).map((h) => h.contract);
          setContracts(recentDocs);
          setActiveId(recentDocs[0].id);
        }
      }
      const savedUnlocks = localStorage.getItem(UNLOCKED_IDS_STORAGE_KEY);
      if (savedUnlocks) {
        setUnlockedIds(JSON.parse(savedUnlocks) as Record<string, boolean>);
      }
      const savedCredits = Number(localStorage.getItem(PRO_CREDITS_STORAGE_KEY) || '0');
      if (Number.isFinite(savedCredits) && savedCredits > 0) {
        setProCredits(savedCredits);
      }
      const savedEdits = localStorage.getItem(EDITS_STORAGE_KEY);
      if (savedEdits) {
        const parsedEdits = JSON.parse(savedEdits) as {
          patchedMap?: Record<string, boolean>;
          customEditsMap?: Record<string, string>;
          insertedMissingIds?: Record<string, boolean>;
        };
        if (parsedEdits?.patchedMap && typeof parsedEdits.patchedMap === 'object') {
          setPatchedMap(parsedEdits.patchedMap);
        }
        if (parsedEdits?.customEditsMap && typeof parsedEdits.customEditsMap === 'object') {
          setCustomEditsMap(parsedEdits.customEditsMap);
        }
        if (parsedEdits?.insertedMissingIds && typeof parsedEdits.insertedMissingIds === 'object') {
          setInsertedMissingIds(parsedEdits.insertedMissingIds);
        }
      }
      const savedPlaybook = localStorage.getItem(PLAYBOOK_STORAGE_KEY);
      if (savedPlaybook) {
        const parsedPlaybook = JSON.parse(savedPlaybook) as PlaybookRule[];
        if (Array.isArray(parsedPlaybook) && parsedPlaybook.length > 0) {
          setPlaybookRules(parsedPlaybook);
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setEditsHydrated(true);
      setPlaybookHydrated(true);
    }

    const urlParams = new URLSearchParams(window.location.search);
    const unlockParam = urlParams.get('unlock');
    if (unlockParam) {
      fetch('/api/unlock/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: unlockParam }),
      })
        .then((r) => readJsonResponse<{ valid?: boolean; credits?: number; orderCode?: string }>(r))
        .then((data) => {
          if (data.valid) {
            const added = Number(data.credits) || 1;
            setProCredits((prev) => {
              const next = prev + added;
              localStorage.setItem(PRO_CREDITS_STORAGE_KEY, String(next));
              return next;
            });
            setUnlockedIds((prev) => {
              const next = { ...prev, __global__: true };
              localStorage.setItem(UNLOCKED_IDS_STORAGE_KEY, JSON.stringify(next));
              return next;
            });
            notify(`Đã kích hoạt mở khóa (${data.orderCode}) — +${added} lượt PRO!`);
            window.history.replaceState({}, '', '/');
          }
        })
        .catch(() => {});
    }
  }, [notify]);

  // Auto-persist workspace edits (patchedMap, customEditsMap, insertedMissingIds)
  useEffect(() => {
    if (!editsHydrated) return;
    try {
      localStorage.setItem(
        EDITS_STORAGE_KEY,
        JSON.stringify({
          patchedMap,
          customEditsMap,
          insertedMissingIds,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [editsHydrated, patchedMap, customEditsMap, insertedMissingIds]);

  // Auto-persist My Playbook rules safely after hydration
  useEffect(() => {
    if (!playbookHydrated) return;
    try {
      localStorage.setItem(PLAYBOOK_STORAGE_KEY, JSON.stringify(playbookRules));
    } catch {
      // Ignore storage quota errors
    }
  }, [playbookHydrated, playbookRules]);

  const activeContract = useMemo(
    () => (activeId ? contracts.find((c) => c.id === activeId) || null : null),
    [contracts, activeId]
  );

  const activePlaybookStrings = useMemo(
    () => getActivePlaybookRuleStrings(playbookRules),
    [playbookRules]
  );

  const playbookResults = useMemo(
    () => (activeContract ? evaluatePlaybookAgainstContract(activeContract, playbookRules) : []),
    [activeContract, playbookRules]
  );

  const computed = useMemo(() => {
    if (!activeContract) return null;
    return computeContractView(activeContract, perspective, patchedMap, customEditsMap);
  }, [activeContract, perspective, patchedMap, customEditsMap]);

  const clausesView = useMemo(() => computed?.clausesView ?? [], [computed]);
  const stats = computed?.stats ?? {
    red: 0,
    yellow: 0,
    green: 0,
    totalRisk: 0,
    originalTotalRisk: 0,
    patched: 0,
    score: 100,
  };

  const isCurrentContractUnlocked = useMemo(() => {
    if (!activeContract) return true;
    return Boolean(unlockedIds[activeContract.id] || unlockedIds.__global__ || proCredits > 0);
  }, [activeContract, unlockedIds, proCredits]);

  const isPaywallLocked = Boolean(activeContract && !isCurrentContractUnlocked);

  const unfixedRiskyCount = useMemo(
    () => clausesView.filter((c) => c.p.level !== 'safe' && !c.isPatched).length,
    [clausesView]
  );

  const filteredClausesWithIndex = useMemo(() => {
    const indexed = clausesView.map((clause, originalIndex) => ({ clause, originalIndex }));
    switch (hotspotFilter) {
      case 'danger':
        return indexed.filter(({ clause }) => clause.level === 'danger');
      case 'unfixed':
        return indexed.filter(({ clause }) => clause.p.level !== 'safe' && !clause.isPatched);
      case 'patched':
        return indexed.filter(({ clause }) => clause.isPatched);
      default:
        return indexed;
    }
  }, [clausesView, hotspotFilter]);

  const persistHistory = useCallback((doc: ContractDocument, isUnlocked: boolean) => {
    const view = computeContractView(doc, 'sideB', {}, {});
    const entry: HistoryEntry = {
      id: doc.id,
      docTitle: doc.docTitle,
      docNumber: doc.docNumber,
      contractType: doc.contractType,
      score: view.stats.score,
      totalRiskVnd: view.stats.totalRisk,
      isUnlocked,
      savedAt: new Date().toISOString(),
      contract: doc,
    };
    setHistoryEntries((prev) => {
      const next = [entry, ...prev.filter((x) => x.id !== doc.id)].slice(0, 20);
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const handleSwitchContract = (id: string) => {
    if (id === activeId && workspaceMode === 'scanner') return;
    setActiveId(id);
    setWorkspaceMode('scanner');
    if (mobileTab === 'compare' || mobileTab === 'templates') setMobileTab('hotspots');
    setExpandedId(null);
    setHotspotFilter('all');
    setLastShareUrl(null);
    runLaser();
  };

  const activePack = activeContract ? CONTRACT_LAW_PACKS[activeContract.contractType] : null;

  const handleSwitchPerspective = (side: Perspective) => {
    if (side === perspective) return;
    setPerspective(side);
    runLaser();
    const label =
      side === 'sideB'
        ? activePack?.sideBLabel || 'Bên Thuê / Nhận việc'
        : activePack?.sideALabel || 'Chủ nhà / Bên thuê việc';
    notify(`Đang bảo vệ: ${label}`);
  };

  const handleInsertMissingClause = (item: MissingClauseAlert) => {
    if (!activeContract) return;
    const insertKey = `${activeContract.id}_${item.id}`;
    if (insertedMissingIds[insertKey]) return;

    const newClause: ContractClause = {
      id: `ins_${item.id}_${Date.now()}`,
      code: `Điều ${activeContract.clauses.length + 1}`,
      title: item.title.replace(/^Thiếu\s+/i, 'Bổ sung '),
      originalText: item.suggestedClauseText,
      insertedFromMissing: true,
      perspectives: {
        sideB: {
          level: 'safe',
          riskVnd: 0,
          shortTag: 'Đã bổ sung điều khoản bảo vệ',
          lawBadge: item.lawBadge,
          lawQuote: item.whyItMatters,
          oneLineRisk: 'Điều khoản bảo vệ vừa được chèn thêm vào hợp đồng.',
          fairRewrite: item.suggestedClauseText,
          zaloScripts: {
            soft: item.zaloRequest,
            professional: `${item.zaloRequest} (Căn cứ ${item.lawBadge}).`,
            firm: `Đề nghị bổ sung bắt buộc điều khoản này theo ${item.lawBadge} trước khi ký kết.`,
          },
        },
        sideA: {
          level: 'safe',
          riskVnd: 0,
          shortTag: 'Điều khoản minh bạch quyền lợi 2 bên',
          lawBadge: item.lawBadge,
          lawQuote: item.whyItMatters,
          oneLineRisk: 'Làm rõ trách nhiệm để tránh tranh chấp về sau.',
          fairRewrite: item.suggestedClauseText,
          zaloScripts: {
            soft: item.zaloRequest,
            professional: `${item.zaloRequest} (${item.lawBadge}).`,
            firm: `Bổ sung điều khoản này cho chặt chẽ pháp lý hai bên.`,
          },
        },
      },
    };

    const updatedContract: ContractDocument = {
      ...activeContract,
      clauses: [...activeContract.clauses, newClause],
      auditExtras: activeContract.auditExtras
        ? {
            ...activeContract.auditExtras,
            missingClauses: activeContract.auditExtras.missingClauses.filter(
              (m) => m.id !== item.id
            ),
          }
        : undefined,
    };

    setContracts((prev) =>
      prev.map((doc) => (doc.id === activeContract.id ? updatedContract : doc))
    );
    setInsertedMissingIds((prev) => ({ ...prev, [insertKey]: true }));
    persistHistory(updatedContract, isCurrentContractUnlocked);
    notify(`✦ Đã chèn "${newClause.code}" vào cuối Hợp đồng & tăng Điểm An Toàn!`);
  };

  const handleContractAnalyzed = (
    doc: ContractDocument,
    notice?: string,
    options?: { autoUnlock?: boolean }
  ) => {
    setContracts((prev) => [doc, ...prev.filter((c) => c.id !== doc.id)].slice(0, 5));
    setActiveId(doc.id);
    setWorkspaceMode('scanner');
    setMobileTab('hotspots');
    setExpandedId(null);
    setHotspotFilter('all');
    setLastShareUrl(null);

    let autoUnlocked = Boolean(options?.autoUnlock);
    if (options?.autoUnlock) {
      setUnlockedIds((prev) => {
        const next = { ...prev, [doc.id]: true };
        localStorage.setItem(UNLOCKED_IDS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    } else if (proCredits > 0) {
      autoUnlocked = true;
      const remaining = Math.max(0, proCredits - 1);
      setProCredits(remaining);
      localStorage.setItem(PRO_CREDITS_STORAGE_KEY, String(remaining));
      setUnlockedIds((prev) => {
        const next = { ...prev, [doc.id]: true };
        localStorage.setItem(UNLOCKED_IDS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    }

    persistHistory(doc, autoUnlocked);
    runLaser();
    notify(
      notice ||
        (autoUnlocked
          ? 'Đã quét & tự động mở khóa bằng gói PRO ✓'
          : 'Quét xong! Mở miễn phí Top 2 bẫy nguy hiểm nhất ✓')
    );
  };

  const handleTemplateCreated = (doc: ContractDocument) => {
    handleContractAnalyzed(
      doc,
      '✦ Đã mở Hợp đồng Chuẩn Sạch vào Workspace — bạn có thể tự sửa, tải Word hoặc tạo link gửi đối tác ngay!',
      { autoUnlock: true }
    );
  };

  const handleSelectFromDocument = (clauseId: string, index: number) => {
    if (isPaywallLocked && index >= 2) {
      setShowQRModal(true);
      return;
    }
    setExpandedId(clauseId);
    setTimeout(() => {
      rightRefs.current[clauseId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleToggleCardExpand = (clauseId: string, index: number) => {
    if (isPaywallLocked && index >= 2) {
      setShowQRModal(true);
      return;
    }
    const next = expandedId === clauseId ? null : clauseId;
    setExpandedId(next);
    if (next) {
      leftRefs.current[clauseId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCopyZaloSingle = (clause: ClauseViewItem, tone: ZaloTone) => {
    const proposed = clause.isCustomEdited ? clause.activeText : clause.p.fairRewrite;
    const text = `${clause.p.zaloScripts[tone]}\n\n[Đề xuất sửa ${clause.code} — ${clause.p.lawBadge}]: "${proposed}"`;
    copyTextToClipboard(text);
    setCopiedId(clause.id);
    notify(`Đã copy câu Zalo (${clause.code}) ✓`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopyBulkZalo = (tone: ZaloTone = 'soft') => {
    if (!activeContract) return;
    if (isPaywallLocked) {
      setShowQRModal(true);
      return;
    }
    const msg = buildBulkZaloMessage(activeContract, clausesView, tone);
    copyTextToClipboard(msg);
    setCopiedBulk(true);
    notify('Đã copy Tổng Hợp Tất Cả Điểm Cần Sửa gửi Zalo ✓');
    setTimeout(() => setCopiedBulk(false), 2200);
  };

  const handleTogglePatch = (clauseId: string) => {
    if (!activeContract) return;
    const key = `${activeContract.id}_${perspective}_${clauseId}`;
    const nextVal = !patchedMap[key];
    setPatchedMap((prev) => ({ ...prev, [key]: nextVal }));
    notify(nextVal ? '✓ Đã áp dụng bản vá vào Hợp đồng!' : 'Đã hoàn tác về bản gốc');
  };

  const handleSaveCustomEdit = (clauseId: string, nextText: string) => {
    if (!activeContract) return;
    const key = `${activeContract.id}_${perspective}_${clauseId}`;
    setCustomEditsMap((prev) => ({ ...prev, [key]: nextText }));
    setPatchedMap((prev) => ({ ...prev, [key]: true }));
    notify('✎ Đã lưu chỉnh sửa trực tiếp vào Hợp đồng!');
  };

  const handleResetClause = (clauseId: string) => {
    if (!activeContract) return;
    const key = `${activeContract.id}_${perspective}_${clauseId}`;
    setPatchedMap((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setCustomEditsMap((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    notify('Đã khôi phục điều khoản về bản gốc');
  };

  const handlePatchAll = () => {
    if (!activeContract) return;
    if (isPaywallLocked) {
      setShowQRModal(true);
      return;
    }
    const updates: Record<string, boolean> = {};
    let count = 0;
    for (const c of clausesView) {
      if (c.p.level !== 'safe') {
        updates[`${activeContract.id}_${perspective}_${c.id}`] = true;
        count++;
      }
    }
    if (count === 0) return;
    setPatchedMap((prev) => ({ ...prev, ...updates }));
    runLaser();
    notify(`✓ Đã áp dụng toàn bộ ${count} bản vá công bằng vào Hợp đồng!`);
  };

  const handleResetAll = () => {
    if (!activeContract) return;
    const prefix = `${activeContract.id}_${perspective}_`;
    setPatchedMap((prev) => {
      const next: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(prefix)) next[k] = v;
      }
      return next;
    });
    setCustomEditsMap((prev) => {
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(prefix)) next[k] = v;
      }
      return next;
    });
    notify('Đã hoàn tác toàn bộ về bản hợp đồng gốc');
  };

  const handleUpdateParties = (updates: {
    docTitle?: string;
    sideA?: string;
    sideB?: string;
  }) => {
    if (!activeContract) return;
    setContracts((prev) =>
      prev.map((doc) =>
        doc.id !== activeContract.id
          ? doc
          : {
              ...doc,
              docTitle: updates.docTitle ?? doc.docTitle,
              parties: {
                sideA: updates.sideA ?? doc.parties.sideA,
                sideB: updates.sideB ?? doc.parties.sideB,
              },
            }
      )
    );
  };

  const handleCreateShareLink = async () => {
    if (!activeContract) return;
    if (isPaywallLocked) {
      setShowQRModal(true);
      return;
    }
    const proposals = clausesView
      .filter((c) => c.p.level !== 'safe' || c.isCustomEdited)
      .map((c) => ({
        code: c.code,
        title: c.title,
        originalText: c.originalText,
        fairRewrite: c.isCustomEdited ? c.activeText : c.p.fairRewrite,
        lawBadge: c.p.lawBadge,
        reason: c.p.oneLineRisk,
        zaloNote: c.p.zaloScripts.soft,
      }));

    if (proposals.length === 0) {
      notify('Hợp đồng này đã cân bằng, không có điều khoản cần đề xuất sửa.');
      return;
    }

    setSharingLink(true);
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docTitle: activeContract.docTitle,
          docNumber: activeContract.docNumber,
          parties: activeContract.parties,
          perspective,
          proposals,
        }),
      });
      const data = await readJsonResponse<{ path: string }>(res, 'Lỗi tạo link');
      const fullUrl = `${window.location.origin}${data.path}`;
      setLastShareUrl(data.path);
      copyTextToClipboard(fullUrl);
      notify('Đã tạo & copy Link Đàm Phán lịch sự gửi Zalo ✓');
    } catch {
      notify('Không tạo được link chia sẻ lúc này.');
    } finally {
      setSharingLink(false);
    }
  };

  const handleExport = async (type: 'docx' | 'addendum' | 'redline_docx' | 'html' | 'txt') => {
    if (!activeContract) return;
    if (isPaywallLocked) {
      setShowQRModal(true);
      return;
    }

    if (type === 'docx') {
      setExportingDocx(true);
      try {
        const blob = await generatePatchedDocxBlob({
          contract: activeContract,
          clausesView,
          perspective,
          applyAllFairRewrites: true,
          restorePrivacy: restorePrivacyOnExport,
        });
        downloadBlob(blob, `HopDongShield_${activeContract.id}_ChuanKy.docx`);
        notify('Đã xuất Hợp đồng sạch bản Word (.DOCX) ✓');
      } finally {
        setExportingDocx(false);
      }
      return;
    }

    if (type === 'addendum') {
      setExportingDocx(true);
      try {
        const blob = await generateAddendumDocxBlob({
          contract: activeContract,
          clausesView,
          perspective,
          restorePrivacy: restorePrivacyOnExport,
        });
        downloadBlob(blob, `PhuLucSuaDoi_${activeContract.id}.docx`);
        notify('Đã xuất Phụ lục sửa đổi, bổ sung (.DOCX) ✓');
      } finally {
        setExportingDocx(false);
      }
      return;
    }

    if (type === 'redline_docx') {
      setExportingDocx(true);
      try {
        const blob = await generateRedlineDocxBlob({
          contract: activeContract,
          clausesView,
          perspective,
          restorePrivacy: restorePrivacyOnExport,
        });
        downloadBlob(blob, `DoiChieu_Redline_${activeContract.id}.docx`);
        notify('Đã xuất Bản Đối Chiếu Word Redline (.DOCX) ✓');
      } finally {
        setExportingDocx(false);
      }
      return;
    }

    if (type === 'txt') {
      const txt = buildPatchedTxt({
        contract: activeContract,
        clausesView,
        stats,
        restorePrivacy: restorePrivacyOnExport,
      });
      downloadBlob(
        new Blob([txt], { type: 'text/plain;charset=utf-8' }),
        `HopDongShield_${activeContract.id}.txt`
      );
      notify('Đã tải bản văn bản .TXT ✓');
      return;
    }

    const html = buildRedlineHtml({
      contract: activeContract,
      clausesView,
      stats,
      restorePrivacy: restorePrivacyOnExport,
    });
    downloadBlob(
      new Blob([html], { type: 'text/html;charset=utf-8' }),
      `DoiChieu_Redline_${activeContract.id}.html`
    );
    notify('Đã tải Bản Đối Chiếu Redline (.HTML / In PDF) ✓');
  };

  const handlePaymentUnlocked = useCallback(
    (payload: { orderCode: string; plan: PaymentPlan; credits: number; unlockToken: string }) => {
      setUnlockedIds((prev) => {
        const next = activeContract
          ? { ...prev, [activeContract.id]: true, __global__: true }
          : { ...prev, __global__: true };
        localStorage.setItem(UNLOCKED_IDS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
      if (payload.credits > 1) {
        setProCredits((prev) => {
          const next = prev + payload.credits - 1;
          localStorage.setItem(PRO_CREDITS_STORAGE_KEY, String(next));
          return next;
        });
      }
      if (activeContract) {
        persistHistory(activeContract, true);
      }
      notify(`SePay xác nhận thành công (${payload.orderCode})! Đã mở khóa 100%.`);
    },
    [activeContract, persistHistory, notify]
  );

  const showDiffDesktop = workspaceMode === 'compare';
  const showTemplatesDesktop = workspaceMode === 'templates';

  return (
    <div
      className={
        embedded
          ? "text-slate-800 flex flex-col pb-12 lg:pb-0"
          : "rounded-2xl border border-[#E3E9F2] bg-[#F6F5F0] text-slate-800 flex flex-col overflow-hidden pb-12 lg:pb-0"
      }
    >
      {/* CALM TOAST */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-900 text-white shadow-xl text-xs font-semibold max-w-[92vw] sm:max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* =====================================================================
          CALM DAYLIGHT TOPBAR
      ===================================================================== */}
      <header
        className={`${
          embedded ? "relative" : "sticky top-0"
        } z-30 bg-white/95 backdrop-blur-md border-b border-stone-200/90`}
      >
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {!embedded && (
              <>
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Shield className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 truncate leading-tight">
                    HopDongShield <span className="text-emerald-600">AI</span>
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 hidden sm:block leading-tight">
                    Soi bẫy hợp đồng &amp; sửa trực tiếp chuẩn ký
                  </div>
                </div>
              </>
            )}

            {/* Desktop Workspace Switcher */}
            <div className="hidden lg:inline-flex items-center bg-stone-100 border border-stone-200 rounded-xl p-0.5 ml-3">
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('scanner');
                  if (mobileTab === 'compare' || mobileTab === 'templates') setMobileTab('hotspots');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  workspaceMode === 'scanner'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Soi Bẫy &amp; Sửa HĐ</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('templates');
                  setMobileTab('templates');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  workspaceMode === 'templates'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FilePlus2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tạo HĐ Sạch</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('compare');
                  setMobileTab('compare');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  workspaceMode === 'compare'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileDiff className="w-3.5 h-3.5 text-sky-600" />
                <span>Soi Sửa Ngầm V1/V2</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* My Playbook Button */}
            <button
              type="button"
              onClick={() => setShowPlaybook(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#FAF9F6] border border-stone-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-900 transition cursor-pointer"
              title="Bộ nguyên tắc kiểm tra cá nhân (My Playbook)"
            >
              <BookOpenCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Playbook</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                {activePlaybookStrings.length}
              </span>
            </button>
            {/* Quick AI Lawyer Copilot CTA */}
            {activeContract && (
              <button
                type="button"
                onClick={() => setShowCopilot(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 transition cursor-pointer"
                title="Hỏi Trợ lý Luật sư AI & phản biện tin Zalo đối tác"
              >
                <Bot className="w-3.5 h-3.5 text-sky-600" />
                <span>Hỏi AI</span>
              </button>
            )}

            {/* Quick Upload CTA */}
            {activeContract && (
              <button
                type="button"
                onClick={() => setShowUploader(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nạp HĐ</span>
              </button>
            )}

            {/* History Button */}
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF9F6] border border-stone-200 text-slate-700 hover:bg-stone-100 transition cursor-pointer"
              title="Lịch sử hợp đồng đã quét"
            >
              <Clock className="w-3.5 h-3.5 text-sky-600" />
              <span className="hidden md:inline">Lịch sử</span>
              {historyEntries.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-sky-100 text-sky-800">
                  {historyEntries.length}
                </span>
              )}
            </button>

            {/* VietQR 39k */}
            <button
              type="button"
              onClick={() => setShowQRModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{proCredits > 0 ? `${proCredits} lượt` : '39k'}</span>
            </button>

            {/* Desktop Export & Share Button */}
            {activeContract && (
              <button
                type="button"
                onClick={() => setShowExportSheet(true)}
                className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white shadow-sm transition cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Xuất / Gửi</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* =====================================================================
          TEMPLATE BUILDER / DIFF CHECKER / WORKSPACE VIEWS
      ===================================================================== */}
      {showTemplatesDesktop || mobileTab === 'templates' ? (
        <main className="max-w-[1440px] w-full mx-auto px-3 sm:px-5 py-4 flex-1">
          <TemplateBuilder onCreated={handleTemplateCreated} onNotify={notify} />
        </main>
      ) : showDiffDesktop || mobileTab === 'compare' ? (
        <main className="max-w-[1440px] w-full mx-auto px-3 sm:px-5 py-4 flex-1">
          <DiffChecker activeContract={activeContract} clausesView={clausesView} />
        </main>
      ) : !activeContract ? (
        /* ===================================================================
            CLEAN PRODUCTION EMPTY START STATE (ZERO SAMPLE DATA)
        =================================================================== */
        <main className="max-w-2xl w-full mx-auto px-3 sm:px-5 py-6 sm:py-10 flex-1 space-y-5">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Trạm Dò Bẫy Hợp Đồng Chuẩn Pháp Luật Việt Nam</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Tải hợp đồng của bạn lên để kiểm tra ngay
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto leading-relaxed">
              Tự động phát hiện điều khoản bất lợi, ước tính tiền rủi ro, cho phép sửa trực tiếp từng câu chữ và xuất bản Word `.DOCX` chuẩn ký.
            </p>
          </div>

          <div className="rounded-3xl bg-white border border-stone-200 p-4 sm:p-6 shadow-sm">
            <ContractUploadForm
              playbookRules={activePlaybookStrings}
              onAnalyzed={handleContractAnalyzed}
            />
          </div>

          {/* Quick CTA to 60s Clean Contract Template Builder */}
          <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <FilePlus2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-extrabold text-emerald-950">
                  Chưa có bản hợp đồng sẵn? Tạo Hợp đồng Chuẩn Sạch trong 60 giây
                </div>
                <p className="text-[11px] text-emerald-900/80 mt-0.5 leading-snug">
                  5 mẫu chuẩn luật VN 2024–2026 (Đặt cọc, Thuê nhà, Freelance, Lao động, Hợp tác BCC) — tải Word miễn phí ngay.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('templates');
                setMobileTab('templates');
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shrink-0 cursor-pointer transition"
            >
              Tạo HĐ Sạch →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-2xl bg-white/80 border border-stone-200 p-3.5 space-y-1">
              <div className="font-extrabold text-slate-900">1. Che thông tin cá nhân</div>
              <p className="text-slate-500 leading-relaxed">
                Tự ẩn CCCD, SĐT, STK trên máy bạn trước khi gửi AI và tự khôi phục khi xuất Word.
              </p>
            </div>
            <div className="rounded-2xl bg-white/80 border border-stone-200 p-3.5 space-y-1">
              <div className="font-extrabold text-slate-900">2. Sửa trực tiếp &amp; xem trước</div>
              <p className="text-slate-500 leading-relaxed">
                Áp dụng gợi ý công bằng 1 chạm hoặc tự gõ sửa trực tiếp, xem bản Redline &amp; Bản chuẩn ký.
              </p>
            </div>
            <div className="rounded-2xl bg-white/80 border border-stone-200 p-3.5 space-y-1">
              <div className="font-extrabold text-slate-900">3. Đàm phán khéo qua Zalo</div>
              <p className="text-slate-500 leading-relaxed">
                Copy sẵn câu nhắn Zalo 3 sắc thái hoặc gửi link đề xuất lịch sự không gây căng thẳng.
              </p>
            </div>
          </div>
        </main>
      ) : (
        /* ===================================================================
            ACTIVE CONTRACT WORKSPACE (REAL USER CONTRACTS)
        =================================================================== */
        <div className="flex-1">
          <section className="max-w-[1440px] mx-auto px-3 sm:px-5 pt-3 pb-2 space-y-2.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              {/* Recent user contracts tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {contracts.map((c) => {
                  const active = c.id === activeId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSwitchContract(c.id)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                          : 'bg-white border-stone-200 text-slate-700 hover:border-stone-300'
                      }`}
                    >
                      <FileText
                        className={`w-3.5 h-3.5 ${active ? 'text-emerald-400' : 'text-slate-500'}`}
                      />
                      <span>{c.tabLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* 2-Way Perspective Switch */}
              <div className="flex items-center bg-white border border-stone-200 p-1 rounded-xl gap-1 shadow-sm">
                <ArrowRightLeft className="w-3.5 h-3.5 text-slate-400 ml-1.5 hidden sm:block shrink-0" />
                <button
                  type="button"
                  onClick={() => handleSwitchPerspective('sideB')}
                  className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    perspective === 'sideB'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{activePack?.sideBLabel || 'Bên Thuê / Nhận việc'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchPerspective('sideA')}
                  className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    perspective === 'sideA'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{activePack?.sideALabel || 'Chủ nhà / Thuê việc'}</span>
                </button>
              </div>
            </div>

            {/* KPI STRIP */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white/80 border border-stone-200/90 rounded-2xl p-2.5 shadow-sm">
              <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
                <SafetyGauge targetScore={stats.score} />

                <div className="flex-1 sm:flex-initial flex items-center gap-2.5 bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 shadow-sm">
                  <Banknote className="w-4 h-4 text-rose-600 shrink-0" />
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                      Rủi ro còn lại
                    </div>
                    <div
                      className={`text-sm sm:text-base font-extrabold leading-tight tabular-nums ${
                        stats.totalRisk > 0 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {formatShortMoney(stats.totalRisk)}{' '}
                      <span className="text-[11px] font-medium text-slate-500 hidden sm:inline">
                        ({formatVND(stats.totalRisk)})
                      </span>
                    </div>
                  </div>
                </div>

                <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#FAF9F6] border border-stone-200 text-slate-600">
                  {CONTRACT_TYPE_LABELS[activeContract.contractType]}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  {stats.red} Bẫy đỏ
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  {stats.yellow} Mập mờ
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  {stats.green} An toàn
                </span>
              </div>
            </div>
          </section>

          {/* SPLIT-SCREEN */}
          <main className="max-w-[1440px] mx-auto px-3 sm:px-5 py-2 pb-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div
              className={`lg:col-span-6 lg:sticky lg:top-16 ${
                mobileTab === 'paper' ? 'block' : 'hidden lg:block'
              }`}
            >
              <ContractPaper
                contract={activeContract}
                clausesView={clausesView}
                expandedId={expandedId}
                isScanning={isScanning}
                isPaywallLocked={isPaywallLocked}
                exportingDocx={exportingDocx}
                onSelectClause={handleSelectFromDocument}
                onTogglePatch={handleTogglePatch}
                onSaveCustomEdit={handleSaveCustomEdit}
                onResetClause={handleResetClause}
                onPatchAll={handlePatchAll}
                onResetAll={handleResetAll}
                onUpdateParties={handleUpdateParties}
                onExportDocx={() => handleExport('docx')}
                onOpenPaywall={() => setShowQRModal(true)}
                clauseRef={(id, el) => {
                  leftRefs.current[id] = el;
                }}
              />
            </div>

            <div
              className={`lg:col-span-6 space-y-2.5 ${
                mobileTab === 'hotspots' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-sky-600" />
                  Điểm nóng phát hiện ({clausesView.length})
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowCopilot(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-white hover:bg-sky-50 text-sky-800 border border-sky-200 transition cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5 text-sky-600" />
                    <span>Hỏi AI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyBulkZalo('soft')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      copiedBulk
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
                    }`}
                  >
                    {isPaywallLocked ? (
                      <Lock className="w-3.5 h-3.5 text-rose-600" />
                    ) : copiedBulk ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedBulk ? 'Đã copy ✓' : 'Copy Tổng Hợp Zalo'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={sharingLink}
                    onClick={handleCreateShareLink}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-stone-100 text-emerald-800 border border-emerald-200 transition cursor-pointer disabled:opacity-50"
                  >
                    {isPaywallLocked ? (
                      <Lock className="w-3.5 h-3.5 text-rose-600" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5" />
                    )}
                    <span>{sharingLink ? 'Đang tạo...' : 'Link gửi đối tác'}</span>
                  </button>
                </div>
              </div>

              {lastShareUrl && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="text-emerald-900 font-medium truncate">
                    ✓ Đã copy link đàm phán lịch sự để dán vào Zalo
                  </span>
                  <Link
                    href={lastShareUrl}
                    target="_blank"
                    className="font-extrabold text-emerald-700 hover:underline shrink-0"
                  >
                    Mở xem →
                  </Link>
                </div>
              )}

              <AuditInsightsPanel
                contractType={activeContract.contractType}
                extras={activeContract.auditExtras}
                insertedMissingIds={Object.fromEntries(
                  Object.entries(insertedMissingIds)
                    .filter(([k]) => k.startsWith(`${activeContract.id}_`))
                    .map(([k, v]) => [k.replace(`${activeContract.id}_`, ''), v])
                )}
                isPaywallLocked={isPaywallLocked}
                playbookResults={playbookResults}
                onOpenPlaybook={() => setShowPlaybook(true)}
                onInsertMissingClause={handleInsertMissingClause}
                onOpenPaywall={() => setShowQRModal(true)}
                onNotify={notify}
              />

              <PresignChecklistPanel contract={activeContract} onNotify={notify} />

              {/* SMART HOTSPOT FILTER BAR */}
              {clausesView.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  {(
                    [
                      { id: 'all', label: `Tất cả (${clausesView.length})` },
                      { id: 'danger', label: `Bẫy đỏ (${stats.red})` },
                      { id: 'unfixed', label: `Chưa sửa (${unfixedRiskyCount})` },
                      { id: 'patched', label: `Đã sửa (${stats.patched})` },
                    ] as const
                  ).map((f) => {
                    const active = hotspotFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setHotspotFilter(f.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 transition cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-white text-slate-600 border-stone-200 hover:border-stone-300 hover:text-slate-900'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredClausesWithIndex.length === 0 ? (
                <div className="rounded-2xl bg-white border border-stone-200 p-6 text-center space-y-2 shadow-sm">
                  <p className="text-xs font-bold text-slate-700">
                    Không có điều khoản nào trong bộ lọc này.
                  </p>
                  <button
                    type="button"
                    onClick={() => setHotspotFilter('all')}
                    className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#FAF9F6] hover:bg-stone-100 text-slate-800 border border-stone-200 cursor-pointer"
                  >
                    Xem tất cả điểm nóng
                  </button>
                </div>
              ) : (
                filteredClausesWithIndex.map(({ clause: c, originalIndex }) => (
                  <HotspotCard
                    key={c.id}
                    clause={c}
                    index={originalIndex}
                    isOpen={expandedId === c.id}
                    locked={isPaywallLocked && originalIndex >= 2}
                    copied={copiedId === c.id}
                    defaultZaloTone="soft"
                    onToggleExpand={() => handleToggleCardExpand(c.id, originalIndex)}
                    onCopyZalo={(tone) => handleCopyZaloSingle(c, tone)}
                    onTogglePatch={() => handleTogglePatch(c.id)}
                    onSaveCustomEdit={(text) => handleSaveCustomEdit(c.id, text)}
                    onResetClause={() => handleResetClause(c.id)}
                    onOpenPaywall={() => setShowQRModal(true)}
                    onAskAI={() => {
                      setCopilotInitialPrompt(
                        `Giải thích sâu hơn và chỉ cách đàm phán nếu đối tác không chịu sửa ${c.code} (${c.p.shortTag})?`
                      );
                      setShowCopilot(true);
                    }}
                    onJumpToPaper={() => {
                      setMobileTab('paper');
                      setTimeout(() => {
                        leftRefs.current[c.id]?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'center',
                        });
                      }, 80);
                    }}
                    cardRef={(el) => {
                      rightRefs.current[c.id] = el;
                    }}
                  />
                ))
              )}

              <LawyerUpsellCard
                contractTitle={activeContract.docTitle}
                estimatedRiskVnd={stats.originalTotalRisk}
              />
            </div>
          </main>
        </div>
      )}

      {/* LEGALTECH DISCLAIMER FOOTER */}
      {!embedded && (
        <footer className="border-t border-stone-200 bg-white/80 mt-auto">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <p className="text-center sm:text-left leading-relaxed">
              <strong className="text-slate-700">HopDongShield AI</strong> — Công cụ AI hỗ trợ rà soát
              rủi ro &amp; gợi ý đàm phán tham khảo theo pháp luật Việt Nam hiện hành, không thay thế
              văn bản tư vấn pháp lý chính thức của tổ chức hành nghề luật sư.
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <Link href="/admin-queue" className="hover:text-slate-900 font-semibold">
                Admin Queue
              </Link>
            </div>
          </div>
        </footer>
      )}

      {/* =====================================================================
          MOBILE BOTTOM NAVIGATION BAR
      ===================================================================== */}
      <nav
        aria-label="Điều hướng điện thoại"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] safe-bottom"
      >
        {activeContract ? (
          <div className="grid grid-cols-5 gap-1 px-1.5 pt-1.5">
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('scanner');
                setMobileTab('hotspots');
              }}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                mobileTab === 'hotspots' && workspaceMode === 'scanner'
                  ? 'bg-rose-50 text-rose-700'
                  : 'text-slate-500'
              }`}
            >
              <ShieldAlert className="w-4 h-4 mb-0.5" />
              <span>Bẫy ({stats.red + stats.yellow})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('scanner');
                setMobileTab('paper');
              }}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                mobileTab === 'paper' && workspaceMode === 'scanner'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-500'
              }`}
            >
              <FileText className="w-4 h-4 mb-0.5" />
              <span>Xem HĐ</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('templates');
                setMobileTab('templates');
              }}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                mobileTab === 'templates' || workspaceMode === 'templates'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-500'
              }`}
            >
              <FilePlus2 className="w-4 h-4 mb-0.5" />
              <span>Tạo mẫu</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('compare');
                setMobileTab('compare');
              }}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                mobileTab === 'compare' || workspaceMode === 'compare'
                  ? 'bg-sky-50 text-sky-700'
                  : 'text-slate-500'
              }`}
            >
              <FileDiff className="w-4 h-4 mb-0.5" />
              <span>V1/V2</span>
            </button>

            <button
              type="button"
              onClick={() => setShowExportSheet(true)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                showExportSheet ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-stone-100'
              }`}
            >
              <Share2 className="w-4 h-4 mb-0.5" />
              <span>Xuất</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 px-2.5 pt-1.5">
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('scanner');
                setMobileTab('hotspots');
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                workspaceMode === 'scanner' && mobileTab !== 'compare' && mobileTab !== 'templates'
                  ? 'bg-slate-900 text-white'
                  : 'bg-stone-100 text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Soi Bẫy</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('templates');
                setMobileTab('templates');
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                workspaceMode === 'templates' || mobileTab === 'templates'
                  ? 'bg-slate-900 text-white'
                  : 'bg-stone-100 text-slate-600'
              }`}
            >
              <FilePlus2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Tạo HĐ Sạch</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('compare');
                setMobileTab('compare');
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                workspaceMode === 'compare' || mobileTab === 'compare'
                  ? 'bg-slate-900 text-white'
                  : 'bg-stone-100 text-slate-600'
              }`}
            >
              <FileDiff className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>Soi V1/V2</span>
            </button>
          </div>
        )}
      </nav>

      {/* =====================================================================
          UNIFIED EXPORT & SHARE SHEET
      ===================================================================== */}
      {activeContract && (
        <>
          <ExportShareSheet
            open={showExportSheet}
            onClose={() => setShowExportSheet(false)}
            contract={activeContract}
            clausesView={clausesView}
            stats={stats}
            isPaywallLocked={isPaywallLocked}
            exportingDocx={exportingDocx}
            sharingLink={sharingLink}
            lastShareUrl={lastShareUrl}
            restorePrivacy={restorePrivacyOnExport}
            onChangeRestorePrivacy={setRestorePrivacyOnExport}
            onPatchAll={handlePatchAll}
            onCopyBulkZalo={(tone) => handleCopyBulkZalo(tone)}
            onCreateShareLink={handleCreateShareLink}
            onExport={handleExport}
            onOpenPaywall={() => setShowQRModal(true)}
          />

          <ContractCopilotDrawer
            open={showCopilot}
            onClose={() => setShowCopilot(false)}
            contract={activeContract}
            clausesView={clausesView}
            perspective={perspective}
            initialPrompt={copilotInitialPrompt}
            onConsumeInitialPrompt={() => setCopilotInitialPrompt(null)}
            onNotify={notify}
          />
        </>
      )}

      {/* OTHER DRAWERS & MODALS */}
      <PlaybookDrawer
        open={showPlaybook}
        onClose={() => setShowPlaybook(false)}
        rules={playbookRules}
        onChangeRules={setPlaybookRules}
        onResetDefaults={() => {
          setPlaybookRules(DEFAULT_PLAYBOOK_PRESETS);
          notify('Đã khôi phục My Playbook về mặc định ✓');
        }}
      />

      <ContractUploader
        open={showUploader}
        onClose={() => setShowUploader(false)}
        defaultContractType="auto"
        playbookRules={activePlaybookStrings}
        onAnalyzed={handleContractAnalyzed}
      />

      <PaymentModal
        open={showQRModal}
        onClose={() => setShowQRModal(false)}
        contractRef={activeContract?.docNumber}
        onUnlocked={handlePaymentUnlocked}
      />

      <HistoryDrawer
        open={showHistory}
        onClose={() => setShowHistory(false)}
        entries={historyEntries}
        onSelectEntry={(entry) => {
          setContracts((prev) => [
            entry.contract,
            ...prev.filter((x) => x.id !== entry.contract.id),
          ]);
          setActiveId(entry.contract.id);
          setWorkspaceMode('scanner');
          setMobileTab('hotspots');
          setExpandedId(null);
          setHotspotFilter('all');
          if (entry.isUnlocked) {
            setUnlockedIds((prev) => ({ ...prev, [entry.contract.id]: true }));
          }
          runLaser();
        }}
        onDeleteEntry={(id) => {
          setHistoryEntries((prev) => {
            const next = prev.filter((x) => x.id !== id);
            localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
            return next;
          });
          setContracts((prev) => {
            const next = prev.filter((c) => c.id !== id);
            if (activeId === id) {
              setActiveId(next[0]?.id || null);
            }
            return next;
          });
        }}
      />
    </div>
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
