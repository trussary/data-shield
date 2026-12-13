import type { ContractType, MissingClauseAlert } from './types';

export interface ContractTypeGroup {
  groupLabel: string;
  types: ContractType[];
}

export interface MandatoryClauseCheck {
  id: string;
  title: string;
  severity: 'danger' | 'warning';
  lawBadge: string;
  presentRegex: RegExp;
  whyItMatters: string;
  suggestedClauseText: string;
  zaloRequest: string;
}

export interface ContractLawPack {
  type: ContractType;
  label: string;
  shortLabel: string;
  sideBLabel: string;
  sideALabel: string;
  primaryLaws: string[];
  groundedArticles: string[];
  mandatoryChecks: MandatoryClauseCheck[];
  isCommercialCap8?: boolean;
  isConstructionCap12?: boolean;
  requiresNotarizationCheck?: boolean;
}

export const CONTRACT_TYPE_GROUPS: ContractTypeGroup[] = [
  {
    groupLabel: 'Bất động sản & Thuê nhà',
    types: [
      'commercial_lease',
      'residential_lease',
      'real_estate_transfer',
      'future_real_estate',
    ],
  },
  {
    groupLabel: 'Lao động, Nhân sự & Freelance',
    types: ['labor_contract', 'nda_training', 'freelance_service'],
  },
  {
    groupLabel: 'Thương mại B2B & Đầu tư',
    types: ['b2b_goods', 'franchise_agency', 'bcc_shareholder'],
  },
  {
    groupLabel: 'Xây dựng, Nội thất & Tài chính',
    types: ['construction_interior', 'loan_mortgage'],
  },
  {
    groupLabel: 'Công nghệ, Dữ liệu & Tiêu dùng',
    types: ['saas_dpa', 'consumer_standard'],
  },
];

