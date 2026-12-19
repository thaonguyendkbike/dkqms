export interface KpiPeriodOverride {
  actual?: string;
  target?: string;
  status?: 'Đạt' | 'Không đạt' | 'Đang cải tiến' | 'Theo dõi' | 'Chờ dữ liệu';
  note?: string;
  scorePercent?: number; // 0..100
  updatedAt?: string;
}

export type KpiDepartmentGroup =
  | 'Quản trị chung'
  | 'QA / QE'
  | 'QC'
  | 'Đăng kiểm'
  | 'Kỹ thuật thẩm định';

export type KpiCategory2027 =
  | 'Quản trị chung'
  | 'QA / QE'
  | 'QC — Đầu vào'
  | 'QC — Công đoạn'
  | 'QC — Xuất xưởng'
  | 'Đăng kiểm'
  | 'Kỹ thuật thẩm định'
  // Backward-compatible legacy category names
  | 'Sản lượng'
  | 'Nhân sự'
  | 'Chi phí bộ phận'
  | '6S, Cải tiến'
  | 'Báo cáo kế hoạch'
  | 'Chất lượng NCC'
  | 'IQC - Chất lượng đầu vào'
  | 'PQC - Chất lượng quá trình'
  | 'OQC - Chất lượng đầu ra'
  | 'Hệ thống & Hồ sơ';

export interface DetailedKPI {
  id: string;
  category: KpiCategory2027;
  departmentGroup?: KpiDepartmentGroup;
  type: 'Mục tiêu hoạt động chung' | 'Mục tiêu hoạt động chuyên môn';
  groupWeight: number; // Trọng số nhóm bộ phận (10%, 25%, 40%, 15%, 10%)
  weight?: number;     // Trọng số riêng của chỉ tiêu (tổng 22 chỉ số = 100%)
  indicator: string;   // Tên chỉ tiêu mục tiêu 2027
  definition: string;  // Định nghĩa & công thức đo lường
  formula?: string;    // Công thức tính chính thức
  dataSource?: string; // Nguồn dữ liệu đo năm 2027
  actionPlan?: string[]; // 3 đầu việc phương án thực hiện chuẩn 2027
  owner?: string;      // Nhân sự phụ trách chính
  baseline2026?: string; // Kết quả thực hiện năm 2026 để đối chiếu
  strategicPillarCode?: string; // Liên kết 05 Trụ chiến lược Khối SX
  unit: string;        // Đơn vị tính
  target: string;      // Mục tiêu hiển thị (VD: ≥ 95%, ≤ 470 Triệu đồng)
  targetValue?: number;// Ngưỡng số học chuẩn để so sánh tự động
  direction?: 'higher_is_better' | 'lower_is_better';
  sourceType?: 'auto' | 'manual' | 'hybrid';
  autoMetricKey?: string;
  actual: string;      // Giá trị mặc định / nhập tay
  status: 'Đạt' | 'Không đạt' | 'Đang cải tiến' | 'Theo dõi' | 'Chờ dữ liệu';
  details?: string;    // Ghi chú / dẫn chứng
  month?: number;
  year?: number;
  periodOverrides?: Record<string, KpiPeriodOverride>;
}

export interface StrategicPillar2027 {
  id: string;
  kpiCodes: string[];
  parentCode: string;
  title: string;
  unit: string;
  baseline2026: string;
  target2027: string;
  deltaText: string;
  weight: number; // Tổng 5 trụ = 100%
  owner: string;
  scoringRule: string;
}

export interface DataGapControl2027 {
  id: string;
  title: string;
  impact2026: string;
  solution2027: string;
  owner: string;
  deadline: string;
  relatedKpiCode: string;
  targetTab: string;
}

export interface StaffRoleMetricTemplate {
  id: string;
  name: string;
  bmReference: string;
  kpiCode?: string;
  weight: number; // Tổng nhóm Nghiệp vụ = 50
  unit: string;
  target: string;
  targetValue: number;
  direction: 'higher_is_better' | 'lower_is_better';
  autoMetricKey: string;
}

export interface StaffBmKpiProfile {
  staffName: string;
  aliases: string[];
  department: KpiDepartmentGroup;
  roleTitle: string;
  bmDocCode: string;
  mtcvCode: string;
  kpiCodes2027?: string[];
  summary: string;
  metrics: StaffRoleMetricTemplate[];
}

export interface StaffKpiPeriodEvaluation {
  staffKey: string;
  periodKey: string;
  // Tùy chỉnh kết quả hoặc ghi đè điểm cho các chỉ tiêu Nghiệp vụ (50%)
  metricOverrides?: Record<
    string,
    {
      actualText?: string;
      targetText?: string;
      scorePercent?: number; // 0..100% của trọng số chỉ tiêu đó
      weight?: number;
      name?: string;
      note?: string;
    }
  >;
  // Thêm chỉ tiêu nghiệp vụ tùy chỉnh riêng nếu Trưởng phòng bổ sung
  customMetrics?: Array<{
    id: string;
    name: string;
    bmReference?: string;
    weight: number;
    targetText: string;
    actualText: string;
    scorePercent: number; // 0..100
  }>;
  // Nhóm 3: Trưởng phòng đánh giá (20 điểm = 10đ thái độ/phối hợp + 10đ cải tiến/6S/kỷ luật)
  managerResponsibilityScore: number; // 0..10
  managerInitiativeScore: number;     // 0..10
  managerComment: string;
  updatedAt: string;
  updatedBy?: string;
}

export const KPI_DEPARTMENT_GROUPS: Array<{
  key: KpiDepartmentGroup;
  label: string;
  weight: number;
  subtitle: string;
  codesText: string;
}> = [
  {
    key: 'Quản trị chung',
    label: 'I. Quản trị chung (10%)',
    weight: 10,
    subtitle: 'Điểm 6S trung bình phòng QLCL & Kiểm soát chênh lệch ngân sách duyệt',
    codesText: 'QT01 – QT02'
  },
  {
    key: 'QA / QE',
    label: 'II. Bộ phận QA / QE (25%)',
    weight: 25,
    subtitle: 'Quy trình 7 Cổng PTSP, Mẫu mới ≤ 45 ngày, Nguyên nhân gốc 100%, CAPA 8 bước & Giảm chi phí vật tư lỗi',
    codesText: 'QA01 – QA05'
  },
  {
    key: 'QC',
    label: 'III. Bộ phận QC — Đầu vào / Công đoạn / Xuất xưởng (40%)',
    weight: 40,
    subtitle: 'IQC (Độ phủ ≥ 90%, Đạt lần 1 ≥ 98%, Lỗi NCC ≤ 470tr, Xước khung < 3%), PQC Nhật ký 100% LSX & OQC FPY ≥ 95%',
    codesText: 'QC01 – QC06'
  },
  {
    key: 'Đăng kiểm',
    label: 'IV. Bộ phận Đăng kiểm (15%)',
    weight: 15,
    subtitle: 'Cấp trả phiếu khớp 33.349 xe lắp ráp / 35.000 xe bán, Trả phiếu ≤ 30 phút, Xin phôi ≤ 3 ngày, 6 dự án mới & Thử nghiệm ≤ 25 ngày',
    codesText: 'DK01 – DK05'
  },
  {
    key: 'Kỹ thuật thẩm định',
    label: 'V. Bộ phận Kỹ thuật thẩm định (10%)',
    weight: 10,
    subtitle: 'Phản ánh đại lý 48 giờ ≥ 95%, Lỗi thị trường ≤ 0,3%, Hiệu chuẩn thiết bị 100% & 10 bộ dưỡng kiểm nhanh',
    codesText: 'KT01 – KT04'
  }
];

export function resolveKpiDepartmentGroup(k: Partial<DetailedKPI>): KpiDepartmentGroup {
  if (k.departmentGroup) return k.departmentGroup;
  const id = String(k.id || '').toUpperCase();
  if (id.startsWith('QT')) return 'Quản trị chung';
  if (id.startsWith('QA')) return 'QA / QE';
  if (id.startsWith('QC')) return 'QC';
  if (id.startsWith('DK')) return 'Đăng kiểm';
  if (id.startsWith('KT')) return 'Kỹ thuật thẩm định';
  const cat = String(k.category || '');
  if (cat.startsWith('QC')) return 'QC';
  if (cat === 'Đăng kiểm') return 'Đăng kiểm';
  if (cat === 'Kỹ thuật thẩm định') return 'Kỹ thuật thẩm định';
  if (cat === 'QA / QE') return 'QA / QE';
  if (k.type === 'Mục tiêu hoạt động chung') return 'Quản trị chung';
  return 'QC';
}

