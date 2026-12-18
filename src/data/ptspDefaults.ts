import {
  PtspModelWorkspaceRecord,
  PtspRoadTestItem,
  PtspSampleCheckItem,
  PtspSopGateItem
} from '../types';

export const createDefaultSampleChecks = (): PtspSampleCheckItem[] => [
  { id: 'sc-1', group: 'I. Ngoại quan', item: 'Dàn nhựa', checkPoint: 'Khe hở lắp ráp', standard: 'Các khớp nối giữa ốp đầu, yếm, thân xe < 1mm, đều nhau 2 bên', status: 'Chưa KT', note: '' },
  { id: 'sc-2', group: 'I. Ngoại quan', item: 'Dàn nhựa', checkPoint: 'Chất lượng & độ chắc chắn', standard: 'Nhựa dày > 3mm, cứng cáp, không ọp ẹp, không có điểm sắc cạnh', status: 'Chưa KT', note: '' },
  { id: 'sc-3', group: 'I. Ngoại quan', item: 'Sơn & Tem', checkPoint: 'Độ phủ sơn & tem xe', standard: 'Bề mặt sơn bóng đều, không chảy, tem dán phẳng không bong mép', status: 'Chưa KT', note: '' },
  { id: 'sc-4', group: 'I. Ngoại quan', item: 'Khung & Mối hàn', checkPoint: 'Mối hàn, sơn khung', standard: 'Mối hàn ngấu đều, không rỗ, không rỉ sét, đạt độ bám sơn', status: 'Chưa KT', note: '' },
  { id: 'sc-5', group: 'I. Ngoại quan', item: 'Yên xe', checkPoint: 'Độ êm & khe hở khóa yên', standard: 'Đóng mở êm, không cấn, không nhăn da yên', status: 'Chưa KT', note: '' },
  { id: 'sc-6', group: 'II. Hệ thống điện', item: 'Đèn, còi, xi nhan', checkPoint: 'Hoạt động & độ sáng', standard: 'Sáng đúng quy chuẩn, âm lượng còi 90–115dB, đèn báo đồng hồ rõ', status: 'Chưa KT', note: '' },
  { id: 'sc-7', group: 'II. Hệ thống điện', item: 'Dây điện & giắc nối', checkPoint: 'Bố trí & chống nước', standard: 'Giắc cắm có chốt khóa, đi dây gọn không cọ sát khung/cổ lái', status: 'Chưa KT', note: '' },
  { id: 'sc-8', group: 'II. Hệ thống điện', item: 'Ắc quy / Pin & Sạc', checkPoint: 'Lắp đặt & ngắt sạc', standard: 'Cố định chắc chắn, sạc tự ngắt khi đầy, ngắt động cơ khi cắm sạc', status: 'Chưa KT', note: '' },
  { id: 'sc-9', group: 'III. Hệ thống lái', item: 'Cổ phốt & Tay lái', checkPoint: 'Độ rơ & cân bằng', standard: 'Quay nhẹ mượt, không sượng, không rơ lắc, góc đánh lái đều 2 bên', status: 'Chưa KT', note: '' },
  { id: 'sc-10', group: 'III. Hệ thống lái', item: 'Phanh trước / sau', checkPoint: 'Hiệu quả phanh & ngắt điện', standard: 'Bóp phanh ăn đều, ngắt động cơ tức thì khi bóp phanh', status: 'Chưa KT', note: '' },
  { id: 'sc-11', group: 'III. Hệ thống lái', item: 'Giảm xóc trước / sau', checkPoint: 'Hành trình & độ êm', standard: 'Nhún êm, không kêu cạch, không rò dầu phớt', status: 'Chưa KT', note: '' },
  { id: 'sc-12', group: 'IV. Thông số chạy', item: 'Tốc độ tối đa', checkPoint: 'Thử tải thực tế', standard: 'Đạt tốc độ thiết kế theo từng dòng xe (Eco/Normal/Sport)', status: 'Chưa KT', note: '' },
  { id: 'sc-13', group: 'IV. Thông số chạy', item: 'Độ ồn khi vận hành', checkPoint: 'Chạy đường bằng & gồ ghề', standard: 'Không có tiếng ồn dàn nhựa, chân chống, dây điện va khung (< 60dB)', status: 'Chưa KT', note: '' },
  { id: 'sc-14', group: 'IV. Thông số chạy', item: 'Gầm xe & leo dốc', checkPoint: 'Khoảng sáng gầm & lực kéo', standard: 'Lên xuống vỉa hè 10cm không chạm gầm, leo dốc ổn định', status: 'Chưa KT', note: '' }
];