export const CONTRACT_LAW_PACKS: Record<ContractType, ContractLawPack> = {
  commercial_lease: {
    type: 'commercial_lease',
    label: 'Thuê Mặt Bằng Kinh Doanh (F&B, Shop, VP)',
    shortLabel: 'Thuê Mặt Bằng',
    sideBLabel: 'Bên Thuê mặt bằng',
    sideALabel: 'Chủ nhà / Cho thuê',
    primaryLaws: ['Bộ luật Dân sự 2015', 'Luật Nhà ở 2023', 'Luật Thương mại 2005'],
    groundedArticles: [
      'Điều 328 BLDS 2015: Đặt cọc, hoàn trả cọc và phạt cọc đối xứng.',
      'Điều 473 BLDS 2015: Giá thuê và biên độ điều chỉnh giá phải rõ ràng, tránh vô hiệu.',
      'Điều 476–477 BLDS 2015: Bảo đảm tài sản thuê đủ pháp lý/kỹ thuật phù hợp mục đích kinh doanh; nếu không cấp được phép do lỗi gốc nhà thì được hủy và nhận lại 100% cọc.',
      'Điều 172 & Khoản 2 Điều 173 Luật Nhà ở 2023: Báo trước tối thiểu 30 ngày khi đơn phương chấm dứt; khi chủ bán nhà đang cho thuê, chủ mới kế thừa hợp đồng thuê.',
      'Điều 163 BLDS 2015: Nghiêm cấm tự ý khóa cửa, tịch thu máy móc thiết bị thuộc sở hữu của bên thuê.',
    ],
    mandatoryChecks: [
      {
        id: 'cl-miss-pccc',
        title: 'Thiếu điều khoản hoàn cọc khi lỗi pháp lý / PCCC gốc',
        severity: 'danger',
        lawBadge: 'Điều 476 & 477 BLDS 2015',
        presentRegex: /(pccc|giấy phép kinh doanh|hồ sơ pháp lý gốc|xây dựng sai phép)/i,
        whyItMatters:
          'Nếu nhà xây sai phép hoặc không đủ chuẩn PCCC gốc khiến bạn không xin được giấy phép mở quán/cửa hàng, bạn có thể mất oan toàn bộ tiền cọc.',
        suggestedClauseText:
          'Bên A cam kết mặt bằng có đầy đủ hồ sơ pháp lý gốc, không sai phép xây dựng và đáp ứng điều kiện hạ tầng cơ bản. Trường hợp cơ quan chức năng từ chối cấp phép kinh doanh/PCCC do lỗi pháp lý hoặc kết cấu gốc của căn nhà, Bên B có quyền chấm dứt hợp đồng và Bên A hoàn trả 100% tiền đặt cọc trong 05 ngày làm việc.',
        zaloRequest:
          'Anh/chị cho em bổ sung thêm 1 ý bảo đảm pháp lý gốc của mặt bằng: nếu không xin được phép do lỗi hồ sơ nhà thì hoàn lại cọc 100%, còn lỗi bên em thì em chịu ạ.',
      },
      {
        id: 'cl-miss-price-cap',
        title: 'Thiếu mức trần % tăng giá thuê các năm sau',
        severity: 'danger',
        lawBadge: 'Điều 473 BLDS 2015',
        presentRegex: /(tăng\s*giá.*(\d+\s*%|không\s*quá|tối\s*đa)|cố\s*định\s*(giá|trong\s*suốt))/i,
        whyItMatters:
          'Không chốt sẵn biên độ tăng giá (ví dụ ≤ 8%/năm) khiến quán vừa đông khách có nguy cơ bị ép tăng 20–30%.',
        suggestedClauseText:
          'Giá thuê giữ ổn định trong 24 tháng đầu. Từ năm thứ 03 trở đi, mức điều chỉnh tăng giá (nếu có) tối đa không vượt quá 8%/năm và Bên A phải thông báo bằng văn bản trước tối thiểu 60 ngày.',
        zaloRequest:
          'Mình chốt thêm trần tăng giá tối đa 8%/năm và báo trước 60 ngày để bên em dễ tính bài toán hòa vốn làm ăn lâu dài anh/chị nhé.',
      },
      {
        id: 'cl-miss-sale-inherit',
        title: 'Thiếu cam kết kế thừa hợp đồng khi chủ bán nhà',
        severity: 'warning',
        lawBadge: 'Khoản 2 Điều 173 Luật Nhà ở 2023',
        presentRegex: /(kế\s*thừa\s*hợp\s*đồng|chủ\s*(sở\s*hữu\s*)?mới.*tiếp\s*tục|bán\s*nhà.*tiếp\s*tục\s*thuê)/i,
        whyItMatters:
          'Đầu tư hàng trăm triệu sửa sang mặt bằng nhưng chủ bán nhà đột ngột rất dễ mất trắng chi phí decor nếu không khóa rõ quyền kế thừa & bồi hoàn khấu hao.',
        suggestedClauseText:
          'Trường hợp Bên A chuyển nhượng quyền sở hữu bất động sản trong thời hạn thuê, Bên A có nghĩa vụ thông báo cho Bên B trước 30 ngày và bảo đảm chủ sở hữu mới kế thừa nguyên vẹn Hợp đồng này đến hết hạn theo Khoản 2 Điều 173 Luật Nhà ở 2023.',
        zaloRequest:
          'Em xin bổ sung điều khoản đúng Luật Nhà ở 2023 là nếu sau này anh/chị có chuyển nhượng nhà thì chủ mới tiếp tục kế thừa hợp đồng thuê giúp em yên tâm đầu tư nội thất ạ.',
      },
      {
        id: 'cl-miss-tax',
        title: 'Chưa rõ bên nào chịu thuế cho thuê nhà (10%)',
        severity: 'warning',
        lawBadge: 'Thông tư 40/2021/TT-BTC',
        presentRegex: /(thuế\s*(cho\s*thuê|tncn|gtgt|vat)|hóa\s*đơn\s*thuế)/i,
        whyItMatters:
          'Thuê mặt bằng trên 100tr/năm phát sinh 10% thuế (5% GTGT + 5% TNCN); không ghi rõ ai chịu rất dễ tranh cãi mất thêm hàng chục triệu/năm.',
        suggestedClauseText:
          'Giá thuê nêu tại Hợp đồng đã/chưa bao gồm thuế cho thuê tài sản. Bên A có trách nhiệm kê khai, nộp thuế GTGT, thuế TNCN và cung cấp chứng từ hợp lệ để Bên B hạch toán chi phí kinh doanh.',
        zaloRequest:
          'Mình ghi rõ thêm trong hợp đồng về phần thuế cho thuê tài sản (ai đóng, xuất chứng từ thế nào) để sau này kế toán hai bên làm việc gọn gàng anh/chị nhé.',
      },
    ],
  },

  residential_lease: {
    type: 'residential_lease',
    label: 'Thuê Nhà Ở / Căn Hộ Chung Cư / Phòng Trọ',
    shortLabel: 'Thuê Nhà Ở',
    sideBLabel: 'Người thuê nhà',
    sideALabel: 'Chủ nhà / Căn hộ',
    primaryLaws: ['Luật Nhà ở 2023', 'Bộ luật Dân sự 2015', 'Nghị định 17/2022/NĐ-CP'],
    groundedArticles: [
      'Điều 168 Luật Nhà ở 2023: Quyền ưu tiên mua trong 30 ngày khi bán nhà đang cho thuê.',
      'Điều 172 Luật Nhà ở 2023: Các căn cứ đơn phương chấm dứt hợp đồng và nghĩa vụ báo trước tối thiểu 30 ngày (Khoản 4).',
      'Khoản 2 Điều 173 Luật Nhà ở 2023: Quyền tiếp tục thuê đến hết hạn hợp đồng khi chủ sở hữu bán nhà.',
      'Điều 477 & 479 BLDS 2015: Chủ nhà chịu trách nhiệm sửa chữa lớn và hao mòn tự nhiên; người thuê chỉ chịu lỗi sử dụng và sửa chữa nhỏ.',
      'Điều 12 Nghị định 17/2022/NĐ-CP: Chủ nhà thu tiền điện cao hơn giá bán lẻ điện Nhà nước bị phạt 20–30 triệu đồng.',
      'Điều 328 & 482 BLDS 2015: Hoàn trả cọc ngay tại thời điểm ký biên bản bàn giao nhà.',
    ],
    mandatoryChecks: [
      {
        id: 'rl-miss-wear',
        title: 'Thiếu phân định hao mòn tự nhiên & thiết bị điện tử',
        severity: 'danger',
        lawBadge: 'Điều 477 & 479 BLDS 2015',
        presentRegex: /(hao\s*mòn\s*tự\s*nhiên|lão\s*hóa|bảo\s*trì\s*lớn|sửa\s*chữa\s*nhỏ)/i,
        whyItMatters:
          'Không tách rõ hao mòn tự nhiên dễ khiến người thuê phải đền oan điều hòa, tủ lạnh, máy giặt cũ tự hỏng bo mạch.',
        suggestedClauseText:
          'Bên B chỉ chịu chi phí sửa chữa nhỏ dưới 500.000đ/lần hoặc hư hỏng do lỗi sử dụng sai quy cách. Các hư hỏng do hao mòn tự nhiên, lão hóa bo mạch/linh kiện thiết bị điện tử và hệ thống điện nước âm tường do Bên A chịu 100% chi phí sửa chữa.',
        zaloRequest:
          'Chị/anh cho em ghi rõ thêm 1 câu tách bạch: em làm hỏng em đền 100%, còn hao mòn tự nhiên/lỗi bo mạch thiết bị cũ thì chủ nhà bảo trì giúp em đúng luật nhé ạ.',
      },
      {
        id: 'rl-miss-refund-days',
        title: 'Thiếu mốc ngày hoàn trả cọc khi trả nhà',
        severity: 'danger',
        lawBadge: 'Điều 328 & 482 BLDS 2015',
        presentRegex: /(hoàn\s*(trả\s*)?(tiền\s*)?cọc.*(ngay|trong\s*\d+\s*ngày|tại\s*thời\s*điểm\s*bàn\s*giao))/i,
        whyItMatters:
          'Không ấn định thời hạn hoàn cọc rất dễ bị chủ nhà ngâm cọc 30–60 ngày sau khi đã trả chìa khóa.',
        suggestedClauseText:
          'Ngay tại ngày bàn giao trả nhà và ký biên bản hiện trạng, Bên A hoàn trả ngay tối thiểu 85%–90% tiền đặt cọc cho Bên B; phần còn lại (tối đa 3.000.000đ) dùng đối trừ hóa đơn điện nước kỳ cuối và tất toán trong tối đa 05 ngày làm việc.',
        zaloRequest:
          'Mình thêm rõ mốc hoàn cọc lúc trả nhà: nghiệm thu xong hoàn luôn phần lớn tại chỗ, chỉ giữ lại 2–3tr chờ chốt bill điện nước kỳ cuối trong 5 ngày cho rõ ràng anh/chị nhé.',
      },
      {
        id: 'rl-miss-privacy',
        title: 'Thiếu quy định báo trước 24h khi chủ nhà vào kiểm tra',
        severity: 'warning',
        lawBadge: 'Điều 22 Hiến pháp 2013',
        presentRegex: /(báo\s*trước\s*(24|48)\s*(giờ|h)|có\s*mặt\s*(của\s*)?bên\s*b|quyền\s*riêng\s*tư)/i,
        whyItMatters:
          'Tránh tình trạng chủ nhà giữ chìa khóa tự ý vào phòng khi bạn đi vắng, vừa mất riêng tư vừa rủi ro tranh chấp mất đồ.',
        suggestedClauseText:
          'Bên A chỉ được vào kiểm tra nhà/căn hộ sau khi thông báo trước tối thiểu 24 giờ và có sự có mặt của Bên B, trừ trường hợp khẩn cấp cháy nổ hoặc vỡ đường ống nước.',
        zaloRequest:
          'Em xin thêm ý nhỏ là khi nào anh/chị cần qua kiểm tra căn hộ thì nhắn hẹn trước 24h lúc có em ở nhà để cả hai bên cùng yên tâm tài sản ạ.',
      },
    ],
  },

  real_estate_transfer: {
    type: 'real_estate_transfer',
    label: 'Đặt Cọc & Chuyển Nhượng BĐS (Thứ cấp)',
    shortLabel: 'Đặt Cọc / Mua Bán BĐS',
    sideBLabel: 'Bên Mua / Đặt cọc',
    sideALabel: 'Bên Bán / Nhận cọc',
    primaryLaws: ['Luật Đất đai 2024', 'Bộ luật Dân sự 2015', 'Luật Hôn nhân & Gia đình 2014'],
    groundedArticles: [
      'Khoản 3 Điều 27 Luật Đất đai 2024: Hợp đồng chuyển nhượng QSDĐ giữa cá nhân BẮT BUỘC phải công chứng hoặc chứng thực.',
      'Điều 45 Luật Đất đai 2024: Đất chuyển nhượng phải có Sổ đỏ/Sổ hồng, không tranh chấp, không kê biên, còn thời hạn sử dụng.',
      'Điều 33 & 35 Luật Hôn nhân & Gia đình 2014: Định đoạt BĐS là tài sản chung vợ chồng bắt buộc phải có sự đồng ý bằng văn bản (chữ ký) của cả vợ và chồng.',
      'Điều 328 BLDS 2015: Phạt cọc đối xứng khi một bên từ chối giao kết hoặc tài sản có vướng mắc pháp lý/quy hoạch/thế chấp không giải chấp đúng hạn.',
    ],
    requiresNotarizationCheck: true,
    mandatoryChecks: [
      {
        id: 're-miss-encumbrance',
        title: 'Thiếu cam kết đất không tranh chấp, không quy hoạch, giải chấp đúng hạn',
        severity: 'danger',
        lawBadge: 'Điều 45 Luật Đất đai 2024',
        presentRegex: /(không\s*tranh\s*chấp|không\s*(bị\s*)?kê\s*biên|quy\s*hoạch|giải\s*chấp)/i,
        whyItMatters:
          'Nếu đến ngày công chứng mới phát hiện đất dính quy hoạch treo, kê biên hoặc chưa giải chấp ngân hàng, bạn cần điều khoản buộc hoàn cọc + phạt cọc ngay.',
        suggestedClauseText:
          'Bên A cam kết BĐS có Sổ đỏ/Sổ hồng hợp pháp, không tranh chấp, không bị kê biên, không thuộc diện quy hoạch thu hồi và hoàn tất giải chấp ngân hàng (nếu có) trước ngày công chứng. Nếu sai cam kết, Bên A hoàn trả 100% tiền cọc và bồi thường phạt cọc tương ứng trong 03 ngày làm việc.',
        zaloRequest:
          'Anh/chị cho em ghi rõ cam kết tình trạng pháp lý sổ (không tranh chấp, không quy hoạch thu hồi, giải chấp trước ngày công chứng) để hai bên ký cọc yên tâm tuyệt đối ạ.',
      },
      {
        id: 're-miss-tax-fee',
        title: 'Thiếu phân định bên nộp Thuế TNCN (2%), Lệ phí trước bạ (0,5%) & Phí công chứng',
        severity: 'warning',
        lawBadge: 'Luật Thuế TNCN & NĐ 10/2022',
        presentRegex: /(thuế\s*tncn|thuế\s*thu\s*nhập\s*cá\s*nhân|lệ\s*phí\s*trước\s*bạ|phí\s*công\s*chứng)/i,
        whyItMatters:
          'Thuế TNCN 2% trên nhà 5 tỷ đã là 100 triệu đồng; không ghi rõ "bao sổ" hay "thuế ai nấy đóng" cực dễ nổ tranh cãi ngay tại phòng công chứng.',
        suggestedClauseText:
          'Các bên thống nhất phân định nghĩa vụ tài chính: Bên A chịu 100% thuế thu nhập cá nhân (2%) và phí môi giới (nếu có); Bên B chịu lệ phí trước bạ (0,5%) và lệ phí thẩm định sang tên; phí công chứng chia đôi 50/50.',
        zaloRequest:
          'Mình chốt rõ luôn trong giấy cọc khoản thuế TNCN 2%, trước bạ 0,5% và phí công chứng bên nào đóng để hôm ra phòng công chứng đỡ bỡ ngỡ anh/chị nhé.',
      },
    ],
  },

  future_real_estate: {
    type: 'future_real_estate',
    label: 'Mua Bán Nhà Hình Thành Trong Tương Lai (Dự án CĐT)',
    shortLabel: 'Mua Nhà Dự Án',
    sideBLabel: 'Người Mua căn hộ/nhà',
    sideALabel: 'Chủ Đầu Tư dự án',
    primaryLaws: ['Luật Kinh doanh BĐS 2023', 'Luật BVQL Người tiêu dùng 2023', 'BLDS 2015'],
    groundedArticles: [
      'Khoản 5 Điều 23 Luật KDBĐS 2023: Chủ đầu tư chỉ được thu tiền đặt cọc KHÔNG QUÁ 5% giá bán và chỉ khi dự án đã đủ điều kiện đưa vào kinh doanh.',
      'Điều 25 Luật KDBĐS 2023: Thanh toán lần đầu không quá 30% (đã gồm tiền cọc), tổng trước bàn giao không quá 70% (50% với CĐT vốn nước ngoài), trước khi cấp Sổ hồng không quá 95%.',
      'Điều 26 Luật KDBĐS 2023: Chủ đầu tư phải có bảo lãnh nghĩa vụ tài chính của ngân hàng thương mại (nếu khách lựa chọn có bảo lãnh).',
      'Điều 25 Luật BVQLNTD 2023: Vô hiệu các điều khoản mẫu miễn trừ trách nhiệm chậm bàn giao của CĐT hoặc phạt 1 chiều bất cân xứng.',
    ],
    mandatoryChecks: [
      {
        id: 'fre-miss-guarantee',
        title: 'Thiếu điều khoản Bảo lãnh ngân hàng & Văn bản đủ điều kiện bán hàng',
        severity: 'danger',
        lawBadge: 'Điều 24 & 26 Luật KDBĐS 2023',
        presentRegex: /(bảo\s*lãnh\s*ngân\s*hàng|đủ\s*điều\s*kiện\s*(bán|đưa\s*vào\s*kinh\s*doanh)|văn\s*bản.*sở\s*xây\s*dựng)/i,
        whyItMatters:
          'Nếu dự án chưa có văn bản đủ điều kiện bán nhà hình thành tương lai hoặc thiếu bảo lãnh ngân hàng, người mua gánh trọn rủi ro dự án đắp chiếu.',
        suggestedClauseText:
          'Bên A cam kết đính kèm văn bản thông báo dự án đủ điều kiện bán nhà ở hình thành trong tương lai của Sở Xây dựng và cấp Thư bảo lãnh nghĩa vụ tài chính của ngân hàng thương mại theo Điều 24 & 26 Luật KDBĐS 2023 trước khi thu tiền theo tiến độ.',
        zaloRequest:
          'Em nhờ bên mình gửi kèm văn bản đủ điều kiện mở bán của Sở Xây dựng và thư bảo lãnh ngân hàng theo Điều 26 Luật KDBĐS 2023 vào phụ lục hợp đồng nhé ạ.',
      },
      {
        id: 'fre-miss-delay-penalty',
        title: 'Thiếu chế tài phạt CĐT chậm bàn giao tương xứng',
        severity: 'danger',
        lawBadge: 'Điều 25 Luật BVQLNTD 2023',
        presentRegex: /(chậm\s*bàn\s*giao.*(phạt|lãi|bồi\s*thường)|quyền\s*đơn\s*phương\s*hủy.*chậm\s*bàn\s*giao)/i,
        whyItMatters:
          'Nhiều HĐ dự án phạt khách chậm đóng tiền rất nặng nhưng bỏ trống mức phạt khi CĐT chậm bàn giao nhà 1–2 năm.',
        suggestedClauseText:
          'Trường hợp Bên A chậm bàn giao quá 90 ngày so với ngày dự kiến, Bên A chịu lãi phạt chậm bàn giao tương ứng bằng đúng tỷ lệ phạt chậm thanh toán áp dụng cho Bên B tính trên tổng số tiền Bên B đã nộp; quá 180 ngày Bên B được quyền hủy HĐ, nhận lại toàn bộ tiền đã đóng cộng lãi phạt.',
        zaloRequest:
          'Mình cần làm rõ điều khoản phạt chậm bàn giao đối xứng hai chiều giữa Chủ đầu tư và khách mua theo Điều 25 Luật Bảo vệ NTD nhé.',
      },
    ],
  },

  labor_contract: {
    type: 'labor_contract',
    label: 'Hợp Đồng Lao Động & Thử Việc',
    shortLabel: 'HĐ Lao Động',
    sideBLabel: 'Người Lao Động',
    sideALabel: 'Doanh nghiệp / NSDLĐ',
    primaryLaws: ['Bộ luật Lao động 2019', 'Luật BHXH 2024'],
    groundedArticles: [
      'Điều 17 BLLĐ 2019: Nghiêm cấm giữ bản chính CCCD/văn bằng, cấm bắt đặt cọc tiền/tài sản hoặc giữ lương để bảo đảm thực hiện HĐLĐ.',
      'Điều 20 BLLĐ 2019: Chỉ có 2 loại HĐLĐ (xác định thời hạn ≤ 36 tháng và không xác định thời hạn); tối đa ký 2 lần HĐ xác định thời hạn.',
      'Điều 25 & 26 BLLĐ 2019: Chỉ thử việc 01 lần/công việc; tối đa 60 ngày (CĐ/ĐH), 30 ngày (TC), 180 ngày (quản lý DN); lương thử việc ≥ 85% lương chính thức.',
      'Điều 35 BLLĐ 2019: Người lao động có quyền đơn phương nghỉ việc không cần lý do, chỉ cần báo trước 30 ngày (HĐ có thời hạn) hoặc 45 ngày (không thời hạn).',
      'Điều 127 BLLĐ 2019: Nghiêm cấm phạt tiền, cắt lương thay cho xử lý kỷ luật lao động.',
    ],
    mandatoryChecks: [
      {
        id: 'lab-miss-bhxh',
        title: 'Thiếu điều khoản đóng BHXH, BHYT, BHTN và mức lương đóng BHXH',
        severity: 'danger',
        lawBadge: 'Điều 21 BLLĐ 2019 & Luật BHXH',
        presentRegex: /(bhxh|bảo\s*hiểm\s*xã\s*hội|bhyt|bhtn)/i,
        whyItMatters:
          'Mọi HĐLĐ từ 01 tháng trở lên đều bắt buộc đóng BHXH; bỏ trống mục này khiến người lao động mất toàn bộ quyền lợi thai sản, ốm đau, thất nghiệp.',
        suggestedClauseText:
          'Người sử dụng lao động có nghĩa vụ trích đóng đầy đủ Bảo hiểm xã hội, Bảo hiểm y tế và Bảo hiểm thất nghiệp cho Người lao động ngay từ tháng đầu tiên ký HĐLĐ chính thức theo đúng quy định pháp luật hiện hành.',
        zaloRequest:
          'Chị/anh HR ơi, cho em hỏi trong dự thảo HĐLĐ chưa thấy ghi mục đóng BHXH/BHYT/BHTN và mức lương đóng bảo hiểm, bên mình bổ sung rõ vào hợp đồng giúp em nhé ạ.',
      },
      {
        id: 'lab-miss-ot',
        title: 'Thiếu quy định tính lương làm thêm giờ (OT)',
        severity: 'warning',
        lawBadge: 'Điều 98 BLLĐ 2019',
        presentRegex: /(làm\s*thêm\s*giờ|tăng\s*ca|\bot\b|150%|200%|300%)/i,
        whyItMatters:
          'Không ghi cơ chế tính lương OT (150% ngày thường, 200% cuối tuần, 300% ngày lễ) rất dễ bị ép tăng ca không lương.',
        suggestedClauseText:
          'Khi Người lao động đồng ý làm thêm giờ theo yêu cầu của Công ty, tiền lương làm thêm giờ được chi trả đúng theo Điều 98 Bộ luật Lao động 2019 (tối thiểu 150% ngày thường, 200% ngày nghỉ hằng tuần, 300% ngày lễ Tết) hoặc quy đổi ngày nghỉ bù theo thỏa thuận.',
        zaloRequest:
          'Em xin làm rõ thêm mục làm thêm giờ (OT) theo Điều 98 BLLĐ hoặc chế độ nghỉ bù để hai bên rõ ràng trước khi nhận việc ạ.',
      },
    ],
  },

  nda_training: {
    type: 'nda_training',
    label: 'NDA / Không Cạnh Tranh & Đào Tạo Nghề',
    shortLabel: 'NDA / Đào Tạo',
    sideBLabel: 'Nhân sự / Bên nhận tin',
    sideALabel: 'Công ty / Bên tiết lộ',
    primaryLaws: ['Bộ luật Lao động 2019', 'BLDS 2015', 'Luật SHTT 2022', 'Luật BVDLCN 91/2025'],
    groundedArticles: [
      'Điều 21 BLLĐ 2019: Thỏa thuận bảo vệ bí mật kinh doanh, bí mật công nghệ phải quy định rõ nội dung, thời hạn bảo vệ và mức bồi thường.',
      'Điều 62 BLLĐ 2019: Hợp đồng đào tạo nghề chỉ được yêu cầu bồi hoàn chi phí đào tạo thực tế có chứng từ hợp lệ khi người lao động vi phạm cam kết làm việc.',
      'Điều 35 Hiến pháp & Điều 10 BLLĐ 2019: Cam kết không cạnh tranh (NCA) cấm làm việc toàn ngành dài hạn mà không có phụ cấp bù đắp có nguy cơ cao bị Tòa tuyên vô hiệu.',
      'Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 01/01/2026): Ràng buộc xử lý, lưu trữ và hủy dữ liệu cá nhân.',
    ],
    mandatoryChecks: [
      {
        id: 'nda-miss-exclusions',
        title: 'Thiếu danh mục ngoại lệ Thông tin KHÔNG phải thông tin mật',
        severity: 'danger',
        lawBadge: 'Điều 21 BLLĐ & Thông lệ NDA',
        presentRegex: /(không\s*bao\s*gồm|ngoại\s*lệ|đã\s*công\s*khai|thuộc\s*phạm\s*vi\s*công\s*cộng)/i,
        whyItMatters:
          'Nếu mọi thứ đều bị coi là "thông tin mật" không có ngoại lệ, bạn có thể bị kiện ngay cả khi chia sẻ kiến thức công khai hoặc theo yêu cầu cơ quan nhà nước.',
        suggestedClauseText:
          'Thông tin mật không bao gồm: (a) thông tin đã công khai hợp pháp; (b) thông tin Bên nhận đã biết trước một cách hợp pháp; (c) thông tin tự phát triển độc lập không dùng tài liệu mật; (d) thông tin bắt buộc cung cấp theo yêu cầu của cơ quan nhà nước có thẩm quyền.',
        zaloRequest:
          'Ở bản NDA em xin bổ sung điều khoản ngoại lệ chuẩn (loại trừ thông tin công khai và yêu cầu từ cơ quan nhà nước) cho chặt chẽ hai bên nhé ạ.',
      },
      {
        id: 'nda-miss-duration',
        title: 'Thiếu thời hạn chấm dứt nghĩa vụ bảo mật / không cạnh tranh',
        severity: 'warning',
        lawBadge: 'Điều 21 BLLĐ 2019',
        presentRegex: /(thời\s*hạn\s*(bảo\s*mật|không\s*cạnh\s*tranh)\s*(là\s*)?\d+\s*(tháng|năm))/i,
        whyItMatters:
          'Ghi bảo mật hoặc cấm cạnh tranh "vĩnh viễn" gây ràng buộc vô thời hạn và thiếu cơ sở thực thi.',
        suggestedClauseText:
          'Nghĩa vụ bảo mật có hiệu lực trong suốt thời gian hợp tác và kéo dài tối đa 24 tháng sau khi chấm dứt hợp đồng. Mọi cam kết hạn chế cạnh tranh (nếu có) không vượt quá 12 tháng và đi kèm khoản trợ cấp bù đắp thỏa thuận riêng.',
        zaloRequest:
          'Mình chốt rõ thời hạn hiệu lực bảo mật cụ thể (ví dụ 24 tháng sau khi kết thúc hợp tác) thay vì để mở không thời hạn nhé ạ.',
      },
    ],
  },

  freelance_service: {
    type: 'freelance_service',
    label: 'Freelance / Gia Công Phần Mềm / Agency',
    shortLabel: 'Freelance / IT',
    sideBLabel: 'Freelancer / Agency',
    sideALabel: 'Khách đặt hàng',
    primaryLaws: [
      'Bộ luật Dân sự 2015',
      'Luật Thương mại 2005',
      'Luật SHTT 2022',
      'Luật Công nghiệp Công nghệ số 71/2025/QH15',
    ],
    groundedArticles: [
      'Điều 513–519 BLDS 2015: Phạm vi dịch vụ cụ thể, nghĩa vụ tiếp nhận nghiệm thu đúng hạn và thanh toán đồng thời.',
      'Điều 301 Luật Thương mại 2005: Mức phạt vi phạm hợp đồng dịch vụ thương mại tối đa 8% giá trị phần nghĩa vụ bị vi phạm.',
      'Điều 39 & 41 Luật Sở hữu trí tuệ 2022: Quyền tác giả đối với phần mềm/thiết kế thuê sáng tạo và thời điểm chuyển giao quyền sở hữu.',
      'Luật Công nghiệp Công nghệ số 71/2025/QH15 (hiệu lực 01/03/2026): Quy định pháp lý về sản phẩm, dịch vụ công nghệ số và tài sản số bàn giao trong dự án phần mềm/AI.',
    ],
    isCommercialCap8: true,
    mandatoryChecks: [
      {
        id: 'fl-miss-deemed-acceptance',
        title: 'Thiếu cơ chế "Nghiệm thu mặc nhiên" chống treo thanh toán cuối',
        severity: 'danger',
        lawBadge: 'Điều 517 & 519 BLDS 2015',
        presentRegex: /(nghiệm\s*thu\s*(mặc\s*nhiên|tự\s*động)|quá\s*\d+\s*ngày.*coi\s*như\s*nghiệm\s*thu)/i,
        whyItMatters:
          'Không có thời hạn tối đa để khách phản hồi nghiệm thu dễ dẫn tới tình trạng khách mang sản phẩm chạy thật nhưng ngâm 50% thanh toán cuối vô thời hạn.',
        suggestedClauseText:
          'Nghiệm thu mặc nhiên: Trong vòng 07 ngày làm việc kể từ khi Bên B bàn giao kết quả hoàn thiện, nếu Bên A không gửi danh sách lỗi cụ thể bằng văn bản thuộc Phụ lục phạm vi công việc (hoặc đã đưa sản phẩm vào sử dụng thực tế) thì được coi là nghiệm thu thành công và thanh toán trong 03 ngày làm việc tiếp theo.',
        zaloRequest:
          'Để dự án không bị treo tiến độ, em xin bổ sung mốc chuẩn ngành là nghiệm thu mặc nhiên sau 07 ngày làm việc nếu không có danh sách lỗi mới hoặc đã đưa vào sử dụng thực tế anh/chị nhé.',
      },
      {
        id: 'fl-miss-revision-cap',
        title: 'Thiếu giới hạn số vòng chỉnh sửa & đơn giá phát sinh (Change Request)',
        severity: 'danger',
        lawBadge: 'Điều 513 & 516 BLDS 2015',
        presentRegex: /(vòng\s*(chỉnh\s*)?sửa|tối\s*đa\s*\d+\s*lần\s*sửa|change\s*request|phụ\s*lục\s*phát\s*sinh)/i,
        whyItMatters:
          'Không khóa số vòng sửa và phí phát sinh rất dễ biến dự án 1 tháng thành 4 tháng làm không công.',
        suggestedClauseText:
          'Phạm vi công việc khóa cố định theo Phụ lục 01 kèm tối đa 02 vòng chỉnh sửa cho mỗi hạng mục. Mọi yêu cầu bổ sung tính năng hoặc thay đổi ngoài Phụ lục 01 sẽ được báo giá và gia hạn tiến độ bằng Phụ lục phát sinh (Change Request) riêng.',
        zaloRequest:
          'Mình chốt rõ số vòng chỉnh sửa (tối đa 02 vòng) theo Phụ lục công việc và cơ chế báo giá riêng nếu phát sinh thêm yêu cầu mới để hai bên dễ phối hợp anh/chị nhé.',
      },
      {
        id: 'fl-miss-ip-handover',
        title: 'Chưa gắn thời điểm giao Source Code / File gốc với thanh toán đủ 100%',
        severity: 'warning',
        lawBadge: 'Điều 519 BLDS & Điều 39 Luật SHTT 2022',
        presentRegex: /(sau\s*khi\s*(nhận\s*đủ|thanh\s*toán\s*đủ).*bàn\s*giao\s*(source|mã\s*nguồn|file\s*gốc)|quyền\s*sở\s*hữu\s*trí\s*tuệ)/i,
        whyItMatters:
          'Giao toàn bộ file gốc/Git repo trước khi cầm tiền đợt cuối khiến bên làm mất hoàn toàn đòn bẩy đòi công nợ.',
        suggestedClauseText:
          'Hai bên nghiệm thu trên bản chạy thử (Staging/Preview). Toàn bộ mã nguồn gốc/file thiết kế gốc và quyền sở hữu trí tuệ được chuyển giao cho Bên A trong vòng 24 giờ ngay sau khi Bên B nhận đủ 100% giá trị Hợp đồng.',
        zaloRequest:
          'Em ghi rõ cơ chế trao tay công bằng: nghiệm thu đầy đủ trên bản Staging, ngay khi bên mình giải ngân đợt cuối là trong 24h em chuyển giao full file gốc/Source Code và quyền sở hữu trí tuệ ạ.',
      },
    ],
  },

  b2b_goods: {
    type: 'b2b_goods',
    label: 'Mua Bán Hàng Hóa B2B & HĐ Nguyên Tắc',
    shortLabel: 'Mua Bán B2B',
    sideBLabel: 'Bên Mua hàng',
    sideALabel: 'Bên Bán / Nhà cung cấp',
    primaryLaws: ['Luật Thương mại 2005', 'Bộ luật Dân sự 2015'],
    groundedArticles: [
      'Điều 301 Luật Thương mại 2005: Trần phạt vi phạm hợp đồng thương mại tối đa 8% giá trị phần nghĩa vụ bị vi phạm.',
      'Điều 302 Luật Thương mại 2005: Bồi thường thiệt hại thực tế trực tiếp do hành vi vi phạm gây ra.',
      'Điều 306 Luật Thương mại 2005: Lãi chậm thanh toán theo lãi suất nợ quá hạn trung bình của ít nhất 03 ngân hàng thương mại.',
      'Điều 318 Luật Thương mại 2005: Thời hạn khiếu nại 03 tháng về số lượng, 06 tháng về chất lượng nếu các bên không có thỏa thuận khác.',
    ],
    isCommercialCap8: true,
    mandatoryChecks: [
      {
        id: 'b2b-miss-claim',
        title: 'Thiếu điều khoản kiểm hàng & thời hạn khiếu nại lỗi ẩn',
        severity: 'danger',
        lawBadge: 'Điều 318 Luật Thương mại 2005',
        presentRegex: /(khiếu\s*nại|đổi\s*trả|lỗi\s*ẩn|biên\s*bản\s*giao\s*nhận|co\/cq)/i,
        whyItMatters:
          'Không quy định rõ quy trình kiểm hàng và đổi trả lỗi ẩn khiến Bên Mua phải ôm lô hàng lỗi khi phát hiện sau ngày giao.',
        suggestedClauseText:
          'Bên Mua kiểm tra số lượng, ngoại quan ngay khi nhận hàng và có quyền khiếu nại chất lượng/lỗi ẩn trong vòng 30 ngày kể từ ngày nhận hàng (kèm chứng từ CO/CQ). Bên Bán chịu trách nhiệm đổi mới hoặc hoàn tiền hàng lỗi trong 07 ngày làm việc.',
        zaloRequest:
          'Mình bổ sung rõ điều khoản kiểm định chất lượng và thời hạn khiếu nại đổi trả hàng lỗi ẩn trong 30 ngày theo thông lệ B2B nhé.',
      },
      {
        id: 'b2b-miss-vat',
        title: 'Thiếu mốc xuất hóa đơn GTGT (VAT) & hạn mức công nợ',
        severity: 'warning',
        lawBadge: 'Nghị định 123/2020/NĐ-CP',
        presentRegex: /(hóa\s*đơn\s*(gtgt|vat|điện\s*tử)|hạn\s*mức\s*công\s*nợ)/i,
        whyItMatters:
          'Chậm xuất hóa đơn điện tử khiến Bên Mua không khấu trừ được thuế đầu vào và bị ách tắc thanh toán.',
        suggestedClauseText:
          'Bên Bán xuất hóa đơn GTGT điện tử hợp lệ đúng thời điểm giao hàng theo Nghị định 123/2020/NĐ-CP. Thanh toán thực hiện trong vòng 15 ngày kể từ khi Bên Mua nhận đủ hàng và hóa đơn hợp lệ.',
        zaloRequest:
          'Bên em cần ghi rõ mốc xuất hóa đơn GTGT điện tử ngay khi giao hàng và lịch đối soát công nợ cụ thể trong hợp đồng nguyên tắc nhé.',
      },
    ],
  },

  franchise_agency: {
    type: 'franchise_agency',
    label: 'Đại Lý / Phân Phối / Nhượng Quyền (Franchise)',
    shortLabel: 'Nhượng Quyền / Đại Lý',
    sideBLabel: 'Bên Nhận quyền / Đại lý',
    sideALabel: 'Bên Nhượng quyền / Hãng',
    primaryLaws: ['Luật Thương mại 2005', 'Nghị định 35/2006/NĐ-CP (sđ NĐ 08/2018)'],
    groundedArticles: [
      'Điều 284–291 Luật Thương mại 2005: Quyền và nghĩa vụ trong hoạt động nhượng quyền thương mại, nghĩa vụ cung cấp bản giới thiệu nhượng quyền trước tối thiểu 15 ngày làm việc.',
      'Điều 166–177 Luật Thương mại 2005: Hợp đồng đại lý thương mại và quyền chấm dứt có bồi thường thù lao.',
      'Điều 301 Luật Thương mại 2005: Mức phạt vi phạm tối đa 8%.',
    ],
    isCommercialCap8: true,
    mandatoryChecks: [
      {
        id: 'fr-miss-radius',
        title: 'Thiếu điều khoản bảo hộ bán kính / khu vực độc quyền',
        severity: 'danger',
        lawBadge: 'Điều 286–287 Luật Thương mại 2005',
        presentRegex: /(bán\s*kính|độc\s*quyền\s*(khu\s*vực|địa\s*bàn)|khoảng\s*cách\s*tối\s*thiểu)/i,
        whyItMatters:
          'Nếu không khóa bán kính bảo vệ (ví dụ 2–3km), hãng có thể mở thêm cửa hàng khác ngay cạnh điểm bán của bạn làm chia cắt toàn bộ khách hàng.',
        suggestedClauseText:
          'Trong thời hạn hợp đồng, Bên Nhượng quyền cam kết bảo hộ độc quyền khu vực trong bán kính tối thiểu 2,0 km quanh điểm kinh doanh của Bên Nhận quyền và không tự mở hoặc cấp phép cho bên thứ ba trong phạm vi này.',
        zaloRequest:
          'Em cần chốt rõ bán kính bảo hộ độc quyền khu vực (tối thiểu 2km) trong hợp đồng nhượng quyền để yên tâm đầu tư mặt bằng và marketing tại khu vực này ạ.',
      },
      {
        id: 'fr-miss-supply-cap',
        title: 'Thiếu giới hạn biên độ tăng giá nguyên liệu độc quyền',
        severity: 'danger',
        lawBadge: 'Điều 473 BLDS & Luật Thương mại 2005',
        presentRegex: /(nguyên\s*liệu.*(giá|biên\s*độ|thông\s*báo\s*trước)|bảng\s*giá\s*cung\s*ứng)/i,
        whyItMatters:
          'Bắt buộc mua nguyên liệu từ hãng nhưng không khóa trần tăng giá là bẫy hút sạch biên lợi nhuận của chủ quán nhượng quyền.',
        suggestedClauseText:
          'Giá cung ứng nguyên liệu độc quyền áp dụng thống nhất toàn hệ thống theo Phụ lục bảng giá. Mọi điều chỉnh tăng giá nguyên liệu phải thông báo trước tối thiểu 30 ngày, không vượt quá biến động thị trường hợp lý và tối đa không quá 10%/năm.',
        zaloRequest:
          'Mình bổ sung bảng giá nguyên liệu chuẩn kèm điều khoản báo trước 30 ngày và trần điều chỉnh giá để bên em kiểm soát được giá vốn bán hàng nhé.',
      },
    ],
  },

  bcc_shareholder: {
    type: 'bcc_shareholder',
    label: 'Hợp Tác Kinh Doanh (BCC) & Góp Vốn / Cổ Đông (SHA)',
    shortLabel: 'Hợp Tác / Góp Vốn',
    sideBLabel: 'Nhà đầu tư / Cổ đông nhỏ',
    sideALabel: 'Founder / Bên điều hành',
    primaryLaws: ['Bộ luật Dân sự 2015', 'Luật Doanh nghiệp 2020', 'Luật Đầu tư 2020'],
    groundedArticles: [
      'Điều 504–512 BLDS 2015: Hợp đồng hợp tác, tài sản chung, phân chia hoa lợi lợi tức và rút khỏi hợp tác.',
      'Điều 27–28 Luật Đầu tư 2020: Hợp đồng hợp tác kinh doanh (BCC) không thành lập pháp nhân mới.',
      'Luật Doanh nghiệp 2020: Quyền cổ đông/thành viên góp vốn, biểu quyết, chuyển nhượng vốn góp và báo cáo tài chính minh bạch.',
    ],
    mandatoryChecks: [
      {
        id: 'bcc-miss-vesting',
        title: 'Thiếu cơ chế Vesting (ghi nhận cổ phần theo thời gian cống hiến)',
        severity: 'danger',
        lawBadge: 'Điều 504 BLDS & Luật DN 2020',
        presentRegex: /(vesting|cliff|lộ\s*trình\s*nhận\s*cổ\s*phần|rút\s*lui\s*trước\s*hạn)/i,
        whyItMatters:
          'Không có lịch Vesting (ví dụ 36–48 tháng, Cliff 12 tháng) dẫn tới rủi ro Co-founder bỏ cuộc sau vài tháng nhưng vẫn giữ nguyên 30–50% cổ phần.',
        suggestedClauseText:
          'Phần vốn/cổ phần gắn với cam kết điều hành của các nhà sáng lập áp dụng lộ trình ghi nhận (Vesting) trong 36 tháng với mốc khóa tối thiểu (Cliff) 12 tháng. Nếu rời dự án trước hạn không có lý do chính đáng, phần chưa Vest sẽ được mua lại theo mệnh giá.',
        zaloRequest:
          'Để anh em đồng hành dài hạn công bằng, mình bổ sung điều khoản Vesting 36 tháng (Cliff 12 tháng) cho phần cổ phần công sức nhé.',
      },
      {
        id: 'bcc-miss-exit',
        title: 'Thiếu cơ chế minh bạch tài chính & Thoái vốn / Xử lý bế tắc (Exit & Deadlock)',
        severity: 'danger',
        lawBadge: 'Điều 510 BLDS & Luật DN 2020',
        presentRegex: /(thoái\s*vốn|quyền\s*ưu\s*tiên\s*mua|bế\s*tắc|deadlock|kiểm\s*toán|báo\s*cáo\s*tài\s*chính\s*hàng\s*tháng)/i,
        whyItMatters:
          'Rất nhiều kèo góp vốn bạn bè tan vỡ vì không có quyền xem sao kê hàng tháng và không biết định giá thoái vốn ra sao khi bất đồng.',
        suggestedClauseText:
          'Bên điều hành gửi báo cáo doanh thu, chi phí và sao kê tài khoản dự án trước ngày 05 hàng tháng; mọi khoản chi vượt 30.000.000đ cần xác nhận đồng thuận hai bên. Khi một bên muốn thoái vốn, bên còn lại có quyền ưu tiên mua lại trong 30 ngày theo định giá độc lập.',
        zaloRequest:
          'Mình chốt rõ thêm 2 ý minh bạch: gửi sao kê/báo cáo lãi lỗ ngày 05 hàng tháng và cơ chế ưu tiên mua lại vốn nếu sau này một bên muốn rút nhé.',
      },
    ],
  },

  construction_interior: {
    type: 'construction_interior',
    label: 'Thi Công Xây Dựng & Nội Thất Trọn Gói',
    shortLabel: 'Xây Dựng / Nội Thất',
    sideBLabel: 'Chủ nhà / Chủ đầu tư',
    sideALabel: 'Nhà thầu thi công',
    primaryLaws: ['Luật Xây dựng 2014 (sđ 2020)', 'Nghị định 37/2015/NĐ-CP', 'BLDS 2015'],
    groundedArticles: [
      'Điều 146 Luật Xây dựng: Phạt vi phạm hợp đồng xây dựng do các bên thỏa thuận; đối với công trình vốn nhà nước không quá 12% giá trị phần hợp đồng bị vi phạm.',
      'Điều 125 Luật Xây dựng: Nghĩa vụ bảo hành công trình xây dựng (tối thiểu 12–24 tháng tùy cấp công trình).',
      'Điều 138–143 Luật Xây dựng & NĐ 37/2015: Hồ sơ thiết kế, bảng tiên lượng vật tư (BOQ), điều chỉnh giá và nghiệm thu khối lượng phát sinh.',
    ],
    isConstructionCap12: true,
    mandatoryChecks: [
      {
        id: 'con-miss-warranty-hold',
        title: 'Thiếu điều khoản giữ lại 5% tiền bảo hành công trình (12 tháng)',
        severity: 'danger',
        lawBadge: 'Điều 125 Luật Xây dựng & NĐ 37/2015',
        presentRegex: /(giữ\s*lại.*(5%|bảo\s*hành)|tiền\s*bảo\s*hành\s*\d+%|bảo\s*lãnh\s*bảo\s*hành)/i,
        whyItMatters:
          'Thanh toán đủ 100% khi bàn giao xong mà không giữ lại 5% bảo hành rất dễ bị nhà thầu "mất hút" khi tường thấm, nứt hoặc gỗ bong tróc sau 3 tháng.',
        suggestedClauseText:
          'Bên A giữ lại 5% tổng giá trị quyết toán làm khoản bảo đảm bảo hành trong 12 tháng kể từ ngày ký biên bản nghiệm thu bàn giao. Nhà thầu có trách nhiệm khắc phục sự cố kỹ thuật trong vòng 48 giờ khi nhận thông báo; hết hạn bảo hành không còn lỗi tồn đọng, Bên A thanh toán nốt 5% này.',
        zaloRequest:
          'Anh/chị cho em bổ sung điều khoản chuẩn ngành xây dựng là giữ lại 5% bảo hành trong 12 tháng để hai bên yên tâm chất lượng sau khi vào ở nhé ạ.',
      },
      {
        id: 'con-miss-material-boq',
        title: 'Thiếu cam kết đúng mã vật tư (BOQ) & cấm tự ý phát sinh không duyệt trước',
        severity: 'danger',
        lawBadge: 'Điều 143 Luật Xây dựng',
        presentRegex: /(bảng\s*(dự\s*toán|vật\s*tư|boq)|phát\s*sinh.*duyệt\s*bằng\s*văn\s*bản|đúng\s*chủng\s*loại)/i,
        whyItMatters:
          'Tránh bị tráo vật tư rẻ tiền ("hoặc tương đương") và tránh hóa đơn phát sinh hàng trăm triệu vào cuối công trình mà chủ nhà chưa từng duyệt.',
        suggestedClauseText:
          'Nhà thầu thi công đúng 100% mã hiệu, xuất xứ, độ dày vật tư tại Phụ lục BOQ (không tự ý đổi sang loại "tương đương" nếu chưa có xác nhận văn bản của Chủ nhà). Mọi hạng mục phát sinh ngoài báo giá chỉ được thanh toán khi đã có báo giá và duyệt bằng văn bản trước khi thi công.',
        zaloRequest:
          'Mình khóa rõ vào hợp đồng là thi công đúng 100% mã vật tư trong bảng BOQ và mọi phát sinh đều phải báo giá chốt trước bằng văn bản/Zalo mới làm anh/chị nhé.',
      },
    ],
  },

  loan_mortgage: {
    type: 'loan_mortgage',
    label: 'Vay Tài Sản & Cầm Cố / Thế Chấp',
    shortLabel: 'HĐ Vay / Thế Chấp',
    sideBLabel: 'Bên Vay tiền',
    sideALabel: 'Bên Cho vay',
    primaryLaws: ['Bộ luật Dân sự 2015', 'Bộ luật Hình sự 2015 (sđ 2017)'],
    groundedArticles: [
      'Điều 468 BLDS 2015: Lãi suất vay do các bên thỏa thuận KHÔNG ĐƯỢC VƯỢT QUÁ 20%/năm (≈ 1,66%/tháng). Phần lãi suất vượt quá không có hiệu lực.',
      'Điều 466 BLDS 2015: Lãi trên nợ gốc quá hạn không quá 150% lãi suất vay theo hợp đồng; lãi trên nợ lãi chậm trả không quá 10%/năm.',
      'Điều 201 BLHS 2015: Cho vay với lãi suất gấp 05 lần mức cao nhất BLDS (từ 100%/năm trở lên) có thể bị truy cứu trách nhiệm hình sự tội cho vay lãi nặng.',
      'Điều 309–327 BLDS 2015: Xử lý tài sản cầm cố, thế chấp phải đúng trình tự, minh bạch; không được tự ý chiếm đoạt tài sản vượt quá nghĩa vụ nợ.',
    ],
    mandatoryChecks: [
      {
        id: 'loan-miss-receipt',
        title: 'Thiếu điều khoản xác nhận chứng từ giải ngân thực tế (sao kê / biên nhận)',
        severity: 'danger',
        lawBadge: 'Điều 463 & 465 BLDS 2015',
        presentRegex: /(chuyển\s*khoản|sao\s*kê|biên\s*bản\s*giao\s*nhận\s*tiền|giải\s*ngân\s*thực\s*tế)/i,
        whyItMatters:
          'Hợp đồng vay chỉ phát sinh nghĩa vụ trả nợ trên số tiền thực tế đã giao nhận; ghi rõ số tài khoản giải ngân tránh tranh chấp nợ khống.',
        suggestedClauseText:
          'Hợp đồng vay chỉ có hiệu lực tương ứng với số tiền gốc thực tế Bên Cho vay đã chuyển khoản vào tài khoản chính chủ của Bên Vay (hoặc có Giấy biên nhận giao nhận tiền mặt có chữ ký đầy đủ hai bên).',
        zaloRequest:
          'Mình ghi rõ số tiền vay được xác nhận theo đúng chứng từ chuyển khoản thực tế để minh bạch tuyệt đối cho cả hai bên nhé.',
      },
      {
        id: 'loan-miss-prepay',
        title: 'Thiếu quy định quyền trả nợ trước hạn & không tính phí ẩn',
        severity: 'warning',
        lawBadge: 'Điều 468 & 470 BLDS 2015',
        presentRegex: /(trả\s*nợ\s*trước\s*hạn|tất\s*toán\s*trước\s*hạn|không\s*thu\s*thêm\s*phí)/i,
        whyItMatters:
          'Tránh bị thu thêm "phí tư vấn / phí hồ sơ" lách trần lãi 20%/năm hoặc phạt trả nợ sớm quá cao.',
        suggestedClauseText:
          'Lãi suất thỏa thuận không vượt quá 20%/năm theo Điều 468 BLDS 2015 và không phát sinh bất kỳ khoản phí tư vấn, phí quản lý ẩn nào khác. Bên Vay được quyền tất toán trước hạn sau khi báo trước 07 ngày và chỉ trả lãi tính đến ngày tất toán thực tế.',
        zaloRequest:
          'Mình chốt rõ lãi suất đúng khung Điều 468 BLDS không phát sinh phí ẩn và cho phép tất toán trước hạn chỉ tính lãi theo ngày thực tế nhé.',
      },
    ],
  },

  saas_dpa: {
    type: 'saas_dpa',
    label: 'SaaS / Phần Mềm & Dữ Liệu Cá Nhân (DPA 2026)',
    shortLabel: 'SaaS / DPA 2026',
    sideBLabel: 'Khách hàng Doanh nghiệp',
    sideALabel: 'Nhà cung cấp SaaS',
    primaryLaws: [
      'Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 01/01/2026)',
      'Luật Trí tuệ nhân tạo 134/2025/QH15 (hiệu lực 01/03/2026)',
      'Luật Công nghiệp Công nghệ số 71/2025/QH15 (hiệu lực 01/03/2026)',
      'Luật Giao dịch điện tử 2023',
      'Luật Thương mại 2005',
    ],
    groundedArticles: [
      'Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 01/01/2026): Quy định bắt buộc về sự đồng ý, phân định Bên kiểm soát/Bên xử lý dữ liệu, thông báo sự cố rò rỉ dữ liệu và quyền xóa dữ liệu.',
      'Luật Trí tuệ nhân tạo 134/2025/QH15 (hiệu lực 01/03/2026): Phân định trách nhiệm rủi ro hệ thống AI, yêu cầu minh bạch dữ liệu huấn luyện và gắn nhãn/cảnh báo đầu ra AI.',
      'Luật Công nghiệp Công nghệ số 71/2025/QH15 (hiệu lực 01/03/2026): Khung pháp lý về sản phẩm, dịch vụ công nghệ số và quyền đối với tài sản số.',
      'Điều 34–42 Luật Giao dịch điện tử 2023: Giá trị pháp lý của hợp đồng điện tử và chữ ký số.',
      'Điều 301 Luật Thương mại 2005: Trần phạt vi phạm 8%.',
    ],
    isCommercialCap8: true,
    mandatoryChecks: [
      {
        id: 'saas-miss-dpa',
        title: 'Thiếu điều khoản tuân thủ Luật Bảo vệ dữ liệu cá nhân 91/2025 (hiệu lực 01/01/2026)',
        severity: 'danger',
        lawBadge: 'Luật BVDLCN 91/2025/QH15',
        presentRegex: /(dữ\s*liệu\s*cá\s*nhân|bảo\s*vệ\s*dữ\s*liệu|rò\s*rỉ\s*dữ\s*liệu|91\/2025|nghị\s*định\s*13)/i,
        whyItMatters:
          'Từ 01/01/2026 Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 chính thức có hiệu lực; thiếu điều khoản phân định trách nhiệm xử lý & thông báo rò rỉ dữ liệu khiến doanh nghiệp chịu rủi ro pháp lý lớn.',
        suggestedClauseText:
          'Nhà cung cấp cam kết tuân thủ Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15: chỉ xử lý dữ liệu theo phạm vi ủy quyền của Khách hàng, thông báo ngay trong vòng 24 giờ nếu xảy ra sự cố an ninh/rò rỉ dữ liệu và xóa vĩnh viễn toàn bộ bản sao dữ liệu trong 15 ngày sau khi chấm dứt hợp đồng.',
        zaloRequest:
          'Bên em cần bổ sung điều khoản bảo vệ dữ liệu cá nhân theo Luật 91/2025/QH15 (cam kết không dùng dữ liệu ngoài mục đích, báo sự cố trong 24h và xóa dữ liệu khi dừng dùng) ạ.',
      },
      {
        id: 'saas-miss-ai-liability',
        title: 'Thiếu phân định trách nhiệm rủi ro AI & cam kết không dùng dữ liệu huấn luyện mô hình',
        severity: 'warning',
        lawBadge: 'Luật AI 134/2025/QH15 & Luật CN CNS 71/2025/QH15',
        presentRegex: /(trí\s*tuệ\s*nhân\s*tạo|rủi\s*ro\s*ai|134\/2025|71\/2025|dữ\s*liệu\s*huấn\s*luyện|huấn\s*luyện\s*mô\s*hình)/i,
        whyItMatters:
          'Từ 01/03/2026 Luật Trí tuệ nhân tạo 134/2025/QH15 và Luật Công nghiệp Công nghệ số 71/2025/QH15 có hiệu lực; cần làm rõ Nhà cung cấp không tự ý dùng dữ liệu Khách hàng để huấn luyện AI và phân định rõ trách nhiệm khi hệ thống AI phát sinh sai sót.',
        suggestedClauseText:
          'Tuân thủ Luật Trí tuệ nhân tạo 134/2025/QH15 và Luật Công nghiệp Công nghệ số 71/2025/QH15: Nhà cung cấp cam kết không sử dụng dữ liệu nghiệp vụ hoặc dữ liệu cá nhân của Khách hàng để huấn luyện mô hình AI dùng chung nếu chưa có chấp thuận bằng văn bản; minh bạch phạm vi tự động hóa AI và chịu trách nhiệm khắc phục khi lỗi kỹ thuật hệ thống gây thiệt hại trực tiếp.',
        zaloRequest:
          'Do phần mềm có tích hợp dữ liệu số/AI, bên em xin bổ sung thêm 1 điều khoản theo Luật AI 134/2025 & Luật CN CNS 71/2025 (hiệu lực 2026) là không dùng dữ liệu của bên em để huấn luyện AI và phân định rõ trách nhiệm lỗi hệ thống nhé ạ.',
      },
      {
        id: 'saas-miss-data-export',
        title: 'Thiếu quyền xuất dữ liệu (Data Portability) & cam kết SLA Uptime',
        severity: 'warning',
        lawBadge: 'Thông lệ SaaS & Điều 515 BLDS',
        presentRegex: /(xuất\s*dữ\s*liệu|export\s*data|sla|uptime|99[.,]\d+%)/i,
        whyItMatters:
          'Tránh bị "khóa chặt dữ liệu" khi muốn chuyển nhà cung cấp và tránh hệ thống sập liên tục mà không có cam kết khắc phục.',
        suggestedClauseText:
          'Nhà cung cấp cam kết SLA Uptime tối thiểu 99,5%/tháng và bảo đảm quyền sở hữu 100% dữ liệu thuộc về Khách hàng. Khi chấm dứt dịch vụ vì bất kỳ lý do nào, Khách hàng được quyền xuất toàn bộ dữ liệu định dạng chuẩn (CSV/JSON/SQL) miễn phí trong vòng 30 ngày.',
        zaloRequest:
          'Cho em bổ sung thêm cam kết SLA Uptime 99,5% và quyền xuất toàn bộ dữ liệu miễn phí trong 30 ngày khi dừng gói để bên em yên tâm triển khai lâu dài nhé.',
      },
    ],
  },

  consumer_standard: {
    type: 'consumer_standard',
    label: 'Dịch Vụ Tiêu Dùng Mẫu (Gym, Thẩm Mỹ, Khóa Học)',
    shortLabel: 'Tiêu Dùng Mẫu',
    sideBLabel: 'Người Tiêu Dùng',
    sideALabel: 'Đơn vị cung cấp DV',
    primaryLaws: ['Luật Bảo vệ quyền lợi người tiêu dùng 2023', 'Bộ luật Dân sự 2015'],
    groundedArticles: [
      'Điều 24 Luật BVQLNTD 2023: Nếu hợp đồng theo mẫu có cách hiểu khác nhau, bắt buộc giải thích theo hướng CÓ LỢI cho người tiêu dùng.',
      'Điều 25 Luật BVQLNTD 2023: 7 nhóm điều khoản KHÔNG CÓ HIỆU LỰC (vô hiệu tuyệt đối), gồm: miễn trừ trách nhiệm nhà cung cấp, hạn chế quyền khiếu kiện, đơn phương sửa hợp đồng/tăng giá dịch vụ liên tục, đơn phương kết luận vi phạm của khách hàng.',
      'Điều 405 BLDS 2015: Hợp đồng theo mẫu phải minh bạch và bảo vệ bên không trực tiếp soạn thảo.',
    ],
    mandatoryChecks: [
      {
        id: 'con-miss-refund',
        title: 'Thiếu điều kiện hoàn tiền / bảo lưu / chuyển nhượng gói dịch vụ minh bạch',
        severity: 'danger',
        lawBadge: 'Điều 25 Luật BVQLNTD 2023',
        presentRegex: /(hoàn\s*(lại\s*)?(học\s*phí|tiền|phí)|bảo\s*lưu|chuyển\s*nhượng\s*(gói|thẻ))/i,
        whyItMatters:
          'Điều khoản "không hoàn tiền trong mọi trường hợp" kể cả khi trung tâm đổi lịch, đóng cửa hoặc sai cam kết đầu ra là vô hiệu theo Điều 25 Luật BVQLNTD 2023.',
        suggestedClauseText:
          'Khách hàng được quyền bảo lưu tối đa 90 ngày hoặc chuyển nhượng phần dịch vụ chưa sử dụng cho người khác. Trường hợp Đơn vị cung cấp thay đổi địa điểm, lịch trình, ngừng cung cấp dịch vụ hoặc không đạt cam kết chất lượng đã ký, Đơn vị cung cấp có nghĩa vụ hoàn trả 100% giá trị phần dịch vụ chưa sử dụng trong 07 ngày làm việc.',
        zaloRequest:
          'Anh/chị cho em bổ sung rõ điều kiện bảo lưu, chuyển nhượng và cam kết hoàn lại phần phí chưa dùng nếu bên trung tâm thay đổi lịch/địa điểm hoặc không đúng cam kết nhé ạ.',
      },
    ],
  },
};

