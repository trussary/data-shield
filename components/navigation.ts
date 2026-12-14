import type { ComponentType } from "react";
import type { PlatformModuleId } from "@/components/modules/OverviewModule";
import {
  ClipboardCheck,
  Cookie,
  FileSignature,
  FileText,
  LayoutGrid,
  Radar,
  Scale,
  Shield,
} from "lucide-react";

export interface ModuleMeta {
  id: PlatformModuleId;
  /** Sidebar label — short and concrete. */
  label: string;
  /** One-line plain-language explanation of what the screen does. */
  hint: string;
  /** Workflow stage shown above the page title. */
  eyebrow: string;
  /** Page title. */
  title: string;
  /** Page sub-title: what the user gets from this screen. */
  description: string;
  icon: ComponentType<{ className?: string }>;
}

export const MODULE_META: Record<PlatformModuleId, ModuleMeta> = {
  overview: {
    id: "overview",
    label: "Tổng quan",
    hint: "Trạng thái & việc cần làm",
    eyebrow: "Điều hành",
    title: "Tổng quan tuân thủ",
    description:
      "Toàn bộ trạng thái hồ sơ, rủi ro đang mở và việc cần làm tiếp theo — gói gọn trong một màn hình.",
    icon: LayoutGrid,
  },
  webscan: {
    id: "webscan",
    label: "Quét website",
    hint: "Dữ liệu khách đang đi đâu?",
    eyebrow: "Bước 1 · Phát hiện",
    title: "Quét website",
    description:
      "Dán địa chỉ website để biết dữ liệu khách hàng đang được gửi tới đâu, tracker nào đang chạy và website còn thiếu gì.",
    icon: Radar,
  },
  dpia: {
    id: "dpia",
    label: "Hồ sơ DPIA & TIA",
    hint: "Bộ 4 biểu mẫu A05",
    eyebrow: "Bước 2 · Hồ sơ pháp lý",
    title: "Hồ sơ DPIA & TIA",
    description:
      "Khai báo 4 mục: doanh nghiệp, dữ liệu, hạ tầng, DPO. Hệ thống tự lập bộ 4 biểu mẫu A05 và bản TIA gửi Cục A05.",
    icon: FileText,
  },
  contract: {
    id: "contract",
    label: "Hợp đồng & DPA",
    hint: "Soát điều khoản nhà cung cấp",
    eyebrow: "Bước 3 · Đối tác",
    title: "Hợp đồng & phụ lục DPA",
    description:
      "Soát các điều khoản bảo vệ dữ liệu trong hợp đồng nhà cung cấp: thời hạn báo sự cố, cấm huấn luyện AI, xóa dữ liệu khi chấm dứt.",
    icon: FileSignature,
  },
  consent: {
    id: "consent",
    label: "Sổ cái đồng ý",
    hint: "Bằng chứng đồng ý SHA-256",
    eyebrow: "Bước 4 · Vận hành",
    title: "Sổ cái đồng ý",
    description:
      "Lưu bằng chứng người dùng đã đồng ý, niêm phong bằng chuỗi băm SHA-256 không thể sửa — sẵn sàng xuất trình khi thanh tra.",
    icon: Cookie,
  },
  dsar: {
    id: "dsar",
    label: "Yêu cầu dữ liệu",
    hint: "Hạn xử lý 48 giờ",
    eyebrow: "Bước 4 · Vận hành",
    title: "Yêu cầu dữ liệu (DSAR)",
    description:
      "Tiếp nhận, theo dõi và đóng yêu cầu truy cập / chỉnh sửa / xóa dữ liệu của khách hàng trong hạn 48 giờ theo luật.",
    icon: ClipboardCheck,
  },
  pii: {
    id: "pii",
    label: "PII Shield cho AI",
    hint: "Che dữ liệu trước khi gọi AI",
    eyebrow: "Bước 4 · Vận hành",
    title: "PII Shield cho AI",
    description:
      "Tự động che CCCD, số điện thoại, số tài khoản trước khi gửi dữ liệu sang OpenAI, Claude hay Gemini — rồi khôi phục an toàn khi cần.",
    icon: Shield,
  },
  marketplace: {
    id: "marketplace",
    label: "Luật sư & vDPO",
    hint: "Thẩm định & ký duyệt",
    eyebrow: "Chuyên gia",
    title: "Luật sư & vDPO",
    description:
      "Gửi hồ sơ cho luật sư thẩm định và ký duyệt, hoặc thuê vDPO đáp ứng chuẩn NĐ 356/2025 — theo dõi tiến độ ngay tại đây.",
    icon: Scale,
  },
};

export type NavGroupId = "exec" | "filing" | "ops" | "expert";

export const NAV_GROUPS: { id: NavGroupId; label: string; items: PlatformModuleId[] }[] = [
  { id: "exec", label: "Điều hành", items: ["overview"] },
  { id: "filing", label: "Hồ sơ & pháp lý", items: ["webscan", "dpia", "contract"] },
  { id: "ops", label: "Vận hành dữ liệu", items: ["consent", "dsar", "pii"] },
  { id: "expert", label: "Chuyên gia", items: ["marketplace"] },
];

export function getNavGroupForModule(
  id: PlatformModuleId
): { id: NavGroupId; label: string } | undefined {
  const group = NAV_GROUPS.find((g) => g.items.includes(id));
  return group ? { id: group.id, label: group.label } : undefined;
}
