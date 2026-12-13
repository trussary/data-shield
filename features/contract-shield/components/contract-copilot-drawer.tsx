'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Lightbulb,
  Loader2,
  MessageSquareReply,
  RotateCcw,
  Scale,
  Send,
  Sparkles,
} from 'lucide-react';
import { Drawer } from './ui/drawer';
import { readJsonResponse } from '@/features/contract-shield/lib/http';
import { copyTextToClipboard } from '@/features/contract-shield/lib/format';
import { CONTRACT_LAW_PACKS } from '@/features/contract-shield/lib/vn-law-knowledge';
import type { ClauseViewItem, ContractDocument, Perspective } from '@/features/contract-shield/lib/types';

type CopilotMode = 'qa' | 'counter_zalo';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: CopilotMode;
  text: string;
  suggestedZaloReply?: string;
  citedLaws?: string[];
  actionTip?: string;
  engine?: 'gemini' | 'heuristic';
}

interface ChatApiResponse {
  answer: string;
  suggestedZaloReply?: string;
  citedLaws?: string[];
  actionTip?: string;
  engine?: 'gemini' | 'heuristic';
}

interface ContractCopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  contract: ContractDocument;
  clausesView: ClauseViewItem[];
  perspective: Perspective;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onNotify: (msg: string) => void;
}

