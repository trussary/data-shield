import type { ContractDocument, ContractType } from './types';

export interface PresignChecklistItem {
  id: string;
  title: string;
  detail: string;
  priority: 'critical' | 'recommended';
  lawBadge?: string;
}

export interface ContractMilestone {
  id: string;
  title: string;
  dateIso: string; // YYYY-MM-DD
  description: string;
  category: 'notice' | 'payment' | 'probation' | 'handover';
}

const CHECKLIST_BY_TYPE: Record<ContractType, PresignChecklistItem[]> = {
  commercial_lease: [
    {
      id: 'cl-sodo',
      title: 'Kiểm tra Sổ đỏ gốc, tình trạng thế chấp & ủy quyền cho thuê',
      detail:
        'Đối chiếu CCCD người ký với tên trên Giấy chứng nhận. Nếu tài sản đang thế chấp ngân hàng hoặc cho thuê lại (sublease), yêu cầu văn bản đồng ý hợp lệ của ngân hàng/chủ sở hữu gốc.',
      priority: 'critical',
      lawBadge: 'Điều 160–161 Luật Nhà ở 2023',
    },
    {
      id: 'cl-pccc',
      title: 'Xác minh hồ sơ PCCC, quy hoạch & điều kiện xin giấy phép kinh doanh',
      detail:
        'Kiểm tra xem mặt bằng có sai phép xây dựng, vướng lộ giới hay bị cấm mở ngành nghề F&B/kinh doanh trước khi chuyển tiền cọc và đầu tư cải tạo.',
      priority: 'critical',
      lawBadge: 'Điều 476–477 BLDS 2015',
    },
    {
      id: 'cl-handover',
      title: 'Quay video hiện trạng & lập Biên bản bàn giao chốt chỉ số điện nước',
      detail:
        'Chụp ảnh toàn bộ tường, trần, thiết bị, đồng hồ điện 3 pha/nước và ký xác nhận hai bên để tránh bị trừ cọc oan khi hết hạn thuê.',
      priority: 'critical',
    },
    {
      id: 'cl-tax',
      title: 'Chốt rõ bên đóng thuế cho thuê nhà & hóa đơn khấu trừ',
      detail:
        'Xác định rõ giá thuê đã bao gồm 10% thuế GTGT/TNCN chưa và trách nhiệm xuất hóa đơn nếu Bên thuê là công ty/hộ kinh doanh.',
      priority: 'recommended',
      lawBadge: 'Thông tư 40/2021/TT-BTC',
    },
    {
      id: 'cl-bank',
      title: 'Chuyển khoản cọc vào đúng STK chính chủ & ghi rõ nội dung',
      detail:
        'Ghi nội dung chuyển khoản rõ "Đặt cọc thuê mặt bằng tại [địa chỉ] theo HĐ số...", hạn chế giao tiền mặt không có giấy biên nhận.',
      priority: 'critical',
      lawBadge: 'Điều 328 BLDS 2015',
    },
    {
      id: 'cl-notary',
      title: 'Cân nhắc công chứng/chứng thực nếu thuê dài hạn & đầu tư lớn',
      detail:
        'Luật không bắt buộc công chứng thuê nhà, nhưng với mặt bằng đầu tư decor từ vài trăm triệu trở lên, công chứng giúp tăng mạnh giá trị chứng cứ khi có tranh chấp.',
      priority: 'recommended',
      lawBadge: 'Điều 164 Luật Nhà ở 2023',
    },
  ],
  residential_lease: [
    {
      id: 'rl-owner',
      title: 'Đối chiếu CCCD chủ nhà với Sổ hồng hoặc HĐ thuê gốc (nếu cho thuê lại)',
      detail:
        'Đảm bảo người nhận tiền cọc là chủ sở hữu hợp pháp hoặc có giấy ủy quyền/điều khoản cho phép cho thuê lại bằng văn bản.',
      priority: 'critical',
      lawBadge: 'Điều 161 Luật Nhà ở 2023',
    },
    {
      id: 'rl-video',
      title: 'Quay video hiện trạng nội thất & chốt số điện, nước ban đầu',
      detail:
        'Ghi nhận sẵn các vết xước tường, điều hòa, máy giặt, khóa cửa trong Biên bản bàn giao gửi qua Zalo lưu vết ngày nhận nhà.',
      priority: 'critical',
    },
    {
      id: 'rl-elec',
      title: 'Kiểm tra đơn giá điện nước, phí quản lý & quy định tạm trú',
      detail:
        'Xác nhận giá điện không thu chênh trái quy định và chủ nhà hỗ trợ đăng ký tạm trú (VNeID/CT01) ngay sau khi dọn vào.',
      priority: 'critical',
      lawBadge: 'Điều 12 NĐ 17/2022/NĐ-CP',
    },
    {
      id: 'rl-deposit',
      title: 'Chuyển khoản cọc đúng tài khoản chủ nhà & giữ bản gốc có chữ ký 2 bên',
      detail:
        'Lưu biên lai chuyển khoản ghi rõ mục đích cọc thuê phòng/căn hộ và ngày nhận lại cọc khi kết thúc hợp đồng.',
      priority: 'recommended',
      lawBadge: 'Điều 328 BLDS 2015',
    },
    {
      id: 'rl-pccc',
      title: 'Kiểm tra lối thoát hiểm, bình chữa cháy & nội quy chung cư/nhà trọ',
      detail:
        'Xác nhận giờ giấc đóng cổng, phí gửi xe, nuôi thú cưng và điều kiện an toàn PCCC trước khi đặt bút ký.',
      priority: 'recommended',
    },
  ],
  real_estate_transfer: [
    {
      id: 'ret-sodo',
      title: 'Kiểm tra Sổ đỏ bản gốc, thông tin quy hoạch & tình trạng ngăn chặn',
      detail:
        'Yêu cầu xem bản gốc Giấy chứng nhận và tra cứu quy hoạch, tranh chấp, kê biên thi hành án hoặc thế chấp tại Văn phòng công chứng trước khi đặt cọc lớn.',
      priority: 'critical',
      lawBadge: 'Điều 45 Luật Đất đai 2024',
    },
    {
      id: 'ret-spouse',
      title: 'Xác minh tình trạng hôn nhân & đủ chữ ký vợ chồng / đồng sở hữu',
      detail:
        'BĐS hình thành trong thời kỳ hôn nhân hoặc sổ hộ gia đình bắt buộc có chữ ký của cả vợ, chồng hoặc các thành viên đồng sở hữu để tránh giao dịch vô hiệu.',
      priority: 'critical',
      lawBadge: 'Điều 35 Luật HNGĐ 2014',
    },
    {
      id: 'ret-notary',
      title: 'Đặt lịch công chứng hợp đồng chuyển nhượng theo quy định bắt buộc',
      detail:
        'Hợp đồng mua bán/chuyển nhượng QSDĐ, nhà ở giữa cá nhân bắt buộc phải công chứng hoặc chứng thực; giấy tay không sang tên được.',
      priority: 'critical',
      lawBadge: 'Khoản 3 Điều 27 Luật Đất đai 2024',
    },
    {
      id: 'ret-price',
      title: 'Chốt giá ghi công chứng trung thực & phân định rõ thuế TNCN, lệ phí trước bạ',
      detail:
        'Tránh ghi hai giá gây rủi ro truy thu thuế, vô hiệu hợp đồng hoặc bị hoàn trả đúng số tiền ghi thấp khi phát sinh tranh chấp.',
      priority: 'critical',
    },
    {
      id: 'ret-payment',
      title: 'Thanh toán qua ngân hàng gắn với mốc bàn giao Sổ gốc & ký công chứng',
      detail:
        'Nên chia đợt thanh toán gắn với thời điểm ký công chứng và giữ lại 1 phần nhỏ (5–10%) cho tới khi bàn giao nhà/mặt bằng sạch.',
      priority: 'recommended',
    },
  ],
  future_real_estate: [
    {
      id: 'fre-permit',
      title: 'Yêu cầu Văn bản thông báo đủ điều kiện bán nhà ở hình thành tương lai',
      detail:
        'Kiểm tra văn bản chấp thuận của Sở Xây dựng, giấy phép xây dựng và biên bản nghiệm thu hoàn thành phần móng trước khi ký HĐMB.',
      priority: 'critical',
      lawBadge: 'Điều 24 Luật KDBĐS 2023',
    },
    {
      id: 'fre-cap5',
      title: 'Đối chiếu tỷ lệ đặt cọc tối đa 5% & tiến độ thu tiền lần đầu ≤ 30%',
      detail:
        'Chủ đầu tư chỉ được thu đặt cọc không quá 5% giá bán và không được thu quá 70% (hoặc 50% với DN vốn ngoại) trước khi bàn giao nhà.',
      priority: 'critical',
      lawBadge: 'Khoản 5 Điều 23 & Đ25 Luật KDBĐS 2023',
    },
    {
      id: 'fre-guarantee',
      title: 'Kiểm tra thư bảo lãnh ngân hàng cho nghĩa vụ tài chính của Chủ đầu tư',
      detail:
        'Xác nhận ngân hàng bảo lãnh còn hiệu lực và quyền lựa chọn có hoặc không sử dụng bảo lãnh của bên mua theo đúng luật mới.',
      priority: 'critical',
      lawBadge: 'Điều 26 Luật KDBĐS 2023',
    },
    {
      id: 'fre-mortgage',
      title: 'Xác minh giải chấp dự án nếu Chủ đầu tư đang thế chấp ngân hàng',
      detail:
        'Yêu cầu văn bản đồng ý bán nhà hoặc văn bản giải chấp căn hộ dự định mua từ ngân hàng nhận thế chấp.',
      priority: 'critical',
      lawBadge: 'Điều 183 Luật Nhà ở 2023',
    },
    {
      id: 'fre-appendix',
      title: 'Đối chiếu Phụ lục danh mục vật liệu bàn giao & bản vẽ diện tích thông thủy',
      detail:
        'Kiểm tra rõ thương hiệu thiết bị bàn giao, dung sai diện tích (thường ±2%) và mốc thời gian làm Sổ hồng.',
      priority: 'recommended',
    },
  ],
  labor_contract: [
    {
      id: 'lc-nodoc',
      title: 'Tuyệt đối không nộp bản gốc CCCD, bằng cấp hoặc đóng tiền đặt cọc',
      detail:
        'Pháp luật lao động nghiêm cấm người sử dụng lao động giữ bản chính giấy tờ tùy thân, văn bằng chứng chỉ hoặc bắt đặt cọc tiền/tài sản.',
      priority: 'critical',
      lawBadge: 'Điều 17 BLLĐ 2019',
    },
    {
      id: 'lc-bhxh',
      title: 'Đối chiếu mức lương ghi hợp đồng, Net/Gross & mức đóng BHXH',
      detail:
        'Kiểm tra rõ lương cơ bản, phụ cấp cố định, thưởng KPI và mức lương làm căn cứ đóng BHXH (tránh tình trạng đóng quá thấp ảnh hưởng quyền lợi thai sản/thất nghiệp).',
      priority: 'critical',
      lawBadge: 'Điều 90 BLLĐ 2019',
    },
    {
      id: 'lc-probation',
      title: 'Kiểm tra thời gian thử việc (≤ 60 ngày) & lương thử việc (≥ 85%)',
      detail:
        'Chỉ được thử việc tối đa 1 lần cho 1 công việc; tối đa 60 ngày với trình độ cao đẳng trở lên (180 ngày chỉ áp dụng quản lý doanh nghiệp).',
      priority: 'critical',
      lawBadge: 'Điều 25–26 BLLĐ 2019',
    },
    {
      id: 'lc-signer',
      title: 'Xác minh người ký HĐLĐ là người đại diện pháp luật hoặc có giấy ủy quyền',
      detail:
        'Đảm bảo công ty ký đúng pháp nhân sẽ trả lương, có đóng dấu mộc và giao lại 01 bản chính cho người lao động giữ.',
      priority: 'recommended',
      lawBadge: 'Điều 14 & Đ18 BLLĐ 2019',
    },
    {
      id: 'lc-ot',
      title: 'Làm rõ chính sách làm thêm giờ (OT), nghỉ phép năm & điều khoản đào tạo',
      detail:
        'Kiểm tra xem có điều khoản ràng buộc bồi hoàn chi phí đào tạo hay cấm làm cho đối thủ (Non-compete) quá rộng không.',
      priority: 'recommended',
      lawBadge: 'Điều 62 & Đ98 BLLĐ 2019',
    },
  ],
  nda_training: [
    {
      id: 'nda-scope',
      title: 'Kiểm tra phạm vi "Thông tin mật" & danh sách ngoại lệ công khai',
      detail:
        'Đảm bảo kiến thức nghề nghiệp phổ thông hoặc thông tin đã công khai không bị gộp vào diện bảo mật để tránh rủi ro vi phạm vô cớ.',
      priority: 'critical',
      lawBadge: 'Điều 21 BLLĐ 2019',
    },
    {
      id: 'nda-noncompete',
      title: 'Rà soát điều khoản cấm làm cho đối thủ (Non-compete) & khoản đền bù',
      detail:
        'Nếu hạn chế quyền làm việc sau khi nghỉ việc, nên yêu cầu giới hạn thời gian ngắn (6–12 tháng), danh sách đối thủ cụ thể và khoản hỗ trợ tài chính tương xứng.',
      priority: 'critical',
      lawBadge: 'Điều 35 Hiến pháp & Đ10 BLLĐ 2019',
    },
    {
      id: 'nda-training-cost',
      title: 'Yêu cầu bảng kê chi phí đào tạo thực tế có hóa đơn chứng từ hợp lệ',
      detail:
        'Với cam kết đào tạo nghề, mức bồi hoàn khi nghỉ sớm phải dựa trên chi phí thực tế có hóa đơn và giảm dần theo thời gian đã cống hiến.',
      priority: 'critical',
      lawBadge: 'Điều 62 BLLĐ 2019',
    },
    {
      id: 'nda-penalty',
      title: 'Kiểm tra trần phạt vi phạm & cơ chế chứng minh thiệt hại thực tế',
      detail:
        'Tránh điều khoản ấn định phạt hàng trăm triệu tự động không cần chứng minh thiệt hại thực tế phát sinh.',
      priority: 'recommended',
      lawBadge: 'Điều 418 BLDS 2015',
    },
    {
      id: 'nda-copy',
      title: 'Giữ lại 01 bản chính có chữ ký, đóng dấu hợp lệ của doanh nghiệp',
      detail:
        'Chụp lưu trữ đầy đủ các phụ lục danh mục chi phí/khóa học đính kèm ngay tại thời điểm ký.',
      priority: 'recommended',
    },
  ],
  freelance_service: [
    {
      id: 'fs-kyc',
      title: 'Kiểm tra MST, ĐKKD của khách hàng & thẩm quyền người ký',
      detail:
        'Tra cứu tình trạng hoạt động của công ty trên cổng thông tin doanh nghiệp và đảm bảo người ký có thẩm quyền phê duyệt thanh toán.',
      priority: 'critical',
    },
    {
      id: 'fs-sow',
      title: 'Chốt rõ Phạm vi công việc (SOW), số vòng chỉnh sửa & tiêu chí nghiệm thu',
      detail:
        'Ghi rõ sản phẩm bàn giao từng đợt, tối đa bao nhiêu vòng sửa miễn phí và quy định "im lặng sau X ngày làm việc coi như đã nghiệm thu".',
      priority: 'critical',
      lawBadge: 'Điều 513–519 BLDS 2015',
    },
    {
      id: 'fs-milestone',
      title: 'Chia thanh toán theo mốc (tạm ứng 30–50%) & chuyển quyền SHTT sau khi trả đủ',
      detail:
        'Chỉ bàn giao file gốc / source code và chuyển quyền sở hữu trí tuệ sau khi khách hàng thanh toán đủ 100% giá trị hợp đồng.',
      priority: 'critical',
      lawBadge: 'Điều 39 Luật SHTT 2022',
    },
    {
      id: 'fs-tax',
      title: 'Làm rõ mức khấu trừ thuế TNCN 10% (vãng lai) hoặc VAT trước khi báo giá',
      detail:
        'Xác định rõ thù lao trong hợp đồng là giá Net (thực nhận) hay Gross (đã gồm thuế TNCN 10% với cá nhân trên 2 triệu/lần).',
      priority: 'recommended',
      lawBadge: 'Thông tư 111/2013/TT-BTC',
    },
    {
      id: 'fs-channel',
      title: 'Thống nhất email/Zalo chính thức để xác nhận nghiệm thu từng đợt',
      detail:
        'Ghi rõ địa chỉ email/số Zalo người đại diện hai bên để tin nhắn duyệt bài/sản phẩm có giá trị pháp lý chứng minh hoàn thành.',
      priority: 'recommended',
      lawBadge: 'Luật Giao dịch điện tử 2023',
    },
  ],
  b2b_goods: [
    {
      id: 'b2b-kyc',
      title: 'Tra cứu MST, tình trạng hoạt động & thẩm quyền ký của đối tác B2B',
      detail:
        'Kiểm tra người ký có phải đại diện pháp luật trên ĐKKD không; nếu là Phó GĐ/Trưởng phòng thì bắt buộc đính kèm Giấy ủy quyền có dấu mộc.',
      priority: 'critical',
      lawBadge: 'Điều 12 Luật Doanh nghiệp 2020',
    },
    {
      id: 'b2b-bank',
      title: 'Chỉ thanh toán vào tài khoản ngân hàng công ty (không chuyển tài khoản cá nhân)',
      detail:
        'Với giao dịch từ 20 triệu đồng trở lên, bắt buộc chuyển khoản giữa tài khoản công ty để được khấu trừ thuế GTGT và tính chi phí hợp lệ.',
      priority: 'critical',
    },
    {
      id: 'b2b-spec',
      title: 'Đính kèm Phụ lục quy cách hàng hóa, CO/CQ, thời hạn kiểm đếm & bảo hành',
      detail:
        'Chốt rõ tiêu chuẩn chất lượng, thời hạn khiếu nại số lượng/chất lượng và quy trình lập biên bản hàng lỗi tại kho giao nhận.',
      priority: 'critical',
      lawBadge: 'Điều 318 Luật Thương mại 2005',
    },
    {
      id: 'b2b-cap8',
      title: 'Kiểm tra trần phạt vi phạm thương mại (tối đa 8% giá trị phần bị vi phạm)',
      detail:
        'Điều khoản phạt cao hơn 8% sẽ vô hiệu phần vượt quá theo Luật Thương mại; cần phân biệt rõ giữa phạt vi phạm và bồi thường thiệt hại.',
      priority: 'recommended',
      lawBadge: 'Điều 301 Luật Thương mại 2005',
    },
    {
      id: 'b2b-invoice',
      title: 'Chốt thời điểm xuất hóa đơn VAT điện tử & chứng từ giao nhận',
      detail:
        'Xác định rõ hồ sơ thanh toán gồm những giấy tờ gì (biên bản giao hàng, hóa đơn GTGT, phiếu bảo hành) để tránh bị giam công nợ.',
      priority: 'recommended',
    },
  ],
  franchise_agency: [
    {
      id: 'fa-ip',
      title: 'Kiểm tra Giấy chứng nhận đăng ký nhãn hiệu (Cục SHTT) của bên nhượng quyền',
      detail:
        'Đảm bảo thương hiệu đã được cấp văn bằng bảo hộ hợp pháp, không đang tranh chấp để tránh bỏ tiền mua nhượng quyền nhưng bị buộc gỡ biển hiệu.',
      priority: 'critical',
      lawBadge: 'Điều 284–286 Luật Thương mại 2005',
    },
    {
      id: 'fa-1yr',
      title: 'Xác minh hệ thống nhượng quyền đã vận hành thực tế tối thiểu 01 năm',
      detail:
        'Theo NĐ 35/2006/NĐ-CP & NĐ 08/2018, bên nhượng quyền phải có hệ thống kinh doanh hoạt động ít nhất 1 năm và cung cấp Bản giới thiệu nhượng quyền trước 15 ngày.',
      priority: 'critical',
      lawBadge: 'NĐ 35/2006/NĐ-CP',
    },
    {
      id: 'fa-territory',
      title: 'Chốt rõ phạm vi độc quyền khu vực (bán kính km) & chính sách nguyên liệu',
      detail:
        'Tránh tình trạng thương hiệu mở thêm chi nhánh sát cạnh và kiểm tra bảng giá nguyên liệu bắt buộc nhập để tính đúng biên lợi nhuận.',
      priority: 'critical',
    },
    {
      id: 'fa-fees',
      title: 'Rà soát toàn bộ phí ẩn: phí royalty, phí marketing quỹ chung & phí gia hạn',
      detail:
        'Yêu cầu liệt kê đầy đủ 100% các khoản phí định kỳ và điều kiện hoàn trả ký quỹ khi kết thúc hợp đồng.',
      priority: 'recommended',
    },
    {
      id: 'fa-kpi',
      title: 'Kiểm tra điều kiện KPI doanh số tối thiểu & quyền chấm dứt khi lỗ',
      detail:
        'Đảm bảo có cơ chế hỗ trợ hoặc thoát ra an toàn nếu doanh thu không đạt cam kết dự phóng từ bên nhượng quyền.',
      priority: 'recommended',
    },
  ],
  bcc_shareholder: [
    {
      id: 'bcc-capital',
      title: 'Chốt rõ định giá tài sản góp vốn, tỷ lệ sở hữu & lịch giải ngân từng đợt',
      detail:
        'Mọi khoản tiền góp vốn phải chuyển vào tài khoản đồng sở hữu/tài khoản công ty với nội dung góp vốn rõ ràng, có biên bản xác nhận vốn góp.',
      priority: 'critical',
      lawBadge: 'Điều 504–506 BLDS 2015',
    },
    {
      id: 'bcc-audit',
      title: 'Quy định quyền kiểm tra sao kê ngân hàng & báo cáo tài chính định kỳ',
      detail:
        'Đảm bảo nhà đầu tư có quyền xem tài khoản doanh thu/chi phí minh bạch hàng tháng và giới hạn ngưỡng chi tiêu phải có 2 chữ ký duyệt.',
      priority: 'critical',
    },
    {
      id: 'bcc-exit',
      title: 'Khóa rõ cơ chế thoái vốn, định giá mua lại cổ phần & xử lý khi lỗ',
      detail:
        'Thống nhất trước công thức định giá khi một bên muốn rút vốn hoặc chuyển nhượng phần vốn góp để tránh bế tắc (deadlock).',
      priority: 'critical',
      lawBadge: 'Điều 512 BLDS 2015',
    },
    {
      id: 'bcc-tax',
      title: 'Xác định rõ nghĩa vụ kê khai thuế, pháp nhân đứng tên giấy phép & tài sản chung',
      detail:
        'Trong hợp đồng BCC không lập pháp nhân mới, cần ghi rõ bên nào đứng tên thuê mặt bằng, xuất hóa đơn và phân bổ nghĩa vụ thuế.',
      priority: 'recommended',
    },
    {
      id: 'bcc-ip',
      title: 'Làm rõ quyền sở hữu thương hiệu, fanpage & tệp khách hàng sau khi tách',
      detail:
        'Tránh tranh chấp tài sản vô hình lớn nhất của dự án nếu các bên dừng hợp tác giữa chừng.',
      priority: 'recommended',
    },
  ],
  construction_interior: [
    {
      id: 'ci-boq',
      title: 'Đính kèm Phụ lục Bảng dự toán (BOQ) chi tiết chủng loại, mã vật tư & đơn giá',
      detail:
        'Không ký trọn gói mơ hồ; phải ghi rõ hãng sơn, mã gỗ, phụ kiện, dây điện và quy định mọi phát sinh phải có duyệt giá bằng văn bản trước khi làm.',
      priority: 'critical',
      lawBadge: 'NĐ 37/2015/NĐ-CP',
    },
    {
      id: 'ci-license',
      title: 'Kiểm tra năng lực nhà thầu, giấy phép xây dựng & bảo hiểm an toàn lao động',
      detail:
        'Xác nhận rõ bên nhà thầu chịu hoàn toàn trách nhiệm an toàn lao động, PCCC tại công trình và bồi thường nếu làm nứt/hư hại nhà liền kề.',
      priority: 'critical',
    },
    {
      id: 'ci-stage',
      title: 'Chia đợt thanh toán theo khối lượng nghiệm thu thực tế & giữ lại 5% bảo hành',
      detail:
        'Tránh ứng trước quá 30% giá trị hợp đồng; giữ lại tối thiểu 5% bảo hành trong 12 tháng để ràng buộc nhà thầu sửa lỗi thấm dột/bong tróc.',
      priority: 'critical',
      lawBadge: 'Điều 125 Luật Xây dựng',
    },
    {
      id: 'ci-delay',
      title: 'Chốt mốc tiến độ từng hạng mục & mức phạt chậm bàn giao cụ thể',
      detail:
        'Ghi rõ ngày khởi công, ngày hoàn thành và mức phạt theo ngày chậm (trừ ngày mưa bão bất khả kháng có biên bản xác nhận).',
      priority: 'recommended',
      lawBadge: 'Điều 146 Luật Xây dựng',
    },
    {
      id: 'ci-asbuilt',
      title: 'Yêu cầu bàn giao bản vẽ hoàn công (điện, nước âm tường) & phiếu bảo hành hãng',
      detail:
        'Rất quan trọng để bảo trì sửa chữa về sau mà không đục nhầm đường ống/dây điện ngầm.',
      priority: 'recommended',
    },
  ],
  loan_mortgage: [
    {
      id: 'lm-rate',
      title: 'Đối chiếu lãi suất vay quy năm không vượt trần 20%/năm (BLDS 2015)',
      detail:
        'Với vay dân sự giữa cá nhân/tổ chức không phải TCTD, lãi suất thỏa thuận tối đa 20%/năm; phần vượt quá không có hiệu lực pháp luật.',
      priority: 'critical',
      lawBadge: 'Điều 468 BLDS 2015',
    },
    {
      id: 'lm-transfer',
      title: 'Giao nhận tiền vay qua chuyển khoản ngân hàng & lập biên nhận đối chiếu',
      detail:
        'Ghi rõ nội dung "Cho vay theo HĐ vay ngày..." và tuyệt đối không ký khống giấy nhận tiền khi chưa nhận đủ số tiền giải ngân thực tế.',
      priority: 'critical',
    },
    {
      id: 'lm-collateral',
      title: 'Kiểm tra tài sản bảo đảm & thủ tục công chứng, đăng ký giao dịch bảo đảm',
      detail:
        'Nếu thế chấp nhà đất/ô tô phải công chứng và đăng ký biện pháp bảo đảm; tránh ký hợp đồng mua bán giả cách che giấu giao dịch vay.',
      priority: 'critical',
      lawBadge: 'Điều 124 & Đ317 BLDS 2015',
    },
    {
      id: 'lm-prepay',
      title: 'Rà soát phí trả nợ trước hạn, lãi phạt quá hạn & thời điểm đáo hạn',
      detail:
        'Kiểm tra công thức tính lãi (dư nợ giảm dần hay dư nợ gốc ban đầu) và tổng số tiền phải trả mỗi kỳ.',
      priority: 'recommended',
    },
    {
      id: 'lm-spouse',
      title: 'Xác minh chữ ký vợ/chồng nếu khoản vay hoặc tài sản thế chấp có giá trị lớn',
      detail:
        'Giúp bảo đảm nghĩa vụ trả nợ chung và tránh tranh chấp tài sản chung vợ chồng khi xử lý nợ.',
      priority: 'recommended',
    },
  ],
  saas_dpa: [
    {
      id: 'sd-data',
      title: 'Kiểm tra quyền sở hữu dữ liệu & cam kết hoàn trả/xóa dữ liệu khi dừng dùng',
      detail:
        'Đảm bảo toàn bộ dữ liệu khách hàng thuộc quyền sở hữu của Bên thuê phần mềm và được xuất định dạng chuẩn (CSV/JSON/SQL) trong 15–30 ngày khi hủy.',
      priority: 'critical',
      lawBadge: 'Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15',
    },
    {
      id: 'sd-sla',
      title: 'Đối chiếu cam kết Uptime (SLA), thời gian phản hồi sự cố & đền bù downtime',
      detail:
        'Kiểm tra mức Uptime cam kết (VD: 99.5%–99.9%) và cơ chế cấn trừ cước (Service Credit) khi hệ thống gián đoạn kéo dài.',
      priority: 'critical',
    },
    {
      id: 'sd-autorenew',
      title: 'Kiểm tra điều khoản tự động gia hạn (Auto-renewal) & hạn báo hủy',
      detail:
        'Đặt lịch nhắc hủy sớm trước hạn báo trước (thường 30–60 ngày) để tránh bị tự động trừ tiền chu kỳ năm tiếp theo.',
      priority: 'critical',
    },
    {
      id: 'sd-privacy',
      title: 'Rà soát Phụ lục xử lý dữ liệu cá nhân (DPA) & nghĩa vụ thông báo lộ lọt (72 giờ)',
      detail:
        'Đảm bảo nhà cung cấp cam kết không dùng dữ liệu của bạn để bán/chia sẻ trái phép và thông báo sự cố rò rỉ dữ liệu kịp thời.',
      priority: 'recommended',
      lawBadge: 'Luật 91/2025/QH15',
    },
    {
      id: 'sd-cap',
      title: 'Xem kỹ giới hạn trách nhiệm bồi thường & trần tăng giá khi gia hạn',
      detail:
        'Thương lượng giới hạn mức tăng giá gia hạn (VD ≤ 7–10%/năm) và miễn loại trừ trách nhiệm đối với lỗi rò rỉ dữ liệu do cố ý.',
      priority: 'recommended',
    },
  ],
  consumer_standard: [
    {
      id: 'cs-void',
      title: 'Soi kỹ các điều khoản miễn trừ trách nhiệm & không hoàn tiền (dễ vô hiệu)',
      detail:
        'Điều khoản loại trừ trách nhiệm cơ bản của doanh nghiệp hoặc cấm người tiêu dùng khiếu nại có thể bị coi là vô hiệu theo Luật BVQLNTD 2023.',
      priority: 'critical',
      lawBadge: 'Điều 25 Luật BVQLNTD 2023',
    },
    {
      id: 'cs-fee',
      title: 'Kiểm tra tổng chi phí trọn gói, phụ phí ẩn & điều kiện bảo lưu/hủy gói',
      detail:
        'Yêu cầu nhân viên xác nhận bằng văn bản hoặc trên hợp đồng mọi lời hứa miệng về tặng buổi, hoàn phí, chuyển nhượng thẻ.',
      priority: 'critical',
      lawBadge: 'Điều 24 Luật BVQLNTD 2023',
    },
    {
      id: 'cs-credit',
      title: 'Cảnh giác nếu hợp đồng đi kèm mở thẻ tín dụng hoặc vay tiêu dùng trả góp',
      detail:
        'Đọc kỹ tên tổ chức tài chính/ngân hàng liên kết, lãi suất chuyển đổi trả góp và phí tất toán trước hạn trước khi ký giấy ủy quyền.',
      priority: 'critical',
    },
    {
      id: 'cs-privacy',
      title: 'Kiểm tra mục đồng ý chia sẻ dữ liệu cá nhân cho bên thứ ba / quảng cáo',
      detail:
        'Bạn có quyền từ chối các ô đồng ý chia sẻ số điện thoại/dữ liệu cá nhân cho mục đích tiếp thị không liên quan đến dịch vụ chính.',
      priority: 'recommended',
      lawBadge: 'Luật 91/2025/QH15',
    },
    {
      id: 'cs-receipt',
      title: 'Giữ đủ hóa đơn thu tiền, bản sao hợp đồng & chụp lại bảng giá niêm yết',
      detail:
        'Chứng từ thanh toán và ảnh chụp cam kết tư vấn là căn cứ quan trọng nhất khi yêu cầu hoàn tiền hoặc khiếu nại.',
      priority: 'recommended',
    },
  ],
};

