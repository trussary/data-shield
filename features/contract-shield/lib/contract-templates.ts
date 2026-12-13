import { buildLegalAuditExtras } from './legal-validator';
import type { ContractClause, ContractDocument, ContractType, PerspectiveAnalysis } from './types';

export type TemplateId = 'deposit' | 'lease' | 'freelance' | 'labor' | 'bcc';

export interface TemplateFieldSpec {
  key: string;
  label: string;
  placeholder: string;
  type?: 'text' | 'number' | 'date';
  defaultValue: string;
  half?: boolean;
}

export interface ContractTemplateSpec {
  id: TemplateId;
  name: string;
  subtitle: string;
  badge: string;
  contractType: ContractType;
  primaryLaws: string[];
  fields: TemplateFieldSpec[];
}

function getTodayIso(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatViDate(isoOrText: string): string {
  const trimmed = isoOrText.trim();
  const m = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return trimmed || '…/…/2026';
}

export const CONTRACT_TEMPLATES: ContractTemplateSpec[] = [
  {
    id: 'deposit',
    name: 'Hợp đồng Đặt cọc (Thuê / Mua bán BĐS)',
    subtitle: 'Phạt cọc đối xứng Điều 328 BLDS, hoàn cọc 100% khi lỗi pháp lý gốc/quy hoạch, lịch công chứng rõ ràng.',
    badge: 'Đặt cọc BĐS',
    contractType: 'real_estate_transfer',
    primaryLaws: ['Điều 328 BLDS 2015', 'Luật Đất đai 2024', 'Luật HNGĐ 2014'],
    fields: [
      {
        key: 'partyA',
        label: 'Bên A (Bên nhận cọc / Chủ tài sản)',
        placeholder: 'VD: Ông Nguyễn Văn A (và vợ là Bà Trần Thị X)',
        defaultValue: 'Ông Nguyễn Văn A (cùng vợ/đồng sở hữu theo Giấy chứng nhận)',
        half: true,
      },
      {
        key: 'partyB',
        label: 'Bên B (Bên đặt cọc / Bên mua-thuê)',
        placeholder: 'VD: Bà Lê Thị B',
        defaultValue: 'Bà Lê Thị B',
        half: true,
      },
      {
        key: 'propertyDesc',
        label: 'Tài sản & Địa chỉ / Số Sổ hồng',
        placeholder: 'VD: Căn hộ A12.05, 123 Nguyễn Hữu Cảnh, Q. Bình Thạnh, TP.HCM',
        defaultValue: 'Nhà ở/Quyền sử dụng đất tại số 128 Nguyễn Văn Trỗi, Q. Phú Nhuận, TP.HCM (Sổ hồng số CS-2026)',
      },
      {
        key: 'totalValue',
        label: 'Tổng giá trị giao dịch (VNĐ)',
        placeholder: 'VD: 4.500.000.000 VNĐ',
        defaultValue: '4.500.000.000 VNĐ',
        half: true,
      },
      {
        key: 'depositAmount',
        label: 'Số tiền đặt cọc (VNĐ)',
        placeholder: 'VD: 200.000.000 VNĐ',
        defaultValue: '200.000.000 VNĐ',
        half: true,
      },
      {
        key: 'notaryDeadline',
        label: 'Thời hạn ký công chứng / Hợp đồng chính',
        placeholder: 'VD: 30 ngày kể từ ngày ký',
        defaultValue: '30 ngày kể từ ngày ký (chậm nhất trước 17h00 ngày hết hạn)',
        half: true,
      },
      {
        key: 'signDate',
        label: 'Ngày ký dự kiến',
        type: 'date',
        placeholder: '2026-03-15',
        defaultValue: getTodayIso(),
        half: true,
      },
    ],
  },
  {
    id: 'lease',
    name: 'Hợp đồng Thuê Nhà ở / Mặt bằng Kinh doanh',
    subtitle: 'Trần tăng giá ≤ 8%/năm, điện nước đúng giá Nhà nước, báo trước 30–60 ngày, hoàn cọc trong 5 ngày làm việc.',
    badge: 'Thuê nhà / MB',
    contractType: 'residential_lease',
    primaryLaws: ['Luật Nhà ở 2023', 'BLDS 2015', 'Nghị định 17/2022'],
    fields: [
      {
        key: 'partyA',
        label: 'Bên A (Bên cho thuê / Chủ nhà)',
        placeholder: 'VD: Ông Trần Minh C',
        defaultValue: 'Ông Trần Minh C',
        half: true,
      },
      {
        key: 'partyB',
        label: 'Bên B (Bên thuê)',
        placeholder: 'VD: Chị Phạm Thu D / Công ty TNHH ...',
        defaultValue: 'Bà Phạm Thu D',
        half: true,
      },
      {
        key: 'address',
        label: 'Địa chỉ nhà / căn hộ / mặt bằng cho thuê',
        placeholder: 'VD: Căn hộ B08-12 Vinhomes Grand Park, TP. Thủ Đức',
        defaultValue: 'Căn hộ B08-12, đường Nguyễn Xiển, TP. Thủ Đức, TP.HCM',
      },
      {
        key: 'monthlyRent',
        label: 'Giá thuê hàng tháng (VNĐ)',
        placeholder: 'VD: 15.000.000 VNĐ/tháng',
        defaultValue: '15.000.000 VNĐ/tháng',
        half: true,
      },
      {
        key: 'depositAmount',
        label: 'Tiền đặt cọc (VNĐ)',
        placeholder: 'VD: 30.000.000 VNĐ (02 tháng tiền thuê)',
        defaultValue: '30.000.000 VNĐ (tương đương 02 tháng tiền thuê)',
        half: true,
      },
      {
        key: 'duration',
        label: 'Thời hạn thuê',
        placeholder: 'VD: 24 tháng',
        defaultValue: '24 tháng',
        half: true,
      },
      {
        key: 'signDate',
        label: 'Ngày bắt đầu thuê / Ngày ký',
        type: 'date',
        placeholder: '2026-03-15',
        defaultValue: getTodayIso(),
        half: true,
      },
    ],
  },
  {
    id: 'freelance',
    name: 'Hợp đồng Dịch vụ / Freelance & Phần mềm',
    subtitle: 'Thanh toán theo mốc, tối đa 2 vòng sửa, nghiệm thu mặc nhiên 7 ngày, giao Source/Bản quyền khi nhận đủ 100%.',
    badge: 'Freelance / IT',
    contractType: 'freelance_service',
    primaryLaws: ['BLDS 2015 (Đ513–519)', 'Luật SHTT 2022', 'Luật CN CNS 71/2025'],
    fields: [
      {
        key: 'partyA',
        label: 'Bên A (Khách hàng đặt dịch vụ)',
        placeholder: 'VD: Công ty TNHH Thương mại XYZ',
        defaultValue: 'Công ty TNHH Thương mại & Công nghệ Minh Anh',
        half: true,
      },
      {
        key: 'partyB',
        label: 'Bên B (Freelancer / Agency thực hiện)',
        placeholder: 'VD: Anh Lê Hoàng E — Senior Full-Stack Developer',
        defaultValue: 'Ông Lê Hoàng E (Đơn vị cung cấp dịch vụ phần mềm)',
        half: true,
      },
      {
        key: 'scope',
        label: 'Phạm vi công việc & Sản phẩm bàn giao',
        placeholder: 'VD: Thiết kế UI/UX và lập trình Website bán hàng Next.js theo Phụ lục 01',
        defaultValue: 'Thiết kế giao diện UI/UX và phát triển ứng dụng Web quản lý bán hàng theo Phụ lục phạm vi công việc (SRS) đính kèm',
      },
      {
        key: 'totalFee',
        label: 'Tổng phí dịch vụ trọn gói (VNĐ)',
        placeholder: 'VD: 80.000.000 VNĐ',
        defaultValue: '80.000.000 VNĐ',
        half: true,
      },
      {
        key: 'depositAmount',
        label: 'Tạm ứng Đợt 1 khi ký (VNĐ)',
        placeholder: 'VD: 32.000.000 VNĐ (40%)',
        defaultValue: '32.000.000 VNĐ (40% giá trị hợp đồng)',
        half: true,
      },
      {
        key: 'timeline',
        label: 'Thời hạn hoàn thành dự kiến',
        placeholder: 'VD: 45 ngày làm việc',
        defaultValue: '45 ngày làm việc',
        half: true,
      },
      {
        key: 'signDate',
        label: 'Ngày ký hợp đồng',
        type: 'date',
        placeholder: '2026-03-15',
        defaultValue: getTodayIso(),
        half: true,
      },
    ],
  },
  {
    id: 'labor',
    name: 'Hợp đồng Lao động Chuẩn BLLĐ 2019',
    subtitle: 'Cấm giữ bằng/cọc, thử việc ≤ 60 ngày (≥ 85% lương), BHXH đầy đủ, OT đúng luật & bảo vệ dữ liệu cá nhân 2026.',
    badge: 'Lao động',
    contractType: 'labor_contract',
    primaryLaws: ['BLLĐ 2019 (Đ17, 25, 26, 35)', 'Luật BHXH 2024', 'Luật BVDLCN 91/2025'],
    fields: [
      {
        key: 'partyA',
        label: 'Bên A (Người sử dụng lao động / Công ty)',
        placeholder: 'VD: Công ty Cổ phần Giải pháp Số ABC',
        defaultValue: 'Công ty Cổ phần Giải pháp Số Việt Nam',
        half: true,
      },
      {
        key: 'partyB',
        label: 'Bên B (Người lao động)',
        placeholder: 'VD: Chị Nguyễn Ngọc F',
        defaultValue: 'Bà Nguyễn Ngọc F',
        half: true,
      },
      {
        key: 'position',
        label: 'Chức danh & Địa điểm làm việc',
        placeholder: 'VD: Chuyên viên Phát triển Sản phẩm — TP. Hồ Chí Minh',
        defaultValue: 'Chuyên viên Phát triển Sản phẩm — Văn phòng Quận 1, TP. Hồ Chí Minh',
      },
      {
        key: 'salary',
        label: 'Mức lương chính thức (VNĐ/tháng)',
        placeholder: 'VD: 25.000.000 VNĐ/tháng',
        defaultValue: '25.000.000 VNĐ/tháng',
        half: true,
      },
      {
        key: 'probation',
        label: 'Thời gian thử việc & Tỷ lệ lương',
        placeholder: 'VD: 60 ngày — hưởng 85% lương chính thức',
        defaultValue: '60 ngày — hưởng 85% mức lương chính thức',
        half: true,
      },
      {
        key: 'contractTerm',
        label: 'Loại & Thời hạn HĐLĐ',
        placeholder: 'VD: Xác định thời hạn 12 tháng',
        defaultValue: 'Xác định thời hạn 12 tháng',
        half: true,
      },
      {
        key: 'signDate',
        label: 'Ngày bắt đầu làm việc',
        type: 'date',
        placeholder: '2026-03-15',
        defaultValue: getTodayIso(),
        half: true,
      },
    ],
  },
  {
    id: 'bcc',
    name: 'Hợp đồng Hợp tác Kinh doanh (BCC) / Góp vốn',
    subtitle: 'Minh bạch tỷ lệ vốn/lợi nhuận, đối soát sao kê ngày 05 hàng tháng, Vesting công bằng & cơ chế thoái vốn rõ.',
    badge: 'Hợp tác BCC',
    contractType: 'bcc_shareholder',
    primaryLaws: ['BLDS 2015 (Đ504–512)', 'Luật Đầu tư 2020', 'Luật DN 2020'],
    fields: [
      {
        key: 'partyA',
        label: 'Bên A (Bên điều hành / Sáng lập dự án)',
        placeholder: 'VD: Ông Đỗ Quang G',
        defaultValue: 'Ông Đỗ Quang G (Bên trực tiếp điều hành dự án)',
        half: true,
      },
      {
        key: 'partyB',
        label: 'Bên B (Bên góp vốn / Nhà đầu tư đồng hành)',
        placeholder: 'VD: Ông Vũ Minh H',
        defaultValue: 'Ông Vũ Minh H (Bên góp vốn đầu tư)',
        half: true,
      },
      {
        key: 'projectName',
        label: 'Tên dự án / Hoạt động hợp tác kinh doanh',
        placeholder: 'VD: Vận hành chuỗi quán Cà phê Đặc sản tại Q.3, TP.HCM',
        defaultValue: 'Vận hành mô hình Cửa hàng Cà phê Đặc sản & Bán lẻ tại Quận 3, TP. Hồ Chí Minh',
      },
      {
        key: 'totalCapital',
        label: 'Tổng vốn hợp tác dự án (VNĐ)',
        placeholder: 'VD: 1.000.000.000 VNĐ',
        defaultValue: '1.000.000.000 VNĐ',
        half: true,
      },
      {
        key: 'profitSplit',
        label: 'Tỷ lệ góp vốn & Phân chia lợi nhuận (A / B)',
        placeholder: 'VD: Bên A 60% — Bên B 40%',
        defaultValue: 'Bên A góp 60% (600.000.000 VNĐ) — Bên B góp 40% (400.000.000 VNĐ)',
        half: true,
      },
      {
        key: 'duration',
        label: 'Thời hạn hợp tác dự kiến',
        placeholder: 'VD: 36 tháng',
        defaultValue: '36 tháng',
        half: true,
      },
      {
        key: 'signDate',
        label: 'Ngày ký hợp đồng',
        type: 'date',
        placeholder: '2026-03-15',
        defaultValue: getTodayIso(),
        half: true,
      },
    ],
  },
];

function makeSafePerspective(params: {
  shortTag: string;
  lawBadge: string;
  lawQuote: string;
  oneLineRisk: string;
  text: string;
  zaloNote: string;
}): PerspectiveAnalysis {
  return {
    level: 'safe',
    riskVnd: 0,
    shortTag: params.shortTag,
    lawBadge: params.lawBadge,
    lawQuote: params.lawQuote,
    oneLineRisk: params.oneLineRisk,
    fairRewrite: params.text,
    zaloScripts: {
      soft: params.zaloNote,
      professional: `${params.zaloNote} (Chuẩn theo ${params.lawBadge}).`,
      firm: `Điều khoản này đã được soạn cân bằng hai chiều theo đúng ${params.lawBadge}, sẵn sàng giữ nguyên để ký kết.`,
    },
  };
}

function makeCleanClause(params: {
  id: string;
  code: string;
  title: string;
  text: string;
  shortTag: string;
  lawBadge: string;
  lawQuote: string;
  noteB: string;
  noteA: string;
  zaloNote: string;
}): ContractClause {
  return {
    id: params.id,
    code: params.code,
    title: params.title,
    originalText: params.text,
    perspectives: {
      sideB: makeSafePerspective({
        shortTag: params.shortTag,
        lawBadge: params.lawBadge,
        lawQuote: params.lawQuote,
        oneLineRisk: params.noteB,
        text: params.text,
        zaloNote: params.zaloNote,
      }),
      sideA: makeSafePerspective({
        shortTag: params.shortTag,
        lawBadge: params.lawBadge,
        lawQuote: params.lawQuote,
        oneLineRisk: params.noteA,
        text: params.text,
        zaloNote: params.zaloNote,
      }),
    },
  };
}

export function getTemplateSpec(templateId: TemplateId): ContractTemplateSpec {
  return CONTRACT_TEMPLATES.find((t) => t.id === templateId) || CONTRACT_TEMPLATES[0];
}

export function getTemplateDefaultValues(templateId: TemplateId): Record<string, string> {
  const spec = getTemplateSpec(templateId);
  return Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue]));
}