// ============================================================================
// 05 TRỤ CHIẾN LƯỢC KHỐI SẢN XUẤT NĂM 2027 (TỔNG TRỌNG SỐ = 100%)
// ============================================================================
export const STRATEGIC_PILLARS_2027: StrategicPillar2027[] = [
  {
    id: 'SP-01',
    kpiCodes: ['QC06'],
    parentCode: 'Khối SX: QL-CL05',
    title: 'Tỷ lệ xe thành phẩm đạt chuẩn xuất xưởng ngay lần 1 (OQC FPY)',
    unit: '%',
    baseline2026: '83,86%',
    target2027: '≥ 95%',
    deltaText: '+11,14%',
    weight: 25,
    owner: 'Nguyễn Xuân Thao / Liễu Tùng Lâm',
    scoringRule: '≥95%: 100% điểm; 90–<95%: tuyến tính 70–99%; <88%: 0 điểm (nền 33.349 xe)'
  },
  {
    id: 'SP-02',
    kpiCodes: ['QC02', 'QC03', 'QC04'],
    parentCode: 'Khối SX: QL-CL01, CL02',
    title: 'Tỷ lệ lô linh kiện đầu vào đạt chuẩn ngay lần 1 & Khóa lỗi NCC ≤ 470 triệu',
    unit: '%',
    baseline2026: '96,62%',
    target2027: '≥ 98%',
    deltaText: '+1,38%',
    weight: 25,
    owner: 'Nguyễn Xuân Thao / Hà Khắc Việt',
    scoringRule: 'Kết hợp IQC đạt lần 1 ≥98%, giá trị kho lỗi NCC ≤470 triệu & xước khung nội địa <3%'
  },
  {
    id: 'SP-03',
    kpiCodes: ['KT01', 'QA04'],
    parentCode: 'Khối SX: QL-BH02',
    title: 'Tỷ lệ xử lý phản ánh đại lý đúng hạn 48 giờ và đóng khắc phục 8 bước (CAPA)',
    unit: '%',
    baseline2026: '47,83%',
    target2027: '≥ 95%',
    deltaText: '+47,17%',
    weight: 20,
    owner: 'Trần Thế Quảng / Nguyễn Văn Diệm',
    scoringRule: 'Tiếp nhận <4h, phản hồi Cấp A <24h, dứt điểm ≤48h & đóng CAPA xác minh 3 lô'
  },
  {
    id: 'SP-04',
    kpiCodes: ['QA01', 'DK04'],
    parentCode: 'Khối SX: TH-PT01, QL-DK01',
    title: 'Tỷ lệ dự án phát triển sản phẩm mới vượt đủ 7 Cổng và đăng kiểm đúng hạn',
    unit: '%',
    baseline2026: '0%',
    target2027: '100%',
    deltaText: '+100%',
    weight: 15,
    owner: 'Nguyễn Xuân Thao / Đoàn Minh Cương',
    scoringRule: 'Đủ 6/6 dự án xe mới qua 7 Cổng có mẫu chuẩn ký duyệt & đủ 70 mẫu lưu đăng kiểm'
  },
  {
    id: 'SP-05',
    kpiCodes: ['QA03', 'QC05'],
    parentCode: 'Khối SX: QL-CL04, QL-CP01',
    title: 'Tỷ lệ bản ghi lỗi đủ nguyên nhân gốc và lệnh sản xuất có nhật ký PQC',
    unit: '%',
    baseline2026: '65%',
    target2027: '100%',
    deltaText: '+35,0%',
    weight: 15,
    owner: 'Trần Thế Quảng / Hoàng Văn Phấn',
    scoringRule: 'Khóa bắt buộc nguyên nhân gốc trên DK QMS & nhật ký PQC 1,5h đầu + 3 lỗi lặp dừng trạm'
  }
];

// ============================================================================
// 04 KHOẢNG TRỐNG DỮ LIỆU NĂM 2026 CẦN KHÓA CHẶT TỪ 01/01/2027
// ============================================================================
export const DATA_GAPS_2027: DataGapControl2027[] = [
  {
    id: 'GAP-01',
    title: 'Nhật ký kiểm tra công đoạn PQC không lưu khi không có lỗi',
    impact2026: 'Không biết PQC đã kiểm bao nhiêu lệnh sản xuất, ai kiểm tra và bao nhiêu lượt (2026 chỉ ghi 26 sự cố)',
    solution2027: 'Tạo biểu mẫu Nhật ký kiểm tra công đoạn bắt buộc nhập cho 100% LSX trên DK QMS (1,5h đầu & 3 lỗi lặp dừng trạm)',
    owner: 'Hoàng Văn Phấn',
    deadline: 'Tháng 01/2027',
    relatedKpiCode: 'QC05',
    targetTab: 'quality_inspection_records'
  },
  {
    id: 'GAP-02',
    title: 'Thiếu dữ liệu kiểm tra đầu vào IQC từ Tháng 1 đến Tháng 5',
    impact2026: 'Độ phủ dữ liệu cả năm trên phần mềm chỉ đạt 42,2% trên tổng 702 lô nhập (337 lô T1–T5 chưa nhập)',
    solution2027: 'Nhập liên tục 12/12 tháng trên DK QMS và đối soát tuần trực tiếp với danh sách phiếu nhập kho',
    owner: 'Hà Khắc Việt',
    deadline: 'Từ 01/01/2027',
    relatedKpiCode: 'QC01',
    targetTab: 'quality_inspection_records'
  },
  {
    id: 'GAP-03',
    title: 'Bỏ trống nguyên nhân gốc lỗi xuất xưởng và kho lỗi',
    impact2026: '89,9% bản ghi lỗi OQC và 93,6% dòng kho lỗi bỏ trống nguyên nhân gốc nên không phân tích trị dứt điểm được',
    solution2027: 'Khóa trường bắt buộc chọn nguyên nhân gốc và hướng xử lý (1 chạm) mới cho phép lưu phiếu lỗi',
    owner: 'Trần Thế Quảng',
    deadline: 'Tháng 01/2027',
    relatedKpiCode: 'QA03',
    targetTab: 'quality_inspection_records'
  },
  {
    id: 'GAP-04',
    title: 'Chi phí kém chất lượng thiếu lương, phụ cấp, điện nước, bảo hành',
    impact2026: 'Mới ghi 58 triệu vật tư trên QMS + 48,7 triệu bảng lẻ; chưa tính đủ tổng thiệt hại chất lượng thực tế',
    solution2027: 'Phối hợp Kế toán ban hành đơn giá chuẩn ngày công và kết nối dữ liệu linh kiện bảo hành hàng quý',
    owner: 'Nguyễn Xuân Thao',
    deadline: 'Quý I/2027',
    relatedKpiCode: 'QA05',
    targetTab: 'copq'
  }
];

