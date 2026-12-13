import type {
  ContractClause,
  ContractDocument,
  ContractType,
  PerspectiveAnalysis,
} from './types';
import {
  classifyContractType,
  CONTRACT_LAW_PACKS,
} from './vn-law-knowledge';
import {
  parseHierarchicalClauses,
  parseMoneyMention,
} from './legal-validator';

interface HeuristicRule {
  id: string;
  pattern: RegExp;
  defaultTitle: string;
  build: (clauseText: string, extractedVnd: number, contractType: ContractType) => {
    sideB: PerspectiveAnalysis;
    sideA: PerspectiveAnalysis;
  };
}

export function extractVndFromText(text: string, fallback = 35_000_000): number {
  return parseMoneyMention(text) ?? fallback;
}

const HEURISTIC_RULES: HeuristicRule[] = [
  {
    id: 'future_bds_deposit_cap',
    pattern:
      /(hình\s*thành\s*trong\s*tương\s*lai|phiếu\s*giữ\s*chỗ|thỏa\s*thuận\s*tư\s*vấn).*(đặt\s*cọc|giữ\s*chỗ).*(10%|15%|20%|30%|[1-9]\d{2}\s*triệu)/i,
    defaultTitle: 'Thu cọc / giữ chỗ vượt trần 5% BĐS tương lai',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: vnd,
        shortTag: 'Lách trần đặt cọc 5% BĐS hình thành tương lai',
        lawBadge: 'Khoản 5 Điều 23 Luật KDBĐS 2023',
        lawQuote:
          'Chủ đầu tư dự án BĐS chỉ được thu tiền đặt cọc không quá 5% giá bán nhà ở, công trình xây dựng hình thành trong tương lai và chỉ khi đã đủ điều kiện đưa vào kinh doanh.',
        oneLineRisk:
          'Thu cọc > 5% hoặc thu giữ chỗ khi dự án chưa đủ điều kiện mở bán khiến người mua chịu rủi ro mất vốn lớn.',
        fairRewrite:
          'Tiền đặt cọc không vượt quá 5% giá bán theo đúng Khoản 5 Điều 23 Luật KDBĐS 2023, chỉ thu sau khi dự án có văn bản đủ điều kiện bán nhà hình thành tương lai của Sở Xây dựng và được khấu trừ vào đợt thanh toán đầu tiên.',
        zaloScripts: {
          soft: 'Anh/chị ơi, theo Khoản 5 Điều 23 Luật KDBĐS 2023 thì tiền cọc nhà hình thành tương lai tối đa 5% khi đã đủ điều kiện mở bán. Bên mình điều chỉnh mức cọc đúng 5% và đính kèm văn bản Sở Xây dựng giúp em nhé ạ.',
          professional:
            'Căn cứ Khoản 5 Điều 23 Luật Kinh doanh BĐS 2023, em đề nghị chốt mức đặt cọc tối đa 5% giá bán, ghi rõ giá bán và chỉ nộp sau khi có thông báo đủ điều kiện kinh doanh.',
          firm: 'Em chỉ ký thỏa thuận đặt cọc đúng trần 5% theo Điều 23 Luật KDBĐS 2023 kèm hồ sơ đủ điều kiện mở bán, không ký thỏa thuận giữ chỗ/tư vấn lách luật ạ.',
        },
      },
      sideA: {
        level: 'danger',
        riskVnd: Math.round(vnd * 0.5),
        shortTag: 'Nguy cơ bị phạt & tuyên vô hiệu vì vượt trần 5%',
        lawBadge: 'Khoản 5 Điều 23 Luật KDBĐS 2023',
        lawQuote: 'Huy động vốn/thu cọc trái phép khi chưa đủ điều kiện hoặc vượt 5% bị xử phạt hành chính nặng và vô hiệu giao dịch.',
        oneLineRisk: 'Rủi ro bị khách hàng khởi kiện đòi hoàn tiền + lãi và bị thanh tra xây dựng xử phạt.',
        fairRewrite: 'Giới hạn đặt cọc đúng 5% giá bán sau khi hoàn tất văn bản đủ điều kiện bán hàng.',
        zaloScripts: {
          soft: 'Bên mình cập nhật mức cọc chuẩn 5% theo Luật KDBĐS 2023 để hồ sơ pháp lý dự án chuẩn chỉnh tuyệt đối nhé.',
          professional: 'Chuẩn hóa đặt cọc tối đa 5% theo Khoản 5 Điều 23 Luật KDBĐS 2023.',
          firm: 'Chốt cọc đúng 5% giá bán và khấu trừ trực tiếp vào đợt thanh toán 1.',
        },
      },
    }),
  },
  {
    id: 'consumer_non_refundable',
    pattern:
      /(không\s*hoàn\s*(trả|lại)?\s*(tiền|học\s*phí|phí)\s*(dưới\s*|trong\s*)?mọi\s*(hình\s*thức|trường\s*hợp)|đơn\s*phương\s*thay\s*đổi\s*(hợp\s*đồng|điều\s*kiện\s*giao\s*dịch|biểu\s*phí)|miễn\s*trừ\s*mọi\s*trách\s*nhiệm)/i,
    defaultTitle: 'Điều khoản mẫu vô hiệu theo Luật Bảo vệ NTD',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: vnd,
        shortTag: 'Điều khoản mẫu không hoàn tiền / miễn trách nhiệm',
        lawBadge: 'Điều 24 & 25 Luật BVQLNTD 2023',
        lawQuote:
          'Điều 25 Luật Bảo vệ quyền lợi người tiêu dùng 2023 quy định 7 nhóm điều khoản không có hiệu lực trong hợp đồng theo mẫu, bao gồm miễn trừ trách nhiệm nhà cung cấp và đơn phương sửa hợp đồng/giá.',
        oneLineRisk:
          'Trung tâm/đơn vị đổi lịch, giảm chất lượng hoặc ngừng hoạt động bạn vẫn bị giữ trắng tiền đã đóng.',
        fairRewrite:
          'Trường hợp Đơn vị cung cấp không bảo đảm đúng chất lượng, thay đổi địa điểm/lịch trình mà khách hàng không đồng ý, Đơn vị cung cấp hoàn trả 100% giá trị phần dịch vụ chưa sử dụng trong 07 ngày làm việc; khách hàng được bảo lưu hoặc chuyển nhượng gói dịch vụ.',
        zaloScripts: {
          soft: 'Anh/chị ơi, câu "không hoàn tiền dưới mọi hình thức" hơi cứng và vướng Điều 25 Luật Bảo vệ NTD 2023 ạ. Mình tách rõ nếu bên trung tâm đổi lịch/không đúng cam kết thì hoàn lại phần chưa dùng giúp em nhé!',
          professional:
            'Theo Điều 25 Luật BVQLNTD 2023, điều khoản miễn trừ trách nhiệm hoặc không hoàn tiền trong mọi trường hợp là không có hiệu lực. Em đề nghị bổ sung cơ chế hoàn tiền phần chưa dùng nếu dịch vụ không đúng cam kết.',
          firm: 'Em không ký điều khoản không hoàn tiền trong mọi trường hợp hoặc miễn trừ trách nhiệm nhà cung cấp vì trái Điều 25 Luật BVQLNTD 2023.',
        },
      },
      sideA: {
        level: 'warning',
        riskVnd: Math.round(vnd * 0.4),
        shortTag: 'Điều khoản mẫu trái Đ25 dễ bị phạt hành chính',
        lawBadge: 'Điều 10 & 25 Luật BVQLNTD 2023',
        lawQuote: 'Đưa điều khoản cấm vào hợp đồng theo mẫu là hành vi bị nghiêm cấm và có thể bị xử phạt hành chính.',
        oneLineRisk: 'Khách hàng có thể khiếu nại lên Hội Bảo vệ NTD hoặc cơ quan quản lý thị trường.',
        fairRewrite: 'Quy định rõ chính sách bảo lưu, chuyển nhượng và hoàn phí hợp lý theo phần chưa sử dụng.',
        zaloScripts: {
          soft: 'Bên mình cập nhật chính sách bảo lưu và hoàn phí minh bạch theo đúng Luật BVQLNTD 2023 để khách yên tâm đăng ký nhé.',
          professional: 'Chuẩn hóa điều khoản hoàn hủy theo Điều 25 Luật BVQLNTD 2023.',
          firm: 'Áp dụng hoàn phí phần chưa sử dụng nếu lỗi từ đơn vị cung cấp và hỗ trợ chuyển nhượng gói.',
        },
      },
    }),
  },
  {
    id: 'construction_material_swap',
    pattern:
      /(hoặc\s*tương\s*đương|tự\s*ý\s*thay\s*đổi\s*vật\s*tư|khối\s*lượng\s*phát\s*sinh\s*tính\s*theo\s*thực\s*tế\s*cuối\s*công\s*trình|thanh\s*toán\s*100%\s*trước\s*khi\s*nghiệm\s*thu)/i,
    defaultTitle: 'Lỏng lẻo vật tư "tương đương" & phát sinh không kiểm soát',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: Math.round(vnd * 0.25),
        shortTag: 'Nguy cơ tráo vật tư & đội chi phí phát sinh',
        lawBadge: 'Điều 125 & 143 Luật Xây dựng',
        lawQuote:
          'Vật tư thi công phải tuân thủ đúng thiết kế và bảng dự toán BOQ; mọi thay đổi chủng loại và phát sinh khối lượng phải được chủ đầu tư chấp thuận trước bằng văn bản.',
        oneLineRisk:
          'Ghi "hoặc tương đương" dễ bị tráo gỗ/sơn/thiết bị loại rẻ, cuối công trình bị kê hóa đơn phát sinh hàng trăm triệu.',
        fairRewrite:
          'Nhà thầu thi công đúng 100% mã hiệu, xuất xứ vật tư tại Phụ lục BOQ (bỏ cụm "hoặc tương đương"). Mọi phát sinh phải được Chủ nhà duyệt báo giá bằng văn bản trước khi làm; giữ lại 5% giá trị bảo hành trong 12 tháng.',
        zaloScripts: {
          soft: 'Anh/chị ơi, chỗ vật tư ghi "hoặc tương đương" em sợ thợ mua nhầm loại khác ạ. Mình khóa cứng đúng mã vật tư trong bảng BOQ và chốt mọi phát sinh phải báo giá duyệt trước qua Zalo rồi mới làm anh nhé!',
          professional:
            'Theo Điều 143 Luật Xây dựng, em đề xuất bỏ cụm "hoặc tương đương", khóa đúng mã vật tư BOQ, duyệt phát sinh bằng văn bản trước thi công và giữ lại 5% bảo hành 12 tháng.',
          firm: 'Em yêu cầu bỏ chữ "hoặc tương đương", không thanh toán bất kỳ hạng mục phát sinh nào chưa được duyệt giá trước bằng văn bản, và giữ lại 5% tiền bảo hành 12 tháng.',
        },
      },
      sideA: {
        level: 'warning',
        riskVnd: Math.round(vnd * 0.1),
        shortTag: 'Thiếu quy trình duyệt phát sinh dễ bị chủ nhà cù nhầy',
        lawBadge: 'Điều 143 Luật Xây dựng',
        lawQuote: 'Cần biên bản xác nhận khối lượng và đơn giá phát sinh trước khi thi công để có căn cứ thanh toán.',
        oneLineRisk: 'Làm phát sinh bằng miệng cuối công trình chủ nhà từ chối trả tiền thì nhà thầu chịu thiệt.',
        fairRewrite: 'Mọi thay đổi vật tư hoặc phát sinh đều lập Phụ lục/tin nhắn xác nhận đơn giá trước khi thi công.',
        zaloScripts: {
          soft: 'Để hai bên rõ ràng, mọi phát sinh bên em sẽ gửi báo giá chốt qua Zalo anh/chị xác nhận OK rồi đội thợ mới triển khai nhé.',
          professional: 'Thiết lập quy trình phê duyệt phát sinh bằng văn bản trước thi công theo BOQ.',
          firm: 'Chốt đúng mã vật tư BOQ; phát sinh chỉ triển khai sau khi hai bên xác nhận báo giá.',
        },
      },
    }),
  },
  {
    id: 'labor_illegal_clauses',
    pattern:
      /(giữ\s*(bản\s*chính|bằng\s*(gốc|đại\s*học)|cccd\s*gốc)|đặt\s*cọc\s*(làm\s*việc|nhân\s*sự|đồng\s*phục)|phạt\s*tiền\s*lương|trừ\s*\d+%\s*lương|cắt\s*lương|thử\s*việc\s*(3\s*tháng|90\s*ngày|120\s*ngày)|báo\s*trước\s*(60|90)\s*ngày\s*khi\s*nghỉ\s*việc)/i,
    defaultTitle: 'Điều khoản vi phạm Bộ luật Lao động 2019',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: Math.min(vnd, 40_000_000),
        shortTag: 'Cấm giữ bằng/cọc, phạt lương hoặc thử việc quá hạn',
        lawBadge: 'Điều 17, 25, 35 & 127 BLLĐ 2019',
        lawQuote:
          'Nghiêm cấm giữ bản chính văn bằng/CCCD, cấm bắt đặt cọc tiền (Đ17); thử việc tối đa 60 ngày cho CĐ/ĐH (Đ25); báo trước nghỉ việc 30/45 ngày (Đ35); cấm phạt tiền cắt lương (Đ127).',
        oneLineRisk:
          'Các điều khoản giữ giấy tờ gốc, phạt trừ lương hoặc ép báo trước 60–90 ngày đều trái luật lao động hiện hành.',
        fairRewrite:
          'Công ty không giữ giấy tờ gốc và không thu tiền đặt cọc nhân sự (Điều 17 BLLĐ); thử việc tối đa 60 ngày hưởng ≥ 85% lương (Điều 25–26); chấm dứt HĐLĐ tuân thủ thời hạn báo trước 30/45 ngày (Điều 35) và không áp dụng phạt tiền trừ lương (Điều 127).',
        zaloScripts: {
          soft: 'Chị/anh HR ơi, ở điều khoản này phần thời hạn thử việc/báo trước/giữ giấy tờ đang khác quy định Bộ luật Lao động 2019 một chút ạ. Bên mình điều chỉnh lại đúng chuẩn BLLĐ 2019 giúp em nhé!',
          professional:
            'Căn cứ Điều 17, 25, 35 và 127 Bộ luật Lao động 2019, em đề xuất chuẩn hóa lại điều khoản về thử việc, giấy tờ tùy thân, thời hạn báo trước và kỷ luật lao động cho phù hợp luật.',
          firm: 'Em không đồng ý điều khoản giữ giấy tờ gốc, phạt tiền trừ lương hoặc báo trước vượt khung luật định (30/45 ngày) theo BLLĐ 2019 ạ.',
        },
      },
      sideA: {
        level: 'danger',
        riskVnd: 50_000_000,
        shortTag: 'Nguy cơ bị thanh tra lao động xử phạt hành chính',
        lawBadge: 'Nghị định 12/2022/NĐ-CP & BLLĐ 2019',
        lawQuote: 'Giữ giấy tờ gốc, bắt đặt cọc nhân sự hoặc phạt trừ lương bị xử phạt hành chính từ 20–50 triệu đồng và buộc hoàn trả.',
        oneLineRisk: 'Nhân sự khiếu nại Sở LĐTBXH sẽ khiến doanh nghiệp bị phạt nặng và điều khoản bị vô hiệu.',
        fairRewrite: 'Bỏ toàn bộ điều khoản giữ giấy tờ/phạt tiền lương; sử dụng cơ chế đánh giá KPI thưởng minh bạch và nội quy lao động đã đăng ký.',
        zaloScripts: {
          soft: 'Bên HR đã cập nhật lại điều khoản chuẩn Bộ luật Lao động 2019 để đảm bảo quyền lợi cho em nhé.',
          professional: 'Chuẩn hóa HĐLĐ đúng Điều 17, 25, 35 và 127 BLLĐ 2019.',
          firm: 'Áp dụng đúng khung BLLĐ 2019 và hệ thống đánh giá thưởng KPI rõ ràng.',
        },
      },
    }),
  },
  {
    id: 'loan_usury_or_hidden_fee',
    pattern:
      /(lãi\s*(suất)?\s*([2-9]\d|[3-9])%\s*\/?\s*(tháng|năm)|phí\s*(tư\s*vấn|quản\s*lý|thẩm\s*định)\s*[2-9]%\s*\/?\s*tháng|nhập\s*lãi\s*vào\s*gốc|hợp\s*đồng\s*giả\s*cách)/i,
    defaultTitle: 'Lãi suất / phí ẩn vượt trần 20%/năm',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: Math.round(vnd * 0.4),
        shortTag: 'Lãi suất & phí ẩn vượt trần 20%/năm BLDS',
        lawBadge: 'Điều 468 BLDS 2015 & Điều 201 BLHS',
        lawQuote:
          'Lãi suất vay thỏa thuận không được vượt quá 20%/năm của khoản tiền vay; phần lãi suất vượt quá không có hiệu lực. Nếu tổng lãi & phí ẩn ≥ 100%/năm có dấu hiệu tội cho vay lãi nặng.',
        oneLineRisk: 'Lãi + phí quản lý ẩn cộng dồn khiến số nợ phình to cực nhanh và trái trần luật 20%/năm.',
        fairRewrite:
          'Lãi suất vay cố định không vượt quá 20%/năm (tối đa 1,66%/tháng) tính trên dư nợ gốc thực tế, không cộng dồn phí quản lý/tư vấn ẩn và không nhập lãi vào gốc.',
        zaloScripts: {
          soft: 'Anh/chị ơi, mức lãi cộng phí ở đây quy ra năm đang vượt trần 20%/năm của Điều 468 BLDS rồi ạ. Mình chốt lại lãi suất đúng khung pháp luật tối đa 20%/năm và không tính phí ẩn anh/chị nhé.',
          professional:
            'Theo Điều 468 BLDS 2015, phần lãi suất vượt quá 20%/năm không có hiệu lực pháp lý. Em đề nghị ghi rõ lãi suất ≤ 20%/năm trên dư nợ thực tế và bỏ các khoản phí quản lý kèm theo.',
          firm: 'Em không ký hợp đồng vay có lãi suất + phí ẩn vượt trần 20%/năm theo Điều 468 BLDS 2015.',
        },
      },
      sideA: {
        level: 'danger',
        riskVnd: Math.round(vnd * 0.5),
        shortTag: 'Vô hiệu phần lãi vượt 20% — Rủi ro hình sự nếu ≥100%',
        lawBadge: 'Điều 468 BLDS & Điều 201 BLHS',
        lawQuote: 'Tòa án bác bỏ phần lãi vượt 20%/năm; cho vay từ 100%/năm trở lên có thể bị truy cứu hình sự.',
        oneLineRisk: 'Rủi ro mất trắng phần lãi vượt trần hoặc dính rắc rối hình sự.',
        fairRewrite: 'Điều chỉnh lãi suất trong hạn ≤ 20%/năm theo Điều 468 BLDS và lãi quá hạn tối đa 150% lãi trong hạn theo Điều 466 BLDS.',
        zaloScripts: {
          soft: 'Mình chốt lãi suất đúng trần pháp luật 20%/năm cho hợp đồng có giá trị pháp lý trọn vẹn nhé.',
          professional: 'Chuẩn hóa lãi suất tối đa 20%/năm theo Điều 468 BLDS 2015.',
          firm: 'Ghi đúng lãi suất ≤ 20%/năm và xác nhận giải ngân qua chuyển khoản ngân hàng.',
        },
      },
    }),
  },
  {
    id: 'saas_auto_renewal_dpa',
    pattern:
      /(tự\s*động\s*gia\s*hạn|auto[\s-]?renewal|không\s*chịu\s*trách\s*nhiệm.*mất\s*dữ\s*liệu|toàn\s*quyền\s*sử\s*dụng\s*dữ\s*liệu\s*khách\s*hàng)/i,
    defaultTitle: 'Gia hạn tự động & Rủi ro dữ liệu cá nhân',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: vnd,
        shortTag: 'Auto-renewal bẫy gia hạn & miễn trừ mất dữ liệu',
        lawBadge: 'Luật BVDLCN 91/2025 & Luật GDĐT 2023',
        lawQuote:
          'Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 01/01/2026) yêu cầu bên xử lý dữ liệu chỉ sử dụng đúng mục đích được đồng ý và chịu trách nhiệm bảo mật, thông báo sự cố rò rỉ dữ liệu.',
        oneLineRisk: 'Quên báo hủy sẽ bị tự động trừ tiền cả năm tiếp theo và mất quyền kiểm soát dữ liệu khách hàng.',
        fairRewrite:
          'Gia hạn chỉ có hiệu lực khi Khách hàng xác nhận bằng văn bản/email (bỏ tự động gia hạn). Nhà cung cấp tuân thủ Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, thông báo rò rỉ dữ liệu trong 24h và cho phép xuất toàn bộ dữ liệu miễn phí trong 30 ngày khi kết thúc.',
        zaloScripts: {
          soft: 'Bên em muốn tắt cơ chế tự động gia hạn (chỉ gia hạn khi có email xác nhận) và bổ sung cam kết bảo vệ dữ liệu theo Luật 91/2025/QH15 để phòng Pháp chế duyệt nhanh anh/chị nhé.',
          professional:
            'Đề nghị chuyển sang gia hạn theo xác nhận văn bản và bổ sung điều khoản bảo vệ dữ liệu cá nhân theo Luật 91/2025/QH15 cùng quyền xuất dữ liệu miễn phí 30 ngày.',
          firm: 'Bên em không chấp nhận tự động gia hạn và yêu cầu bổ sung cam kết trách nhiệm bảo vệ dữ liệu cá nhân theo Luật 91/2025/QH15.',
        },
      },
      sideA: {
        level: 'warning',
        riskVnd: Math.round(vnd * 0.2),
        shortTag: 'Thiếu điều khoản DPA 2026 dễ mất hợp đồng Enterprise',
        lawBadge: 'Luật BVDLCN 91/2025/QH15',
        lawQuote: 'Từ 01/01/2026 doanh nghiệp bắt buộc có điều khoản xử lý dữ liệu cá nhân khi thuê phần mềm SaaS.',
        oneLineRisk: 'Thiếu cam kết bảo vệ dữ liệu khiến khách hàng doanh nghiệp từ chối ký.',
        fairRewrite: 'Bổ sung Phụ lục DPA chuẩn Luật 91/2025/QH15 và gửi email nhắc gia hạn trước 30 ngày.',
        zaloScripts: {
          soft: 'Bên mình sẽ gửi email nhắc trước 30 ngày trước khi hết hạn và đính kèm Phụ lục DPA chuẩn Luật 91/2025 nhé.',
          professional: 'Cập nhật điều khoản thông báo gia hạn 30 ngày và Phụ lục bảo vệ dữ liệu cá nhân.',
          firm: 'Áp dụng thông báo gia hạn 30 ngày và giới hạn trách nhiệm tương đương 12 tháng phí dịch vụ.',
        },
      },
    }),
  },
  {
    id: 'deposit_forfeit',
    pattern:
      /(mất\s*(100%|toàn bộ|hết)?\s*(tiền\s*)?(đặt\s*)?cọc|không\s*hoàn\s*(trả\s*)?(tiền\s*)?cọc|bất kỳ lý do nào.*cọc|phạt\s*cọc\s*gấp\s*(đôi|2|3)|từ chối cấp phép.*cọc)/i,
    defaultTitle: 'Điều khoản mất cọc 1 chiều',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: vnd,
        shortTag: 'Mất trắng cọc 1 chiều bất công',
        lawBadge: 'Điều 328 & 477 BLDS 2015',
        lawQuote:
          'Bên đặt cọc không mất cọc nếu hợp đồng không thực hiện được do lỗi của bên nhận cọc hoặc do khuyết tật pháp lý gốc của tài sản thuê/sự kiện bất khả kháng.',
        oneLineRisk:
          'Ghi mất 100% cọc "vì bất kỳ lý do nào" đẩy cả lỗi pháp lý gốc & bất khả kháng lên bạn.',
        fairRewrite:
          'Tiền đặt cọc chỉ bị khấu trừ khi Bên B đơn phương chấm dứt hợp đồng trái thỏa thuận. Nếu không thực hiện được do lỗi hồ sơ pháp lý gốc của Bên A hoặc bất khả kháng, Bên A hoàn trả 100% tiền cọc trong 05 ngày làm việc.',
        zaloScripts: {
          soft: 'Anh/chị ơi, phần mất cọc "vì bất kỳ lý do nào" hơi rộng ạ, mình chỉnh lại rõ là lỗi bên nào bên đó chịu, còn vướng hồ sơ gốc của tài sản hoặc bất khả kháng thì hoàn lại cọc giúp em nhé!',
          professional:
            'Theo Điều 328 & 477 BLDS 2015, em đề xuất làm rõ điều khoản đặt cọc: chỉ mất cọc khi Bên B đơn phương vi phạm; trường hợp lỗi pháp lý gốc của Bên A hoặc bất khả kháng thì hoàn trả 100% cọc trong 05 ngày.',
          firm: 'Em cần sửa điều khoản cọc sang cơ chế công bằng hai chiều đúng Điều 328 BLDS, bỏ cụm "mất cọc vì bất kỳ lý do nào" trước khi chuyển khoản cọc ạ.',
        },
      },
      sideA: {
        level: 'warning',
        riskVnd: Math.round(vnd * 0.25),
        shortTag: 'Điều khoản cọc quá gắt dễ bị tranh chấp',
        lawBadge: 'Điều 328 BLDS 2015',
        lawQuote:
          'Quy định phạt cọc vượt quá nghĩa vụ đối xứng hoặc đẩy lỗi của bên nhận cọc cho bên đặt cọc có nguy cơ bị Tòa bác bỏ.',
        oneLineRisk: 'Khách có thể khiếu nại hoàn cọc nếu hợp đồng không tách rõ ranh giới lỗi.',
        fairRewrite:
          'Nếu Bên B đơn phương dừng trước hạn không do lỗi Bên A thì mất toàn bộ tiền cọc; nếu Bên A vi phạm thì hoàn cọc và đền cọc tương ứng.',
        zaloScripts: {
          soft: 'Anh/chị chốt lại điều khoản cọc đối xứng 2 bên cho rõ ràng, ai sai người đó chịu phạt cọc đúng Điều 328 BLDS nhé.',
          professional:
            'Bên A đề xuất chuẩn hóa điều khoản cọc theo Điều 328 BLDS 2015 để bảo đảm hiệu lực pháp lý tuyệt đối.',
          firm: 'Chốt rõ: Bên B hủy ngang không do lỗi Bên A mất 100% cọc; hai bên ký xác nhận minh bạch.',
        },
      },
    }),
  },
  {
    id: 'penalty_over_cap',
    pattern:
      /(phạt\s*[1-9]\d?\s*%\s*\/?\s*(ngày|tháng)|lãi\s*(suất|phạt|chậm\s*trả)\s*(trên\s*)?([2-9]\d|[3-9])%|không\s*giới\s*hạn\s*(mức\s*)?(trần|phạt)|phạt\s*(1[0-9]|[2-9]\d|100)%)/i,
    defaultTitle: 'Phạt vi phạm / lãi chậm trả quá trần',
    build: (_text, vnd, contractType) => {
      const isConstruction = contractType === 'construction_interior';
      return {
        sideB: {
          level: 'danger',
          riskVnd: Math.round(vnd * 0.4),
          shortTag: isConstruction
            ? 'Phạt vi phạm vượt ngưỡng 12% xây dựng'
            : 'Phạt vi phạm vượt trần luật 8% / 20%',
          lawBadge: isConstruction
            ? 'Điều 146 Luật Xây dựng & Điều 301 LTM'
            : 'Điều 301 Luật TM & Điều 468 BLDS',
          lawQuote:
            'Mức phạt vi phạm hợp đồng thương mại không vượt quá 8% (Điều 301 LTM); xây dựng vốn nhà nước tối đa 12% (Điều 146 Luật XD); lãi suất không quá 20%/năm (Điều 468 BLDS 2015).',
          oneLineRisk: 'Lãi phạt cộng dồn không trần có thể ăn mòn sạch lợi nhuận hoặc tiền cọc.',
          fairRewrite:
            'Trường hợp chậm thực hiện nghĩa vụ do lỗi chủ quan, mức phạt vi phạm là 0,05%/ngày trên phần nghĩa vụ bị vi phạm, tổng mức phạt tối đa không vượt quá 8% (và lãi chậm trả không quá 20%/năm theo Điều 468 BLDS).',
          zaloScripts: {
            soft: 'Anh/chị ơi, mức phạt trong điều khoản này đang cao hơn khung trần 8% Luật Thương mại & 20%/năm của BLDS rồi ạ. Mình điều chỉnh lại về đúng trần luật định cho chuẩn nhé!',
            professional:
              'Căn cứ Điều 301 Luật Thương mại 2005 và Điều 468 BLDS 2015, em đề xuất khóa trần phạt vi phạm tối đa 8% giá trị phần bị vi phạm và lãi chậm trả ≤ 0,05%/ngày.',
            firm: 'Điều khoản phạt không trần này vượt khung pháp luật VN; bên em yêu cầu chốt trần phạt tối đa 8% và loại trừ thời gian chậm do lỗi phía Bên A.',
          },
        },
        sideA: {
          level: 'warning',
          riskVnd: Math.round(vnd * 0.15),
          shortTag: 'Phạt vượt trần 8%/20% bị Tòa tuyên vô hiệu',
          lawBadge: 'Điều 301 Luật TM & Điều 468 BLDS',
          lawQuote:
            'Phần mức phạt vượt quá 8% (thương mại) hoặc lãi suất vượt 20%/năm sẽ không có hiệu lực pháp luật khi giải quyết tranh chấp.',
          oneLineRisk: 'Ghi phạt quá cao ra Tòa vẫn bị cắt bỏ phần vượt, mất tính răn đe thực tế.',
          fairRewrite:
            'Áp dụng mức phạt tối đa 8% đúng Luật Thương mại kết hợp quyền yêu cầu bồi thường thiệt hại thực tế (Điều 302 Luật TM).',
          zaloScripts: {
            soft: 'Bên mình chỉnh lại đúng trần phạt 8% theo Luật Thương mại kèm điều khoản bồi thường thiệt hại thực tế cho chặt chẽ pháp lý nhé.',
            professional:
              'Chuẩn hóa chế tài phạt tối đa 8% theo Điều 301 Luật TM và bổ sung quyền bồi thường thiệt hại thực tế.',
            firm: 'Chốt phạt đúng trần 8% Luật TM cộng bồi thường 100% thiệt hại thực tế phát sinh.',
          },
        },
      };
    },
  },
  {
    id: 'unlimited_price_hike',
    pattern:
      /(tăng\s*giá.*(thị\s*trường|toàn\s*quyền|tự\s*do|không\s*giới\s*hạn)|điều\s*chỉnh\s*(tăng\s*)?giá.*(thị\s*trường|15\s*ngày|tùy\s*ý))/i,
    defaultTitle: 'Tăng giá tự do không trần',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: Math.max(vnd, 60_000_000),
        shortTag: 'Tăng giá theo thị trường không chốt trần',
        lawBadge: 'Điều 473 BLDS 2015',
        lawQuote:
          'Giá thuê và phương thức điều chỉnh giá thuê phải xác định rõ biên độ cụ thể theo thỏa thuận giữa các bên.',
        oneLineRisk:
          'Không chốt trần % tăng giá khiến bạn dễ bị ép tăng 20–30% ngay khi kinh doanh ổn định.',
        fairRewrite:
          'Giá thuê giữ cố định 24 tháng đầu. Từ năm tiếp theo, biên độ tăng giá (nếu có) tối đa không vượt quá 8%/năm và phải thông báo bằng văn bản trước tối thiểu 60 ngày.',
        zaloScripts: {
          soft: 'Anh/chị ơi, ghi tăng giá "theo thị trường" bên em khó lập kế hoạch tài chính quá. Mình chốt rõ trần tăng tối đa 8%/năm và báo trước 60 ngày cho cả hai bên yên tâm nhé ạ!',
          professional:
            'Theo Điều 473 BLDS 2015, em đề xuất lượng hóa điều khoản tăng giá: ổn định giá 24 tháng đầu, các năm sau tăng tối đa ≤ 8%/năm và thông báo trước 60 ngày.',
          firm: 'Bên em không thể ký điều khoản tăng giá mở. Bắt buộc chốt trần tăng giá tối đa 8%/năm và báo trước 60 ngày trước khi ký hợp đồng.',
        },
      },
      sideA: {
        level: 'warning',
        riskVnd: 25_000_000,
        shortTag: 'Giá mở không chốt % dễ cãi nhau bỏ thuê',
        lawBadge: 'Điều 473 BLDS 2015',
        lawQuote: 'Thiếu con số cố định dễ gây tranh cãi mỗi năm và khiến mặt bằng bị bỏ trống.',
        oneLineRisk: 'Không chốt sẵn tỷ lệ trượt giá dễ dẫn tới tranh chấp năm 2.',
        fairRewrite:
          'Từ năm thứ 02, giá thuê tự động điều chỉnh tăng cố định 8%–10%/năm, thông báo nhắc trước 30 ngày.',
        zaloScripts: {
          soft: 'Để mỗi năm đỡ mất công thương lượng lại, mình chốt cứng mức trượt giá cố định 8–10%/năm luôn cho gọn nhé.',
          professional:
            'Bên A đề xuất cố định tỷ lệ điều chỉnh giá 10%/năm kể từ năm thứ 02 để tránh tranh chấp.',
          firm: 'Chốt cứng điều chỉnh giá tự động 10%/năm từ năm 2, thông báo trước 30 ngày.',
        },
      },
    }),
  },
  {
    id: 'early_eviction',
    pattern:
      /(lấy\s*lại\s*(nhà|mặt\s*bằng|căn\s*hộ).*báo\s*trước\s*(3|5|7|10|15)\s*ngày|bán\s*nhà.*báo\s*trước\s*(7|10|15)\s*ngày|đơn\s*phương\s*chấm\s*dứt.*(7|10|15)\s*ngày|không\s*bồi\s*thường\s*chi\s*phí\s*(đầu\s*tư|sửa\s*chữa|decor))/i,
    defaultTitle: 'Lấy lại nhà gấp / Báo trước ngắn',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: Math.max(vnd, 100_000_000),
        shortTag: 'Báo gấp <30 ngày lấy nhà, mất chi phí đầu tư',
        lawBadge: 'Điều 172 & Khoản 2 Điều 173 Luật Nhà ở 2023',
        lawQuote:
          'Đơn phương chấm dứt hợp đồng thuê nhà ở phải báo trước ít nhất 30 ngày (K4 Đ172); khi bán nhà đang cho thuê, bên thuê được quyền tiếp tục thuê đến hết hạn hợp đồng và chủ mới phải kế thừa (K2 Đ173).',
        oneLineRisk: 'Bị lấy lại nhà quá gấp không kịp di dời và mất trắng toàn bộ chi phí đầu tư.',
        fairRewrite:
          'Trường hợp bán tài sản, chủ mới kế thừa nguyên vẹn hợp đồng thuê theo Khoản 2 Điều 173 Luật Nhà ở 2023. Nếu Bên A chấm dứt trước hạn không do lỗi Bên B, phải báo trước ít nhất 60–90 ngày, hoàn 100% cọc + phạt cọc đối xứng và hỗ trợ khấu hao chi phí cải tạo cố định.',
        zaloScripts: {
          soft: 'Anh/chị ơi, thời hạn báo trước 15 ngày hơi gấp bên em không kịp xoay chỗ mới và thu hồi vốn sửa sang ạ. Mình chỉnh lại đúng Luật Nhà ở 2023: chủ mới kế thừa HĐ nếu bán nhà, báo trước 60 ngày + phạt cọc đối ứng 2 chiều anh/chị nhé!',
          professional:
            'Căn cứ Điều 172 & Khoản 2 Điều 173 Luật Nhà ở 2023, em đề nghị điều chỉnh thời hạn báo trước tối thiểu 60 ngày, chủ mới kế thừa HĐ nếu bán nhà, và áp dụng phạt cọc đối xứng khi chấm dứt trước hạn.',
          firm: 'Báo trước dưới 30 ngày lấy lại nhà là trái Điều 172 Luật Nhà ở 2023. Bên em yêu cầu báo trước tối thiểu 60 ngày, phạt cọc đối ứng và bảo lưu quyền thuê theo Khoản 2 Điều 173.',
        },
      },
      sideA: {
        level: 'warning',
        riskVnd: 35_000_000,
        shortTag: 'Thời hạn báo trước <30 ngày trái Luật Nhà ở 2023',
        lawBadge: 'Điều 172 & Khoản 2 Điều 173 Luật Nhà ở 2023',
        lawQuote: 'Báo trước dưới 30 ngày có nguy cơ bị tuyên chấm dứt hợp đồng trái pháp luật.',
        oneLineRisk: 'Khách có thể khiếu kiện cản trở bàn giao hoặc giao dịch bán nhà.',
        fairRewrite:
          'Chấm dứt hợp đồng trước hạn thông báo trước tối thiểu 30–60 ngày kèm phương án hỗ trợ chi phí di dời hợp lý.',
        zaloScripts: {
          soft: 'Mình nâng thời hạn báo trước lên đúng 30–60 ngày theo Luật Nhà ở 2023 để hai bên dễ sắp xếp nếu có thay đổi kế hoạch nhé.',
          professional:
            'Bên A cập nhật thời hạn thông báo tối thiểu 30–60 ngày phù hợp Điều 172 Luật Nhà ở 2023.',
          firm: 'Chốt thời hạn báo trước 30 ngày đúng luật, hai bên bàn giao đúng tiến độ.',
        },
      },
    }),
  },
  {
    id: 'hold_deposit_long',
    pattern:
      /(giữ\s*(lại\s*)?(toàn\s*bộ\s*)?(tiền\s*)?cọc.*(30|45|60|90)\s*ngày|hoàn\s*(trả\s*)?cọc\s*sau\s*(30|45|60|90)\s*ngày|kiểm\s*tra\s*hư\s*hỏng\s*ẩn)/i,
    defaultTitle: 'Giam tiền cọc lâu sau khi bàn giao',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: vnd,
        shortTag: 'Giam cọc 30–60 ngày sau khi trả chìa khóa',
        lawBadge: 'Điều 328 & 482 BLDS 2015',
        lawQuote:
          'Nghĩa vụ hoàn trả tiền cọc phát sinh ngay tại thời điểm hoàn tất bàn giao tài sản thuê kèm biên bản nghiệm thu hiện trạng.',
        oneLineRisk:
          'Trả nhà không chốt biên bản hoàn cọc ngay rất dễ bị trừ cọc vô cớ sau nhiều tuần.',
        fairRewrite:
          'Hai bên nghiệm thu và ký biên bản hiện trạng ngay tại ngày bàn giao: Bên A hoàn trả ngay 85%–90% tiền cọc tại chỗ, chỉ giữ lại 3.000.000đ để tất toán hóa đơn điện nước kỳ cuối trong tối đa 05 ngày làm việc.',
        zaloScripts: {
          soft: 'Anh/chị ơi, hôm trả nhà hai bên kiểm tra đồ đạc rồi hoàn giúp em phần lớn tiền cọc tại chỗ nhé, chỉ giữ lại tầm 3 triệu chốt bill điện nước kỳ cuối trong 5 ngày là gọn đẹp ạ!',
          professional:
            'Theo Điều 328 & 482 BLDS 2015, em đề xuất hoàn ngay 90% tiền cọc khi ký biên bản bàn giao và giữ tối đa 3.000.000đ quyết toán tiện ích kỳ cuối trong 05 ngày.',
          firm: 'Em không đồng ý giam toàn bộ cọc 30–45 ngày sau khi đã trả chìa khóa. Mình chốt hoàn ngay 90% lúc bàn giao và giữ tối đa 3tr tất toán bill trong 05 ngày anh/chị nhé.',
        },
      },
      sideA: {
        level: 'safe',
        riskVnd: 0,
        shortTag: 'Giữ khoản đối soát hóa đơn kỳ cuối',
        lawBadge: 'Điều 328 BLDS 2015',
        lawQuote: 'Giữ lại một khoản hợp lý để tất toán điện nước/phí quản lý kỳ cuối là phù hợp.',
        oneLineRisk: 'Nên trả phần lớn cọc ngay và chỉ giữ khoản nhỏ cho hóa đơn chưa chốt.',
        fairRewrite:
          'Hoàn trả ngay 90% cọc khi nghiệm thu đạt chuẩn, giữ 10% (tối đa 3–5tr) tất toán hóa đơn kỳ cuối trong 07 ngày.',
        zaloScripts: {
          soft: 'Hôm trả nhà nghiệm thu xong mình chuyển lại ngay phần lớn tiền cọc, chỉ giữ lại khoản nhỏ chờ bill điện nước rồi trả nốt trong 7 ngày nhé.',
          professional:
            'Bên A hoàn 90% tiền cọc ngay khi ký biên bản bàn giao và tất toán 10% còn lại trong 07 ngày sau khi có hóa đơn tiện ích cuối cùng.',
          firm: 'Trả 90% cọc ngay khi nghiệm thu không hư hại, giữ 10% đối trừ hóa đơn kỳ cuối.',
        },
      },
    }),
  },
  {
    id: 'natural_wear_and_tear',
    pattern:
      /(hao\s*mòn\s*tự\s*nhiên|lão\s*hóa\s*linh\s*kiện|lỗi\s*bo\s*mạch|mọi\s*hư\s*hỏng.*(điều\s*hòa|tủ\s*lạnh|máy\s*giặt|bếp\s*từ|thiết\s*bị).*100%|thay\s*mới\s*chính\s*hãng)/i,
    defaultTitle: 'Trách nhiệm hao mòn tự nhiên thiết bị',
    build: () => ({
      sideB: {
        level: 'danger',
        riskVnd: 20_000_000,
        shortTag: 'Ép đền cả hao mòn tự nhiên & đồ điện cũ',
        lawBadge: 'Điều 477 & 479 BLDS 2015',
        lawQuote:
          'Bên cho thuê chịu trách nhiệm sửa chữa lớn và hao mòn tự nhiên của tài sản; bên thuê chỉ bồi thường hư hỏng do lỗi sử dụng của mình.',
        oneLineRisk: 'Thiết bị cũ tự chết bo mạch/lốc máy bạn phải bỏ 15–20tr mua đền đồ mới.',
        fairRewrite:
          'Bên B chỉ chịu chi phí sửa chữa vặt dưới 500.000đ/lần hoặc hư hỏng do dùng sai quy cách. Hao mòn tự nhiên, lão hóa linh kiện/bo mạch và sự cố hạ tầng âm tường do Bên A chịu 100%.',
        zaloScripts: {
          soft: 'Anh/chị ơi, đồ điện tử có tuổi thọ tự nhiên nên mình tách rõ: em làm rơi vỡ/sai quy cách em đền 100%, còn lỗi bo mạch hay hao mòn tự nhiên thì chủ nhà hỗ trợ sửa giúp em đúng luật nhé ạ!',
          professional:
            'Theo Điều 477 & 479 BLDS 2015, em đề xuất loại trừ hao mòn tự nhiên và lỗi bo mạch/kết cấu âm tường khỏi trách nhiệm của Bên B; Bên B chịu hỏng vặt ≤ 500.000đ hoặc lỗi sử dụng.',
          firm: 'Em không chịu chi phí thay mới do hao mòn tự nhiên/lỗi bo mạch thiết bị cũ. Mình chốt rõ trách nhiệm theo Điều 479 BLDS trước khi ký ạ.',
        },
      },
      sideA: {
        level: 'safe',
        riskVnd: 0,
        shortTag: 'Giảm gánh nặng bảo trì thiết bị lặt vặt',
        lawBadge: 'Điều 479 BLDS 2015',
        lawQuote: 'Có thể ấn định ngưỡng sửa chữa nhỏ do bên thuê tự xử lý.',
        oneLineRisk: 'Chốt rõ ngưỡng sửa nhỏ giúp chủ nhà đỡ bị gọi xử lý việc vặt.',
        fairRewrite:
          'Bên B chịu hư hỏng nhỏ dưới 500.000đ và lỗi sử dụng; lỗi kỹ thuật tự nhiên của thiết bị chính do Bên A gọi hãng bảo hành.',
        zaloScripts: {
          soft: 'Mình thống nhất hỏng vặt dưới 500k em tự xử lý cho nhanh, còn lỗi bo mạch tự nhiên không do va đập thì anh/chị gọi hãng nhé.',
          professional:
            'Bên A áp dụng ngưỡng tự sửa chữa nhỏ ≤ 500.000đ cho Bên B và chịu trách nhiệm bảo trì lớn do hao mòn tự nhiên.',
          firm: 'Chốt ngưỡng hỏng vặt ≤ 500k Bên B chịu; lỗi linh kiện chính có xác nhận thợ hãng không do người dùng Bên A chịu.',
        },
      },
    }),
  },
  {
    id: 'silent_acceptance_or_scope_creep',
    pattern:
      /(không\s*giới\s*hạn\s*(số\s*lần)?|đến\s*khi\s*(hoàn\s*toàn\s*)?hài\s*lòng|nghiệm\s*thu.*không\s*quy\s*định\s*thời\s*hạn|chỉ\s*thanh\s*toán\s*sau\s*khi.*ký\s*biên\s*bản|bàn\s*giao.*source\s*code.*trước\s*khi\s*(thanh\s*toán|duyệt\s*chi))/i,
    defaultTitle: 'Nghiệm thu treo / Scope không giới hạn',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: vnd,
        shortTag: 'Nghiệm thu treo & sửa không giới hạn',
        lawBadge: 'Điều 513, 517 & 519 BLDS 2015',
        lawQuote:
          'Phạm vi công việc dịch vụ phải định lượng cụ thể; bên thuê dịch vụ có nghĩa vụ nghiệm thu đúng hạn và thanh toán đồng thời khi tiếp nhận kết quả.',
        oneLineRisk:
          'Dễ bị kéo dài dự án vô hạn, treo thanh toán đợt cuối hoặc mất đòn bẩy khi đã giao hết sản phẩm.',
        fairRewrite:
          'Phạm vi công việc khóa theo Phụ lục mô tả (tối đa 02 vòng chỉnh sửa). Nghiệm thu mặc nhiên sau 07 ngày làm việc nếu Bên A không gửi danh sách lỗi thuộc phạm vi hoặc đã đưa vào sử dụng thực tế; bàn giao file gốc/Source Code ngay trong 24h sau khi nhận đủ thanh toán.',
        zaloScripts: {
          soft: 'Anh/chị ơi, để hai bên bám đúng tiến độ, em xin chốt thêm 2 ý chuẩn ngành nhé: khóa phạm vi theo phụ lục (tối đa 2 vòng sửa) và nghiệm thu tự động sau 07 ngày làm việc nếu không phát sinh lỗi ạ!',
          professional:
            'Theo Điều 513–519 BLDS 2015, em đề nghị lượng hóa phạm vi theo Phụ lục (02 vòng chỉnh sửa), bổ sung cơ chế nghiệm thu mặc nhiên sau 07 ngày làm việc và bàn giao Source/File gốc đồng thời với thanh toán đợt cuối.',
          firm: 'Bên em không nhận điều khoản sửa không giới hạn hoặc nghiệm thu không thời hạn. Cần khóa phạm vi theo phụ lục + nghiệm thu mặc nhiên 07 ngày làm việc trước khi triển khai ạ.',
        },
      },
      sideA: {
        level: 'warning',
        riskVnd: Math.round(vnd * 0.25),
        shortTag: 'Thiếu tiêu chí nghiệm thu & mốc UAT rõ ràng',
        lawBadge: 'Điều 517 BLDS 2015',
        lawQuote: 'Cần checklist nghiệm thu định lượng để kiểm soát chất lượng bàn giao.',
        oneLineRisk: 'Điều khoản cảm tính dễ làm nhà cung cấp chán nản hoặc bỏ dở dự án.',
        fairRewrite:
          'Nghiệm thu dựa trên Checklist Phụ lục 01 trong tối đa 10 ngày làm việc; giải ngân ngay khi hoàn tất 100% hạng mục trọng yếu.',
        zaloScripts: {
          soft: 'Bên mình chốt rõ Checklist nghiệm thu trong Phụ lục 01 và thời hạn test 10 ngày làm việc cho hai bên dễ làm việc nhé.',
          professional:
            'Bên A bổ sung tiêu chí nghiệm thu theo Checklist Phụ lục 01 với thời hạn kiểm thử 10 ngày làm việc.',
          firm: 'Chốt nghiệm thu theo đúng Checklist Phụ lục 01 trong 10 ngày làm việc, giải ngân khi đạt 100% tiêu chí.',
        },
      },
    }),
  },
  {
    id: 'seize_property_or_privacy',
    pattern:
      /(tịch\s*thu|khóa\s*cửa.*(thu\s*giữ|tài\s*sản|thiết\s*bị)|mở\s*cửa\s*vào\s*kiểm\s*tra\s*bất\s*kỳ\s*lúc\s*nào)/i,
    defaultTitle: 'Tịch thu tài sản / Xâm phạm quyền riêng tư',
    build: (_text, vnd) => ({
      sideB: {
        level: 'danger',
        riskVnd: Math.max(vnd, 50_000_000),
        shortTag: 'Tịch thu tài sản / xâm phạm chỗ ở trái luật',
        lawBadge: 'Điều 163 BLDS & Điều 22 Hiến pháp',
        lawQuote:
          'Không ai bị tước đoạt tài sản hợp pháp trái luật; chỗ ở hợp pháp là bất khả xâm phạm.',
        oneLineRisk:
          'Điều khoản vi phạm quyền sở hữu/riêng tư nghiêm trọng, có thể gây mất tài sản đột ngột.',
        fairRewrite:
          'Bỏ hoàn toàn quyền tự ý tịch thu tài sản hoặc vào nhà không báo trước. Mọi kiểm tra phải báo trước tối thiểu 24 giờ và có mặt Bên B; xử lý công nợ thực hiện thông qua đối trừ cọc và biên bản hợp pháp.',
        zaloScripts: {
          soft: 'Anh/chị ơi, chỗ tự ý vào kiểm tra / thu giữ tài sản hơi nhạy cảm và vướng quy định pháp luật ạ. Mình sửa thành báo trước 24h có mặt em và đối trừ vào tiền cọc cho văn minh, an toàn cho cả hai bên anh/chị nhé!',
          professional:
            'Theo Điều 163 BLDS 2015 và Điều 22 Hiến pháp, các bên không được tự ý tịch thu tài sản hoặc xâm nhập chỗ ở khi không có sự đồng ý. Em đề nghị bỏ nội dung này và thay bằng cơ chế báo trước 24h & đối trừ công nợ qua cọc.',
          firm: 'Điều khoản tịch thu tài sản / vào nhà không báo trước là trái pháp luật hiện hành nên em bắt buộc yêu cầu gỡ bỏ hoàn toàn trước khi ký.',
        },
      },
      sideA: {
        level: 'danger',
        riskVnd: 50_000_000,
        shortTag: 'Tự ý tịch thu đồ khách dễ dính kiện tụng',
        lawBadge: 'Điều 158, 170 BLHS & Điều 163 BLDS',
        lawQuote:
          'Hành vi tự ý chiếm giữ tài sản hoặc xâm nhập chỗ ở khi khách vắng mặt tiềm ẩn rủi ro pháp lý rất lớn.',
        oneLineRisk: 'Rủi ro pháp lý cực cao cho chính Bên A nếu xảy ra tranh chấp hoặc bị báo công an.',
        fairRewrite:
          'Kiểm tra định kỳ có báo trước 24h và lập biên bản; nếu vi phạm công nợ thì chấm dứt hợp đồng, đối trừ cọc và lập biên bản niêm phong có người làm chứng theo đúng pháp luật.',
        zaloScripts: {
          soft: 'Để tránh rủi ro pháp lý cho cả hai bên, anh/chị sửa lại là kiểm tra có hẹn trước 24h và xử lý vi phạm bằng biên bản đúng quy trình nhé.',
          professional:
            'Chuẩn hóa điều khoản kiểm tra và thu hồi theo đúng trình tự pháp luật để bảo vệ tuyệt đối cho Bên A.',
          firm: 'Áp dụng quy trình hẹn trước 24h và lập biên bản xác nhận/niêm phong có chứng kiến khi xử lý vi phạm.',
        },
      },
    }),
  },
  {
    id: 'utility_overcharge',
    pattern:
      /(giá\s*(điện|khoán).*([345]\.?[5-9]00|[456]\.?000)|4\.?500\s*(vnđ|đ)\/?\s*(kwh|số)|thu\s*chênh\s*giá\s*điện)/i,
    defaultTitle: 'Thu giá điện nước cao hơn biểu giá nhà nước',
    build: () => ({
      sideB: {
        level: 'warning',
        riskVnd: 10_000_000,
        shortTag: 'Thu giá điện khoán cao hơn EVN (~10tr/năm)',
        lawBadge: 'Điều 12 Nghị định 17/2022/NĐ-CP',
        lawQuote:
          'Chủ nhà cho thuê thu tiền điện cao hơn giá bán lẻ điện quy định bị phạt hành chính từ 20.000.000đ đến 30.000.000đ.',
        oneLineRisk: 'Đóng điện khoán 4.000–4.500đ/kWh tốn thêm hàng triệu mỗi năm.',
        fairRewrite:
          'Tiền điện, nước thanh toán trực tiếp theo đúng hóa đơn gốc hàng tháng của EVN và đơn vị cấp nước/Ban Quản lý.',
        zaloScripts: {
          soft: 'Anh/chị ơi, cho em xin mã khách hàng EVN để tự đóng thẳng tiền điện nước theo hóa đơn nhà nước cho tiện và đỡ mất công anh/chị cộng sổ mỗi tháng nhé ạ!',
          professional:
            'Theo Nghị định 17/2022/NĐ-CP, điện sinh hoạt tính theo đúng hóa đơn EVN. Em đề nghị sửa thành thanh toán trực tiếp theo hóa đơn gốc EVN và BQL.',
          firm: 'Em chỉ đóng tiền điện nước đúng theo hóa đơn gốc EVN và Ban Quản lý, không đóng giá khoán chênh lệch ạ.',
        },
      },
      sideA: {
        level: 'danger',
        riskVnd: 25_000_000,
        shortTag: 'Nguy cơ bị phạt 20–30tr vì thu chênh tiền điện',
        lawBadge: 'Điều 12 Nghị định 17/2022/NĐ-CP',
        lawQuote:
          'Hành vi thu tiền điện của người thuê nhà cao hơn giá quy định bị xử phạt 20–30 triệu đồng.',
        oneLineRisk: 'Lãi vài trăm nghìn tiền điện nhưng rủi ro bị thanh tra phạt tới 30 triệu.',
        fairRewrite:
          'Bên B tự thanh toán trực tiếp hóa đơn điện nước theo đúng đơn giá gốc của EVN/Nhà nước.',
        zaloScripts: {
          soft: 'Phần điện nước mình chuyển sang em tự đóng trực tiếp qua mã EVN theo đúng giá nhà nước luôn cho gọn nhé.',
          professional:
            'Bên A bàn giao mã EVN để Bên B thanh toán đúng giá bán lẻ điện nhà nước theo Nghị định 17/2022/NĐ-CP.',
          firm: 'Bên B thanh toán trực tiếp 100% theo hóa đơn EVN và BQL hằng tháng.',
        },
      },
    }),
  },
];