export const createDefaultRoadTests = (): PtspRoadTestItem[] => [
  { id: 'rt-1', category: 'C. Thiết bị đăng kiểm', item: 'Tốc độ tối đa', standard: 'Theo thông số thiết kế từng dòng xe (25 / 35 / 42 / 50+ km/h)', measuredValue: '', result: 'Chưa đo', note: '' },
  { id: 'rt-2', category: 'C. Thiết bị đăng kiểm', item: 'Hiệu quả phanh trước / sau', standard: 'Đạt lực phanh tiêu chuẩn đăng kiểm, không lệch hướng', measuredValue: '', result: 'Chưa đo', note: '' },
  { id: 'rt-3', category: 'C. Thiết bị đăng kiểm', item: 'Cường độ sáng đèn pha', standard: 'Đạt chuẩn chiếu sáng, đường cắt rõ không chói lóa', measuredValue: '', result: 'Chưa đo', note: '' },
  { id: 'rt-4', category: 'C. Thiết bị đăng kiểm', item: 'Âm lượng còi xe', standard: '90 – 115 dB(A)', measuredValue: '', result: 'Chưa đo', note: '' },
  { id: 'rt-5', category: 'D. Đường chạy thử', item: 'Độ ồn khi chạy thử', standard: '< 60 dB, không có tiếng ồn nhựa, chân chống, dây điện va đập', measuredValue: '', result: 'Chưa đo', note: '' },
  { id: 'rt-6', category: 'D. Đường chạy thử', item: 'Gầm xe & vượt bậc 10cm', standard: 'Lên xuống dốc & bậc vỉa hè 10cm không chạm gầm', measuredValue: '', result: 'Chưa đo', note: '' },
  { id: 'rt-7', category: 'D. Đường chạy thử', item: 'Khả năng leo dốc & tăng tốc', standard: 'Lên ga mượt, không giật cục, leo dốc ổn định', measuredValue: '', result: 'Chưa đo', note: '' },
  { id: 'rt-8', category: 'D. Đường chạy thử', item: 'Hệ thống treo / Giảm xóc', standard: 'Hành trình giảm xóc trước/sau > 5 và < 10 cm, nhún êm', measuredValue: '', result: 'Chưa đo', note: '' }
];

export const createDefaultSopGates = (): PtspSopGateItem[] => [
  { id: 'sop-1', title: '1. Chốt cấu hình kỹ thuật & lưu xe mẫu chuẩn tại QLCL', done: false },
  { id: 'sop-2', title: '2. Ban hành Tiêu chuẩn kiểm tra linh kiện đầu vào (IQC) cho các mã mới', done: false },
  { id: 'sop-3', title: '3. Đóng 100% các lỗi nghiêm trọng (Mức A) phát hiện trên xe mẫu', done: false },
  { id: 'sop-4', title: '4. Hoàn tất chạy thử Pilot Run trên chuyền đạt tỷ lệ KCS mục tiêu', done: false },
  { id: 'sop-5', title: '5. Cập nhật Hướng dẫn kiểm tra PQC & OQC cho model mới', done: false },
  { id: 'sop-6', title: '6. Đào tạo tổ QC & Tổ trưởng lắp ráp các điểm lưu ý kỹ thuật', done: false },
  { id: 'sop-7', title: '7. Hoàn tất hồ sơ đăng kiểm / công bố chất lượng đưa vào SOP', done: false }
];

export const DEFAULT_PTSP_MODELS: PtspModelWorkspaceRecord[] = [
  {
    id: 'ptsp-roma-sx-2027',
    code: 'DK-ROMA-SX-27',
    modelName: 'DK Roma SX (Nâng cấp 2027)',
    projectType: 'Nâng cấp / Cải tiến',
    manager: 'Nguyễn Xuân Thao',
    targetSopDate: '2026-12-15',
    status: 'Đang đánh giá mẫu',
    notes: 'Nâng cấp đèn pha 4 bi cầu, càng sau 2 mảnh và giảm xóc sau êm hơn.',
    sampleChecks: createDefaultSampleChecks(),
    issues: [
      {
        id: 'iss-1',
        partOrArea: 'Ốp đầu nhựa & đồng hồ',
        description: 'Khe hở mép phải cụm đèn pha hơi rộng (~1.8mm) khi siết đủ lực.',
        severity: 'B',
        ownerDept: 'NCC',
        dueDate: '2026-11-25',
        status: 'Đang xử lý',
        createdAt: '2026-11-16'
      }
    ],
    newParts: [
      {
        id: 'np-1',
        partName: 'Đèn pha 4 bi cầu',
        partCode: 'LK-DP-ROMA27',
        supplierName: 'NCC Đèn Chiếu Sáng',
        changeNote: 'Nâng cấp cường độ sáng, thay đổi giắc cắm chống nước',
        iqcSampleStatus: 'Đang đánh giá'
      }
    ],
    roadTests: createDefaultRoadTests(),
    docLinks: [],
    sopGates: createDefaultSopGates(),
    updatedAt: '2026-11-16'
  }
];