// ============================================================================
// BỘ 22 CHỈ SỐ MỤC TIÊU PHÒNG QUẢN LÝ CHẤT LƯỢNG NĂM 2027 (QT01 – KT04)
// TỔNG TRỌNG SỐ = 100% (Quản trị chung 10% | QA/QE 25% | QC 40% | Đăng kiểm 15% | Kỹ thuật thẩm định 10%)
// Định biên ổn định: 10 nhân sự cho 4 bộ phận — Không tuyển mới
// ============================================================================
export const DEFAULT_DETAILED_KPIS: DetailedKPI[] = [
  // =========================================================================
  // I. QUẢN TRỊ CHUNG (TỔNG TRỌNG SỐ: 10% — QT01, QT02)
  // =========================================================================
  {
    id: 'QT01',
    category: 'Quản trị chung',
    departmentGroup: 'Quản trị chung',
    type: 'Mục tiêu hoạt động chung',
    groupWeight: 10,
    weight: 5,
    indicator: 'Điểm 6S trung bình phòng Quản lý chất lượng',
    definition: 'Trung bình cộng điểm chấm 6S các khu vực QLCL theo thang 5 điểm ngày 29 hằng tháng.',
    formula: 'Trung bình cộng điểm chấm 6S các khu vực QLCL theo thang 5 điểm ngày 29 hằng tháng',
    dataSource: 'Biên bản chấm 6S định kỳ trên DK QMS',
    actionPlan: [
      'Quy hoạch riêng khu lưu mẫu chuẩn, khu bảo hành và khu cách ly linh kiện lỗi.',
      'Phân công phụ trách từng khu vực và vệ sinh sắp xếp cuối ca hằng ngày.',
      'Tổ chức chấm điểm định kỳ ngày 29 hằng tháng và khắc phục tồn tại trong tuần.'
    ],
    owner: 'Nguyễn Xuân Thao',
    baseline2026: '2,0 Điểm',
    unit: 'Điểm',
    target: '≥ 4,0 Điểm',
    targetValue: 4.0,
    direction: 'higher_is_better',
    sourceType: 'manual',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Nhập điểm chấm 6S định kỳ ngày 29 hằng tháng theo thang điểm 5.'
  },
  {
    id: 'QT02',
    category: 'Quản trị chung',
    departmentGroup: 'Quản trị chung',
    type: 'Mục tiêu hoạt động chung',
    groupWeight: 10,
    weight: 5,
    indicator: 'Tỷ lệ chênh lệch chi phí thực tế so với ngân sách duyệt',
    definition: 'Giá trị tuyệt đối của (Thực chi − Dự toán) chia cho Dự toán được duyệt (Tổng ngân sách 2027: 1.725 triệu, hoạt động 1.475 triệu + thiết bị 250 triệu).',
    formula: '|Thực chi − Dự toán| / Dự toán được duyệt × 100%',
    dataSource: 'Báo cáo đối soát ngân sách quý với Kế toán',
    actionPlan: [
      'Tách riêng ngân sách hoạt động thường xuyên (1.475 triệu) và ngân sách đầu tư thiết bị (250 triệu) ngay từ đầu năm.',
      'Theo dõi chi phí thực chi từng hạng mục theo tháng và đối soát hàng quý với Kế toán.',
      'Rà soát cảnh báo sớm khi mức chi vượt 80% dự toán quý.'
    ],
    owner: 'Nguyễn Xuân Thao',
    baseline2026: 'Chưa đo được',
    unit: '%',
    target: '≤ 5%',
    targetValue: 5,
    direction: 'lower_is_better',
    sourceType: 'manual',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Đối soát định kỳ hàng quý với phòng Kế toán (10 nhân sự = 1.440 triệu/năm + 12 triệu hoạt động + 250 triệu thiết bị).'
  },

  // =========================================================================
  // II. QA / QE (TỔNG TRỌNG SỐ: 25% — QA01..QA05)
  // =========================================================================
  {
    id: 'QA01',
    category: 'QA / QE',
    departmentGroup: 'QA / QE',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 25,
    weight: 8,
    indicator: 'Tỷ lệ dự án phát triển sản phẩm mới vượt đủ 7 Cổng đúng hạn',
    definition: 'Số dự án vượt đủ 7 trên 7 Cổng đúng hạn chia cho Tổng số 6 dự án xe mới năm 2027.',
    formula: 'Số dự án vượt đủ 7/7 Cổng đúng hạn / Tổng 6 dự án xe mới 2027 × 100%',
    dataSource: 'Hồ sơ nghiệm thu 7 Cổng trên DK QMS (Phân hệ PTSP)',
    actionPlan: [
      'Áp dụng nguyên tắc không có mẫu chuẩn ký duyệt thì không cho sản xuất hàng loạt.',
      'Đưa danh sách lỗi bảo hành và lỗi xuất xưởng 2026 thành tiêu chí khóa bắt buộc từ Cổng 1.',
      'Tổ chức nghiệm thu và ký biên bản từng Cổng cùng Nghiên cứu phát triển và Cung ứng.'
    ],
    owner: 'Nguyễn Xuân Thao | Trần Thế Quảng',
    baseline2026: '0% (Chưa khóa 7 Cổng)',
    strategicPillarCode: 'SP-04',
    unit: '%',
    target: '100%',
    targetValue: 100,
    direction: 'higher_is_better',
    sourceType: 'hybrid',
    autoMetricKey: 'PTSP_7GATE_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tổng hợp tiến độ từ phân hệ Phát triển Sản phẩm (dk_ptsp_models) và hỗ trợ cập nhật chốt Cổng.'
  },
  {
    id: 'QA02',
    category: 'QA / QE',
    departmentGroup: 'QA / QE',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 25,
    weight: 4,
    indicator: 'Thời gian hoàn thiện chất lượng mẫu sản phẩm mới',
    definition: 'Tổng số ngày lịch từ ngày duyệt yêu cầu Cổng 1 đến ngày duyệt mẫu chạy thử Cổng 4.',
    formula: 'Tổng số ngày lịch từ duyệt yêu cầu Cổng 1 đến duyệt mẫu chạy thử Cổng 4',
    dataSource: 'Bảng theo dõi tiến độ dự án trên DK QMS',
    actionPlan: [
      'Làm song song khâu chốt mẫu linh kiện với khâu chuẩn bị hồ sơ thử nghiệm đăng kiểm.',
      'Lập bảng theo dõi tiến độ từng linh kiện dài hạn ngay khi mở dự án.',
      'Chốt dứt điểm thay đổi khuôn nhựa trước Cổng 4 để không kéo dài thời gian chỉnh sửa.'
    ],
    owner: 'Nguyễn Xuân Thao | Trần Thế Quảng',
    baseline2026: '75 Ngày (thực tế 2025)',
    unit: 'Ngày',
    target: '≤ 45 Ngày',
    targetValue: 45,
    direction: 'lower_is_better',
    sourceType: 'manual',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Rút ngắn thời gian hoàn thiện chất lượng mẫu mới từ 75 ngày xuống ≤ 45 ngày.'
  },
  {
    id: 'QA03',
    category: 'QA / QE',
    departmentGroup: 'QA / QE',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 25,
    weight: 5,
    indicator: 'Tỷ lệ bản ghi lỗi có đầy đủ nguyên nhân gốc trên DK QMS',
    definition: 'Số bản ghi lỗi (Đầu vào IQC, Công đoạn PQC, Xuất xưởng OQC) có điền đầy đủ nguyên nhân gốc và hướng xử lý chia cho Tổng số bản ghi lỗi.',
    formula: 'Số bản ghi lỗi đủ nguyên nhân gốc & hướng xử lý / Tổng số bản ghi lỗi × 100%',
    dataSource: 'Dữ liệu Đầu vào, Công đoạn, Xuất xưởng trên DK QMS',
    actionPlan: [
      'Cài đặt bắt buộc chọn mã lỗi, nguyên nhân gốc và hướng xử lý trước khi lưu trên phần mềm.',
      'Chuẩn hóa danh mục chọn nhanh 1 chạm cho nhân viên xuất xưởng, đầu vào và công đoạn.',
      'Rà soát đối chiếu dữ liệu hàng tuần và báo cáo phân tích lỗi liên thông hàng tháng.'
    ],
    owner: 'Trần Thế Quảng',
    baseline2026: '10,1% (89,9% OQC trống)',
    strategicPillarCode: 'SP-05',
    unit: '%',
    target: '100%',
    targetValue: 100,
    direction: 'higher_is_better',
    sourceType: 'auto',
    autoMetricKey: 'DEFECT_ROOT_CAUSE_COMPLETENESS',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động quét toàn bộ bản ghi lỗi OQC, PQC, IQC trong kỳ để kiểm tra tỷ lệ điền đủ nguyên nhân gốc & hướng xử lý.'
  },
  {
    id: 'QA04',
    category: 'QA / QE',
    departmentGroup: 'QA / QE',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 25,
    weight: 4,
    indicator: 'Tỷ lệ đóng hồ sơ khắc phục phòng ngừa đúng thời hạn',
    definition: 'Số hồ sơ khắc phục 8 bước (CAPA) hoàn thành và xác minh đạt 3 lô đúng hạn chia cho Tổng số hồ sơ mở.',
    formula: 'Số hồ sơ CAPA 8 bước đóng & xác minh 3 lô đúng hạn / Tổng hồ sơ CAPA × 100%',
    dataSource: 'Phân hệ Khắc phục phòng ngừa (CAPA) trên DK QMS',
    actionPlan: [
      'Áp dụng bắt buộc quy trình 8 bước cho mọi sự cố Cấp A, lỗi lặp từ 3 xe và lô đầu vào bị từ chối.',
      'Phân rõ đầu mối chịu trách nhiệm, hạn hoàn thành từng bước trên phần mềm DK QMS.',
      'Chỉ cho phép đóng hồ sơ sau khi kiểm tra xác minh đạt đủ 3 lô sản xuất liên tiếp.'
    ],
    owner: 'Trần Thế Quảng',
    baseline2026: 'Đang chuẩn hóa 8 bước',
    strategicPillarCode: 'SP-03',
    unit: '%',
    target: '≥ 95%',
    targetValue: 95,
    direction: 'higher_is_better',
    sourceType: 'auto',
    autoMetricKey: 'CAPA_CLOSURE_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tổng hợp tỷ lệ đóng hồ sơ CAPA đúng hạn từ phân hệ Hồ sơ khắc phục CAPA (dk_capas).'
  },
  {
    id: 'QA05',
    category: 'QA / QE',
    departmentGroup: 'QA / QE',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 25,
    weight: 4,
    indicator: 'Tỷ lệ giảm chi phí vật tư sửa chữa lỗi chất lượng',
    definition: 'Tỷ lệ giảm chi phí vật tư sửa chữa lỗi chất lượng so với nền năm 2026 là 58 triệu đồng trên DK QMS.',
    formula: '(58 triệu − Chi phí vật tư sửa lỗi năm 2027) / 58 triệu × 100%',
    dataSource: 'Phân hệ Chi phí chất lượng (COPQ) DK QMS đối soát Kế toán',
    actionPlan: [
      'Phối hợp Kế toán bổ sung đủ đơn giá nhân công, phụ cấp, điện nước để theo dõi đủ chi phí lỗi.',
      'Tập trung triệt tiêu 3 nhóm lỗi tốn chi phí sửa nhiều nhất gồm khung càng, hệ thống điện và khóa yên.',
      'Truy thu đầy đủ chi phí vật tư và nhân công sửa chữa đối với lỗi xuất phát từ nhà cung cấp.'
    ],
    owner: 'Nguyễn Xuân Thao | Trần Thế Quảng',
    baseline2026: '58 triệu vật tư trên QMS',
    unit: '%',
    target: '≥ 40%',
    targetValue: 40,
    direction: 'higher_is_better',
    sourceType: 'hybrid',
    autoMetricKey: 'COPQ_MATERIAL_REDUCTION_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động so sánh chi phí COPQ kỳ hiện tại với định mức nền 58 triệu đồng năm 2026 (quy đổi theo kỳ Tháng/Quý/Năm).'
  },

  // =========================================================================
  // III. QC — ĐẦU VÀO / CÔNG ĐOẠN / XUẤT XƯỞNG (TỔNG TRỌNG SỐ: 40% — QC01..QC06)
  // =========================================================================
  {
    id: 'QC01',
    category: 'QC — Đầu vào',
    departmentGroup: 'QC',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 40,
    weight: 6,
    indicator: 'Độ phủ kiểm tra lô linh kiện đầu vào trên DK QMS',
    definition: 'Số lô nhập kho có biên bản kiểm tra đầu vào IQC trên DK QMS chia cho Tổng số lô nhập kho vật tư sản xuất.',
    formula: 'Số lô nhập kho có biên bản IQC trên DK QMS / Tổng số lô nhập kho × 100%',
    dataSource: 'Đối chiếu Phiếu nhập kho với phân hệ Kiểm tra đầu vào IQC trên DK QMS',
    actionPlan: [
      'Đối chiếu trực tiếp danh sách phiếu nhập kho với bản ghi kiểm tra trên DK QMS hàng tuần.',
      'Nhập đầy đủ dữ liệu kiểm tra đầu vào trọn vẹn 12 tháng, chấm dứt bỏ trống giai đoạn đầu năm.',
      'Phân công nhân sự hỗ trợ chéo trong giai đoạn hàng về dồn dập Quý II và Quý III.'
    ],
    owner: 'Hà Khắc Việt',
    baseline2026: '42,2% (296/702 lô)',
    unit: '%',
    target: '≥ 90%',
    targetValue: 90,
    direction: 'higher_is_better',
    sourceType: 'hybrid',
    autoMetricKey: 'IQC_COVERAGE_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động đếm số lô IQC có mã phiếu/biên bản trong kỳ; hỗ trợ nhập số tổng lô nhập kho đối soát để chốt % độ phủ.'
  },
  {
    id: 'QC02',
    category: 'QC — Đầu vào',
    departmentGroup: 'QC',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 40,
    weight: 7,
    indicator: 'Tỷ lệ lô linh kiện đầu vào đạt chuẩn ngay lần 1',
    definition: 'Số lô linh kiện vật tư đầu vào đạt chuẩn ngay lần kiểm đầu tiên chia cho Tổng số lô kiểm tra đầu vào.',
    formula: 'Số lô IQC đạt chuẩn ngay lần 1 / Tổng số lô kiểm tra đầu vào × 100%',
    dataSource: 'Phân hệ Kiểm tra đầu vào (IQC) trên DK QMS',
    actionPlan: [
      'Yêu cầu 100% lô trọng yếu gửi ảnh và Biên bản xác nhận linh kiện trước khi xuất hàng.',
      'Sử dụng 10 bộ dưỡng kiểm nhanh và lưu đủ 70 mẫu linh kiện chuẩn cho 7 dòng xe chủ lực.',
      'Ký Cam kết chất lượng và xếp hạng nhà cung cấp hàng quý gắn tỷ trọng đặt hàng.'
    ],
    owner: 'Hà Khắc Việt',
    baseline2026: '96,62% (T6–T11)',
    strategicPillarCode: 'SP-02',
    unit: '%',
    target: '≥ 98%',
    targetValue: 98,
    direction: 'higher_is_better',
    sourceType: 'auto',
    autoMetricKey: 'IQC_PASS_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tính tỷ lệ lô đạt từ phân hệ Kiểm tra đầu vào IQC (dk_iqc_records).'
  },
  {
    id: 'QC03',
    category: 'QC — Đầu vào',
    departmentGroup: 'QC',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 40,
    weight: 5,
    indicator: 'Giá trị linh kiện lỗi nhà cung cấp phát sinh trong năm',
    definition: 'Tổng giá trị linh kiện lỗi nhà cung cấp nhập kho lỗi trong 12 tháng, giảm ít nhất 40% so với 788,84 triệu đồng năm 2026.',
    formula: 'Tổng giá trị linh kiện lỗi NCC phát sinh nhập kho lỗi (Triệu đồng)',
    dataSource: 'Sổ kho lỗi nhà cung cấp đối soát Kế toán & Phân hệ COPQ / NCC',
    actionPlan: [
      'Kiểm soát chặt các nhà cung cấp có tỷ lệ lỗi cao và mở thêm nhà cung cấp dự phòng.',
      'Thực hiện đánh giá hiện trường 12 lượt tại nhà cung cấp trọng điểm để khóa đồ gá và khuôn.',
      'Áp dụng chế tài trả hàng, trừ công nợ và đình chỉ đặt hàng với lô tái lỗi.'
    ],
    owner: 'Nguyễn Xuân Thao | Hà Khắc Việt',
    baseline2026: '788,84 Triệu đồng',
    strategicPillarCode: 'SP-02',
    unit: 'Triệu đồng',
    target: '≤ 470 Triệu đồng',
    targetValue: 470,
    direction: 'lower_is_better',
    sourceType: 'hybrid',
    autoMetricKey: 'SUPPLIER_DEFECT_VALUE_MILLION',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tổng hợp chi phí lỗi gốc NCC từ phân hệ COPQ (quy đổi Triệu đồng) và cho phép đối soát nhập theo Sổ kho lỗi Kế toán.'
  },
  {
    id: 'QC04',
    category: 'QC — Đầu vào',
    departmentGroup: 'QC',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 40,
    weight: 4,
    indicator: 'Tỷ lệ lỗi xước khung sản xuất trong nước',
    definition: 'Tổng số khung sản xuất trong nước bị lỗi xước sơn chia cho Tổng số khung sản xuất trong nước nhập kho.',
    formula: 'Tổng số khung nội địa lỗi xước sơn / Tổng số khung nội địa nhập kho × 100%',
    dataSource: 'Biên bản kiểm tra đầu vào khung trên DK QMS',
    actionPlan: [
      'Quy định bắt buộc bọc bảo vệ 100% khung theo đúng mẫu bọc chuẩn trước khi vận chuyển.',
      'Kiểm tra đột xuất quy cách đóng gói, xếp dỡ tại nhà cung cấp và tại khâu nhận hàng.',
      'Trả lại ngay các lô khung bọc sai quy cách hoặc trầy xước vượt ngưỡng cho phép.'
    ],
    owner: 'Hà Khắc Việt | Hoàng Văn Phấn',
    baseline2026: 'Phát sinh lớn (Nhóm khung 66,2% kho lỗi)',
    strategicPillarCode: 'SP-02',
    unit: '%',
    target: '< 3%',
    targetValue: 3,
    direction: 'lower_is_better',
    sourceType: 'hybrid',
    autoMetricKey: 'DOMESTIC_FRAME_SCRATCH_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động lọc các biên bản IQC liên quan khung xe trong kỳ để tính tỷ lệ lỗi xước sơn khung.'
  },
  {
    id: 'QC05',
    category: 'QC — Công đoạn',
    departmentGroup: 'QC',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 40,
    weight: 6,
    indicator: 'Tỷ lệ lệnh sản xuất có nhật ký kiểm tra công đoạn đầy đủ',
    definition: 'Số lệnh sản xuất có lưu đầy đủ nhật ký kiểm tra công đoạn (mã lệnh, dòng xe, người kiểm, số lượt, Đạt/Không đạt, kiểm 1,5h đầu & quy tắc 3 lỗi lặp dừng trạm) chia cho Tổng lệnh sản xuất.',
    formula: 'Số LSX có nhật ký kiểm tra công đoạn PQC đầy đủ / Tổng số LSX × 100%',
    dataSource: 'Phân hệ Nhật ký Kiểm tra công đoạn (PQC) trên DK QMS',
    actionPlan: [
      'Thiết lập biểu mẫu nhật ký kiểm tra công đoạn bắt buộc trên DK QMS cho từng lệnh sản xuất.',
      'Ghi nhận đủ mã lệnh, dòng xe, người kiểm tra, số lượt kiểm và kết quả đạt hoặc không đạt ở mọi lệnh.',
      'Thực hiện đủ quy trình kiểm tra 1,5 giờ đầu lệnh sản xuất và quy tắc 3 lỗi lặp dừng trạm.'
    ],
    owner: 'Hoàng Văn Phấn',
    baseline2026: 'Chưa đo được (chỉ ghi 26 sự cố)',
    strategicPillarCode: 'SP-05',
    unit: '%',
    target: '100%',
    targetValue: 100,
    direction: 'higher_is_better',
    sourceType: 'auto',
    autoMetricKey: 'PQC_LSX_LOG_COVERAGE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động đối chiếu mã lệnh sản xuất (LSX) giữa Nhật ký PQC và sản lượng lắp ráp/xuất xưởng OQC trong kỳ.'
  },
  {
    id: 'QC06',
    category: 'QC — Xuất xưởng',
    departmentGroup: 'QC',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 40,
    weight: 12,
    indicator: 'Tỷ lệ xe thành phẩm đạt kiểm tra xuất xưởng ngay lần 1',
    definition: 'Số xe đạt chuẩn kiểm tra xuất xưởng ngay lần đầu chia cho Tổng số xe kiểm tra xuất xưởng (Kế hoạch 2027: 33.349 xe).',
    formula: 'Số xe đạt chuẩn OQC ngay lần 1 / Tổng số xe kiểm tra xuất xưởng × 100%',
    dataSource: 'Phân hệ Kiểm tra xuất xưởng (OQC) trên DK QMS',
    actionPlan: [
      'Triển khai chiến dịch kéo 3 dòng xe thấp nhất gồm EZ3, Roma SX phiên bản 2 và V2S lên chuẩn.',
      'Áp dụng bảng tự kiểm bắt buộc tại trạm đối với khóa yên, tay ga, phanh và dây điện trước cuối chuyền.',
      'Cảnh báo tức thời 5 lỗi nhiều nhất theo ca về dây chuyền và trang bị thiết bị mô phỏng chạy thử.'
    ],
    owner: 'Liễu Tùng Lâm | Lành Xuân Hải',
    baseline2026: '83,86% (37.326 xe / 6.025 xe lỗi)',
    strategicPillarCode: 'SP-01',
    unit: '%',
    target: '≥ 95%',
    targetValue: 95,
    direction: 'higher_is_better',
    sourceType: 'auto',
    autoMetricKey: 'OQC_FPY_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tính tỷ lệ First Pass Yield (FPY) từ phân hệ Kiểm tra xuất xưởng OQC (dk_oqc_records).'
  },

  // =========================================================================
  // IV. ĐĂNG KIỂM (TỔNG TRỌNG SỐ: 15% — DK01..DK05)
  // =========================================================================
  {
    id: 'DK01',
    category: 'Đăng kiểm',
    departmentGroup: 'Đăng kiểm',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 15,
    weight: 5,
    indicator: 'Tỷ lệ cấp và trả phiếu đăng kiểm khớp kế hoạch sản xuất, bán hàng',
    definition: 'Số phiếu đăng kiểm cấp đủ theo lắp ráp 33.349 xe và xuất trả theo đơn hàng bán 35.000 xe chia cho Tổng nhu cầu.',
    formula: 'Số phiếu cấp đủ lắp ráp & xuất trả đơn hàng / Tổng nhu cầu × 100%',
    dataSource: 'Sổ quản lý phôi phiếu đối soát Kho và Kế hoạch',
    actionPlan: [
      'Bám sát kế hoạch lắp ráp 33.349 xe và bán hàng 35.000 xe theo tuần để chủ động tồn phôi phiếu.',
      'Đối chiếu chéo 100% số khung, số máy quét mã vạch xuất xưởng với phiếu đăng kiểm trước bàn giao.',
      'Dự phòng sớm lượng phôi phiếu cho 2 tháng cao điểm Tháng 6 và Tháng 7.'
    ],
    owner: 'Đoàn Minh Cương | Mông Văn Tiến',
    baseline2026: '100% (24.394 phiếu năm 2025)',
    unit: '%',
    target: '100%',
    targetValue: 100,
    direction: 'higher_is_better',
    sourceType: 'auto',
    autoMetricKey: 'HOMOLOGATION_ISSUANCE_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tính từ phân hệ Đăng kiểm (dk_homologation_batches): tỷ lệ cấp và trả phiếu khớp kế hoạch lắp ráp & bán hàng.'
  },
  {
    id: 'DK02',
    category: 'Đăng kiểm',
    departmentGroup: 'Đăng kiểm',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 15,
    weight: 2,
    indicator: 'Thời gian xử lý trả phiếu đăng kiểm theo đơn hàng 26 xe',
    definition: 'Thời gian trung bình từ khi nhận lệnh xuất đơn hàng 26 xe đến khi bàn giao đủ phiếu đăng kiểm.',
    formula: 'Thời gian từ nhận lệnh xuất đơn 26 xe đến khi bàn giao đủ phiếu (Phút)',
    dataSource: 'Nhật ký bàn giao phiếu đăng kiểm',
    actionPlan: [
      'Chuẩn hóa quy trình tiếp nhận đơn hàng và phân loại phiếu theo dòng xe ngay sau khi xuất xưởng.',
      'Ứng dụng quét mã vạch đối chiếu số khung tự động để giảm thao tác dò tay.',
      'Sắp xếp hồ sơ phiếu theo lô chuẩn giúp rút phiếu bàn giao ngay khi có lệnh xuất kho.'
    ],
    owner: 'Đoàn Minh Cương | Mông Văn Tiến',
    baseline2026: 'Đang chuẩn hóa đo thời gian',
    unit: 'Phút',
    target: '≤ 30 Phút',
    targetValue: 30,
    direction: 'lower_is_better',
    sourceType: 'auto',
    autoMetricKey: 'HOMOLOGATION_ORDER26_MINUTES',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tính thời gian trung bình bàn giao phiếu đăng kiểm mỗi đơn hàng 26 xe từ phân hệ Đăng kiểm.'
  },
  {
    id: 'DK03',
    category: 'Đăng kiểm',
    departmentGroup: 'Đăng kiểm',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 15,
    weight: 2,
    indicator: 'Thời gian xin phôi phiếu so với kế hoạch lắp ráp',
    definition: 'Số ngày làm việc từ khi gửi hồ sơ xin phôi phiếu đến khi nhận phôi phiếu về nhà máy.',
    formula: 'Số ngày làm việc từ gửi hồ sơ xin phôi phiếu đến khi nhận phôi phiếu về nhà máy',
    dataSource: 'Sổ theo dõi xin phôi phiếu Cục Đăng kiểm',
    actionPlan: [
      'Lập hồ sơ đề nghị cấp phôi phiếu trước khi lệnh sản xuất triển khai từ 5 đến 7 ngày.',
      'Chuẩn hóa bộ hồ sơ xin phiếu không sai sót thông tin kỹ thuật để tránh bị trả lại.',
      'Theo dõi sát trạng thái duyệt phiếu trên hệ thống Cục Đăng kiểm hằng ngày.'
    ],
    owner: 'Đoàn Minh Cương | Mông Văn Tiến',
    baseline2026: '2,1 Ngày (26.912 phiếu 2025)',
    unit: 'Ngày',
    target: '≤ 3 Ngày',
    targetValue: 3,
    direction: 'lower_is_better',
    sourceType: 'auto',
    autoMetricKey: 'HOMOLOGATION_BLANK_LEADTIME_DAYS',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tính số ngày bình quân xin phôi phiếu Cục Đăng kiểm từ phân hệ Đăng kiểm.'
  },
  {
    id: 'DK04',
    category: 'Đăng kiểm',
    departmentGroup: 'Đăng kiểm',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 15,
    weight: 3,
    indicator: 'Tỷ lệ hoàn thành đăng kiểm mới toàn xe đúng kế hoạch',
    definition: 'Số dòng xe mới có Giấy chứng nhận chất lượng kiểu loại đúng tiến độ chia cho 6 dự án năm 2027 và niêm phong đủ 70 mẫu linh kiện lưu.',
    formula: 'Số dòng xe mới có GCN chất lượng đúng tiến độ / 6 dự án (kèm 70 mẫu lưu) × 100%',
    dataSource: 'Hồ sơ Giấy chứng nhận và Danh mục khu lưu mẫu đăng kiểm',
    actionPlan: [
      'Phối hợp Nghiên cứu phát triển chốt danh mục linh kiện đăng kiểm ngay từ Cổng 1 và Cổng 2.',
      'Niêm phong lưu đủ 70 mẫu linh kiện đăng kiểm chuẩn cho 7 dòng xe chủ lực để sẵn sàng hậu kiểm.',
      'Duy trì 0 lỗi hậu kiểm của Cục Đăng kiểm và kiểm soát chặt định mức chi phí thử nghiệm.'
    ],
    owner: 'Đoàn Minh Cương | Mông Văn Tiến',
    baseline2026: '10/7 dòng (2025)',
    strategicPillarCode: 'SP-04',
    unit: '%',
    target: '100%',
    targetValue: 100,
    direction: 'higher_is_better',
    sourceType: 'auto',
    autoMetricKey: 'HOMOLOGATION_NEW_MODEL_ON_TIME',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tính tỷ lệ hoàn thành GCN đăng kiểm mới toàn xe đúng tiến độ và tổng mẫu lưu từ phân hệ Đăng kiểm.'
  },
  {
    id: 'DK05',
    category: 'Đăng kiểm',
    departmentGroup: 'Đăng kiểm',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 15,
    weight: 3,
    indicator: 'Thời gian thử nghiệm đăng kiểm toàn xe',
    definition: 'Tổng số ngày thực tế từ khi gửi mẫu đi thử nghiệm đến khi có kết quả chứng nhận toàn xe.',
    formula: 'Tổng số ngày từ gửi mẫu thử nghiệm đến khi có kết quả chứng nhận toàn xe',
    dataSource: 'Sổ theo dõi từng hồ sơ thử nghiệm đăng kiểm',
    actionPlan: [
      'Chuẩn bị đầy đủ bản vẽ, hồ sơ kỹ thuật và mẫu xe đạt chuẩn nội bộ trước khi đưa đi thử nghiệm.',
      'Thực hiện kiểm tra trước toàn bộ thông số phanh, đèn, tốc độ và kích thước tại nhà máy để tránh thử lại.',
      'Theo sát lịch thử nghiệm từng hạng mục tại trung tâm thử nghiệm để rút ngắn thời gian chờ.'
    ],
    owner: 'Đoàn Minh Cương | Mông Văn Tiến',
    baseline2026: '27 Ngày (2025)',
    unit: 'Ngày',
    target: '≤ 25 Ngày',
    targetValue: 25,
    direction: 'lower_is_better',
    sourceType: 'auto',
    autoMetricKey: 'HOMOLOGATION_TEST_DURATION_DAYS',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tính thời gian trung bình thử nghiệm đăng kiểm toàn xe từ phân hệ Đăng kiểm (mục tiêu ≤ 25 ngày).'
  },

  // =========================================================================
  // V. KỸ THUẬT THẨM ĐỊNH (TỔNG TRỌNG SỐ: 10% — KT01..KT04)
  // =========================================================================
  {
    id: 'KT01',
    category: 'Kỹ thuật thẩm định',
    departmentGroup: 'Kỹ thuật thẩm định',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 10,
    weight: 4,
    indicator: 'Tỷ lệ phản ánh đại lý được xử lý dứt điểm đúng hạn 48 giờ',
    definition: 'Số vụ phản ánh đại lý xử lý dứt điểm trong vòng 48 giờ (hoặc đúng hạn cam kết) chia cho Tổng số vụ phản ánh tiếp nhận.',
    formula: 'Số vụ phản ánh đại lý xử lý dứt điểm ≤ 48 giờ / Tổng số vụ phản ánh × 100%',
    dataSource: 'Phân hệ Phản ánh khách hàng trên DK QMS',
    actionPlan: [
      'Tiếp nhận và phân loại mức độ mọi phản ánh của hơn 700 đại lý trong vòng 4 giờ.',
      'Phản hồi phương án xử lý trong 24 giờ đối với sự cố Cấp A và theo dõi tiến độ từng ngày trên DK QMS.',
      'Phối hợp chặt Kho và Bảo hành rút ngắn thời gian xuất gửi linh kiện thay thế.'
    ],
    owner: 'Nguyễn Văn Diệm',
    baseline2026: '47,83% (69 vụ đã đóng nhưng chậm hạn)',
    strategicPillarCode: 'SP-03',
    unit: '%',
    target: '≥ 95%',
    targetValue: 95,
    direction: 'higher_is_better',
    sourceType: 'auto',
    autoMetricKey: 'MARKET_DEFECT_48H_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tính tỷ lệ xử lý đúng hạn 48 giờ từ phân hệ Phản ánh Thị trường (dk_defects).'
  },
  {
    id: 'KT02',
    category: 'Kỹ thuật thẩm định',
    departmentGroup: 'Kỹ thuật thẩm định',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 10,
    weight: 2,
    indicator: 'Tỷ lệ lỗi thị trường trên tổng số xe xuất xưởng',
    definition: 'Tổng số vụ lỗi chất lượng phát sinh ngoài thị trường chia cho Tổng số xe xuất xưởng cùng kỳ.',
    formula: 'Tổng số vụ lỗi chất lượng thị trường / Tổng số xe xuất xưởng OQC × 100%',
    dataSource: 'DK QMS kết hợp Báo cáo linh kiện bảo hành quý',
    actionPlan: [
      'Thực hiện chạy thử đường trường 100% các dự án dòng xe mới trước khi nghiệm thu Cổng 4.',
      'Tổng hợp dữ liệu linh kiện bảo hành quay đầu hàng quý để so sánh chất lượng giữa các nhà cung cấp.',
      'Chuyển ngay danh sách lỗi thị trường về QA và sản xuất để khóa triệt để lỗi lặp.'
    ],
    owner: 'Nguyễn Văn Diệm',
    baseline2026: '0,18% (69 vụ / 37.326 xe)',
    unit: '%',
    target: '≤ 0,3%',
    targetValue: 0.3,
    direction: 'lower_is_better',
    sourceType: 'auto',
    autoMetricKey: 'MARKET_DEFECT_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động đối chiếu số vụ lỗi thị trường (dk_defects) trên tổng sản lượng xe xuất xưởng OQC trong kỳ.'
  },
  {
    id: 'KT03',
    category: 'Kỹ thuật thẩm định',
    departmentGroup: 'Kỹ thuật thẩm định',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 10,
    weight: 2,
    indicator: 'Tỷ lệ thiết bị đo kiểm được hiệu chuẩn và bảo trì đúng hạn',
    definition: 'Số thiết bị đo kiểm còn hạn hiệu chuẩn và hoàn thành bảo trì theo lịch chia cho Tổng danh mục thiết bị.',
    formula: 'Số thiết bị đo kiểm còn hạn hiệu chuẩn & bảo trì đúng lịch / Tổng danh mục thiết bị × 100%',
    dataSource: 'Danh mục thiết bị đo kiểm trên DK QMS',
    actionPlan: [
      'Lập danh mục 100% thiết bị đo kiểm và cài cảnh báo tự động trước hạn hiệu chuẩn 30 ngày.',
      'Ban hành và thực hiện lịch bảo trì phòng ngừa định kỳ thay cho sửa chữa hỏng mới làm.',
      'Nghiệm thu và lập hướng dẫn vận hành chuẩn cho 4 thiết bị đo kiểm đầu tư mới năm 2027.'
    ],
    owner: 'Đoàn Anh Hùng',
    baseline2026: '75% (3/12 thiết bị quá hạn)',
    unit: '%',
    target: '100%',
    targetValue: 100,
    direction: 'higher_is_better',
    sourceType: 'auto',
    autoMetricKey: 'EQUIPMENT_CALIBRATION_RATE',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động kiểm tra trạng thái & hạn hiệu chuẩn từ phân hệ Thiết bị đo kiểm (dk_equipments).'
  },
  {
    id: 'KT04',
    category: 'Kỹ thuật thẩm định',
    departmentGroup: 'Kỹ thuật thẩm định',
    type: 'Mục tiêu hoạt động chuyên môn',
    groupWeight: 10,
    weight: 2,
    indicator: 'Số bộ dưỡng kiểm nhanh hoàn thiện đưa vào sử dụng',
    definition: 'Tổng số bộ dưỡng kiểm nhanh hoàn thành chế tạo, dán tem hiệu chuẩn và đưa vào sử dụng thực tế trong năm 2027.',
    formula: 'Tổng số bộ dưỡng kiểm nhanh hoàn thành gia công, hiệu chuẩn và bàn giao (Bộ)',
    dataSource: 'Biên bản nghiệm thu bàn giao dưỡng kiểm & Phân hệ Thiết bị (Gia công đồ gá)',
    actionPlan: [
      'Thiết kế bộ dưỡng kiểm nhanh cho khung, càng, ghi đông, chân chống và chắn bùn của 7 dòng chủ lực.',
      'Gia công, hiệu chuẩn, dán tem và bàn giao đủ 10 bộ dưỡng cho đầu vào trong Quý I và Quý II.',
      'Hướng dẫn thao tác đo nhanh cho toàn bộ nhân viên kiểm tra đầu vào và công đoạn.'
    ],
    owner: 'Đoàn Anh Hùng',
    baseline2026: '0 Bộ (Mục tiêu mới 2027)',
    unit: 'Bộ',
    target: '10 Bộ',
    targetValue: 10,
    direction: 'higher_is_better',
    sourceType: 'hybrid',
    autoMetricKey: 'JIG_FABRICATION_COUNT',
    actual: '',
    status: 'Chờ dữ liệu',
    details: 'Tự động tổng hợp số bộ dưỡng kiểm đã hoàn thành từ danh mục Gia công đồ gá / dưỡng kiểm (dk_fabrication_jobs).'
  }
];