export function getContractTypeLabel(type: ContractType): string {
  return CONTRACT_LAW_PACKS[type]?.label || 'Hợp đồng dân sự / thương mại';
}

export function getContractShortLabel(type: ContractType): string {
  return CONTRACT_LAW_PACKS[type]?.shortLabel || 'Hợp đồng';
}

/**
 * Multi-signal Vietnamese contract classifier covering all 14 types.
 */
export function classifyContractType(rawText: string): ContractType {
  const text = rawText.toLowerCase();

  const scores: Array<{ type: ContractType; score: number }> = [
    {
      type: 'future_real_estate',
      score: countMatches(text, [
        /hình\s*thành\s*trong\s*tương\s*lai/g,
        /chủ\s*đầu\s*tư/g,
        /bảo\s*lãnh\s*ngân\s*hàng/g,
        /diện\s*tích\s*thông\s*thủy/g,
        /phí\s*bảo\s*trì\s*2%/g,
        /bàn\s*giao\s*căn\s*hộ/g,
      ]),
    },
    {
      type: 'real_estate_transfer',
      score: countMatches(text, [
        /chuyển\s*nhượng\s*(quyền\s*sử\s*dụng\s*đất|bất\s*động\s*sản|nhà\s*đất)/g,
        /sổ\s*(đỏ|hồng)|giấy\s*chứng\s*nhận\s*qsdđ/g,
        /thửa\s*đất|tờ\s*bản\s*đồ/g,
        /văn\s*phòng\s*công\s*chứng|công\s*chứng\s*sang\s*tên/g,
        /lệ\s*phí\s*trước\s*bạ|giải\s*chấp/g,
      ]),
    },
    {
      type: 'commercial_lease',
      score: countMatches(text, [
        /thuê\s*mặt\s*bằng/g,
        /quán\s*(cafe|cà\s*phê|ăn|nhậu)|f&b|kinh\s*doanh/g,
        /sang\s*nhượng\s*(quán|mặt\s*bằng)/g,
        /pccc|cải\s*tạo\s*mặt\s*tiền|văn\s*phòng\s*cho\s*thuê|kho\s*xưởng/g,
      ]),
    },
    {
      type: 'residential_lease',
      score: countMatches(text, [
        /thuê\s*(nhà\s*ở|căn\s*hộ|chung\s*cư|phòng\s*trọ)/g,
        /ban\s*quản\s*lý\s*tòa\s*nhà|thẻ\s*thang\s*máy/g,
        /thú\s*cưng|đăng\s*ký\s*tạm\s*trú/g,
        /tiền\s*điện.*kwh|điều\s*hòa.*tủ\s*lạnh.*máy\s*giặt/g,
      ]),
    },
    {
      type: 'labor_contract',
      score: countMatches(text, [
        /hợp\s*đồng\s*lao\s*động/g,
        /người\s*lao\s*động|người\s*sử\s*dụng\s*lao\s*động/g,
        /thử\s*việc|bhxh|bảo\s*hiểm\s*xã\s*hội/g,
        /lương\s*cơ\s*bản|làm\s*thêm\s*giờ|kỷ\s*luật\s*lao\s*động/g,
      ]),
    },
    {
      type: 'nda_training',
      score: countMatches(text, [
        /thỏa\s*thuận\s*bảo\s*mật|\bnda\b|không\s*cạnh\s*tranh|\bnca\b/g,
        /bí\s*mật\s*kinh\s*doanh|thông\s*tin\s*mật/g,
        /hợp\s*đồng\s*đào\s*tạo\s*nghề|chi\s*phí\s*đào\s*tạo/g,
      ]),
    },
    {
      type: 'freelance_service',
      score: countMatches(text, [
        /gia\s*công\s*phần\s*mềm|source\s*code|mã\s*nguồn/g,
        /freelance|thiết\s*kế\s*(ui|ux|logo|figma)|agency|marketing/g,
        /\buat\b|\bsrs\b|nghiệm\s*thu.*biên\s*bản|change\s*request/g,
      ]),
    },
    {
      type: 'construction_interior',
      score: countMatches(text, [
        /thi\s*công\s*(xây\s*dựng|nội\s*thất)|nhà\s*thầu/g,
        /vật\s*tư|bảng\s*dự\s*toán|\bboq\b|gỗ\s*công\s*nghiệp/g,
        /hoàn\s*công|bảo\s*hành\s*công\s*trình|an\s*toàn\s*lao\s*động/g,
      ]),
    },
    {
      type: 'bcc_shareholder',
      score: countMatches(text, [
        /hợp\s*tác\s*kinh\s*doanh|\bbcc\b|thỏa\s*thuận\s*cổ\s*đông|\bsha\b/g,
        /góp\s*vốn|cổ\s*phần|phân\s*chia\s*lợi\s*nhuận|tỷ\s*lệ\s*sở\s*hữu/g,
        /vesting|thoái\s*vốn|quyền\s*phủ\s*quyết/g,
      ]),
    },
    {
      type: 'franchise_agency',
      score: countMatches(text, [
        /nhượng\s*quyền\s*thương\s*mại|franchise|royalty/g,
        /hợp\s*đồng\s*(đại\s*lý|phân\s*phối)/g,
        /độc\s*quyền\s*(khu\s*vực|phân\s*phối)|nguyên\s*liệu\s*độc\s*quyền/g,
      ]),
    },
    {
      type: 'b2b_goods',
      score: countMatches(text, [
        /mua\s*bán\s*hàng\s*hóa|hợp\s*đồng\s*nguyên\s*tắc/g,
        /co\/cq|quy\s*cách\s*đóng\s*gói|giao\s*hàng\s*tại\s*kho/g,
        /hóa\s*đơn\s*(gtgt|vat)|công\s*nợ/g,
      ]),
    },
    {
      type: 'loan_mortgage',
      score: countMatches(text, [
        /hợp\s*đồng\s*vay|cho\s*vay\s*tiền|tiền\s*gốc/g,
        /lãi\s*suất\s*vay|tất\s*toán\s*trước\s*hạn/g,
        /cầm\s*cố|thế\s*chấp\s*tài\s*sản|tài\s*sản\s*bảo\s*đảm/g,
      ]),
    },
    {
      type: 'saas_dpa',
      score: countMatches(text, [
        /\bsaas\b|phần\s*mềm\s*dạng\s*dịch\s*vụ|subscription/g,
        /xử\s*lý\s*dữ\s*liệu\s*cá\s*nhân|\bdpa\b|uptime|\bsla\b/g,
        /tự\s*động\s*gia\s*hạn|auto[\s-]?renewal/g,
      ]),
    },
    {
      type: 'consumer_standard',
      score: countMatches(text, [
        /thẩm\s*mỹ\s*viện|nha\s*khoa|phòng\s*tập\s*gym|hội\s*viên/g,
        /khóa\s*học|học\s*phí|cam\s*kết\s*đầu\s*ra|du\s*học/g,
        /không\s*hoàn\s*(lại\s*)?(học\s*phí|tiền\s*trong\s*mọi\s*trường\s*hợp)/g,
      ]),
    },
  ];

  scores.sort((a, b) => b.score - a.score);
  return scores[0] && scores[0].score > 0 ? scores[0].type : 'commercial_lease';
}

function countMatches(text: string, regexes: RegExp[]): number {
  let total = 0;
  for (const r of regexes) {
    const matches = text.match(r);
    if (matches) total += matches.length;
  }
  return total;
}

export function buildMissingClausesForText(
  rawText: string,
  contractType: ContractType
): MissingClauseAlert[] {
  const pack = CONTRACT_LAW_PACKS[contractType];
  if (!pack) return [];

  const missing: MissingClauseAlert[] = [];
  pack.mandatoryChecks.forEach((check, idx) => {
    if (!check.presentRegex.test(rawText)) {
      missing.push({
        id: check.id,
        title: check.title,
        severity: check.severity,
        lawBadge: check.lawBadge,
        whyItMatters: check.whyItMatters,
        suggestedCode: `Điều bổ sung #${idx + 1}`,
        suggestedClauseText: check.suggestedClauseText,
        zaloRequest: check.zaloRequest,
      });
    }
  });
  return missing;
}