export function ContractCopilotDrawer({
  open,
  onClose,
  contract,
  clausesView,
  perspective,
  initialPrompt,
  onConsumeInitialPrompt,
  onNotify,
}: ContractCopilotDrawerProps) {
  const [mode, setMode] = useState<CopilotMode>('qa');
  const [messagesByContract, setMessagesByContract] = useState<Record<string, ChatMessage[]>>({});
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const pack = CONTRACT_LAW_PACKS[contract.contractType];
  const defendingLabel = perspective === 'sideB' ? pack.sideBLabel : pack.sideALabel;

  const messages = useMemo(
    () => messagesByContract[contract.id] || [],
    [messagesByContract, contract.id]
  );

  const auditSummary = useMemo(() => {
    const extras = contract.auditExtras;
    if (!extras) return undefined;
    const parts: string[] = [];
    if (extras.mathAlerts.length > 0) {
      parts.push(`${extras.mathAlerts.length} cảnh báo vượt ngưỡng luật`);
    }
    if (extras.missingClauses.length > 0) {
      parts.push(`${extras.missingClauses.length} bẫy thiếu điều khoản`);
    }
    if (extras.authorityWarnings.length > 0) {
      parts.push(`${extras.authorityWarnings.length} cảnh báo thẩm quyền/công chứng`);
    }
    return parts.length > 0 ? parts.join(', ') : undefined;
  }, [contract.auditExtras]);

  const suggestedQuestions = useMemo(() => {
    const topClause =
      clausesView.find((c) => c.level === 'danger') ||
      clausesView.find((c) => c.level === 'warning') ||
      clausesView[0];

    if (mode === 'counter_zalo') {
      return [
        `Hợp đồng này là mẫu chung của bên anh/chị từ trước đến giờ, không sửa từng điều khoản được đâu em nhé!`,
        `Yên tâm đi em, anh/chị làm ăn uy tín trước giờ không bao giờ làm khó đâu, cứ ký theo mẫu này cho nhanh.`,
        topClause
          ? `Mục ${topClause.code} bên anh không giảm được đâu, em đồng ý thì mình chốt cọc trong hôm nay nhé.`
          : `Bên anh không nhận sửa thêm phụ lục đâu em, em xem chốt sớm nhé.`,
      ];
    }

    return [
      topClause
        ? `Đối tác từ chối sửa ${topClause.code}, tôi nên trả lời thế nào?`
        : `Nếu đối tác không chịu sửa câu chữ, tôi nên đàm phán ra sao?`,
      `Tính kịch bản xấu nhất nếu dừng sớm tôi mất bao nhiêu tiền?`,
      `Có điều khoản nào vô hiệu theo luật VN không?`,
      `Viết nhanh 1 đoạn phụ lục bảo vệ khoản đặt cọc`,
    ];
  }, [clausesView, mode]);

  const sendQuestion = useCallback(
    async (rawQuestion: string, overrideMode?: CopilotMode) => {
      const trimmed = rawQuestion.trim();
      if (!trimmed || loading) return;

      const activeMode = overrideMode ?? mode;
      const userMsg: ChatMessage = {
        id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        mode: activeMode,
        text: trimmed,
      };

      const prevHistory = (messagesByContract[contract.id] || [])
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessagesByContract((prev) => ({
        ...prev,
        [contract.id]: [...(prev[contract.id] || []), userMsg],
      }));
      setInput('');
      setError(null);
      setLoading(true);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: trimmed,
            mode: activeMode,
            perspective,
            history: prevHistory,
            contract: {
              docTitle: contract.docTitle,
              docNumber: contract.docNumber,
              contractType: contract.contractType,
              parties: contract.parties,
              preamble: contract.preamble,
              auditSummary,
              clauses: clausesView.map((c) => ({
                code: c.code,
                title: c.title,
                originalText: c.originalText,
                activeText: c.activeText,
                level: c.level,
                riskVnd: c.riskVnd,
                lawBadge: c.p.lawBadge,
                oneLineRisk: c.p.oneLineRisk,
              })),
            },
          }),
        });

        const data = await readJsonResponse<ChatApiResponse>(
          res,
          'Không thể kết nối Trợ lý Luật sư AI lúc này.'
        );

        const aiMsg: ChatMessage = {
          id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          mode: activeMode,
          text: data.answer,
          suggestedZaloReply: data.suggestedZaloReply || '',
          citedLaws: Array.isArray(data.citedLaws) ? data.citedLaws : [],
          actionTip: data.actionTip || '',
          engine: data.engine,
        };

        setMessagesByContract((prev) => ({
          ...prev,
          [contract.id]: [...(prev[contract.id] || []), aiMsg],
        }));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Có lỗi xảy ra khi hỏi Trợ lý AI. Vui lòng thử lại.'
        );
      } finally {
        setLoading(false);
      }
    },
    [loading, mode, messagesByContract, contract, perspective, auditSummary, clausesView]
  );

  useEffect(() => {
    if (open && initialPrompt && initialPrompt.trim().length > 0 && !loading) {
      const promptToSend = initialPrompt.trim();
      setMode('qa');
      onConsumeInitialPrompt?.();
      void sendQuestion(promptToSend, 'qa');
    }
  }, [open, initialPrompt, loading, onConsumeInitialPrompt, sendQuestion]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
    return () => clearTimeout(timer);
  }, [messages.length, loading, open]);

  const handleCopyReply = (msgId: string, replyText: string) => {
    copyTextToClipboard(replyText);
    setCopiedMsgId(msgId);
    onNotify('Đã copy tin nhắn phản hồi Zalo ✓');
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleResetChat = () => {
    setMessagesByContract((prev) => ({ ...prev, [contract.id]: [] }));
    setError(null);
    onNotify('Đã làm mới hội thoại với Luật sư AI');
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      widthClass="sm:max-w-lg"
      title="Trợ Lý Luật Sư AI & Phản Biện Zalo"
      icon={<Bot className="w-4 h-4 text-emerald-600 shrink-0" />}
    >
      <div className="flex flex-col min-h-full gap-3">
        {/* Context strip + Mode toggle */}
        <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200 p-3 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-500 truncate">
                Đang bảo vệ: <span className="text-slate-900">{defendingLabel}</span>
              </div>
              <div className="text-xs font-extrabold text-slate-900 truncate">
                {contract.docTitle}
              </div>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleResetChat}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white hover:bg-stone-100 text-slate-600 border border-stone-200 shrink-0 cursor-pointer transition"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Làm mới hội thoại</span>
              </button>
            )}
          </div>

          {/* Mode Toggle Pill */}
          <div className="grid grid-cols-2 gap-1 bg-stone-200/70 p-0.5 rounded-xl border border-stone-200">
            <button
              type="button"
              onClick={() => setMode('qa')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === 'qa'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Scale className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">Hỏi đáp pháp lý</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('counter_zalo')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === 'counter_zalo'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquareReply className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="truncate">Phản biện tin Zalo đối tác</span>
            </button>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 space-y-3">
          {messages.length === 0 ? (
            <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3 shadow-sm">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                    {mode === 'counter_zalo'
                      ? 'Dán tin nhắn đối tác vừa từ chối trên Zalo'
                      : 'Hỏi bất cứ điều gì về hợp đồng đang mở'}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {mode === 'counter_zalo'
                      ? 'AI sẽ bóc tách lý lẽ đối tác dựa trên từng điều khoản và luật VN 2024–2026, rồi soạn sẵn câu đáp khéo để copy gửi lại ngay.'
                      : 'AI nắm rõ toàn bộ các điều khoản, mức rủi ro VNĐ và căn cứ luật của hợp đồng này để trả lời sát thực tế nhất.'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {mode === 'counter_zalo'
                    ? 'Ví dụ câu từ chối phổ biến (bấm để thử)'
                    : 'Gợi ý câu hỏi nhanh (1 chạm)'}
                </div>
                <div className="flex flex-col gap-1.5">
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={loading}
                      onClick={() => void sendQuestion(q)}
                      className="text-left px-3 py-2 rounded-xl bg-[#FAF9F6] hover:bg-emerald-50/70 border border-stone-200 hover:border-emerald-300 text-xs font-semibold text-slate-700 hover:text-emerald-950 transition cursor-pointer disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[88%] rounded-2xl rounded-tr-md bg-slate-900 text-white px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed shadow-sm">
                      {msg.mode === 'counter_zalo' && (
                        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300 mb-1">
                          Tin Zalo đối tác gửi
                        </div>
                      )}
                      <p className="whitespace-pre-line">{msg.text}</p>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full rounded-2xl rounded-tl-md bg-white border border-stone-200 p-3.5 space-y-2.5 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-700">
                          <Bot className="w-3.5 h-3.5" />
                          <span>Luật sư AI HopDongShield</span>
                        </span>
                        {msg.engine === 'heuristic' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-stone-100 text-slate-500 border border-stone-200">
                            Chế độ nhanh
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-[13px] text-slate-800 leading-relaxed whitespace-pre-line">
                        {msg.text}
                      </p>

                      {msg.citedLaws && msg.citedLaws.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citedLaws.map((law) => (
                            <span
                              key={law}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-[#FAF9F6] text-sky-800 border border-sky-200"
                            >
                              ⚖️ {law}
                            </span>
                          ))}
                        </div>
                      )}

                      {msg.actionTip && (
                        <div className="rounded-xl bg-amber-50/80 border border-amber-200 px-3 py-2 flex items-start gap-2">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <div className="text-xs text-amber-950 leading-relaxed">
                            <span className="font-extrabold">Nên làm ngay: </span>
                            {msg.actionTip}
                          </div>
                        </div>
                      )}

                      {msg.suggestedZaloReply && msg.suggestedZaloReply.trim().length > 0 && (
                        <div className="rounded-xl bg-sky-50/80 border border-sky-200 p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold text-sky-900">
                              💬 Gợi ý câu nhắn Zalo gửi đối tác
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyReply(msg.id, msg.suggestedZaloReply || '')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                                copiedMsgId === msg.id
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm'
                              }`}
                            >
                              {copiedMsgId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Đã copy</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy gửi Zalo</span>
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-xs text-sky-950 italic leading-relaxed whitespace-pre-line bg-white/80 rounded-lg border border-sky-200/80 p-2.5">
                            &ldquo;{msg.suggestedZaloReply}&rdquo;
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}

              {loading && (
                <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200 px-3.5 py-3 flex items-center gap-2 text-xs font-semibold text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
                  <span>Đang đối chiếu hợp đồng &amp; luật Việt Nam 2024–2026...</span>
                </div>
              )}

              {/* Quick follow-up chips when conversation already started */}
              {!loading && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {suggestedQuestions.slice(0, 2).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendQuestion(q)}
                      className="px-2.5 py-1 rounded-xl bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200 text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer text-left"
                    >
                      {q.length > 56 ? `${q.slice(0, 56)}…` : q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Sticky Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="sticky bottom-0 pt-2 bg-white border-t border-stone-200/80 space-y-2 shrink-0"
        >
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendQuestion(input);
                }
              }}
              maxLength={2000}
              placeholder={
                mode === 'counter_zalo'
                  ? 'Dán nguyên văn tin nhắn Zalo đối tác vừa từ chối/phản hồi...'
                  : 'Đặt câu hỏi pháp lý hoặc nhờ viết đoạn thỏa thuận bổ sung...'
              }
              className="flex-1 resize-none rounded-xl bg-[#FAF9F6] border border-stone-300 focus:border-emerald-600 focus:bg-white focus:outline-none px-3 py-2 text-base sm:text-xs text-slate-900 leading-relaxed"
            />
            <button
              type="submit"
              disabled={loading || input.trim().length === 0}
              className="h-10 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50 shrink-0"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Gửi</span>
                </>
              )}
            </button>
          </div>
          <p className="text-[10px] text-slate-400 leading-snug">
            Tham khảo theo pháp luật Việt Nam hiện hành, không thay thế tư vấn pháp lý chính thức của luật sư.
          </p>
        </form>
      </div>
    </Drawer>
  );
}
