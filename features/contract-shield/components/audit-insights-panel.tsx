'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FilePlus2,
  GitCompareArrows,
  Lock,
  Plus,
  Scale,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { copyTextToClipboard, formatShortMoney } from '@/features/contract-shield/lib/format';
import { CONTRACT_LAW_PACKS } from '@/features/contract-shield/lib/vn-law-knowledge';
import type { PlaybookCheckResult } from '@/features/contract-shield/lib/playbook';
import type { ContractType, LegalAuditExtras, MissingClauseAlert } from '@/features/contract-shield/lib/types';
import { ExpandableText } from './ui/expandable-text';

interface AuditInsightsPanelProps {
  contractType: ContractType;
  extras?: LegalAuditExtras;
  insertedMissingIds: Record<string, boolean>;
  isPaywallLocked: boolean;
  playbookResults?: PlaybookCheckResult[];
  onOpenPlaybook?: () => void;
  onInsertMissingClause: (item: MissingClauseAlert) => void;
  onOpenPaywall: () => void;
  onNotify: (msg: string) => void;
}

type InsightTab = 'missing' | 'math' | 'authority';

export function AuditInsightsPanel({
  contractType,
  extras,
  insertedMissingIds,
  isPaywallLocked,
  playbookResults = [],
  onOpenPlaybook,
  onInsertMissingClause,
  onOpenPaywall,
  onNotify,
}: AuditInsightsPanelProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<InsightTab>('missing');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!extras) return null;

  const { financialSnapshot, mathAlerts, missingClauses, authorityWarnings, contradictions } = extras;
  const marketBenchmarks = extras.marketBenchmarks ?? [];
  const remainingMissing = missingClauses.filter((m) => !insertedMissingIds[m.id]);
  const violatedPlaybook = playbookResults.filter((r) => r.status === 'violated');
  const reviewPlaybook = playbookResults.filter((r) => r.status === 'review');
  const totalFindings =
    mathAlerts.length +
    remainingMissing.length +
    authorityWarnings.length +
    contradictions.length +
    violatedPlaybook.length;

  const pack = CONTRACT_LAW_PACKS[contractType];

  if (
    totalFindings === 0 &&
    financialSnapshot.estimatedTotalValueVnd === 0 &&
    marketBenchmarks.length === 0 &&
    playbookResults.length === 0
  ) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
      {/* ULTRA-COMPACT COLLAPSIBLE SUMMARY BAR */}
      <button
        type="button"
        onClick={() => {
          if (!open) {
            if (remainingMissing.length > 0) setTab('missing');
            else if (mathAlerts.length > 0 || marketBenchmarks.length > 0) setTab('math');
            else setTab('authority');
          }
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        className="w-full px-3.5 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#FAF9F6] hover:bg-stone-100/80 transition cursor-pointer text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
            <Scale className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900 truncate">
              Kiểm toán chuyên sâu • {pack.shortLabel}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {pack.primaryLaws.join(' • ')}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          {violatedPlaybook.length > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-600 text-white">
              {violatedPlaybook.length} Vi phạm Playbook
            </span>
          )}
          {mathAlerts.length > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
              {mathAlerts.length} Vượt ngưỡng luật
            </span>
          )}
          {remainingMissing.length > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
              {remainingMissing.length} Bẫy thiếu
            </span>
          )}
          {marketBenchmarks.length > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
              {marketBenchmarks.length} Chỉ số thị trường
            </span>
          )}
          {authorityWarnings.length + contradictions.length > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-sky-50 text-sky-800 border border-sky-200">
              {authorityWarnings.length + contradictions.length} Thẩm quyền / Chéo
            </span>
          )}
          <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-bold bg-white border border-stone-200 text-slate-700">
            <span>{open ? 'Thu gọn' : 'Mở xem'}</span>
            {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </div>
      </button>

      {/* COMPACT PLAYBOOK ALERT STRIP WHEN ANY RULE IS VIOLATED (VISIBLE EVEN COLLAPSED) */}
      {!open && violatedPlaybook.length > 0 && (
        <div className="px-3.5 py-2.5 bg-rose-50/75 border-t border-rose-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0 text-rose-900">
            <BookOpenCheck className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="font-bold truncate">
              My Playbook: Vi phạm {violatedPlaybook.map((v) => v.title).join(', ')}
            </span>
          </div>
          {onOpenPlaybook && (
            <button
              type="button"
              onClick={onOpenPlaybook}
              className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-white hover:bg-rose-100/70 text-rose-800 border border-rose-200 shrink-0 cursor-pointer"
            >
              Chỉnh Playbook
            </button>
          )}
        </div>
      )}

      {/* EXPANDED AUDIT CONTENT */}
      {open && (
        <div className="p-3.5 sm:p-4 border-t border-stone-200 space-y-3.5">
          {/* Playbook Compliance Strip inside expanded Audit panel */}
          {playbookResults.length > 0 && (
            <div
              className={`rounded-2xl border p-3 space-y-2 ${
                violatedPlaybook.length > 0
                  ? 'bg-rose-50/60 border-rose-200'
                  : reviewPlaybook.length > 0
                  ? 'bg-amber-50/50 border-amber-200'
                  : 'bg-emerald-50/60 border-emerald-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                  <BookOpenCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Đối chiếu My Playbook ({playbookResults.length - violatedPlaybook.length - reviewPlaybook.length}/{playbookResults.length} đạt)
                  </span>
                </div>
                {onOpenPlaybook && (
                  <button
                    type="button"
                    onClick={onOpenPlaybook}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-stone-100 text-slate-700 border border-stone-200 cursor-pointer"
                  >
                    Chỉnh Playbook
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {playbookResults.map((res) => (
                  <div
                    key={res.ruleId}
                    className="rounded-xl bg-white/95 border border-stone-200/80 px-2.5 py-2 flex flex-wrap items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-slate-900">{res.title}</span>
                        {res.matchedClauseCode && (
                          <span className="px-1.5 py-0.5 rounded bg-stone-100 text-[10px] font-mono font-bold text-slate-600">
                            {res.matchedClauseCode}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{res.reason}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border shrink-0 ${
                        res.status === 'violated'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : res.status === 'review'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {res.status === 'violated'
                        ? '✕ Vi phạm'
                        : res.status === 'review'
                        ? '● Cần rà thêm'
                        : '✓ Đạt chuẩn'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sub-tabs */}
          <div className="inline-flex bg-stone-100 p-0.5 rounded-xl border border-stone-200 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setTab('missing')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                tab === 'missing'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FilePlus2 className="w-3.5 h-3.5 text-amber-600" />
              <span>Bẫy thiếu ({remainingMissing.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('math')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                tab === 'math'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 text-rose-600" />
              <span>Ngưỡng luật &amp; Thị trường ({mathAlerts.length + marketBenchmarks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('authority')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                tab === 'authority'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-sky-600" />
              <span>Thẩm quyền ({authorityWarnings.length + contradictions.length})</span>
            </button>
          </div>

          {/* TAB 1: MISSING CLAUSES WITH 1-CLICK INSERT */}
          {tab === 'missing' && (
            <div className="space-y-2.5">
              {missingClauses.length === 0 ? (
                <p className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  ✓ Hợp đồng đã bao gồm đầy đủ các điều khoản bảo vệ cốt lõi theo danh mục kiểm tra của nhóm {pack.shortLabel}.
                </p>
              ) : (
                missingClauses.map((item) => {
                  const inserted = Boolean(insertedMissingIds[item.id]);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3.5 space-y-2 ${
                        inserted
                          ? 'bg-emerald-50/50 border-emerald-200'
                          : item.severity === 'danger'
                          ? 'bg-rose-50/40 border-rose-200'
                          : 'bg-amber-50/50 border-amber-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${
                                inserted
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-white text-amber-800 border-amber-300'
                              }`}
                            >
                              {inserted ? '✓ ĐÃ CHÈN VÀO HĐ' : 'BẪY THIẾU'}
                            </span>
                            <span className="text-xs font-extrabold text-slate-900">
                              {item.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {item.whyItMatters}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white border border-stone-200 text-sky-800 shrink-0">
                          ⚖️ {item.lawBadge}
                        </span>
                      </div>

                      <div className="rounded-xl bg-white border border-stone-200 p-2.5">
                        <div className="text-[10px] font-extrabold uppercase text-emerald-700 mb-1">
                          Điều khoản bảo vệ gợi ý chèn thêm:
                        </div>
                        <ExpandableText
                          collapsedLines={2}
                          className="text-xs text-slate-700 leading-relaxed"
                        >
                          {item.suggestedClauseText}
                        </ExpandableText>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          disabled={inserted}
                          onClick={() => {
                            if (isPaywallLocked) {
                              onOpenPaywall();
                              return;
                            }
                            onInsertMissingClause(item);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                            inserted
                              ? 'bg-emerald-100 text-emerald-800 cursor-default'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                          }`}
                        >
                          {isPaywallLocked ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : inserted ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>{inserted ? 'Đã chèn vào Hợp đồng' : 'Chèn vào cuối Hợp đồng'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isPaywallLocked) {
                              onOpenPaywall();
                              return;
                            }
                            copyTextToClipboard(
                              `${item.zaloRequest}\n\n[Đề xuất bổ sung — ${item.lawBadge}]: "${item.suggestedClauseText}"`
                            );
                            setCopiedId(item.id);
                            onNotify('Đã copy câu Zalo đề nghị bổ sung điều khoản ✓');
                            setTimeout(() => setCopiedId(null), 1800);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedId === item.id ? 'Đã copy' : 'Copy Zalo'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: FINANCIAL SNAPSHOT & LEGAL MATH CAP ALERTS */}
          {tab === 'math' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <MetricBox
                  label="Giá trị ước tính"
                  value={
                    financialSnapshot.estimatedTotalValueVnd > 0
                      ? formatShortMoney(financialSnapshot.estimatedTotalValueVnd)
                      : 'Chưa rõ'
                  }
                />
                <MetricBox
                  label="Đặt cọc"
                  value={
                    financialSnapshot.depositVnd > 0
                      ? `${formatShortMoney(financialSnapshot.depositVnd)}${
                          financialSnapshot.depositRatioPercent
                            ? ` (${financialSnapshot.depositRatioPercent}%)`
                            : ''
                        }`
                      : financialSnapshot.depositRatioPercent
                      ? `${financialSnapshot.depositRatioPercent}%`
                      : 'Không thấy'
                  }
                />
                <MetricBox
                  label="Mức phạt / Lãi"
                  value={
                    financialSnapshot.maxPenaltyPercent !== undefined
                      ? `Phạt ~${financialSnapshot.maxPenaltyPercent}%`
                      : financialSnapshot.annualInterestRatePercent !== undefined
                      ? `Lãi ~${financialSnapshot.annualInterestRatePercent}%/năm`
                      : 'Chưa thấy'
                  }
                />
                <MetricBox
                  label="Báo trước / Hoàn cọc"
                  value={
                    financialSnapshot.noticePeriodDays !== undefined
                      ? `Báo ${financialSnapshot.noticePeriodDays} ngày`
                      : financialSnapshot.depositRefundDays !== undefined
                      ? `Hoàn ${financialSnapshot.depositRefundDays} ngày`
                      : 'Chưa ghi'
                  }
                />
              </div>

              {mathAlerts.length === 0 ? (
                <p className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  ✓ Chưa phát hiện con số nào vi phạm ngưỡng trần luật định (5% BĐS / 8% Thương mại / 12% Xây dựng / 20% Lãi suất / 30 ngày báo trước).
                </p>
              ) : (
                <div className="space-y-2">
                  {mathAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="rounded-xl bg-rose-50/70 border border-rose-200 p-3 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                          {alert.title}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white border border-rose-200 text-rose-700">
                          ⚖️ {alert.lawBadge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{alert.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* MARKET BENCHMARK VN CARDS */}
              {marketBenchmarks.length > 0 && (
                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>So sánh mặt bằng thị trường VN ({marketBenchmarks.length})</span>
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {marketBenchmarks.map((bm) => {
                      const pill =
                        bm.status === 'market_standard'
                          ? {
                              label: 'Chuẩn thị trường',
                              cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                            }
                          : bm.status === 'above_market'
                          ? {
                              label: 'Cao hơn thông lệ',
                              cls: 'bg-amber-50 text-amber-800 border-amber-200',
                            }
                          : {
                              label: 'Bất lợi vượt mặt bằng',
                              cls: 'bg-rose-50 text-rose-700 border-rose-200',
                            };

                      return (
                        <div
                          key={bm.id}
                          className="rounded-xl bg-[#FAF9F6] border border-stone-200 p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-900 leading-snug">
                              {bm.metric}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border shrink-0 ${pill.cls}`}
                            >
                              {pill.label}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                            <div className="rounded-lg bg-white border border-stone-200/80 px-2.5 py-1.5">
                              <div className="text-[10px] font-bold text-slate-400 uppercase">
                                Hợp đồng này
                              </div>
                              <div className="font-extrabold text-slate-900 mt-0.5 tabular-nums">
                                {bm.contractValue}
                              </div>
                            </div>
                            <div className="rounded-lg bg-white border border-stone-200/80 px-2.5 py-1.5">
                              <div className="text-[10px] font-bold text-slate-400 uppercase">
                                Thông lệ VN
                              </div>
                              <div className="font-bold text-emerald-800 mt-0.5">
                                {bm.marketNorm}
                              </div>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-600 leading-relaxed flex items-start gap-1">
                            {bm.status === 'market_standard' && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            )}
                            <span>{bm.verdict}</span>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: AUTHORITY, NOTARIZATION & CONTRADICTIONS */}
          {tab === 'authority' && (
            <div className="space-y-2.5">
              {authorityWarnings.length === 0 && contradictions.length === 0 ? (
                <p className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  ✓ Không phát hiện cảnh báo thẩm quyền ký, hình thức công chứng hoặc mâu thuẫn chéo rõ ràng giữa các điều khoản.
                </p>
              ) : (
                <>
                  {authorityWarnings.map((w) => (
                    <div
                      key={w.id}
                      className={`rounded-xl border p-3 space-y-1 ${
                        w.severity === 'danger'
                          ? 'bg-rose-50/60 border-rose-200'
                          : 'bg-amber-50/60 border-amber-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          {w.title}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white border border-stone-200 text-sky-800">
                          ⚖️ {w.lawBadge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{w.detail}</p>
                    </div>
                  ))}

                  {contradictions.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl bg-rose-50/70 border border-rose-200 p-3 space-y-1"
                    >
                      <div className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                        <GitCompareArrows className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>
                          Mâu thuẫn chéo giữa {c.clauseCodeA} và {c.clauseCodeB}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{c.explanation}</p>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#FAF9F6] border border-stone-200 px-3 py-2">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5 truncate tabular-nums">
        {value}
      </div>
    </div>
  );
}
