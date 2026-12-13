export type ScenarioId = "hr" | "support" | "legal" | "devops" | "custom";

export interface EnterpriseScenario {
  id: Exclude<ScenarioId, "custom">;
  shortTitle: string;
  department: string;
  targetApp: string;
  riskTag: string;
  description: string;
  prompt: string;
}

export const ENTERPRISE_SCENARIOS: EnterpriseScenario[] = [
  {
    id: "hr",
    shortTitle: "Nhân sự & Lương",
    department: "HR & C&B",
    targetApp: "ChatGPT Enterprise / GPT-4o (US)",
    riskTag: "CCCD + STK Techcombank + Bảng lương",
    description: "Dán CV ứng viên & đề xuất lương nhờ AI soạn hợp đồng lao động",
    prompt: `Nhờ soạn giúp Hợp đồng lao động chính thức & Thư mời nhận việc (Offer Letter) cho ứng viên Senior Backend Engineer theo thông tin sau:

- Họ và tên: Nguyễn Văn Hưng
- Số CCCD: 001092018472 (Cấp tại Cục CS QLHC về TTXH)
- Số điện thoại: 0912.847.392
- Email cá nhân: hung.nguyenvan92@gmail.com
- Địa chỉ thường trú: Số 42 Ngõ 165 Cầu Giấy, Phường Dịch Vọng, Quận Cầu Giấy, TP. Hà Nội
- Mức lương Gross chính thức: 48.500.000 VNĐ/tháng (thử việc 85%, thưởng hiệu suất tối đa 120.000.000 VNĐ/năm)
- Tài khoản nhận lương Techcombank: 19036842195018

Vui lòng soạn điều khoản bảo mật thông tin, lịch trả lương ngày 05 hàng tháng và giữ nguyên đầy đủ thông tin định danh để phòng nhân sự in ký ngay.`,
  },
  {
    id: "support",
    shortTitle: "CSKH Y tế",
    department: "Customer Support API",
    targetApp: "OpenAI API (US-East)",
    riskTag: "Bệnh án + Mã BHYT + Hoàn phí VCB",
    description: "Ticket khiếu nại y tế nhạy cảm bắn qua API OpenAI tại Mỹ",
    prompt: `Soạn email phản hồi khẩn cấp và xác nhận hoàn phí bảo hiểm cho ticket #CS-99421:

- Khách hàng / Bệnh nhân: Trần Thị Minh Châu
- CCCD: 079194028195 | SĐT: +84 908 731 445
- Email: minhchau.tran@vinacare.vn
- Mã BHYT: DN4792108492103
- Chẩn đoán y khoa: tiểu đường tuýp 2 và tăng huyết áp độ 2 (điều trị nội trú 05 ngày)
- Số tiền bồi thường viện phí đã duyệt: 24.800.000 VNĐ
- Hoàn về STK Vietcombank: 0071001284950
- Địa chỉ gửi hồ sơ bản cứng: Căn hộ B14-08 Vinhomes Central Park, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh

Yêu cầu giọng văn chuyên nghiệp, đồng cảm, xác nhận giải ngân trong 24h làm việc.`,
  },
  {
    id: "legal",
    shortTitle: "Pháp chế M&A",
    department: "Legal & M&A",
    targetApp: "Claude 3.7 Sonnet (US-West)",
    riskTag: "MST + Công nợ M&A 18,5 tỷ + BIDV",
    description: "Rà soát phụ lục hợp đồng M&A & công nợ đại lý mật",
    prompt: `Rà soát rủi ro pháp lý và soạn Phụ lục đối soát công nợ chuyển nhượng cổ phần (M&A) giữa hai bên:

- Đại diện Bên Bán: Lê Quốc Khánh (CCCD: 034085009184, SĐT: 0983 412 908)
- Giám đốc tài chính xác nhận: Phạm Thị Lan Anh (Email: lananh.pham@mekongholdings.vn)
- Mã số thuế doanh nghiệp: 0314829104-001
- Địa chỉ trụ sở & nhận thông báo: Số 18 Đường Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh
- Tổng giá trị công nợ cần đối soát: 18.500.000.000 VNĐ (trong đó khoản đặt cọc M&A đã chuyển là 4.200.000.000 VNĐ)
- Tài khoản phong tỏa BIDV: 31410002948105

Hãy chỉ ra 3 rủi ro thanh toán trọng yếu và soạn khung Phụ lục xác nhận công nợ để hai bên ký đóng dấu.`,
  },
  {
    id: "devops",
    shortTitle: "Dev / Cursor (.env)",
    department: "Engineering & DevOps",
    targetApp: "Cursor / Claude Code (MCP)",
    riskTag: ".env + Postgres URI + VNPay Secret",
    description: "Lập trình viên dán file .env & log giao dịch khách vào Cursor để debug",
    prompt: `Debug giúp mình lỗi timeout webhook thanh toán VNPay khi đối soát giao dịch của khách hàng trong Cursor:

# .env.production (trích đoạn cấu hình server)
DATABASE_URL=postgresql://admin_prod:VnPay@2026#Secure!@10.24.0.15:5432/billing_vn
VNPAY_HASH_SECRET=VNP98A7F2C4E1B6D83F0A219C7E4B812
OPENAI_API_KEY=sk-proj-9kL2mN8pQ4rS7tU1vW5xY3zA6bC9dE2fG4hJ7kM0nP
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE

# Log lỗi thực tế (14:05:12)
User: Nguyễn Hoàng Nam | CCCD: 079094012839 | SĐT: 0909.812.456 | STK Vietcombank: 0071001982734
Amount: 15.600.000 VNĐ — Error: ETIMEDOUT khi gọi IPN callback.

Đề xuất đoạn code retry idempotent bằng TypeScript và cách cấu hình connection pool an toàn.`,
  },
];

export interface TargetLlmModel {
  id: string;
  label: string;
  provider: string;
  region: string;
  endpoint: string;
}

export const TARGET_LLM_MODELS: TargetLlmModel[] = [
  {
    id: "gpt-4o",
    label: "GPT-4o",
    provider: "OpenAI",
    region: "US-East (Virginia)",
    endpoint: "https://api.openai.com/v1/chat/completions",
  },
  {
    id: "claude-3-7-sonnet",
    label: "Claude 3.7 Sonnet",
    provider: "Anthropic",
    region: "US-West (Oregon)",
    endpoint: "https://api.anthropic.com/v1/messages",
  },
  {
    id: "gemini-2-5-pro",
    label: "Gemini 2.5 Pro",
    provider: "Google Cloud",
    region: "US-Central (Iowa)",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro",
  },
];