export function splitIntoClauses(rawText: string) {
  return parseHierarchicalClauses(rawText);
}

export function detectContractType(text: string): ContractType {
  return classifyContractType(text);
}

/**
 * Deterministic Heuristic Rule Engine covering all 14 Vietnamese contract types.
 */
export function analyzeContractHeuristic(
  rawText: string,
  options?: {
    docTitle?: string;
    contractType?: ContractType;
    maskedMap?: Record<string, string>;
  }
): ContractDocument {
  const docVnd = extractVndFromText(rawText, 50_000_000);
  const blocks = parseHierarchicalClauses(rawText);
  const contractType: ContractType = options?.contractType || classifyContractType(rawText);
  const pack = CONTRACT_LAW_PACKS[contractType];

  const clauses: ContractClause[] = blocks.map((block, idx) => {
    const clauseVnd = extractVndFromText(block.text, docVnd);

    for (const rule of HEURISTIC_RULES) {
      if (rule.pattern.test(block.text)) {
        const built = rule.build(block.text, clauseVnd, contractType);
        return {
          id: `heur-${idx + 1}`,
          code: block.code,
          title: block.title.startsWith('Điều khoản #') ? rule.defaultTitle : block.title,
          parentArticle: block.parentArticle,
          originalText: block.text,
          perspectives: built,
        };
      }
    }

    const isVague =
      /(tự\s*chịu\s*trách\s*nhiệm|theo\s*thỏa\s*thuận\s*sau|hiện\s*trạng|tùy\s*theo\s*tình\s*hình|bảo\s*mật\s*vĩnh\s*viễn|không\s*cạnh\s*tranh\s*\d+\s*năm|cam\s*kết\s*lợi\s*nhuận\s*cố\s*định)/i.test(
        block.text
      );

    if (isVague) {
      const warnRisk = Math.min(Math.round(clauseVnd * 0.25), 30_000_000);
      return {
        id: `heur-${idx + 1}`,
        code: block.code,
        title: block.title.startsWith('Điều khoản #') ? 'Ngôn từ mở cần lượng hóa' : block.title,
        parentArticle: block.parentArticle,
        originalText: block.text,
        perspectives: {
          sideB: {
            level: 'warning',
            riskVnd: warnRisk,
            shortTag: 'Khái niệm mở chưa khóa mốc số / thời hạn',
            lawBadge: 'Điều 404 & 405 BLDS 2015',
            lawQuote:
              'Khi hợp đồng có điều khoản không rõ ràng, việc giải thích hợp đồng dễ phát sinh tranh chấp bất lợi cho bên không trực tiếp soạn thảo.',
            oneLineRisk: 'Thiếu con số định lượng (ngày, %, biên bản) dễ cãi nhau khi thanh lý.',
            fairRewrite: `${block.text.replace(/\.$/, '')}. Các bên xác nhận định lượng rõ mốc thời hạn tối đa 07 ngày làm việc, lập biên bản có chữ ký hai bên và loại trừ rủi ro khách quan.`,
            zaloScripts: {
              soft: `Anh/chị ơi, ở ${block.code} câu chữ còn hơi mở, mình thêm rõ mốc số ngày và tiêu chí xác nhận bằng biên bản để sau này hai bên dễ đối chiếu nhé ạ!`,
              professional: `Theo Điều 404 BLDS 2015, em đề xuất lượng hóa rõ mốc thời gian và tiêu chí nghiệm thu tại ${block.code} để tránh hiểu nhầm khi thực hiện.`,
              firm: `Cần bổ sung mốc thời hạn và định lượng cụ thể tại ${block.code} thay vì ghi chung chung trước khi ký kết ạ.`,
            },
          },
          sideA: {
            level: 'warning',
            riskVnd: Math.round(warnRisk * 0.5),
            shortTag: 'Điều khoản chưa lượng hóa dễ kéo dài tranh chấp',
            lawBadge: 'Điều 404 BLDS 2015',
            lawQuote: 'Cần quy định rõ định lượng và đầu mối xác nhận để dễ thực thi.',
            oneLineRisk: 'Ngôn từ chung chung dễ gây mất thời gian đối soát.',
            fairRewrite: `Bổ sung phụ lục chi tiết mốc thời hạn (07 ngày) và tiêu chí bàn giao rõ ràng tại ${block.code}.`,
            zaloScripts: {
              soft: `Mình chốt rõ số ngày và biên bản xác nhận ở ${block.code} cho minh bạch nhé.`,
              professional: `Bên A đề nghị bổ sung mốc thời hạn và tiêu chí xác nhận cụ thể cho ${block.code}.`,
              firm: `Ghi rõ mốc thời hạn và biên bản nghiệm thu bắt buộc tại ${block.code}.`,
            },
          },
        },
      };
    }

    return {
      id: `heur-${idx + 1}`,
      code: block.code,
      title: block.title,
      parentArticle: block.parentArticle,
      originalText: block.text,
      perspectives: {
        sideB: {
          level: 'safe',
          riskVnd: 0,
          shortTag: 'Điều khoản tiêu chuẩn, chưa thấy bẫy ẩn',
          lawBadge: pack.primaryLaws[0] || 'BLDS 2015',
          lawQuote: 'Phù hợp nguyên tắc tự do, bình đẳng và thiện chí trong giao dịch dân sự.',
          oneLineRisk: 'Nội dung cân bằng theo thông lệ giao dịch hiện hành.',
          fairRewrite: block.text,
          zaloScripts: {
            soft: `Dạ ${block.code} nội dung đã rõ ràng, bên em thống nhất giữ nguyên ạ.`,
            professional: `${block.code} bảo đảm tính cân bằng, Bên B thống nhất giữ nguyên.`,
            firm: `Thống nhất giữ nguyên ${block.code}.`,
          },
        },
        sideA: {
          level: 'safe',
          riskVnd: 0,
          shortTag: 'Cân bằng và an toàn cho Bên A',
          lawBadge: pack.primaryLaws[0] || 'BLDS 2015',
          lawQuote: 'Phù hợp quy định pháp luật hiện hành.',
          oneLineRisk: 'Không phát sinh rủi ro pháp lý đáng kể cho Bên A.',
          fairRewrite: block.text,
          zaloScripts: {
            soft: `${block.code} bên mình giữ nguyên như dự thảo nhé.`,
            professional: `Bên A thống nhất giữ nguyên nội dung ${block.code}.`,
            firm: `Giữ nguyên ${block.code}.`,
          },
        },
      },
    };
  });

  const weight = { danger: 0, warning: 1, safe: 2 } as const;
  clauses.sort(
    (a, b) =>
      weight[a.perspectives.sideB.level] - weight[b.perspectives.sideB.level] ||
      b.perspectives.sideB.riskVnd - a.perspectives.sideB.riskVnd
  );

  return {
    id: `custom_${Date.now()}`,
    tabLabel: (options?.docTitle || pack.shortLabel).slice(0, 20),
    shortDesc: `${clauses.length} điều khoản`,
    iconType: 'custom',
    source: 'custom',
    contractType,
    docNumber: `HDS-${new Date().getFullYear()}/${String(Math.floor(100 + Math.random() * 900))}`,
    docTitle: options?.docTitle || inferDocTitle(rawText, contractType),
    parties: {
      sideA: `Bên A: ${pack.sideALabel}`,
      sideB: `Bên B: ${pack.sideBLabel}`,
    },
    preamble: `Tách tự động ${clauses.length} điều khoản theo khung ${pack.primaryLaws.join(', ')}.`,
    clauses,
    analyzedBy: 'heuristic',
    createdAt: new Date().toISOString(),
    maskedMap: options?.maskedMap,
  };
}

function inferDocTitle(text: string, contractType: ContractType): string {
  const firstLine = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => /(HỢP\s*ĐỒNG|THỎA\s*THUẬN)/i.test(l) && l.length <= 90);
  if (firstLine) return firstLine.toUpperCase();
  return `HỢP ĐỒNG ${CONTRACT_LAW_PACKS[contractType].shortLabel.toUpperCase()}`;
}