export function buildPresignChecklist(contract: ContractDocument): PresignChecklistItem[] {
  const baseItems = CHECKLIST_BY_TYPE[contract.contractType] || CHECKLIST_BY_TYPE.commercial_lease;
  const result: PresignChecklistItem[] = [];
  const seenTitles = new Set<string>();

  // Prepend dynamic critical items from contract's authority warnings
  const authorityWarnings = contract.auditExtras?.authorityWarnings || [];
  for (const w of authorityWarnings) {
    const normalized = w.title.trim().toLowerCase();
    if (!normalized || seenTitles.has(normalized)) continue;
    seenTitles.add(normalized);
    result.push({
      id: `auth-${w.id}`,
      title: `Kiểm tra ngay: ${w.title}`,
      detail: w.detail,
      priority: 'critical',
      lawBadge: w.lawBadge,
    });
  }

  for (const item of baseItems) {
    const normalized = item.title.trim().toLowerCase();
    if (seenTitles.has(normalized)) continue;
    seenTitles.add(normalized);
    result.push(item);
  }

  return result.slice(0, 8);
}

function parseIsoDateUtc(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || '').trim());
  if (match) {
    const y = Number(match[1]);
    const m = Number(match[2]) - 1;
    const d = Number(match[3]);
    const dt = new Date(Date.UTC(y, m, d));
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysUtc(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function addMonthsUtc(date: Date, months: number): Date {
  const safeMonths = Math.max(1, Math.min(120, Math.round(months || 12)));
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + safeMonths;
  const origDay = date.getUTCDate();
  const lastDayOfTargetMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(origDay, lastDayOfTargetMonth)));
}

