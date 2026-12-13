export interface DpaTrapFinding {
  id: string;
  title: string;
  severity: "critical" | "high" | "ok";
  legalRef: string;
  diagnosis: string;
  fairClauseSuggestion?: string;
}

export interface DpaAnalysisResult {
  safetyScore: number;
  findings: DpaTrapFinding[];
}

export function analyzeDpaContract(rawText: string): DpaAnalysisResult {
  const text = rawText.toLowerCase();
  const findings: DpaTrapFinding[] = [];

  // 1. 72h Breach Notification Trap
  const breachClauses = rawText
    .split(/[\n\r.!?]+/)
    .filter((s) => /thông báo|sự cố|rò rỉ|vi phạm bảo mật/i.test(s));
  const has72h =
    /(?:24|48|72)\s*(?:giờ|h|hours)/i.test(rawText) ||
    breachClauses.some((s) => /thông báo/i.test(s) && /(?:sự cố|rò rỉ|bảo mật)/i.test(s));
  const hasSlowNotice = breachClauses.some(
    (s) =>
      /thông báo/i.test(s) &&
      /7\s*ngày|14\s*ngày|30\s*ngày|khi thuận tiện/i.test(s)
  );
  if (!has72h || hasSlowNotice) {
    findings.push({
      id: "trap-breach-72h",
      title: hasSlowNotice
        ? "Bẫy thời hạn báo sự cố chậm (Vượt trần 72 giờ A05)"
        : "Thiếu điều khoản thông báo rò rỉ dữ liệu trong 24–48 giờ",
      severity: "critical",
      legalRef: "Điều 23 Luật 91/2025/QH15",
      diagnosis:
        "Doanh nghiệp chỉ có tối đa 72 giờ để báo cáo Cục A05. Nếu nhà cung cấp không cam kết báo trong 24–48 giờ, doanh nghiệp sẽ chắc chắn bị trễ hạn luật định.",
      fairClauseSuggestion:
        "\"Bên Xử lý dữ liệu cam kết thông báo bằng văn bản cho Bên Kiểm soát chậm nhất trong vòng 24 giờ kể từ khi phát hiện sự cố rò rỉ/truy cập trái phép dữ liệu cá nhân, kèm mô tả phạm vi ảnh hưởng để Bên Kiểm soát kịp báo cáo Cục A05 trong hạn 72 giờ.\"",
    });
  } else {
    findings.push({
      id: "trap-breach-72h",
      title: "Đã có cam kết thông báo sự cố kịp thời",
      severity: "ok",
      legalRef: "Điều 23 Luật 91/2025/QH15",
      diagnosis: "Hợp đồng đã ghi nhận nghĩa vụ thông báo sự cố rò rỉ dữ liệu phù hợp mốc 72 giờ.",
    });
  }

  // 2. AI Training / Secondary Commercial Use Trap
  const allowsTraining =
    /huấn luyện|train(ing)?\s+(model|ai)|cải thiện sản phẩm|mục đích thương mại khác/i.test(
      rawText
    ) && !/không\s+(sử dụng|dùng).*huấn luyện|zero data retention/i.test(rawText);
  if (allowsTraining) {
    findings.push({
      id: "trap-ai-training",
      title: "Bẫy cho phép đối tác dùng dữ liệu khách hàng để huấn luyện AI",
      severity: "critical",
      legalRef: "Điều 9 & 25 Luật 91/2025/QH15",
      diagnosis:
        "Điều khoản cho phép bên cung cấp dùng dữ liệu đầu vào để cải thiện/huấn luyện mô hình AI vi phạm nguyên tắc giới hạn mục đích và dễ bị Cục A05 bác Hồ sơ TIA.",
      fairClauseSuggestion:
        "\"Bên Xử lý dữ liệu chỉ được xử lý dữ liệu cá nhân theo đúng chỉ thị của Bên Kiểm soát và tuyệt đối KHÔNG sử dụng dữ liệu đầu vào để huấn luyện, tinh chỉnh mô hình AI hoặc chia sẻ cho mục đích thương mại riêng.\"",
    });
  } else {
    findings.push({
      id: "trap-ai-training",
      title: "Không phát hiện điều khoản dùng dữ liệu huấn luyện AI trái phép",
      severity: "ok",
      legalRef: "Điều 9 Luật 91/2025/QH15",
      diagnosis: "Phạm vi sử dụng dữ liệu không chứa điều khoản mở rộng sang huấn luyện AI.",
    });
  }

  // 3. Deletion / Return on Termination
  const hasDeletion =
    /xóa\s*(toàn bộ|dữ liệu|bản sao)|trả lại dữ liệu|hủy dữ liệu/i.test(rawText);
  if (!hasDeletion) {
    findings.push({
      id: "trap-deletion",
      title: "Thiếu nghĩa vụ xóa hoặc hoàn trả dữ liệu khi chấm dứt hợp đồng",
      severity: "high",
      legalRef: "Điều 25 Luật 91/2025 & Mẫu 03 TIA",
      diagnosis:
        "Hồ sơ TIA nộp Cục A05 bắt buộc chứng minh bên nhận dữ liệu phải xóa/trả lại toàn bộ bản sao khi kết thúc hợp đồng dịch vụ.",
      fairClauseSuggestion:
        "\"Trong vòng 30 ngày kể từ ngày chấm dứt Hợp đồng, Bên Xử lý dữ liệu có nghĩa vụ hoàn trả hoặc xóa vĩnh viễn toàn bộ dữ liệu cá nhân và các bản sao lưu, đồng thời gửi Giấy xác nhận đã xóa dữ liệu.\"",
    });
  } else {
    findings.push({
      id: "trap-deletion",
      title: "Đã quy định nghĩa vụ xóa/hoàn trả dữ liệu khi chấm dứt",
      severity: "ok",
      legalRef: "Mẫu 03 TIA — NĐ 356/2025",
      diagnosis: "Đáp ứng yêu cầu bắt buộc về vòng đời dữ liệu khi kết thúc hợp đồng.",
    });
  }

  // 4. Unauthorized Sub-processor Transfer
  const hasSubProcessorControl =
    /bên xử lý phụ|sub-?processor|bên thứ ba.*chấp thuận|đồng ý bằng văn bản/i.test(rawText);
  if (!hasSubProcessorControl) {
    findings.push({
      id: "trap-subprocessor",
      title: "Chưa ràng buộc quyền kiểm soát Bên xử lý phụ (Sub-processor)",
      severity: "high",
      legalRef: "NĐ 356/2025/NĐ-CP",
      diagnosis:
        "Nếu đối tác tự ý chuyển dữ liệu sang máy chủ nước thứ 3 mà không báo trước, doanh nghiệp sẽ phát sinh vi phạm chuyển dữ liệu xuyên biên giới ngoài khai báo TIA.",
      fairClauseSuggestion:
        "\"Bên Xử lý dữ liệu không được ủy thác hoặc chuyển dữ liệu cá nhân cho bất kỳ bên xử lý phụ (sub-processor) nào nếu chưa thông báo trước tối thiểu 15 ngày và được Bên Kiểm soát chấp thuận bằng văn bản.\"",
    });
  } else {
    findings.push({
      id: "trap-subprocessor",
      title: "Có cơ chế kiểm soát Bên xử lý phụ (Sub-processor)",
      severity: "ok",
      legalRef: "NĐ 356/2025/NĐ-CP",
      diagnosis: "Hợp đồng đã kiểm soát việc chuyển tiếp dữ liệu cho bên thứ ba.",
    });
  }

  // 5. Liability & Indemnity for Data Breach
  const hasLiabilityCapTrap =
    /miễn trừ mọi trách nhiệm|không chịu trách nhiệm.*rò rỉ|tối đa.*1 tháng phí/i.test(rawText);
  if (hasLiabilityCapTrap) {
    findings.push({
      id: "trap-liability",
      title: "Bẫy miễn trừ trách nhiệm bồi thường khi lộ lọt dữ liệu",
      severity: "critical",
      legalRef: "Điều 25 Luật 91/2025 & NĐ 330/2026",
      diagnosis:
        "Mức phạt hành chính lên tới 5% doanh thu nhưng hợp đồng lại miễn trừ trách nhiệm cho nhà cung cấp khi xảy ra lộ lọt do lỗi bảo mật của họ.",
      fairClauseSuggestion:
        "\"Giới hạn trách nhiệm không áp dụng đối với thiệt hại phát sinh từ vi phạm nghĩa vụ bảo mật dữ liệu cá nhân, lỗi cố ý hoặc làm lộ lọt dữ liệu do không duy trì biện pháp kỹ thuật đã cam kết.\"",
    });
  } else {
    findings.push({
      id: "trap-liability",
      title: "Không phát hiện điều khoản miễn trừ trách nhiệm bảo mật bất hợp lý",
      severity: "ok",
      legalRef: "Điều 25 Luật 91/2025",
      diagnosis: "Không có điều khoản trốn tránh trách nhiệm bồi thường do rò rỉ dữ liệu.",
    });
  }

  const criticalCount = findings.filter((f) => f.severity === "critical").length;
  const highCount = findings.filter((f) => f.severity === "high").length;
  const safetyScore = Math.max(15, 100 - criticalCount * 26 - highCount * 16);

  return { safetyScore, findings };
}

export const SAMPLE_RISKY_DPA = `PHỤ LỤC XỬ LÝ DỮ LIỆU (DPA) — MẪU NHÀ CUNG CẤP SAAS
Điều 1. Phạm vi xử lý: Bên B cung cấp nền tảng CRM và trợ lý AI xử lý thông tin khách hàng của Bên A.
Điều 2. Quyền sử dụng dữ liệu: Bên B được quyền sử dụng dữ liệu tương tác và nội dung nhập liệu để cải thiện sản phẩm và huấn luyện mô hình AI của Bên B.
Điều 3. Thông báo sự cố: Khi phát hiện sự cố bảo mật, Bên B sẽ thông báo cho Bên A trong vòng 14 ngày hoặc khi thuận tiện sau khi hoàn tất điều tra nội bộ.
Điều 4. Giới hạn trách nhiệm: Bên B được miễn trừ mọi trách nhiệm bồi thường đối với các thiệt hại gián tiếp hoặc phạt hành chính phát sinh từ việc rò rỉ dữ liệu. Mức bồi thường tối đa bằng 1 tháng phí dịch vụ.`;