// ============================================================================
// HỒ SƠ CHỈ TIÊU KPI NGHIỆP VỤ CÁ NHÂN 10 NHÂN SỰ PHÒNG QLCL NĂM 2027
// ĐỊNH BIÊN ỔN ĐỊNH: 10 NHÂN SỰ CHO 04 BỘ PHẬN — KHÔNG TUYỂN MỚI
// GẮN TRỰC TIẾP MÃ CHỈ SỐ QT01 – KT04 & BẢN GIAO NHIỆM VỤ (/bm)
// ============================================================================
export const STAFF_BM_KPI_PROFILES: StaffBmKpiProfile[] = [
  {
    staffName: 'Nguyễn Xuân Thao',
    aliases: ['nguyễn xuân thao', 'nguyen xuan thao', 'thao'],
    department: 'Quản trị chung',
    roleTitle: 'Trưởng Phòng Quản Lý Chất Lượng',
    bmDocCode: 'BG-NV-01',
    mtcvCode: 'QT01, QT02, QA01, QA02, QA05, QC03',
    kpiCodes2027: ['QT01', 'QT02', 'QA01', 'QA02', 'QA05', 'QC03'],
    summary: 'Chịu trách nhiệm toàn diện 22 chỉ số Phòng QLCL (100%), điều hành 10 nhân sự thuộc 4 bộ phận; trực tiếp chủ trì 6S, ngân sách 1.725 triệu, quy trình 7 Cổng PTSP, giảm chi phí vật tư lỗi ≥ 40% và khóa lỗi NCC ≤ 470 triệu.',
    metrics: [
      {
        id: 'BM-TP-01',
        name: 'Điểm tổng thể 22 chỉ số KPI Phòng QLCL năm 2027 & Quản trị chung (QT01, QT02)',
        bmReference: 'Kế hoạch 2027 [QT01, QT02 | BG-NV-01]',
        kpiCode: 'QT01–QT02',
        weight: 20,
        unit: '%',
        target: '≥ 90%',
        targetValue: 90,
        direction: 'higher_is_better',
        autoMetricKey: 'DEPT_OVERALL_KPI'
      },
      {
        id: 'BM-TP-02',
        name: 'Dự án PTSP mới vượt đủ 7 Cổng đúng hạn & Hoàn thiện mẫu ≤ 45 ngày (QA01, QA02)',
        bmReference: 'Kế hoạch 2027 [QA01, QA02 | Trụ SP-04]',
        kpiCode: 'QA01–QA02',
        weight: 15,
        unit: '%',
        target: '100%',
        targetValue: 100,
        direction: 'higher_is_better',
        autoMetricKey: 'PTSP_7GATE_RATE'
      },
      {
        id: 'BM-TP-03',
        name: 'Kiểm soát giá trị lỗi NCC ≤ 470 triệu & Giảm chi phí vật tư sửa lỗi ≥ 40% (QC03, QA05)',
        bmReference: 'Kế hoạch 2027 [QC03, QA05 | Trụ SP-02]',
        kpiCode: 'QC03–QA05',
        weight: 15,
        unit: '%',
        target: '≥ 90%',
        targetValue: 90,
        direction: 'higher_is_better',
        autoMetricKey: 'SQC_SUPPLIER_EVAL_RATE'
      }
    ]
  },
  {
    staffName: 'Trần Thế Quảng',
    aliases: ['trần thế quảng', 'trần thế quang', 'tran the quang', 'quảng'],
    department: 'QA / QE',
    roleTitle: 'Chuyên Viên Đảm Bảo Chất Lượng (QA/QE)',
    bmDocCode: 'BG-NV-02',
    mtcvCode: 'QA01, QA02, QA03, QA04, QA05',
    kpiCodes2027: ['QA01', 'QA02', 'QA03', 'QA04', 'QA05'],
    summary: 'Phụ trách chuyên môn QA/QE: Khóa 100% bản ghi lỗi đủ nguyên nhân gốc trên DK QMS (QA03), đôn đốc đóng hồ sơ CAPA 8 bước đúng hạn ≥ 95% (QA04), phối hợp vận hành 7 Cổng PTSP (QA01, QA02) và theo dõi giảm chi phí vật tư lỗi ≥ 40% (QA05).',
    metrics: [
      {
        id: 'BM-QA-Q01',
        name: 'Tỷ lệ bản ghi lỗi có đầy đủ nguyên nhân gốc & hướng xử lý trên DK QMS (QA03)',
        bmReference: 'Kế hoạch 2027 [QA03 | Khóa dữ liệu #3]',
        kpiCode: 'QA03',
        weight: 20,
        unit: '%',
        target: '100%',
        targetValue: 100,
        direction: 'higher_is_better',
        autoMetricKey: 'DEFECT_ROOT_CAUSE_COMPLETENESS'
      },
      {
        id: 'BM-QA-Q02',
        name: 'Tỷ lệ đóng hồ sơ khắc phục phòng ngừa 8 bước (CAPA) đúng thời hạn (QA04)',
        bmReference: 'Kế hoạch 2027 [QA04 | Trụ SP-03]',
        kpiCode: 'QA04',
        weight: 15,
        unit: '%',
        target: '≥ 95%',
        targetValue: 95,
        direction: 'higher_is_better',
        autoMetricKey: 'CAPA_CLOSURE_RATE'
      },
      {
        id: 'BM-QA-Q03',
        name: 'Phối hợp dự án 7 Cổng PTSP, mẫu mới & giảm chi phí vật tư lỗi ≥ 40% (QA01, QA02, QA05)',
        bmReference: 'Kế hoạch 2027 [QA01, QA02, QA05 | BG-NV-02]',
        kpiCode: 'QA01–QA05',
        weight: 15,
        unit: '%',
        target: '≥ 95%',
        targetValue: 95,
        direction: 'higher_is_better',
        autoMetricKey: 'PTSP_7GATE_RATE'
      }
    ]
  },
  {
    staffName: 'Hà Khắc Việt',
    aliases: ['hà khắc việt', 'ha khac viet', 'việt'],
    department: 'QC',
    roleTitle: 'Tổ Trưởng Kiểm Soát Chất Lượng (Tổ Trưởng QC — Đầu vào IQC)',
    bmDocCode: 'BG-NV-05',
    mtcvCode: 'QC01, QC02, QC03, QC04',
    kpiCodes2027: ['QC01', 'QC02', 'QC03', 'QC04'],
    summary: 'Phụ trách Tổ QC & Kiểm soát đầu vào IQC: Đảm bảo độ phủ nhập IQC 12/12 tháng đạt ≥ 90% (QC01), tỷ lệ lô đạt chuẩn ngay lần 1 ≥ 98% (QC02), khóa giá trị kho lỗi NCC ≤ 470 triệu (QC03) và kéo tỷ lệ xước khung nội địa < 3% (QC04).',
    metrics: [
      {
        id: 'BM-QC-V01',
        name: 'Tỷ lệ lô linh kiện đầu vào đạt chuẩn ngay lần 1 (QC02)',
        bmReference: 'Kế hoạch 2027 [QC02 | Trụ SP-02]',
        kpiCode: 'QC02',
        weight: 20,
        unit: '%',
        target: '≥ 98%',
        targetValue: 98,
        direction: 'higher_is_better',
        autoMetricKey: 'IQC_PASS_RATE'
      },
      {
        id: 'BM-QC-V02',
        name: 'Độ phủ kiểm tra lô linh kiện đầu vào 12/12 tháng trên DK QMS (QC01)',
        bmReference: 'Kế hoạch 2027 [QC01 | Khóa dữ liệu #2]',
        kpiCode: 'QC01',
        weight: 15,
        unit: '%',
        target: '≥ 90%',
        targetValue: 90,
        direction: 'higher_is_better',
        autoMetricKey: 'IQC_COVERAGE_RATE'
      },
      {
        id: 'BM-QC-V03',
        name: 'Kiểm soát lỗi xước khung sản xuất trong nước < 3% & Giá trị lỗi NCC ≤ 470tr (QC03, QC04)',
        bmReference: 'Kế hoạch 2027 [QC03, QC04 | BG-NV-05]',
        kpiCode: 'QC03–QC04',
        weight: 15,
        unit: '%',
        target: '< 3%',
        targetValue: 3,
        direction: 'lower_is_better',
        autoMetricKey: 'DOMESTIC_FRAME_SCRATCH_RATE'
      }
    ]
  },
  {
    staffName: 'Hoàng Văn Phấn',
    aliases: ['hoàng văn phấn', 'hoàng văn phan', 'hoang van phan', 'phấn', 'phan'],
    department: 'QC',
    roleTitle: 'Nhân Viên Kiểm Soát Chất Lượng Công Đoạn (PQC & Hỗ trợ IQC)',
    bmDocCode: 'BG-NV-04',
    mtcvCode: 'QC05, QC04',
    kpiCodes2027: ['QC05', 'QC04'],
    summary: 'Phụ trách Kiểm soát công đoạn PQC: Duy trì 100% lệnh sản xuất có nhật ký kiểm tra công đoạn đầy đủ trên DK QMS (QC05), thực hiện nghiêm quy trình 1,5 giờ đầu lệnh & quy tắc 3 lỗi lặp dừng trạm, phối hợp kiểm soát xước khung nội địa (QC04).',
    metrics: [
      {
        id: 'BM-QC-P01',
        name: 'Tỷ lệ lệnh sản xuất có nhật ký kiểm tra công đoạn PQC đầy đủ — 1,5h đầu & 3 lỗi dừng trạm (QC05)',
        bmReference: 'Kế hoạch 2027 [QC05 | Khóa dữ liệu #1 | Trụ SP-05]',
        kpiCode: 'QC05',
        weight: 25,
        unit: '%',
        target: '100%',
        targetValue: 100,
        direction: 'higher_is_better',
        autoMetricKey: 'PQC_LSX_LOG_COVERAGE'
      },
      {
        id: 'BM-QC-P02',
        name: 'Chất lượng kiểm soát công đoạn & cải tiến lỗi lặp trên chuyền lắp ráp (PQC)',
        bmReference: 'Kế hoạch 2027 [QC05 | BG-NV-04]',
        kpiCode: 'QC05',
        weight: 15,
        unit: '%',
        target: '≥ 95%',
        targetValue: 95,
        direction: 'higher_is_better',
        autoMetricKey: 'PQC_PASS_RATE'
      },
      {
        id: 'BM-QC-P03',
        name: 'Phối hợp kiểm soát xước khung sản xuất trong nước & kiểm tra đầu vào (QC04)',
        bmReference: 'Kế hoạch 2027 [QC04 | BG-NV-04]',
        kpiCode: 'QC04',
        weight: 10,
        unit: '%',
        target: '< 3%',
        targetValue: 3,
        direction: 'lower_is_better',
        autoMetricKey: 'DOMESTIC_FRAME_SCRATCH_RATE'
      }
    ]
  },
  {
    staffName: 'Liễu Tùng Lâm',
    aliases: ['liễu tùng lâm', 'lieu tung lam', 'lâm', 'tùng'],
    department: 'QC',
    roleTitle: 'Trưởng Nhóm Kiểm Tra Xuất Xưởng (Trưởng Nhóm OQC)',
    bmDocCode: 'BG-NV-07',
    mtcvCode: 'QC06, QA03',
    kpiCodes2027: ['QC06'],
    summary: 'Trưởng nhóm Nghiệm thu xuất xưởng OQC: Chịu trách nhiệm kéo tỷ lệ xe thành phẩm đạt xuất xưởng ngay lần 1 lên ≥ 95% trên nền 33.349 xe (QC06), tập trung 3 dòng EZ3, Roma SX v2, V2S và cảnh báo 5 lỗi nhiều nhất theo ca.',
    metrics: [
      {
        id: 'BM-OQC-L01',
        name: 'Tỷ lệ xe thành phẩm đạt kiểm tra xuất xưởng ngay lần 1 — OQC FPY (QC06)',
        bmReference: 'Kế hoạch 2027 [QC06 | Trụ SP-01 | 12% trọng số Phòng]',
        kpiCode: 'QC06',
        weight: 25,
        unit: '%',
        target: '≥ 95%',
        targetValue: 95,
        direction: 'higher_is_better',
        autoMetricKey: 'OQC_FPY_RATE'
      },
      {
        id: 'BM-OQC-L02',
        name: 'Truy xuất đầy đủ mã lỗi, nguyên nhân gốc & hướng xử lý trên phiếu OQC (QA03)',
        bmReference: 'Kế hoạch 2027 [QA03 | Khóa dữ liệu #3]',
        kpiCode: 'QA03',
        weight: 15,
        unit: '%',
        target: '100%',
        targetValue: 100,
        direction: 'higher_is_better',
        autoMetricKey: 'DEFECT_ROOT_CAUSE_COMPLETENESS'
      },
      {
        id: 'BM-OQC-L03',
        name: 'Phản hồi cảnh báo 5 lỗi nhiều nhất theo ca về dây chuyền lắp ráp (OQC → PQC)',
        bmReference: 'Kế hoạch 2027 [QC06 | BG-NV-07]',
        kpiCode: 'QC06',
        weight: 10,
        unit: '%',
        target: '≥ 98%',
        targetValue: 98,
        direction: 'higher_is_better',
        autoMetricKey: 'OQC_TRACEABILITY_RATE'
      }
    ]
  },
  {
    staffName: 'Lành Xuân Hải',
    aliases: ['lành xuân hải', 'lãnh xuân hải', 'lanh xuan hai', 'hải'],
    department: 'QC',
    roleTitle: 'Nhân Viên Kiểm Tra Xuất Xưởng & Số Hóa (OQC — KCS)',
    bmDocCode: 'BG-NV-06',
    mtcvCode: 'QC06, QA03',
    kpiCodes2027: ['QC06'],
    summary: 'Kiểm tra xuất xưởng & Số hóa dữ liệu OQC: Trực tiếp kiểm tra ngoại quan/chức năng, nhập đầy đủ mã lỗi & nguyên nhân gốc 1 chạm trên DK QMS và quét mã vạch (Scan Barcode/QR) bàn giao Kho thành phẩm chính xác 100%.',
    metrics: [
      {
        id: 'BM-OQC-H01',
        name: 'Phối hợp đạt tỷ lệ xe thành phẩm xuất xưởng ngay lần 1 ≥ 95% (QC06)',
        bmReference: 'Kế hoạch 2027 [QC06 | Trụ SP-01]',
        kpiCode: 'QC06',
        weight: 20,
        unit: '%',
        target: '≥ 95%',
        targetValue: 95,
        direction: 'higher_is_better',
        autoMetricKey: 'OQC_FPY_RATE'
      },
      {
        id: 'BM-OQC-H02',
        name: 'Số hóa dữ liệu OQC đầy đủ nguyên nhân gốc & hướng xử lý 100% (QA03)',
        bmReference: 'Kế hoạch 2027 [QA03 | BG-NV-06]',
        kpiCode: 'QA03',
        weight: 15,
        unit: '%',
        target: '100%',
        targetValue: 100,
        direction: 'higher_is_better',
        autoMetricKey: 'DEFECT_ROOT_CAUSE_COMPLETENESS'
      },
      {
        id: 'BM-OQC-H03',
        name: 'Quét mã vạch bàn giao Kho thành phẩm & khớp đối chiếu số khung 100%',
        bmReference: 'Kế hoạch 2027 [QC06, DK01 | BG-NV-06]',
        kpiCode: 'QC06',
        weight: 15,
        unit: '%',
        target: '≥ 98%',
        targetValue: 98,
        direction: 'higher_is_better',
        autoMetricKey: 'OQC_HANDOVER_SCAN_RATE'
      }
    ]
  },
  {
    staffName: 'Đoàn Minh Cương',
    aliases: ['đoàn minh cương', 'doan minh cuong', 'cương'],
    department: 'Đăng kiểm',
    roleTitle: 'Trưởng Bộ Phận Đăng Kiểm',
    bmDocCode: 'BG-NV-09',
    mtcvCode: 'DK01, DK02, DK03, DK04, DK05',
    kpiCodes2027: ['DK01', 'DK02', 'DK03', 'DK04', 'DK05'],
    summary: 'Trưởng bộ phận Đăng kiểm (trực thuộc Phòng QLCL): Quản trị 5 chỉ số Đăng kiểm (15% trọng số Phòng) — cấp trả phiếu khớp 33.349 xe lắp ráp / 35.000 xe bán (DK01), trả phiếu đơn 26 xe ≤ 30 phút (DK02), xin phôi ≤ 3 ngày (DK03), hoàn thành 6 dự án xe mới & 70 mẫu lưu (DK04) và thử nghiệm toàn xe ≤ 25 ngày (DK05).',
    metrics: [
      {
        id: 'BM-DK-C01',
        name: 'Cấp và trả phiếu đăng kiểm khớp kế hoạch sản xuất (33.349 xe) & bán hàng (35.000 xe) (DK01)',
        bmReference: 'Kế hoạch 2027 [DK01 | 5% trọng số Phòng]',
        kpiCode: 'DK01',
        weight: 20,
        unit: '%',
        target: '100%',
        targetValue: 100,
        direction: 'higher_is_better',
        autoMetricKey: 'DEPT_KPI_DK01'
      },
      {
        id: 'BM-DK-C02',
        name: 'Hoàn thành đăng kiểm mới toàn xe đúng kế hoạch 6 dự án & 70 mẫu lưu (DK04)',
        bmReference: 'Kế hoạch 2027 [DK04 | Trụ SP-04]',
        kpiCode: 'DK04',
        weight: 15,
        unit: '%',
        target: '100%',
        targetValue: 100,
        direction: 'higher_is_better',
        autoMetricKey: 'DEPT_KPI_DK04'
      },
      {
        id: 'BM-DK-C03',
        name: 'Rút ngắn thời gian thử nghiệm toàn xe ≤ 25 ngày & Xin phôi ≤ 3 ngày (DK05, DK03)',
        bmReference: 'Kế hoạch 2027 [DK05, DK03]',
        kpiCode: 'DK05',
        weight: 15,
        unit: 'Ngày',
        target: '≤ 25 Ngày',
        targetValue: 25,
        direction: 'lower_is_better',
        autoMetricKey: 'DEPT_KPI_DK05'
      }
    ]
  },
  {
    staffName: 'Mông Văn Tiến',
    aliases: ['mông văn tiến', 'mong van tien', 'tiến'],
    department: 'Đăng kiểm',
    roleTitle: 'Nhân Viên Đăng Kiểm',
    bmDocCode: 'BG-NV-10',
    mtcvCode: 'DK01, DK02, DK03, DK04, DK05',
    kpiCodes2027: ['DK01', 'DK02', 'DK03', 'DK04', 'DK05'],
    summary: 'Nhân viên Đăng kiểm: Hỗ trợ thử nghiệm mẫu nội bộ và tại Cục Đăng kiểm, lập hồ sơ xin phôi phiếu ≤ 3 ngày (DK03), ứng dụng quét mã vạch đối chiếu số khung/số máy rút thời gian trả phiếu đơn 26 xe ≤ 30 phút (DK02) và bảo đảm khớp 100% sản lượng (DK01).',
    metrics: [
      {
        id: 'BM-DK-T01',
        name: 'Thời gian xử lý trả phiếu đăng kiểm theo đơn hàng 26 xe ≤ 30 phút (DK02)',
        bmReference: 'Kế hoạch 2027 [DK02]',
        kpiCode: 'DK02',
        weight: 20,
        unit: 'Phút',
        target: '≤ 30 Phút',
        targetValue: 30,
        direction: 'lower_is_better',
        autoMetricKey: 'DEPT_KPI_DK02'
      },
      {
        id: 'BM-DK-T02',
        name: 'Thời gian xin phôi phiếu so với kế hoạch lắp ráp ≤ 3 ngày (DK03)',
        bmReference: 'Kế hoạch 2027 [DK03]',
        kpiCode: 'DK03',
        weight: 15,
        unit: 'Ngày',
        target: '≤ 3 Ngày',
        targetValue: 3,
        direction: 'lower_is_better',
        autoMetricKey: 'DEPT_KPI_DK03'
      },
      {
        id: 'BM-DK-T03',
        name: 'Cấp trả phiếu khớp kế hoạch & phối hợp thử nghiệm mẫu đăng kiểm mới (DK01, DK04)',
        bmReference: 'Kế hoạch 2027 [DK01, DK04]',
        kpiCode: 'DK01',
        weight: 15,
        unit: '%',
        target: '100%',
        targetValue: 100,
        direction: 'higher_is_better',
        autoMetricKey: 'DEPT_KPI_DK01'
      }
    ]
  },
  {
    staffName: 'Nguyễn Văn Diệm',
    aliases: ['nguyễn văn diệm', 'nguyễn văn điểm', 'nguyen van diem', 'diệm', 'điểm'],
    department: 'Kỹ thuật thẩm định',
    roleTitle: 'Kỹ Thuật Viên Thẩm Định & Bảo Hành (Hỗ trợ >700 Đại lý)',
    bmDocCode: 'BG-NV-03',
    mtcvCode: 'KT01, KT02',
    kpiCodes2027: ['KT01', 'KT02'],
    summary: 'Phụ trách Kỹ thuật thẩm định & Bảo hành: Đạt tỷ lệ xử lý phản ánh đại lý dứt điểm đúng hạn 48 giờ ≥ 95% (KT01 — tiếp nhận <4h, Cấp A <24h), kiểm soát tỷ lệ lỗi thị trường ≤ 0,3% (KT02), giám định linh kiện bảo hành và chạy thử đường trường 100% xe mới.',
    metrics: [
      {
        id: 'BM-KTTD-D01',
        name: 'Tỷ lệ phản ánh đại lý được xử lý dứt điểm đúng hạn 48 giờ (KT01)',
        bmReference: 'Kế hoạch 2027 [KT01 | Trụ SP-03]',
        kpiCode: 'KT01',
        weight: 25,
        unit: '%',
        target: '≥ 95%',
        targetValue: 95,
        direction: 'higher_is_better',
        autoMetricKey: 'MARKET_DEFECT_48H_RATE'
      },
      {
        id: 'BM-KTTD-D02',
        name: 'Kiểm soát tỷ lệ lỗi thị trường trên tổng số xe xuất xưởng ≤ 0,3% (KT02)',
        bmReference: 'Kế hoạch 2027 [KT02 | BG-NV-03]',
        kpiCode: 'KT02',
        weight: 15,
        unit: '%',
        target: '≤ 0,3%',
        targetValue: 0.3,
        direction: 'lower_is_better',
        autoMetricKey: 'MARKET_DEFECT_RATE'
      },
      {
        id: 'BM-KTTD-D03',
        name: 'Giám định kỹ thuật linh kiện bảo hành (BM-KTTD-01) & Chạy thử đường trường xe mới',
        bmReference: 'Kế hoạch 2027 [KT02 | BG-NV-03]',
        kpiCode: 'KT02',
        weight: 10,
        unit: '%',
        target: '≥ 95%',
        targetValue: 95,
        direction: 'higher_is_better',
        autoMetricKey: 'PART_EVAL_BM_KTTD_01'
      }
    ]
  },
  {
    staffName: 'Đoàn Anh Hùng',
    aliases: ['đoàn anh hùng', 'doan anh hung', 'hùng'],
    department: 'Kỹ thuật thẩm định',
    roleTitle: 'Nhân Viên Kỹ Thuật & Thiết Bị Đo (Hiệu chuẩn & Dưỡng kiểm)',
    bmDocCode: 'BG-NV-08',
    mtcvCode: 'KT03, KT04',
    kpiCodes2027: ['KT03', 'KT04'],
    summary: 'Phụ trách Thiết bị đo & Dưỡng kiểm: Bảo đảm 100% thiết bị đo kiểm được hiệu chuẩn & bảo trì đúng hạn (KT03 — cảnh báo trước 30 ngày), thiết kế & chế tạo hoàn thiện 10 bộ dưỡng kiểm nhanh đưa vào sử dụng (KT04) và nghiệm thu 4 thiết bị đầu tư mới.',
    metrics: [
      {
        id: 'BM-KTTD-H01',
        name: 'Tỷ lệ thiết bị đo kiểm được hiệu chuẩn và bảo trì đúng hạn 100% (KT03)',
        bmReference: 'Kế hoạch 2027 [KT03 | BG-NV-08]',
        kpiCode: 'KT03',
        weight: 20,
        unit: '%',
        target: '100%',
        targetValue: 100,
        direction: 'higher_is_better',
        autoMetricKey: 'EQUIPMENT_CALIBRATION_RATE'
      },
      {
        id: 'BM-KTTD-H02',
        name: 'Số bộ dưỡng kiểm nhanh hoàn thiện đưa vào sử dụng — Mục tiêu 10 Bộ (KT04)',
        bmReference: 'Kế hoạch 2027 [KT04 | Ngân sách 15 triệu Q1–Q2]',
        kpiCode: 'KT04',
        weight: 20,
        unit: 'Bộ',
        target: '10 Bộ',
        targetValue: 10,
        direction: 'higher_is_better',
        autoMetricKey: 'JIG_FABRICATION_COUNT'
      },
      {
        id: 'BM-KTTD-H03',
        name: 'Hỗ trợ giám định linh kiện lỗi (BM-KTTD-01) & kiểm tra đo lường đầu vào IQC',
        bmReference: 'Kế hoạch 2027 [KT03, QC02 | BG-NV-08]',
        kpiCode: 'KT03',
        weight: 10,
        unit: '%',
        target: '≥ 95%',
        targetValue: 95,
        direction: 'higher_is_better',
        autoMetricKey: 'PART_EVAL_BM_KTTD_01'
      }
    ]
  }
];