export function generateContractMilestones(
  contract: ContractDocument,
  startDateIso: string,
  durationMonths: number
): ContractMilestone[] {
  const start = parseIsoDateUtc(startDateIso);
  const safeMonths = Math.max(1, Math.min(120, Math.round(durationMonths || 12)));
  const end = addMonthsUtc(start, safeMonths);
  const snap = contract.auditExtras?.financialSnapshot;

  const milestones: ContractMilestone[] = [
    {
      id: 'ms-handover',
      title: `Bàn giao & lập biên bản hiện trạng — ${contract.docTitle}`,
      dateIso: formatIsoDateUtc(start),
      description: `Ngày hiệu lực hợp đồng ${contract.docNumber}. Chụp ảnh/quay video hiện trạng, đối chiếu giấy tờ bản gốc và lưu chứng từ chuyển khoản.`,
      category: 'handover',
    },
  ];

  // Probation milestones for labor contracts or when probationDays exists
  const probationDays =
    snap?.probationDays && snap.probationDays > 0
      ? snap.probationDays
      : contract.contractType === 'labor_contract'
      ? 60
      : 0;

  if (probationDays > 0) {
    const probationEnd = addDaysUtc(start, probationDays);
    const probationRemind = addDaysUtc(probationEnd, -5);
    if (probationRemind.getTime() > start.getTime()) {
      milestones.push({
        id: 'ms-probation-remind',
        title: `Nhắc đánh giá trước khi hết thử việc (${probationDays} ngày)`,
        dateIso: formatIsoDateUtc(probationRemind),
        description: `Còn 05 ngày hết thời gian thử việc theo HĐ ${contract.docNumber}. Chủ động xác nhận kết quả thử việc và ký HĐLĐ chính thức (Điều 27 BLLĐ 2019).`,
        category: 'probation',
      });
    }
    milestones.push({
      id: 'ms-probation-end',
      title: `Ngày kết thúc thử việc — ${contract.docTitle}`,
      dateIso: formatIsoDateUtc(probationEnd),
      description: `Mốc hoàn tất ${probationDays} ngày thử việc. Kiểm tra mức lương chính thức 100% và ngày bắt đầu đóng BHXH bắt buộc.`,
      category: 'probation',
    });
  }

  // Notice / anti auto-renewal milestone
  const noticeDays = Math.max(30, snap?.noticePeriodDays || 30);
  const noticeDeadline = addDaysUtc(end, -(noticeDays + 5));
  if (noticeDeadline.getTime() > start.getTime()) {
    milestones.push({
      id: 'ms-notice',
      title: `Hạn rà soát & gửi thông báo chấm dứt / không gia hạn tự động`,
      dateIso: formatIsoDateUtc(noticeDeadline),
      description: `Còn ${noticeDays + 5} ngày trước khi hết hạn hợp đồng ${contract.docNumber} (yêu cầu báo trước ${noticeDays} ngày). Gửi văn bản/email xác nhận nếu muốn dừng, điều chỉnh giá hoặc không gia hạn tự động.`,
      category: 'notice',
    });
  }

  // Contract end & deposit settlement milestone
  milestones.push({
    id: 'ms-end',
    title: `Kết thúc hợp đồng & đối chiếu hoàn trả cọc / thanh lý`,
    dateIso: formatIsoDateUtc(end),
    description: `Ngày hết hạn ${safeMonths} tháng của ${contract.docTitle} (${contract.docNumber}). Lập biên bản bàn giao thanh lý, chốt công nợ và xác nhận lịch hoàn trả tiền đặt cọc.`,
    category: 'payment',
  });

  // Deposit refund deadline if relevant
  const hasDeposit =
    Boolean(snap?.depositVnd && snap.depositVnd > 0) ||
    Boolean(snap?.depositRefundDays && snap.depositRefundDays > 0) ||
    contract.contractType === 'commercial_lease' ||
    contract.contractType === 'residential_lease';

  if (hasDeposit) {
    const refundDays = snap?.depositRefundDays && snap.depositRefundDays > 0 ? snap.depositRefundDays : 7;
    const refundDate = addDaysUtc(end, refundDays);
    milestones.push({
      id: 'ms-deposit-refund',
      title: `Hạn chót nhận lại tiền đặt cọc (+${refundDays} ngày sau bàn giao)`,
      dateIso: formatIsoDateUtc(refundDate),
      description: `Kiểm tra tài khoản đã nhận đủ tiền đặt cọc theo Biên bản thanh lý HĐ ${contract.docNumber} (Điều 328 BLDS 2015).`,
      category: 'payment',
    });
  }

  return milestones.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function toIcsDateCompact(dateIso: string): string {
  return dateIso.replace(/-/g, '');
}

function toIcsUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(
    date.getUTCHours()
  )}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

export function buildIcsCalendarContent(
  contract: ContractDocument,
  milestones: ContractMilestone[]
): string {
  const dtStamp = toIcsUtcStamp(new Date());
  const safeDocSlug = contract.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'hds';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HopDongShield AI//VN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Mốc pháp lý - ${contract.docTitle}`)}`,
  ];

  for (const ms of milestones) {
    const startDate = parseIsoDateUtc(ms.dateIso);
    const nextDay = addDaysUtc(startDate, 1);
    const dtStart = toIcsDateCompact(ms.dateIso);
    const dtEnd = toIcsDateCompact(formatIsoDateUtc(nextDay));
    const uid = `${safeDocSlug}-${ms.id}@hopdongshield.ai`;
    const summary = escapeIcsText(`[HopDongShield] ${ms.title}`);
    const description = escapeIcsText(
      `${ms.description}\nHợp đồng: ${contract.docTitle} (${contract.docNumber})\nBên A: ${contract.parties.sideA}\nBên B: ${contract.parties.sideB}`
    );

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-P3D',
      `DESCRIPTION:${escapeIcsText(`Nhắc trước 3 ngày: ${ms.title}`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR', '');
  return lines.join('\r\n');
}