/**
 * Generates a complete, 100% clean, zero-trap Vietnamese ContractDocument
 * compliant with 2024–2026 Vietnamese laws and enriched with buildLegalAuditExtras.
 */
export function generateCleanContractFromTemplate(
  templateId: TemplateId,
  rawValues: Record<string, string>
): ContractDocument {
  const spec = getTemplateSpec(templateId);
  const v = (key: string): string => {
    const field = spec.fields.find((f) => f.key === key);
    const val = rawValues[key]?.trim();
    return val || field?.defaultValue || '';
  };

  const signDateVi = formatViDate(v('signDate'));
  const docYear = new Date().getFullYear();
  const shortStamp = String(Date.now()).slice(-4);

  let docTitle = '';
  let docNumber = '';
  let tabLabel = '';
  let partyA = `Bên A: ${v('partyA')}`;
  let partyB = `Bên B: ${v('partyB')}`;
  let preamble = '';
  let clauses: ContractClause[] = [];

  if (templateId === 'deposit') {
    docTitle = 'HỢP ĐỒNG ĐẶT CỌC CHUYỂN NHƯỢNG / THUÊ BẤT ĐỘNG SẢN';
    docNumber = `HDDC-${docYear}/${shortStamp}`;
    tabLabel = 'HĐ Đặt cọc Sạch';
    partyA = `Bên A (Bên nhận cọc): ${v('partyA')}`;
    partyB = `Bên B (Bên đặt cọc): ${v('partyB')}`;
    preamble = `Lập ngày ${signDateVi} đối với tài sản ${v('propertyDesc')}; tổng giá trị giao dịch ${v('totalValue')}, số tiền đặt cọc ${v('depositAmount')}, bảo đảm quyền lợi đối xứng theo Điều 328 BLDS 2015 và Luật Đất đai 2024.`;

    clauses = [
      makeCleanClause({
        id: 'tpl-dep-1',
        code: 'Điều 1',
        title: 'Đối tượng tài sản & Cam kết pháp lý gốc',
        text: `Bên A nhận đặt cọc của Bên B để bảo đảm giao kết Hợp đồng chính đối với bất động sản tại: ${v('propertyDesc')}. Bên A (bao gồm đầy đủ chữ ký vợ và chồng / các đồng sở hữu hợp pháp hoặc Giấy xác nhận tình trạng hôn nhân) cam kết tài sản có Sổ đỏ/Sổ hồng hợp pháp, không tranh chấp, không bị kê biên, không thuộc diện quy hoạch thu hồi và hoàn tất giải chấp ngân hàng (nếu có) trước ngày ký công chứng.`,
        shortTag: 'Cam kết pháp lý gốc & đồng sở hữu rõ ràng',
        lawBadge: 'Điều 45 Luật Đất đai 2024 & Đ33 Luật HNGĐ 2014',
        lawQuote: 'Bất động sản chuyển nhượng phải có Giấy chứng nhận, không tranh chấp, không kê biên và có sự đồng ý của cả vợ chồng nếu là tài sản chung.',
        noteB: 'Bảo vệ Bên B tuyệt đối khỏi rủi ro dính quy hoạch treo, kê biên hoặc thiếu chữ ký đồng sở hữu.',
        noteA: 'Xác lập phạm vi tài sản rõ ràng, minh bạch hồ sơ pháp lý ngay từ bước đặt cọc.',
        zaloNote: 'Em đã soạn rõ cam kết pháp lý sổ và chữ ký đồng sở hữu theo Luật Đất đai 2024 để hai bên yên tâm ký cọc ạ.',
      }),
      makeCleanClause({
        id: 'tpl-dep-2',
        code: 'Điều 2',
        title: 'Giá trị giao dịch, Tiền đặt cọc & Phương thức thanh toán',
        text: `Tổng giá trị giao dịch đã chốt cố định là ${v('totalValue')}. Bên B đặt cọc cho Bên A số tiền ${v('depositAmount')} bằng hình thức chuyển khoản vào tài khoản chính chủ của Bên A ngay tại ngày ký Hợp đồng (${signDateVi}). Khoản tiền cọc này sẽ được khấu trừ trực tiếp vào tổng giá trị thanh toán khi Hai Bên ký Hợp đồng chính thức.`,
        shortTag: 'Chốt giá cố định & chuyển khoản chính chủ',
        lawBadge: 'Điều 328 Bộ luật Dân sự 2015',
        lawQuote: 'Chứng từ chuyển khoản chính chủ và số tiền cọc cụ thể là căn cứ pháp lý vững chắc bảo vệ cả hai bên.',
        noteB: 'Giá bán/thuê được chốt cố định, tránh lật kèo tăng giá trước ngày công chứng.',
        noteA: 'Bên A nhận tiền đặt cọc minh bạch qua tài khoản chính chủ, có chứng từ rõ ràng.',
        zaloNote: 'Em ghi rõ giá chốt cố định và số tiền cọc chuyển khoản trực tiếp vào tài khoản chính chủ của anh/chị nhé.',
      }),
      makeCleanClause({
        id: 'tpl-dep-3',
        code: 'Điều 3',
        title: 'Lịch ký Công chứng / Hợp đồng chính thức',
        text: `Trong thời hạn ${v('notaryDeadline')}, Hai Bên có nghĩa vụ cùng có mặt tại Văn phòng Công chứng có thẩm quyền để ký kết Hợp đồng chuyển nhượng/Hợp đồng chính có công chứng, chứng thực theo Khoản 3 Điều 27 Luật Đất đai 2024. Bên A bàn giao đầy đủ bản chính Giấy chứng nhận, giấy tờ nhân thân và hồ sơ giải chấp (nếu có) đúng hẹn.`,
        shortTag: 'Lịch công chứng chuẩn Khoản 3 Đ27 Luật Đất đai 2024',
        lawBadge: 'Khoản 3 Điều 27 Luật Đất đai 2024',
        lawQuote: 'Hợp đồng chuyển nhượng quyền sử dụng đất, nhà ở giữa cá nhân bắt buộc phải công chứng hoặc chứng thực.',
        noteB: 'Đảm bảo đúng hình thức công chứng luật định, tránh vô hiệu hợp đồng.',
        noteA: 'Ràng buộc tiến độ thanh toán và ký công chứng rõ ràng, không bị kéo dài thời gian.',
        zaloNote: 'Mình chốt rõ mốc công chứng trong hợp đồng đúng quy định Luật Đất đai 2024 để hai bên chủ động sắp xếp giấy tờ ạ.',
      }),
      makeCleanClause({
        id: 'tpl-dep-4',
        code: 'Điều 4',
        title: 'Phạt cọc đối xứng hai chiều & Hoàn cọc 100% khi lỗi pháp lý',
        text: `Thực hiện đúng Điều 328 BLDS 2015: (a) Nếu Bên B từ chối giao kết Hợp đồng chính không thuộc lỗi của Bên A thì Bên B mất tiền đặt cọc; (b) Nếu Bên A từ chối giao kết hoặc không hoàn tất giải chấp/hồ sơ đúng hạn thì Bên A hoàn trả 100% tiền đặt cọc và bồi thường thêm khoản tiền phạt cọc tương đương 100% tiền đặt cọc trong 03 ngày làm việc; (c) Trường hợp cơ quan nhà nước từ chối công chứng do quy hoạch mới, lỗi pháp lý gốc của tài sản hoặc sự kiện bất khả kháng, Bên A hoàn trả 100% tiền cọc cho Bên B trong vòng 05 ngày làm việc mà không phạt bên nào.`,
        shortTag: 'Phạt cọc đối xứng & hoàn cọc trong 5 ngày làm việc',
        lawBadge: 'Điều 328 & Điều 351 BLDS 2015',
        lawQuote: 'Chế tài đặt cọc áp dụng công bằng hai chiều và loại trừ phạt trong trường hợp bất khả kháng hoặc lỗi khách quan.',
        noteB: 'Nếu phát hiện lỗi pháp lý gốc/quy hoạch, Bên B được hoàn 100% tiền cọc trong 05 ngày làm việc.',
        noteA: 'Bảo vệ Bên A nếu Bên B đơn phương hủy kèo không có lý do chính đáng.',
        zaloNote: 'Điều khoản phạt cọc đối xứng hai chiều và hoàn 100% nếu có vướng mắc quy hoạch/pháp lý gốc đã ghi rất công bằng cho hai bên ạ.',
      }),
      makeCleanClause({
        id: 'tpl-dep-5',
        code: 'Điều 5',
        title: 'Phân định Thuế, Lệ phí trước bạ & Phí công chứng',
        text: `Các Bên thống nhất rõ nghĩa vụ tài chính khi sang tên: Bên A chịu 100% thuế thu nhập cá nhân (2%) và phí môi giới (nếu có); Bên B chịu lệ phí trước bạ (0,5%) và lệ phí thẩm định cấp đổi sổ; phí công chứng hợp đồng được Hai Bên chia đều 50/50. Mỗi bên tự chịu trách nhiệm kê khai đúng quy định pháp luật.`,
        shortTag: 'Phân định rõ thuế TNCN 2%, trước bạ 0,5% & công chứng',
        lawBadge: 'Luật Thuế TNCN & NĐ 10/2022/NĐ-CP',
        lawQuote: 'Minh bạch nghĩa vụ thuế và lệ phí ngay từ hợp đồng đặt cọc giúp tránh tranh cãi tại phòng công chứng.',
        noteB: 'Không phát sinh chi phí thuế ẩn bất ngờ tại phòng công chứng.',
        noteA: 'Tách bạch rõ khoản lệ phí trước bạ và sang tên thuộc trách nhiệm Bên B.',
        zaloNote: 'Em chốt rõ luôn phần thuế TNCN, lệ phí trước bạ và phí công chứng để hôm ra công chứng hai bên làm việc nhanh gọn nhé.',
      }),
      makeCleanClause({
        id: 'tpl-dep-6',
        code: 'Điều 6',
        title: 'Giải quyết tranh chấp & Hiệu lực thi hành',
        text: `Mọi sửa đổi, gia hạn ngày công chứng phải được Hai Bên xác nhận bằng văn bản hoặc tin nhắn Zalo từ số điện thoại chính chủ nêu tại Hợp đồng này. Hợp đồng được lập thành 02 bản gốc có giá trị pháp lý như nhau, mỗi bên giữ 01 bản và có hiệu lực kể từ ngày ${signDateVi}.`,
        shortTag: 'Xác nhận gia hạn rõ ràng & hiệu lực song phương',
        lawBadge: 'Điều 385 & 401 BLDS 2015',
        lawQuote: 'Mọi thỏa thuận sửa đổi, gia hạn cần có văn bản hoặc thông điệp dữ liệu xác nhận của cả hai bên.',
        noteB: 'Mọi thay đổi đều phải có xác nhận hai chiều, không bị đối tác áp đặt đơn phương.',
        noteA: 'Có cơ sở lưu vết rõ ràng nếu cần gia hạn lịch công chứng thực tế.',
        zaloNote: 'Bản đặt cọc đã đủ 6 điều khoản sạch và công bằng, anh/chị xem qua rồi mình chốt lịch ký nhé ạ!',
      }),
    ];
  } else if (templateId === 'lease') {
    docTitle = 'HỢP ĐỒNG THUÊ NHÀ Ở / MẶT BẰNG KINH DOANH';
    docNumber = `HDTN-${docYear}/${shortStamp}`;
    tabLabel = 'HĐ Thuê nhà Sạch';
    partyA = `Bên A (Bên cho thuê): ${v('partyA')}`;
    partyB = `Bên B (Bên thuê): ${v('partyB')}`;
    preamble = `Lập ngày ${signDateVi} cho tài sản tại ${v('address')}; giá thuê ${v('monthlyRent')}, tiền đặt cọc ${v('depositAmount')}, thời hạn ${v('duration')}, tuân thủ Luật Nhà ở 2023, BLDS 2015 và Nghị định 17/2022/NĐ-CP.`;

    clauses = [
      makeCleanClause({
        id: 'tpl-lease-1',
        code: 'Điều 1',
        title: 'Tài sản cho thuê, Pháp lý gốc & Bàn giao hiện trạng',
        text: `Bên A đồng ý cho Bên B thuê nhà ở/mặt bằng tại địa chỉ: ${v('address')} trong thời hạn ${v('duration')} kể từ ngày ${signDateVi}. Bên A cam kết quyền sở hữu/cho thuê hợp pháp, đầy đủ hồ sơ pháp lý gốc, không tranh chấp và bàn giao kèm Biên bản hiện trạng (có ảnh chụp/video nội thất, chỉ số điện nước). Trường hợp không sử dụng được do lỗi pháp lý gốc hoặc kết cấu của căn nhà, Bên B được chấm dứt và nhận lại 100% cọc trong 05 ngày làm việc.`,
        shortTag: 'Bảo đảm pháp lý gốc & biên bản bàn giao có ảnh',
        lawBadge: 'Điều 476 & 477 BLDS 2015',
        lawQuote: 'Bên cho thuê có nghĩa vụ bảo đảm tài sản đủ điều kiện pháp lý và kỹ thuật cho bên thuê sử dụng ổn định.',
        noteB: 'Có biên bản ảnh chụp hiện trạng từ đầu, tránh bị bắt đền oan đồ cũ khi trả nhà.',
        noteA: 'Ghi nhận rõ tài sản bàn giao để đối chiếu minh bạch khi thanh lý hợp đồng.',
        zaloNote: 'Em bổ sung biên bản hiện trạng kèm ảnh chụp và chỉ số điện nước ngày nhận nhà để hai bên đối chiếu rõ ràng ạ.',
      }),
      makeCleanClause({
        id: 'tpl-lease-2',
        code: 'Điều 2',
        title: 'Giá thuê, Trần tăng giá ≤ 8%/năm & Thuế cho thuê',
        text: `Giá thuê cố định là ${v('monthlyRent')}, thanh toán vào ngày 05 hàng tháng qua chuyển khoản. Giá thuê giữ ổn định trong 12 tháng đầu; từ năm thứ 02 trở đi mức điều chỉnh tăng giá (nếu có) tối đa không vượt quá 8%/năm và Bên A phải thông báo bằng văn bản trước tối thiểu 60 ngày. Thuế cho thuê tài sản (nếu phát sinh theo quy định thuế) do Bên A kê khai, nộp theo Thông tư 40/2021/TT-BTC và cung cấp chứng từ hợp lệ khi Bên B cần hạch toán.`,
        shortTag: 'Khóa trần tăng giá ≤ 8%/năm & minh bạch thuế',
        lawBadge: 'Điều 473 BLDS 2015 & TT 40/2021/TT-BTC',
        lawQuote: 'Giá thuê và biên độ điều chỉnh giá phải rõ ràng, thông báo trước hợp lý để bên thuê ổn định cuộc sống/kinh doanh.',
        noteB: 'Chặn đứng rủi ro bị ép tăng giá sốc 20–30% giữa chừng.',
        noteA: 'Có cơ chế điều chỉnh giá hợp lý theo lạm phát (tối đa 8%/năm) và thanh toán đúng ngày 05.',
        zaloNote: 'Em chốt trần điều chỉnh giá tối đa 8%/năm và báo trước 60 ngày cho hai bên yên tâm ở/làm ăn lâu dài anh/chị nhé.',
      }),
      makeCleanClause({
        id: 'tpl-lease-3',
        code: 'Điều 3',
        title: 'Tiền đặt cọc & Hoàn trả cọc trong 05 ngày làm việc',
        text: `Bên B đặt cọc cho Bên A số tiền ${v('depositAmount')}. Tiền cọc không được tự ý trừ vào tiền thuê tháng cuối nếu chưa có sự đồng ý của Bên A. Khi hết hạn hợp đồng và hoàn tất bàn giao chìa khóa, Bên A hoàn trả ngay tối thiểu 90% tiền đặt cọc tại thời điểm ký biên bản bàn giao; phần còn lại (tối đa 3.000.000 VNĐ) dùng đối trừ hóa đơn điện, nước kỳ cuối và tất toán hoàn trả tiền cọc cho Bên B trong vòng 05 ngày làm việc.`,
        shortTag: 'Hoàn cọc ngay 90%, tất toán trong 05 ngày làm việc',
        lawBadge: 'Điều 328 & 482 BLDS 2015',
        lawQuote: 'Nghĩa vụ hoàn trả tiền cọc phát sinh ngay khi bên thuê hoàn tất nghĩa vụ bàn giao nhà và thanh toán công nợ kỳ cuối.',
        noteB: 'Tránh cảnh bị ngâm cọc 30–60 ngày sau khi trả chìa khóa.',
        noteA: 'Vẫn giữ lại phần đối trừ hóa đơn điện nước kỳ cuối an toàn trong 05 ngày làm việc.',
        zaloNote: 'Lúc trả nhà nghiệm thu xong mình hoàn ngay 90% cọc, giữ lại tối đa 3tr chờ chốt hóa đơn điện nước trong 5 ngày làm việc cho gọn cả hai bên ạ.',
      }),
      makeCleanClause({
        id: 'tpl-lease-4',
        code: 'Điều 4',
        title: 'Điện, nước đúng giá Nhà nước & Hao mòn tự nhiên',
        text: `Tiền điện, nước sinh hoạt được thanh toán đúng theo đơn giá bán lẻ của Nhà nước (EVN / Công ty cấp nước) và hóa đơn thực tế, tuyệt đối không thu phụ phí chênh lệch theo Điều 12 Nghị định 17/2022/NĐ-CP. Bên B chịu chi phí sửa chữa nhỏ dưới 500.000 VNĐ/lần hoặc hư hỏng do lỗi sử dụng sai quy cách. Các hư hỏng do hao mòn tự nhiên, lão hóa bo mạch thiết bị điện tử (điều hòa, tủ lạnh, máy giặt) và hệ thống điện nước âm tường do Bên A chịu 100% chi phí bảo trì lớn.`,
        shortTag: 'Điện nước đúng giá EVN & tách bạch hao mòn tự nhiên',
        lawBadge: 'Đ12 NĐ 17/2022/NĐ-CP & Đ477, 479 BLDS 2015',
        lawQuote: 'Chủ nhà không được thu giá điện cao hơn biểu giá bán lẻ Nhà nước và có nghĩa vụ sửa chữa lớn, hao mòn tự nhiên.',
        noteB: 'Không bị chém giá điện 4.500–5.500đ/kWh và không phải đền oan điều hòa cũ hỏng bo mạch.',
        noteA: 'Bên thuê có trách nhiệm giữ gìn tài sản và chịu phí sửa chữa nhỏ/hư hỏng do lỗi sử dụng.',
        zaloNote: 'Em ghi rõ điện nước đúng giá hóa đơn Nhà nước và tách rõ hao mòn tự nhiên vs lỗi sử dụng đúng luật nhé ạ.',
      }),
      makeCleanClause({
        id: 'tpl-lease-5',
        code: 'Điều 5',
        title: 'Đơn phương chấm dứt (Báo trước 30–60 ngày) & Kế thừa khi bán nhà',
        text: `Mỗi bên khi muốn đơn phương chấm dứt hợp đồng trước hạn phải thông báo bằng văn bản trước tối thiểu 30 ngày (đối với nhà ở) hoặc 60 ngày (đối với mặt bằng kinh doanh) theo Khoản 4 Điều 172 Luật Nhà ở 2023. Trường hợp Bên A bán hoặc chuyển nhượng nhà trong thời hạn thuê, Bên A thông báo trước 30 ngày và bảo đảm chủ sở hữu mới tiếp tục kế thừa nguyên vẹn Hợp đồng thuê này đến hết hạn theo Khoản 2 Điều 173 Luật Nhà ở 2023. Nghiêm cấm tự ý cắt điện nước hoặc khóa cửa thu giữ tài sản của Bên B theo Điều 163 BLDS 2015.`,
        shortTag: 'Báo trước ≥ 30 ngày & kế thừa HĐ khi chủ bán nhà',
        lawBadge: 'Đ172 & Khoản 2 Đ173 Luật Nhà ở 2023',
        lawQuote: 'Đơn phương chấm dứt phải báo trước ít nhất 30 ngày và chủ sở hữu mới có nghĩa vụ tiếp tục thực hiện hợp đồng thuê.',
        noteB: 'Bảo vệ tuyệt đối chỗ ở/mặt bằng kinh doanh ngay cả khi chủ nhà đổi ý bán nhà.',
        noteA: 'Có thời gian 30–60 ngày tìm khách thuê mới nếu Bên B báo dừng sớm.',
        zaloNote: 'Điều khoản báo trước 30–60 ngày và kế thừa hợp đồng khi bán nhà đã chuẩn theo Luật Nhà ở 2023 rồi ạ.',
      }),
      makeCleanClause({
        id: 'tpl-lease-6',
        code: 'Điều 6',
        title: 'Quyền riêng tư, Tạm trú & Xử lý vi phạm cân bằng',
        text: `Bên A chỉ vào kiểm tra nhà sau khi báo trước tối thiểu 24 giờ và có sự có mặt của Bên B (trừ trường hợp khẩn cấp cháy nổ, vỡ ống nước). Bên A hỗ trợ Bên B hoàn tất thủ tục đăng ký tạm trú theo quy định. Nếu một bên chậm thanh toán quá 07 ngày sau khi đã nhắc nhở bằng văn bản, mức lãi chậm trả tối đa không quá 10%/năm (tương đương 0,03%/ngày) và tổng mức phạt vi phạm (nếu có) không vượt quá 5% phần nghĩa vụ bị vi phạm.`,
        shortTag: 'Báo trước 24h khi kiểm tra & mức phạt văn minh ≤ 5%',
        lawBadge: 'Điều 22 Hiến pháp 2013 & Điều 468 BLDS 2015',
        lawQuote: 'Tôn trọng quyền bất khả xâm phạm về chỗ ở và giới hạn lãi/phạt trong khuôn khổ hợp lý.',
        noteB: 'Đảm bảo quyền riêng tư tuyệt đối và không bị áp phạt cắt cổ khi chậm 1–2 ngày.',
        noteA: 'Chủ nhà vẫn có quyền kiểm tra định kỳ minh bạch và chế tài rõ khi khách chậm thanh toán.',
        zaloNote: 'Em thêm luôn phần báo trước 24h khi qua kiểm tra và hỗ trợ tạm trú để hai bên ở thoải mái, văn minh nhé ạ.',
      }),
    ];
  } else if (templateId === 'freelance') {
    docTitle = 'HỢP ĐỒNG DỊCH VỤ PHÁT TRIỂN PHẦN MỀM & FREELANCE';
    docNumber = `HDDV-${docYear}/${shortStamp}`;
    tabLabel = 'HĐ Freelance Sạch';
    partyA = `Bên A (Khách hàng): ${v('partyA')}`;
    partyB = `Bên B (Bên thực hiện dịch vụ): ${v('partyB')}`;
    preamble = `Lập ngày ${signDateVi} cho hạng mục "${v('scope')}"; tổng giá trị ${v('totalFee')}, tạm ứng ${v('depositAmount')}, thời gian thực hiện ${v('timeline')}, tuân thủ BLDS 2015, Luật SHTT 2022 và Luật Công nghiệp Công nghệ số 71/2025/QH15.`;

    clauses = [
      makeCleanClause({
        id: 'tpl-fl-1',
        code: 'Điều 1',
        title: 'Phạm vi công việc, Giới hạn 02 vòng sửa & Change Request',
        text: `Bên B thực hiện công việc: ${v('scope')} trong thời hạn ${v('timeline')} kể từ ngày nhận đủ tạm ứng Đợt 1 và tài liệu đầu vào. Phạm vi công việc được khóa cố định theo Phụ lục 01 kèm tối đa 02 vòng chỉnh sửa cho mỗi hạng mục bàn giao. Mọi yêu cầu bổ sung tính năng hoặc thay đổi ngoài Phụ lục 01 sẽ được Hai Bên thống nhất báo giá và gia hạn tiến độ bằng Phụ lục phát sinh (Change Request) riêng bằng văn bản/email.`,
        shortTag: 'Khóa phạm vi SRS & tối đa 02 vòng chỉnh sửa',
        lawBadge: 'Điều 513 & 516 BLDS 2015',
        lawQuote: 'Phạm vi dịch vụ phải được xác định cụ thể; khối lượng phát sinh ngoài hợp đồng cần có thỏa thuận bổ sung.',
        noteB: 'Chặn triệt để tình trạng sửa không giới hạn và phình tính năng không công.',
        noteA: 'Đảm bảo Bên B bàn giao đúng danh mục sản phẩm và chất lượng cam kết tại Phụ lục 01.',
        zaloNote: 'Em khóa rõ phạm vi theo Phụ lục 01 kèm tối đa 02 vòng chỉnh sửa và cơ chế Change Request minh bạch nếu phát sinh thêm yêu cầu mới nhé anh/chị.',
      }),
      makeCleanClause({
        id: 'tpl-fl-2',
        code: 'Điều 2',
        title: 'Phí dịch vụ & Lịch thanh toán theo mốc (Milestones)',
        text: `Tổng phí dịch vụ trọn gói là ${v('totalFee')}, chia thành 03 đợt minh bạch: Đợt 1 tạm ứng ${v('depositAmount')} ngay khi ký Hợp đồng; Đợt 2 thanh toán 30% khi Bên B bàn giao bản thiết kế / bản chạy thử Beta trên môi trường Staging; Đợt 3 thanh toán 30% còn lại trong vòng 05 ngày làm việc kể từ khi nghiệm thu hoàn thành. Mọi khoản thanh toán thực hiện trong vòng tối đa 07 ngày làm việc kể từ ngày xác nhận mốc.`,
        shortTag: 'Thanh toán chia 3 mốc rõ ràng, không treo công nợ',
        lawBadge: 'Điều 519 Bộ luật Dân sự 2015',
        lawQuote: 'Bên sử dụng dịch vụ có nghĩa vụ thanh toán đầy đủ và đúng thời hạn theo từng giai đoạn nghiệm thu.',
        noteB: 'Có dòng tiền theo từng mốc, giảm thiểu rủi ro làm xong 100% mới đòi tiền.',
        noteA: 'Kiểm soát chất lượng theo từng đợt nghiệm thu trước khi giải ngân mốc tiếp theo.',
        zaloNote: 'Em chia lịch thanh toán 3 mốc (40% – 30% – 30%) gắn liền từng kết quả bàn giao để hai bên cùng dễ kiểm soát tiến độ ạ.',
      }),
      makeCleanClause({
        id: 'tpl-fl-3',
        code: 'Điều 3',
        title: 'Cơ chế Nghiệm thu mặc nhiên trong 07 ngày làm việc',
        text: `Bên B bàn giao sản phẩm trên môi trường chạy thử (Staging/Preview) để Bên A kiểm tra. Trong vòng 07 ngày làm việc kể từ ngày nhận bàn giao, nếu Bên A không gửi danh sách lỗi cụ thể bằng văn bản thuộc phạm vi Phụ lục 01 (hoặc đã đưa sản phẩm vào vận hành/sử dụng thực tế), kết quả được coi là nghiệm thu mặc nhiên thành công và phát sinh nghĩa vụ thanh toán Đợt cuối trong 03 ngày làm việc tiếp theo.`,
        shortTag: 'Nghiệm thu mặc nhiên 07 ngày — chống ngâm thanh toán',
        lawBadge: 'Điều 517 & 519 BLDS 2015',
        lawQuote: 'Cơ chế nghiệm thu có thời hạn giúp ngăn ngừa tình trạng trì hoãn vô thời hạn gây thiệt hại cho bên cung ứng dịch vụ.',
        noteB: 'Chặn đứng bẫy khách im lặng ngâm nghiệm thu hàng tháng trời.',
        noteA: 'Có đủ 07 ngày làm việc để kiểm thử toàn diện và yêu cầu sửa lỗi kỹ thuật đúng phạm vi.',
        zaloNote: 'Mình thống nhất mốc nghiệm thu chuẩn ngành là 07 ngày làm việc để dự án không bị treo tiến độ của cả hai bên anh/chị nhé.',
      }),
      makeCleanClause({
        id: 'tpl-fl-4',
        code: 'Điều 4',
        title: 'Bàn giao Mã nguồn / Bản quyền sau khi nhận đủ 100% phí',
        text: `Tuân thủ Điều 39 Luật Sở hữu trí tuệ 2022 và Luật Công nghiệp Công nghệ số 71/2025/QH15: Toàn bộ mã nguồn gốc (Source Code), file thiết kế gốc, tài sản số tạo lập riêng cho dự án và quyền sở hữu trí tuệ đối với sản phẩm được Bên B bàn giao đầy đủ cho Bên A trong vòng 24 giờ ngay sau khi Bên B nhận đủ 100% giá trị Hợp đồng. Bên B cam kết sản phẩm không vi phạm bản quyền bên thứ ba và bảo hành sửa lỗi kỹ thuật (bug-fix) miễn phí trong 30 ngày sau nghiệm thu.`,
        shortTag: 'Giao Source/SHTT ngay trong 24h sau khi nhận đủ 100%',
        lawBadge: 'Đ39 Luật SHTT 2022 & Luật CN CNS 71/2025/QH15',
        lawQuote: 'Quyền sở hữu trí tuệ và tài sản số được chuyển giao trọn vẹn đồng thời với việc hoàn tất nghĩa vụ thanh toán.',
        noteB: 'Giữ nguyên đòn bẩy pháp lý cho tới khi nhận đủ 100% thù lao.',
        noteA: 'Đảm bảo nhận trọn vẹn quyền sở hữu trí tuệ, mã nguồn sạch không vi phạm bản quyền và 30 ngày bảo hành lỗi.',
        zaloNote: 'Cơ chế trao tay công bằng: nghiệm thu đầy đủ trên Staging, ngay khi thanh toán đợt cuối em chuyển giao full Source Code & bản quyền trong 24h kèm 30 ngày bảo hành ạ.',
      }),
      makeCleanClause({
        id: 'tpl-fl-5',
        code: 'Điều 5',
        title: 'Bảo mật thông tin & Bảo vệ dữ liệu cá nhân 2026',
        text: `Hai Bên cam kết bảo mật toàn bộ thông tin kinh doanh, tài khoản hệ thống và dữ liệu người dùng của nhau trong 24 tháng kể từ ngày kết thúc dự án, tuân thủ Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15. Thông tin mật không bao gồm thông tin đã công khai hợp pháp hoặc thông tin phải cung cấp theo yêu cầu cơ quan nhà nước có thẩm quyền. Bên B được phép giới thiệu dự án trong Portfolio ở mức tổng quan sau khi sản phẩm đã ra mắt công khai (trừ khi Bên A có yêu cầu ẩn danh bằng văn bản).`,
        shortTag: 'Bảo mật 24 tháng có ngoại lệ chuẩn & tuân thủ Luật 91/2025',
        lawBadge: 'Luật BVDLCN 91/2025/QH15',
        lawQuote: 'Bảo vệ dữ liệu cá nhân và bí mật kinh doanh cần xác định rõ phạm vi, thời hạn và ngoại lệ hợp pháp.',
        noteB: 'Không bị ràng buộc bảo mật vĩnh viễn mập mờ và có quyền trưng bày Portfolio hợp lý.',
        noteA: 'Dữ liệu khách hàng, mã nguồn và bí mật kinh doanh được bảo vệ chặt chẽ theo Luật 91/2025.',
        zaloNote: 'Em bổ sung điều khoản bảo mật 24 tháng đúng chuẩn Luật Dữ liệu cá nhân 2026 để bảo vệ dữ liệu của bên mình ạ.',
      }),
      makeCleanClause({
        id: 'tpl-fl-6',
        code: 'Điều 6',
        title: 'Trần phạt vi phạm ≤ 5% & Chấm dứt công bằng',
        text: `Mức phạt vi phạm tiến độ hoặc chậm thanh toán của mỗi bên là 0,1%/ngày nhưng tổng mức phạt tối đa không vượt quá 5% giá trị phần nghĩa vụ bị vi phạm (tuân thủ trần 8% theo Điều 301 Luật Thương mại 2005). Trường hợp một bên muốn đơn phương chấm dứt hợp đồng trước hạn phải thông báo trước ít thiểu 30 ngày bằng văn bản; Bên A thanh toán đầy đủ phần khối lượng Bên B đã hoàn thành hợp lệ tính đến ngày chấm dứt.`,
        shortTag: 'Phạt đối xứng tối đa 5% & báo trước 30 ngày',
        lawBadge: 'Điều 301 Luật Thương mại 2005',
        lawQuote: 'Mức phạt vi phạm hợp đồng thương mại không được vượt quá 8% giá trị phần nghĩa vụ bị vi phạm.',
        noteB: 'Tránh bẫy phạt 100% giá trị hợp đồng và được thanh toán phần công sức đã làm nếu khách hủy ngang.',
        noteA: 'Ràng buộc cam kết tiến độ của Bên B một cách thực tế và có hiệu lực pháp lý.',
        zaloNote: 'Mức phạt vi phạm em chốt đối xứng hai chiều tối đa 5% (dưới trần 8% Luật Thương mại) cho gọn gàng anh/chị nhé.',
      }),
    ];
  } else if (templateId === 'labor') {
    docTitle = 'HỢP ĐỒNG LAO ĐỘNG CHUẨN BLLĐ 2019';
    docNumber = `HDLD-${docYear}/${shortStamp}`;
    tabLabel = 'HĐ Lao động Sạch';
    partyA = `Bên A (Người sử dụng lao động): ${v('partyA')}`;
    partyB = `Bên B (Người lao động): ${v('partyB')}`;
    preamble = `Lập ngày ${signDateVi} cho chức danh ${v('position')}; loại hợp đồng ${v('contractTerm')}, lương chính thức ${v('salary')}, thử việc ${v('probation')}, tuân thủ tuyệt đối Bộ luật Lao động 2019, Luật BHXH 2024 và Luật 91/2025/QH15.`;

    clauses = [
      makeCleanClause({
        id: 'tpl-lab-1',
        code: 'Điều 1',
        title: 'Loại hợp đồng, Công việc & Địa điểm làm việc',
        text: `Bên A tuyển dụng Bên B theo loại hợp đồng: ${v('contractTerm')}, bắt đầu từ ngày ${signDateVi}. Chức danh chuyên môn và địa điểm làm việc: ${v('position')}. Thời giờ làm việc tiêu chuẩn 08 giờ/ngày, 40 giờ/tuần (từ thứ Hai đến thứ Sáu); nghỉ hằng tuần, nghỉ lễ Tết và nghỉ phép năm có hưởng nguyên lương tối thiểu 12 ngày/năm theo đúng Bộ luật Lao động 2019.`,
        shortTag: 'Đúng loại HĐLĐ Đ20 & thời giờ làm việc chuẩn BLLĐ',
        lawBadge: 'Điều 20 & 105 Bộ luật Lao động 2019',
        lawQuote: 'HĐLĐ xác định thời hạn tối đa 36 tháng; thời giờ làm việc bình thường không quá 8 giờ/ngày và có đầy đủ phép năm.',
        noteB: 'Rõ ràng loại hợp đồng, địa điểm làm việc và chế độ phép năm 12 ngày/năm.',
        noteA: 'Chuẩn hóa khung tuyển dụng đúng pháp luật lao động, tránh rủi ro thanh tra lao động.',
        zaloNote: 'Bản HĐLĐ đã ghi chuẩn chức danh, địa điểm và 12 ngày phép năm theo BLLĐ 2019 ạ.',
      }),
      makeCleanClause({
        id: 'tpl-lab-2',
        code: 'Điều 2',
        title: 'Thử việc hợp pháp (≤ 60 ngày, ≥ 85% lương) & Cấm giữ giấy tờ',
        text: `Thời gian thử việc là ${v('probation')} (tuân thủ tối đa 60 ngày đối với công việc yêu cầu trình độ CĐ/ĐH trở lên theo Điều 25 và lương thử việc tối thiểu 85% theo Điều 26 BLLĐ 2019; chỉ áp dụng 01 lần cho một công việc). Trong thời gian thử việc, mỗi bên có quyền hủy bỏ thỏa thuận thử việc mà không cần báo trước và không phải bồi thường. Tuân thủ Điều 17 BLLĐ 2019: Bên A tuyệt đối KHÔNG giữ bản chính CCCD, văn bằng, chứng chỉ và KHÔNG yêu cầu Bên B đặt cọc tiền hay tài sản dưới bất kỳ hình thức nào.`,
        shortTag: 'Thử việc chuẩn Đ25–26 & Cấm giữ bằng/cọc Đ17',
        lawBadge: 'Điều 17, 25 & 26 BLLĐ 2019',
        lawQuote: 'Nghiêm cấm giữ bản chính giấy tờ tùy thân/văn bằng, cấm bắt đặt cọc tiền; thử việc tối đa 60 ngày và lương ≥ 85%.',
        noteB: 'Bảo vệ hoàn toàn giấy tờ cá nhân, quyền hủy thử việc linh hoạt và mức lương tối thiểu 85%.',
        noteA: 'Tuân thủ tuyệt đối Điều 17 BLLĐ 2019, loại bỏ nguy cơ bị xử phạt hành chính lao động.',
        zaloNote: 'Điều khoản thử việc và cam kết không giữ giấy tờ gốc đã soạn đúng chuẩn Điều 17, 25, 26 BLLĐ 2019 rồi ạ.',
      }),
      makeCleanClause({
        id: 'tpl-lab-3',
        code: 'Điều 3',
        title: 'Tiền lương, Kỳ trả lương & Làm thêm giờ (OT)',
        text: `Mức lương chính thức của Bên B là ${v('salary')}, được thanh toán đầy đủ vào ngày 05 hàng tháng qua chuyển khoản ngân hàng kèm phiếu lương chi tiết. Khi Bên B đồng ý làm thêm giờ (OT) theo yêu cầu bằng văn bản của Bên A, tiền lương làm thêm giờ được tính đúng Điều 98 BLLĐ 2019: tối thiểu 150% ngày thường, 200% ngày nghỉ hằng tuần và 300% ngày lễ Tết (hoặc quy đổi ngày nghỉ bù theo thỏa thuận). Tuân thủ Điều 127 BLLĐ 2019: tuyệt đối không phạt tiền, cắt lương thay cho xử lý kỷ luật lao động.`,
        shortTag: 'Trả lương đúng ngày 05, OT chuẩn Đ98 & cấm phạt tiền Đ127',
        lawBadge: 'Điều 94, 98 & 127 BLLĐ 2019',
        lawQuote: 'Làm thêm giờ hưởng 150%/200%/300%; nghiêm cấm hình thức phạt tiền, cắt lương thay cho kỷ luật lao động.',
        noteB: 'Đảm bảo thu nhập minh bạch, không bị ép tăng ca không lương hoặc phạt trừ lương trái luật.',
        noteA: 'Minh bạch chính sách lương thưởng và phê duyệt OT bằng văn bản để kiểm soát ngân sách.',
        zaloNote: 'Phần ngày trả lương, cơ chế tính OT theo Điều 98 và cấm phạt tiền trái luật đã rất rõ ràng cho hai bên ạ.',
      }),
      makeCleanClause({
        id: 'tpl-lab-4',
        code: 'Điều 4',
        title: 'Bảo hiểm xã hội (BHXH), BHYT, BHTN đầy đủ',
        text: `Bên A có nghĩa vụ trích đóng đầy đủ Bảo hiểm xã hội (BHXH), Bảo hiểm y tế (BHYT) và Bảo hiểm thất nghiệp (BHTN) cho Bên B ngay từ tháng đầu tiên ký HĐLĐ chính thức theo đúng quy định của Bộ luật Lao động 2019 và Luật BHXH 2024. Tỷ lệ trích đóng của từng bên thực hiện theo quy định hiện hành của Nhà nước và được thể hiện minh bạch trên bảng lương hằng tháng.`,
        shortTag: 'Đóng đủ BHXH, BHYT, BHTN ngay từ tháng đầu chính thức',
        lawBadge: 'Điều 21 BLLĐ 2019 & Luật BHXH 2024',
        lawQuote: 'Mọi HĐLĐ từ đủ 01 tháng trở lên đều thuộc diện tham gia BHXH bắt buộc đầy đủ.',
        noteB: 'Bảo toàn trọn vẹn quyền lợi thai sản, ốm đau, bảo hiểm thất nghiệp và hưu trí.',
        noteA: 'Đảm bảo doanh nghiệp tuân thủ đầy đủ nghĩa vụ thuế và bảo hiểm bắt buộc.',
        zaloNote: 'Mục trích đóng BHXH/BHYT/BHTN ngay từ tháng đầu chính thức đã ghi đầy đủ đúng Luật BHXH 2024 ạ.',
      }),
      makeCleanClause({
        id: 'tpl-lab-5',
        code: 'Điều 5',
        title: 'Quyền đơn phương chấm dứt & Bàn giao công việc',
        text: `Theo Điều 35 BLLĐ 2019, Bên B có quyền đơn phương chấm dứt hợp đồng lao động không cần lý do nhưng phải thông báo trước cho Bên A tối thiểu 30 ngày (đối với HĐLĐ xác định thời hạn) hoặc 45 ngày (đối với HĐLĐ không xác định thời hạn). Bên A chỉ được đơn phương chấm dứt trong các trường hợp và thời hạn báo trước quy định tại Điều 36 BLLĐ 2019. Trong vòng 14 ngày làm việc kể từ ngày chấm dứt hợp đồng, Hai Bên thanh toán đầy đủ mọi quyền lợi, chốt và trả sổ BHXH cùng giấy tờ liên quan.`,
        shortTag: 'Báo trước 30/45 ngày chuẩn Đ35 & chốt sổ BHXH trong 14 ngày',
        lawBadge: 'Điều 35, 36 & 48 BLLĐ 2019',
        lawQuote: 'Người lao động được nghỉ việc chỉ cần báo trước 30/45 ngày; doanh nghiệp tất toán quyền lợi & chốt sổ BHXH trong 14 ngày làm việc.',
        noteB: 'Không bị giam sổ BHXH hay giữ lương tháng cuối khi nghỉ việc đúng quy trình.',
        noteA: 'Đảm bảo thời gian báo trước 30–45 ngày để tuyển người thay thế và bàn giao công việc suôn sẻ.',
        zaloNote: 'Điều khoản báo trước nghỉ việc 30/45 ngày và thời hạn chốt sổ BHXH 14 ngày đã khớp 100% BLLĐ 2019 nhé.',
      }),
      makeCleanClause({
        id: 'tpl-lab-6',
        code: 'Điều 6',
        title: 'Bảo mật hợp lý & Bảo vệ dữ liệu cá nhân (Luật 91/2025)',
        text: `Bên B có trách nhiệm bảo mật bí mật kinh doanh, mã nguồn và danh sách khách hàng của Bên A trong thời gian làm việc và 12 tháng sau khi nghỉ việc (ngoại trừ thông tin công khai hoặc yêu cầu của cơ quan nhà nước). Đồng thời, Bên A cam kết tuân thủ Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 01/01/2026): chỉ thu thập, xử lý hồ sơ nhân sự, CCCD và dữ liệu sinh trắc học chấm công của Bên B phục vụ quản trị lao động, không chia sẻ cho bên thứ ba nếu chưa có sự đồng ý và hủy dữ liệu hết thời hạn lưu trữ luật định.`,
        shortTag: 'Bảo mật công bằng 12 tháng & Bảo vệ dữ liệu NLĐ 2026',
        lawBadge: 'Luật BVDLCN 91/2025/QH15 & Đ21 BLLĐ 2019',
        lawQuote: 'Từ 01/01/2026 doanh nghiệp phải bảo vệ dữ liệu cá nhân của người lao động và chỉ xử lý đúng mục đích quản lý nhân sự.',
        noteB: 'Dữ liệu cá nhân, CCCD và dữ liệu chấm công của người lao động được bảo vệ chặt theo Luật 2026.',
        noteA: 'Bảo vệ bí mật kinh doanh và danh sách khách hàng một cách hợp pháp, có tính thực thi cao.',
        zaloNote: 'Em cập nhật thêm điều khoản bảo vệ dữ liệu cá nhân theo Luật 91/2025 (hiệu lực 2026) cho chuẩn chỉnh nhất ạ.',
      }),
    ];
  } else {
    // bcc
    docTitle = 'HỢP ĐỒNG HỢP TÁC KINH DOANH (BCC) & GÓP VỐN MINH BẠCH';
    docNumber = `HDBCC-${docYear}/${shortStamp}`;
    tabLabel = 'HĐ Hợp tác BCC';
    partyA = `Bên A (Bên điều hành): ${v('partyA')}`;
    partyB = `Bên B (Bên góp vốn): ${v('partyB')}`;
    preamble = `Lập ngày ${signDateVi} nhằm hợp tác triển khai "${v('projectName')}"; tổng vốn ${v('totalCapital')}, phân bổ ${v('profitSplit')}, thời hạn ${v('duration')}, tuân thủ Điều 504–512 BLDS 2015 và Luật Đầu tư 2020.`;

    clauses = [
      makeCleanClause({
        id: 'tpl-bcc-1',
        code: 'Điều 1',
        title: 'Mục tiêu hợp tác, Tổng vốn & Tài khoản riêng dự án',
        text: `Hai Bên thống nhất hợp tác đầu tư và vận hành dự án: ${v('projectName')} theo hình thức Hợp đồng hợp tác kinh doanh (BCC) không thành lập pháp nhân mới, thời hạn ${v('duration')} kể từ ngày ${signDateVi}. Tổng vốn hợp tác là ${v('totalCapital')} với cơ cấu đóng góp: ${v('profitSplit')}. Toàn bộ vốn góp và doanh thu dự án được tập trung vào một tài khoản ngân hàng riêng biệt, ghi nhận theo chứng từ chuyển khoản thực tế.`,
        shortTag: 'Tách bạch tài khoản dự án & vốn góp theo chứng từ',
        lawBadge: 'Điều 504–506 BLDS 2015 & Đ27 Luật Đầu tư 2020',
        lawQuote: 'Tài sản chung của hợp đồng hợp tác phải được xác định rõ theo chứng từ góp vốn thực tế để tránh lẫn lộn tài chính cá nhân.',
        noteB: 'Tách riêng hoàn toàn dòng tiền dự án với tài khoản cá nhân của bên điều hành.',
        noteA: 'Xác lập ranh giới trách nhiệm và tiến độ giải ngân vốn góp rõ ràng từ ngày đầu.',
        zaloNote: 'Em ghi rõ dùng 1 tài khoản riêng cho dự án và xác nhận vốn góp qua chứng từ chuyển khoản để anh em làm ăn minh bạch ngay từ đầu nhé.',
      }),
      makeCleanClause({
        id: 'tpl-bcc-2',
        code: 'Điều 2',
        title: 'Phân chia lợi nhuận, Rủi ro & Lộ trình Vesting công sức',
        text: `Lợi nhuận sau thuế (sau khi trừ chi phí vận hành hợp lệ có hóa đơn/chứng từ và quỹ dự phòng 10%) được phân chia định kỳ hằng quý theo đúng tỷ lệ vốn góp đã chốt (${v('profitSplit')}). Mọi rủi ro lỗ thực tế cũng được phân bổ tương ứng theo tỷ lệ vốn góp (không bên nào phải gánh lỗ vượt phần vốn cam kết). Đối với phần tỷ lệ gắn với cam kết công sức điều hành (nếu có), áp dụng lộ trình ghi nhận (Vesting) 36 tháng với mốc khóa (Cliff) 12 tháng để bảo đảm cam kết đồng hành lâu dài.`,
        shortTag: 'Chia lãi hằng quý đúng tỷ lệ & cơ chế Vesting 36 tháng',
        lawBadge: 'Điều 507 BLDS 2015 & Luật DN 2020',
        lawQuote: 'Lợi nhuận và nghĩa vụ tài chính phân chia tương ứng theo tỷ lệ góp vốn và cam kết đóng góp thực tế.',
        noteB: 'Bảo vệ nhà đầu tư khỏi cảnh người điều hành bỏ ngang sớm nhưng vẫn giữ nguyên tỷ lệ lớn.',
        noteA: 'Lợi nhuận chia định kỳ rõ ràng sau khi trích quỹ dự phòng 10% giúp dự án có vốn lưu động an toàn.',
        zaloNote: 'Mình chốt chia lợi nhuận theo quý sau khi trích 10% quỹ dự phòng và áp dụng Vesting 36 tháng cho phần công sức cho công bằng cả hai bên nhé.',
      }),
      makeCleanClause({
        id: 'tpl-bcc-3',
        code: 'Điều 3',
        title: 'Minh bạch tài chính, Sao kê ngày 05 & Ngưỡng phê duyệt chi',
        text: `Bên A có nghĩa vụ gửi báo cáo doanh thu, chi phí, lãi lỗ và sao kê tài khoản ngân hàng dự án cho Bên B trước ngày 05 hàng tháng. Bên B có quyền kiểm tra sổ sách kế toán, hợp đồng cung ứng và yêu cầu kiểm toán độc lập bất cứ lúc nào sau khi báo trước 05 ngày làm việc. Mọi khoản chi ngoài ngân sách định kỳ có giá trị từ 30.000.000 VNĐ trở lên, hoặc việc vay nợ/cầm cố tài sản chung, bắt buộc phải có xác nhận đồng thuận bằng văn bản (hoặc Zalo nhóm dự án) của cả Hai Bên.`,
        shortTag: 'Báo cáo sao kê ngày 05 hàng tháng & duyệt chi ≥ 30tr',
        lawBadge: 'Điều 508 & 509 BLDS 2015',
        lawQuote: 'Các thành viên hợp tác đều có quyền kiểm tra tài chính và quyết định các giao dịch trọng yếu liên quan tài sản chung.',
        noteB: 'Kiểm soát được dòng tiền hàng tháng và chặn các khoản chi lớn/vay nợ không được đồng ý.',
        noteA: 'Chủ động vận hành các khoản chi thường xuyên dưới 30tr mà không bị vướng thủ tục rườm rà.',
        zaloNote: 'Em thêm mốc gửi sao kê/báo cáo lãi lỗ ngày 05 hàng tháng và ngưỡng duyệt chung cho khoản chi từ 30tr trở lên để hai bên phối hợp mượt mà nhé.',
      }),
      makeCleanClause({
        id: 'tpl-bcc-4',
        code: 'Điều 4',
        title: 'Quyền sở hữu thương hiệu, Tài sản & Bảo mật kinh doanh',
        text: `Thương hiệu, công thức, danh sách khách hàng, tên miền và trang thiết bị mua bằng vốn hợp tác là tài sản chung theo tỷ lệ sở hữu của Hai Bên. Không bên nào được tự ý đăng ký sở hữu riêng hoặc chuyển giao tài sản chung cho bên thứ ba nếu chưa có sự đồng thuận bằng văn bản. Hai Bên cam kết bảo mật thông tin tài chính và bí quyết kinh doanh của dự án trong suốt thời gian hợp tác và 24 tháng sau khi chấm dứt.`,
        shortTag: 'Tài sản thương hiệu thuộc sở hữu chung theo tỷ lệ',
        lawBadge: 'Điều 506 BLDS 2015 & Luật SHTT 2022',
        lawQuote: 'Tài sản hình thành từ vốn góp chung thuộc sở hữu chung theo phần của các thành viên hợp tác.',
        noteB: 'Ngăn rủi ro một bên tự ý đăng ký nhãn hiệu hoặc tách khách hàng ra mở riêng.',
        noteA: 'Bảo vệ công sức xây dựng thương hiệu và bí quyết vận hành của toàn dự án.',
        zaloNote: 'Điều khoản tài sản chung (thương hiệu, thiết bị, data khách hàng) đã chốt rõ tỷ lệ sở hữu theo vốn góp ạ.',
      }),
      makeCleanClause({
        id: 'tpl-bcc-5',
        code: 'Điều 5',
        title: 'Cơ chế Thoái vốn, Ưu tiên mua lại & Xử lý bế tắc (Exit & Deadlock)',
        text: `Khi một bên muốn rút khỏi hợp tác hoặc chuyển nhượng phần vốn góp phải thông báo trước bằng văn bản tối thiểu 30 ngày theo Điều 510 BLDS 2015. Bên còn lại có quyền ưu tiên mua lại phần vốn góp trong vòng 30 ngày theo giá thỏa thuận hoặc định giá của đơn vị thẩm định giá độc lập do Hai Bên thống nhất chọn. Nếu sau 30 ngày không đạt thỏa thuận (Deadlock), Hai Bên tiến hành kiểm kê tài sản, thanh toán hết công nợ thuế/nhà cung cấp và chia phần tài sản ròng còn lại đúng theo tỷ lệ vốn góp trong vòng 15 ngày làm việc.`,
        shortTag: 'Ưu tiên mua lại 30 ngày & thanh lý định giá minh bạch',
        lawBadge: 'Điều 510 & 512 BLDS 2015',
        lawQuote: 'Thành viên có quyền rút khỏi hợp đồng hợp tác với thông báo hợp lý và nhận lại phần tài sản ròng tương ứng.',
        noteB: 'Có lối ra (Exit) rõ ràng và công thức định giá độc lập nếu sau này hai bên đổi định hướng.',
        noteA: 'Có quyền ưu tiên mua lại trong 30 ngày để giữ ổn định hoạt động dự án, không bị bán vốn cho người lạ bất ngờ.',
        zaloNote: 'Em soạn sẵn cơ chế thoái vốn và ưu tiên mua lại trong 30 ngày theo Điều 510 BLDS để lỡ sau này có thay đổi kế hoạch vẫn giữ trọn tình cảm anh em nhé.',
      }),
      makeCleanClause({
        id: 'tpl-bcc-6',
        code: 'Điều 6',
        title: 'Chế tài vi phạm công bằng & Giải quyết tranh chấp',
        text: `Nếu một bên cố ý gian lận doanh thu, tự ý rút vốn trái phép hoặc vi phạm nghĩa vụ trọng yếu gây thiệt hại thực tế, bên vi phạm phải hoàn trả đủ số tiền thất thoát, bồi thường thiệt hại thực tế và chịu phạt vi phạm tối đa 5% giá trị phần nghĩa vụ bị vi phạm. Mọi tranh chấp trước hết giải quyết bằng thương lượng thiện chí trong 15 ngày; nếu không thành sẽ đưa ra Tòa án có thẩm quyền tại Việt Nam giải quyết.`,
        shortTag: 'Chế tài chống gian lận & mức phạt cân bằng ≤ 5%',
        lawBadge: 'Điều 301 Luật Thương mại & Điều 511 BLDS 2015',
        lawQuote: 'Trách nhiệm dân sự trong hợp đồng hợp tác gắn liền với nghĩa vụ hoàn trả và bồi thường thiệt hại thực tế.',
        noteB: 'Có chế tài rõ ràng nếu phát hiện gian lận sổ sách hoặc rút vốn trái phép.',
        noteA: 'Giới hạn trần phạt hợp lý (≤ 5%) và ưu tiên thương lượng 15 ngày trước khi khởi kiện.',
        zaloNote: 'Bản Hợp đồng Hợp tác BCC 6 điều khoản đã cân bằng mọi góc độ vốn, báo cáo và thoái vốn — anh/chị xem qua rồi chốt ký nhé!',
      }),
    ];
  }

  const doc: ContractDocument = {
    id: `tpl_${templateId}_${Date.now()}`,
    tabLabel,
    shortDesc: `${clauses.length} điều khoản chuẩn sạch`,
    iconType: templateId === 'lease' ? 'home' : templateId === 'freelance' ? 'code' : 'briefcase',
    source: 'custom',
    contractType: spec.contractType,
    docNumber,
    docTitle,
    parties: {
      sideA: partyA,
      sideB: partyB,
    },
    preamble,
    clauses,
    analyzedBy: 'heuristic',
    createdAt: new Date().toISOString(),
  };

  doc.auditExtras = buildLegalAuditExtras('', doc);
  return doc;
}
