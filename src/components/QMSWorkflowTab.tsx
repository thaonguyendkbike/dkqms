import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarRange,
  Car,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  HelpCircle,
  Layers,
  Package,
  PiggyBank,
  Search,
  ShieldCheck,
  Sliders,
  Target,
  User,
  Wrench
} from 'lucide-react';
import { getLocalYmd } from '../utils/dateUtils';

export interface QMSWorkflowProps {
  tasks: any[];
  setTasks?: React.Dispatch<React.SetStateAction<any[]>>;
  iqcRecords: any[];
  setIqcRecords?: React.Dispatch<React.SetStateAction<any[]>>;
  pqcRecords: any[];
  setPqcRecords?: React.Dispatch<React.SetStateAction<any[]>>;
  oqcRecords: any[];
  setOqcRecords?: React.Dispatch<React.SetStateAction<any[]>>;
  defects: any[];
  setDefects?: React.Dispatch<React.SetStateAction<any[]>>;
  ecos: any[];
  setEcos?: React.Dispatch<React.SetStateAction<any[]>>;
  dailyLogs: any[];
  setDailyLogs?: React.Dispatch<React.SetStateAction<any[]>>;
  suppliers: any[];
  models: any[];
  staff: any[];
  capas?: any[];
  planningTasks?: any[];
  ptspModels?: any[];
  ptspSampleEvaluations?: any[];
  partEvaluations?: any[];
  equipmentIncidents?: any[];
  copqs?: any[];
  oqcColorChanges?: any[];
  supplierProductionAudits?: any[];
  onNavigateTab?: (tab: string, qcSubTab?: 'iqc' | 'pqc' | 'oqc' | 'color_change' | 'supplier_monitoring') => void;
}

type TierKey = 'tier1_management' | 'tier2_operations' | 'tier3_support';

interface ProcessNodeConfig {
  id: string;
  tier: TierKey;
  code: string;
  title: string;
  shortTitle: string;
  sub: string;
  owner: string;
  standards: string;
  targetTab: string;
  targetQcSubTab?: 'iqc' | 'pqc' | 'oqc' | 'color_change' | 'supplier_monitoring';
  icon: React.ComponentType<{ className?: string }>;
  accentBadge: string;
  desc: string;
  inputs: string;
  outputs: string;
  howToUse: string;
  connections: string;
}

const PROCESS_NODES: ProcessNodeConfig[] = [
  // ==================== TẦNG 1: HOẠCH ĐỊNH & ĐIỀU HÀNH (PLAN & CHECK) ====================
  {
    id: 'planning',
    tier: 'tier1_management',
    code: 'PLAN',
    title: 'Lập Kế hoạch Chất lượng Tổng thể',
    shortTitle: 'Kế hoạch Tuần / Tháng',
    sub: 'Weekly / Monthly Quality Planning',
    owner: 'Nguyễn Xuân Thao (Phụ trách) • Toàn phòng QLCL',
    standards: 'ISO 9001:2015 Điều khoản 6.2 & 8.1 • Chu kỳ kế hoạch Tuần / Tháng DKBike',
    targetTab: 'quality_planning',
    icon: CalendarRange,
    accentBadge: 'bg-blue-50 text-blue-700 border-blue-200',
    desc: 'Thiết lập kế hoạch lắp ráp & nhập hàng để tự động sinh kế hoạch kiểm soát PQC, OQC, IQC, SQC; đồng thời quản trị bảng tác vụ hành động 5 phân ban / Bảng giao ban có Mục tiêu và độ ưu tiên A/B/C.',
    inputs: 'Kế hoạch sản xuất lắp ráp, lịch nhập vật tư NCC, lỗi thực tế OQC, đầu việc tồn kỳ trước & hồ sơ mở từ CAPA/PTSP/ECO/PAKH.',
    outputs: 'Kế hoạch kiểm soát PQC/OQC/IQC/SQC tự động, Bảng tác vụ giao ban (5 cột & Bảng), file Excel Kế hoạch 3 sheet.',
    howToUse: 'Chọn Tuần/Tháng → nhập lịch lắp ráp & nhập hàng → dùng nút "Kế thừa kỳ trước", "Lấy việc từ hệ thống" hoặc "+" trên cột → giao nhiều người phụ trách, ghi Mục tiêu & Ưu tiên A/B/C → đẩy 1 bấm sang Báo cáo ngày.',
    connections: 'Liên thông 2 chiều với Báo cáo Tuần/Tháng (ReportsHub), đẩy dữ liệu trực tiếp sang Báo cáo ngày QLCL và tự động truyền chỉ số hoàn thành kế hoạch về KPI Phòng & KPI 8 nhân sự.'
  },
  {
    id: 'daily_logs',
    tier: 'tier1_management',
    code: 'DAILY',
    title: 'Báo cáo ngày QLCL',
    shortTitle: 'Báo cáo ngày QLCL',
    sub: 'Daily QA/QC Work-logs',
    owner: 'Toàn bộ 8 nhân sự Phòng QLCL',
    standards: 'Quy chế báo cáo cuối ngày trước 17h30 • Đồng bộ Gmail & Báo cáo Ban Giám đốc',
    targetTab: 'daily_logs',
    icon: Clock,
    accentBadge: 'bg-blue-50 text-blue-700 border-blue-200',
    desc: 'Ghi nhận chi tiết công việc thực hiện trong ngày và kế hoạch ngày mai theo từng hạng mục QMS (IQC, PQC, OQC, SQC/QA, PTSP, Cải tiến, Bảo hành...), nhóm theo ngày mới nhất → cũ nhất.',
    inputs: 'Tác vụ đẩy từ Lập kế hoạch chất lượng, đầu việc kiểm tra thực tế hằng ngày của các tổ IQC/PQC/OQC/SQC/KTTĐ.',
    outputs: 'Nhật ký báo cáo ngày có % hoàn thành, file Excel báo cáo ngày và Email Báo cáo ngày gọn gàng gửi Ban Giám đốc qua Gmail.',
    howToUse: 'Vào "Báo cáo ngày QLCL" → bấm "Báo cáo việc mới" (hoặc đẩy 1 bấm từ Lập kế hoạch) → cập nhật thực tế đạt & % tiến độ → sang mục Báo cáo để xem trước và gửi Gmail (có nút ẩn/hiện mục 2. OQC).',
    connections: 'Tự động tổng hợp sang phân hệ Báo cáo (Ngày/Tuần/Tháng), cấp dữ liệu nhật trình SQC sang phân hệ Nhà cung cấp & PPM và tính điểm chuyên cần/hoàn thành trong KPI nhân sự.'
  },
  {
    id: 'reports_kpi',
    tier: 'tier1_management',
    code: 'KPI / BC',
    title: 'Báo cáo Tổng hợp & KPI Phòng QLCL',
    shortTitle: 'Báo cáo & KPI QLCL',
    sub: 'Reports Hub & KPI Dashboard',
    owner: 'Nguyễn Xuân Thao (Trưởng phòng QLCL)',
    standards: 'Hệ thống 8 Bản giao nhiệm vụ (/bm) • KPI Phòng (35% Chung + 65% Chuyên môn)',
    targetTab: 'dashboard',
    icon: BarChart3,
    accentBadge: 'bg-blue-50 text-blue-700 border-blue-200',
    desc: 'Trung tâm tổng hợp Báo cáo Ngày (Gmail), Báo cáo Tuần, Báo cáo Tháng và Hệ thống đánh giá KPI Phòng + KPI 8 nhân sự tự động đối soát số liệu trực tiếp từ 10 phân hệ nghiệp vụ.',
    inputs: 'Toàn bộ dữ liệu thực tế thời gian thực từ IQC, PQC, OQC, SQC, CAPA, Phản ánh KH, ĐG LK lỗi, PTSP, Thiết bị, COPQ, Kế hoạch & Báo cáo ngày.',
    outputs: 'Email báo cáo ngày gọn gàng, Báo cáo Tuần/Tháng (Excel/In), Bảng điểm KPI Phòng & 8 nhân sự (Excel 4 sheet / PDF) có truy vết bản ghi gốc.',
    howToUse: 'Vào "Báo cáo" để xem Báo cáo ngày (gửi Gmail) / Tuần / Tháng; vào "Chỉ tiêu & KPI Phòng QLCL" để chọn kỳ Tháng/Quý/Năm, bấm vào từng chỉ số để xem danh sách bản ghi đối soát gốc.',
    connections: 'Là tầng tổng hợp cao nhất của vòng PDCA: phản ánh ngay hiệu quả vận hành toàn nhà máy và làm đầu vào cho hoạch định kế hoạch kỳ tiếp theo.'
  },

  // ==================== TẦNG 2: CHUỖI KIỂM SOÁT SẢN PHẨM & THỊ TRƯỜNG (CORE OPERATIONS) ====================
  {
    id: 'ptsp',
    tier: 'tier2_operations',
    code: 'PTSP',
    title: 'Phát triển Sản phẩm & Đánh giá Mẫu',
    shortTitle: 'PTSP & ĐG mẫu',
    sub: 'New Model & Sample Evaluation',
    owner: 'Nguyễn Xuân Thao (Phó bộ phận PTSP)',
    standards: 'Quy trình đánh giá xe mẫu & Chốt SOP • BBXN chất lượng mẫu Việt–Trung–Anh',
    targetTab: 'ptsp',
    icon: Cpu,
    accentBadge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    desc: 'Quản lý vòng đời Model mới / nâng cấp (đánh giá xe mẫu, theo dõi lỗi tồn đọng, linh kiện mới, checklist SOP) và lập Phiếu đánh giá linh kiện mẫu nhiều dòng từ các NCC chào hàng.',
    inputs: 'Xe mẫu thử nghiệm, linh kiện mẫu NCC chào hàng (hoặc file Excel danh sách LK), bản vẽ/thông số kỹ thuật.',
    outputs: 'Hồ sơ chốt mẫu chuẩn SOP, Phiếu ĐG linh kiện mẫu (xuất Excel 2 sheet chuẩn có link ảnh gọn), Biên bản xác nhận NCC 4 phiên bản ngôn ngữ (Việt+Trung / Việt / Trung / Anh).',
    howToUse: 'Tab 1: Quản lý Model PTSP, ghi nhận lỗi mẫu kèm ảnh Firebase Storage & chốt Checklist SOP. Tab 2: Lập 1 phiếu đánh giá nhiều linh kiện mẫu, tải ảnh trạng thái cũ/mới, xuất Excel & in BBXN gửi NCC.',
    connections: 'Linh kiện mới & lỗi mẫu mở có thể kéo thẳng vào Lập kế hoạch Tuần/Tháng; mẫu chuẩn đã duyệt làm tiêu chuẩn đối chiếu cho công đoạn IQC đầu vào.'
  },
  {
    id: 'sqc_suppliers',
    tier: 'tier2_operations',
    code: 'NCC / SQC',
    title: 'Nhà cung cấp, Chỉ số PPM & SQC',
    shortTitle: 'NCC & SQC',
    sub: 'Supplier Quality & PPM Index',
    owner: 'Nguyễn Văn Diệm • Nguyễn Xuân Thao (NCC trọng điểm)',
    standards: 'Phân hạng NCC theo PPM: A (<500) • B (<2.000) • C (<5.000) • D (≥5.000)',
    targetTab: 'suppliers',
    icon: Building2,
    accentBadge: 'bg-sky-50 text-sky-700 border-sky-200',
    desc: 'Quản lý danh mục nhà cung cấp, tự động tính chỉ số lỗi PPM, xếp hạng chất lượng A/B/C/D, tích hợp nhật trình giám sát SQC tại nhà xưởng đối tác.',
    inputs: 'Danh sách NCC chuẩn từ Master, dữ liệu lô hàng kiểm nhập IQC, biên bản giám sát sản xuất tại xưởng NCC (SQC) và nhật ký SQC từ Báo cáo ngày.',
    outputs: 'Bảng xếp hạng PPM Nhà cung cấp, hồ sơ giám sát SQC, cảnh báo NCC hạng C/D cần siết chặt kiểm soát đầu vào.',
    howToUse: 'Tra cứu xếp hạng PPM tại phân hệ "Nhà cung cấp & PPM"; ghi nhận lịch kiểm tra tại xưởng đối tác tại tab "SQC" trong phân hệ Nhập liệu IQC-PQC-OQC.',
    connections: 'Kết nối trực tiếp với IQC (tự cộng dồn số lỗi tính PPM), Kế hoạch nhập hàng (sinh tác vụ SQC tự động) và CAPA/COPQ khi truy cứu trách nhiệm lỗi NCC.'
  },
  {
    id: 'iqc',
    tier: 'tier2_operations',
    code: 'IQC',
    title: 'Kiểm nhập Linh kiện Đầu vào (IQC)',
    shortTitle: 'IQC Đầu vào',
    sub: 'Incoming Quality Control',
    owner: 'Đoàn Anh Hùng (Chuyên viên IQC) • Nguyễn Văn Diệm',
    standards: 'Lấy mẫu theo AQL ISO 2859-1 • Đối chiếu mẫu chuẩn PTSP & Danh mục BOM (/lk)',
    targetTab: 'quality_inspection_records',
    targetQcSubTab: 'iqc',
    icon: Package,
    accentBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    desc: 'Kiểm tra ngoại quan, kích thước, tính năng điện – cơ khí cho 100% các lô linh kiện nhập kho trước khi cấp phát lên chuyền sản xuất.',
    inputs: 'Phiếu nhập kho từ Ecount / file Excel chi tiết mua hàng, bảng tra cứu AQL ISO 2859-1, tiêu chuẩn mẫu chuẩn từ PTSP.',
    outputs: 'Phiếu kiểm tra IQC (kèm ảnh lỗi lưu Firebase Storage & in phiếu có ảnh), tỷ lệ lô hàng Đạt/Lỗi theo NCC.',
    howToUse: 'Vào "Nhập liệu IQC - PQC - OQC" → Tab IQC → dùng "Nhập Ecount" hoặc "Nạp chi tiết Excel" để tạo nhanh phiếu, dùng "Tra cứu AQL" xác định cỡ mẫu, ghi nhận kết quả Đạt/Lỗi & ảnh chụp.',
    connections: 'Tự động cập nhật chỉ số lỗi PPM cho phân hệ Nhà cung cấp, truyền dữ liệu về KPI Phòng QLCL (mảng NCC & IQC 15%) và Báo cáo Tuần/Tháng.'
  },
  {
    id: 'pqc',
    tier: 'tier2_operations',
    code: 'PQC',
    title: 'Kiểm soát Quá trình Lắp ráp (PQC)',
    shortTitle: 'PQC Lắp ráp',
    sub: 'Process Quality Control',
    owner: 'Hoàng Văn Phấn (Tổ trưởng PQC)',
    standards: 'Kiểm soát công đoạn theo SOP lắp ráp & Chốt chặn phòng ngừa từ lỗi OQC',
    targetTab: 'quality_inspection_records',
    targetQcSubTab: 'pqc',
    icon: Wrench,
    accentBadge: 'bg-amber-50 text-amber-800 border-amber-200',
    desc: 'Giám sát tuân thủ thao tác trên dây chuyền lắp ráp (lực siết, đi dây, căn chỉnh nhựa/phanh/động cơ), phát hiện sớm và ngăn chặn lỗi lặp lại ngay tại công đoạn.',
    inputs: 'Kế hoạch kiểm soát PQC tự sinh theo Model lắp ráp & cảnh báo lỗi lặp lại từ OQC, tiêu chuẩn công đoạn SOP.',
    outputs: 'Biên bản sự cố PQC (kèm ảnh hiện trường & in phiếu), trạng thái khắc phục tại chuyền (Đang cải tiến → Đã cải tiến → Đạt hoàn toàn).',
    howToUse: 'Vào "Nhập liệu IQC - PQC - OQC" → Tab PQC → bấm "Ghi nhận sự cố PQC" khi phát hiện bất thường trên chuyền, đính ảnh và theo dõi đến khi đóng lỗi.',
    connections: 'Nhận cảnh báo ngược tự động từ lỗi OQC trong Lập kế hoạch chất lượng; các lỗi nghiêm trọng kích hoạt lập hồ sơ CAPA và tính điểm KPI mảng PQC & OQC (25%).'
  },
  {
    id: 'oqc',
    tier: 'tier2_operations',
    code: 'OQC',
    title: 'Nghiệm thu Xuất xưởng & Đổi màu xe',
    shortTitle: 'OQC & Đổi màu',
    sub: 'Outgoing QC & Color Change',
    owner: 'Hà Khắc Việt (Phụ trách OQC) • Liễu Tùng Lâm • Lành Xuân Hải',
    standards: 'QCVN 68 / Tiêu chuẩn xuất xưởng DKBike • Kiểm định 100% xe thành phẩm (FPY/Yield)',
    targetTab: 'quality_inspection_records',
    targetQcSubTab: 'oqc',
    icon: ShieldCheck,
    accentBadge: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    desc: 'Kiểm định 100% xe thành phẩm cuối chuyền, theo dõi tỷ lệ đạt thẳng lần đầu (FPY / Yield), phân tích Top lỗi theo Model, giám sát trực tiếp trên Tivi xưởng (TV Mode) và quản lý quét mã sêri xe đổi màu.',
    inputs: 'Xe thành phẩm cuối chuyền, Bảng mã xe OQC (nguồn chuẩn danh mục Model toàn hệ thống), lệnh đổi màu xe.',
    outputs: 'Hồ sơ KCS xuất xưởng, Dashboard OQC (chụp ảnh / TV Mode / xuất Excel), danh sách bàn giao kho & mục 2 trong Email Báo cáo ngày.',
    howToUse: 'Vào "Nhập liệu IQC - PQC - OQC" → Tab OQC để ghi nhận KCS, xem Dashboard hoặc bật TV Mode; vào Tab "Đổi màu xe" để quét mã sêri hoặc dán danh sách từ Excel.',
    connections: 'Tự động sinh mục "2. Nghiệm thu OQC xuất xưởng" trong Báo cáo ngày (có nút ẩn/hiện), đẩy cảnh báo lỗi ngược lên kế hoạch PQC và cung cấp danh mục Model chuẩn cho toàn hệ thống.'
  },
  {
    id: 'market_defects',
    tier: 'tier2_operations',
    code: 'THỊ TRƯỜNG',
    title: 'Phản ánh Thị trường & Đánh giá LK lỗi',
    shortTitle: 'Thị trường & ĐG LK lỗi',
    sub: 'Market Defects & BM-KTTD-01',
    owner: 'Trần Thế Quảng • Nguyễn Xuân Thao',
    standards: 'Biểu mẫu BM-KTTD-01 • Phân định trách nhiệm Lỗi NCC / Lỗi SX / Lỗi KH',
    targetTab: 'defects',
    icon: Car,
    accentBadge: 'bg-rose-50 text-rose-700 border-rose-200',
    desc: 'Tiếp nhận phản ánh chất lượng từ Đại lý / Khách hàng trên toàn quốc và lập Biên bản thẩm định linh kiện lỗi (BM-KTTD-01) để phân định rõ nguyên nhân & hướng xử lý bảo hành.',
    inputs: 'Phản ánh lỗi từ đại lý/khách hàng, linh kiện bảo hành gửi về nhà máy, ảnh hiện trường lưu Firebase Storage.',
    outputs: 'Hồ sơ phản ánh thị trường (in phiếu kèm ảnh), Biên bản BM-KTTD-01, báo cáo tổng hợp tỷ lệ Lỗi NCC / SX / KH.',
    howToUse: 'Tab 1: Ghi nhận phản ánh đại lý/model/mức độ & theo dõi xử lý. Tab 2: Lập đánh giá linh kiện lỗi BM-KTTD-01, in biên bản hoặc bấm tạo nhanh hồ sơ CAPA từ lỗi nghiêm trọng.',
    connections: 'Tạo trực tiếp hồ sơ CAPA / Hành động cải tiến ECO, kéo vào Lập kế hoạch Tuần/Tháng và truyền dữ liệu về KPI mảng Bảo hành & Thị trường (15%).'
  },

  // ==================== TẦNG 3: HỖ TRỢ & CẢI TIẾN KHÉP KÍN (SUPPORT & ACT) ====================
  {
    id: 'capa',
    tier: 'tier3_support',
    code: 'CAPA',
    title: 'Hồ sơ Khắc phục & Phòng ngừa (CAPA)',
    shortTitle: 'Hồ sơ CAPA',
    sub: 'Corrective & Preventive Action',
    owner: 'Nguyễn Xuân Thao • Tổ trưởng liên quan (IQC/PQC/OQC)',
    standards: 'ISO 9001:2015 Điều khoản 10.2 • Phân tích 5-Why & Xác nhận hiệu lực đóng hồ sơ',
    targetTab: 'tasks',
    icon: AlertTriangle,
    accentBadge: 'bg-rose-50 text-rose-700 border-rose-200',
    desc: 'Quản lý toàn bộ biên bản khắc phục sự cố chất lượng trọng yếu phát sinh từ IQC, PQC, OQC hoặc Thị trường; phân tích nguyên nhân gốc rễ, ấn định hạn xử lý và theo dõi đóng triệt để.',
    inputs: 'Lỗi nghiêm trọng/lặp lại từ IQC, PQC, OQC, Phản ánh khách hàng và Đánh giá linh kiện lỗi BM-KTTD-01.',
    outputs: 'Biên bản CAPA (dạng Bảng / Thẻ, in phiếu có ảnh minh chứng), tỷ lệ đóng CAPA đúng hạn.',
    howToUse: 'Vào "Hồ sơ khắc phục CAPA" → khai báo CAPA mới (hoặc tạo từ Phản ánh KH / ĐG LK lỗi) → cập nhật biện pháp khắc phục, ảnh kiểm chứng → đóng hồ sơ khi đạt hiệu lực.',
    connections: 'CAPA mở tự động hiện cảnh báo trên Lập kế hoạch chất lượng (Cột 2), Báo cáo Tuần/Tháng và chấm điểm KPI Phòng QLCL.'
  },
  {
    id: 'eco',
    tier: 'tier3_support',
    code: 'ECO',
    title: 'Thay đổi Kỹ thuật & Cải tiến (ECO)',
    shortTitle: 'Cải tiến ECO',
    sub: 'Engineering Change Orders',
    owner: 'Nguyễn Xuân Thao • Phòng Kỹ thuật / PTSP',
    standards: 'Kiểm soát thay đổi kỹ thuật & Kiểm tra hiệu lực sau áp dụng (quy tắc ≥3 lỗi lặp lại)',
    targetTab: 'ecos',
    icon: Sliders,
    accentBadge: 'bg-purple-50 text-purple-700 border-purple-200',
    desc: 'Theo dõi các thay đổi thiết kế, vật liệu, dây chuyền, máy móc (ECO/ECR) và Bảng Hành động cải tiến liên kết trực tiếp với sự cố thị trường; tự động cảnh báo nếu hiệu lực cải tiến chưa đạt.',
    inputs: 'Đề xuất cải tiến từ CAPA, Phản ánh thị trường, kết quả đánh giá mẫu PTSP và đề xuất tối ưu xưởng lắp ráp.',
    outputs: 'Hồ sơ ECO/ECR (kèm checklist đánh giá áp dụng & in phiếu có ảnh), Bảng Hành động cải tiến.',
    howToUse: 'Vào "Thay đổi kỹ thuật ECO" → lập ECO hoặc Hành động cải tiến → theo dõi từ Chưa xử lý → Đang thử nghiệm → Đã áp dụng → kiểm tra hiệu lực thực tế.',
    connections: 'Kéo thẳng sang Cột 5 của Lập kế hoạch chất lượng, khép kín vòng cải tiến quay lại chuẩn thiết kế PTSP và tiêu chuẩn kiểm tra IQC/PQC/OQC.'
  },
  {
    id: 'equipment',
    tier: 'tier3_support',
    code: 'THIẾT BỊ',
    title: 'Thiết bị, Bảo trì & Chế tạo đồ gá',
    shortTitle: 'Thiết bị & Bảo trì',
    sub: 'Equipment & Maintenance',
    owner: 'Trần Thế Quảng • Bộ phận Kỹ thuật Thiết bị QLCL',
    standards: 'ISO 9001 Điều khoản 7.1.5 • Kiểm soát thiết bị đo kiểm, bảo trì định kỳ & đồ gá',
    targetTab: 'machinery_maintenance',
    icon: Wrench,
    accentBadge: 'bg-teal-50 text-teal-800 border-teal-200',
    desc: 'Quản lý danh mục máy móc thiết bị kiểm thử, lịch bảo trì/hiệu chuẩn, ghi nhận xử lý sự cố thiết bị và theo dõi các hạng mục chế tạo, sửa chữa đồ gá phục vụ sản xuất.',
    inputs: 'Hồ sơ thiết bị đo/kiểm thử, sự cố hỏng hóc phát sinh tại xưởng, yêu cầu chế tạo đồ gá KCS.',
    outputs: 'Nhật ký sự cố & bảo trì thiết bị, danh sách chế tạo sửa chữa (NV-KTTĐ-05), cảnh báo số sự cố chưa xử lý ngay trên Menu.',
    howToUse: 'Vào phân hệ "Thiết bị" → quản lý danh mục máy, cập nhật lịch bảo trì, ghi nhận sự cố & tiến độ khắc phục cho tới khi Resolved.',
    connections: 'Tự động hiển thị badge cảnh báo sự cố mở trên thanh Menu và truyền số liệu chấm điểm KPI mảng Thiết bị (10%) & nhân sự KTTĐ.'
  },
  {
    id: 'copq',
    tier: 'tier3_support',
    code: 'COPQ',
    title: 'Chi phí Chất lượng (COPQ)',
    shortTitle: 'Chi phí COPQ',
    sub: 'Cost of Poor Quality',
    owner: 'Nguyễn Xuân Thao • Phòng QLCL',
    standards: 'Phân bổ chuẩn Tài khoản Kế toán (621, 622, 627, 641, 642) • Quy đổi VNĐ',
    targetTab: 'copq',
    icon: PiggyBank,
    accentBadge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    desc: 'Theo dõi và lượng hóa thành tiền mọi chi phí phát sinh do lỗi chất lượng (nội bộ xưởng, nhà cung cấp, bảo hành thị trường, đầu tư phòng ngừa & 5S) theo tháng và tài khoản kế toán.',
    inputs: 'Chi phí sửa chữa/rework, linh kiện hỏng, chi phí bảo hành đại lý, chi phí đầu tư kiểm soát chất lượng.',
    outputs: 'Bảng kê chi phí COPQ chuẩn hóa TK Kế toán, Dashboard phân tích theo tháng/nhóm nguyên nhân, xuất file Excel.',
    howToUse: 'Vào "Chi phí Chất lượng" → bấm "Nhập chi phí" để ghi nhận bảng kê nhiều dòng → dùng "Chuẩn hóa TK Kế toán" → theo dõi Dashboard hoặc xuất Excel báo cáo.',
    connections: 'Hiển thị tổng lũy kế trực tiếp trên Menu, tổng hợp vào Báo cáo Tuần/Tháng và hỗ trợ Ban Giám đốc ưu tiên các hạng mục cải tiến ECO mang lại hiệu quả kinh tế cao nhất.'
  }
];

const DATA_FLOW_LINKS = [
  {
    from: 'Nghiệm thu OQC (Lỗi thực tế)',
    to: 'Lập kế hoạch CL (PQC) & Báo cáo ngày',
    mechanism: 'Tự động cảnh báo chốt chặn lỗi lặp lại lên bảng kế hoạch PQC theo Model; đồng thời tự tạo Mục 2 trong Email Báo cáo ngày (có nút ẩn/hiện).'
  },
  {
    from: 'Lập kế hoạch Chất lượng (Tuần / Tháng)',
    to: 'Báo cáo ngày • Báo cáo Tuần/Tháng • KPI QLCL',
    mechanism: '1 bấm đẩy tác vụ sang Báo cáo ngày QLCL; tự động đổ vào bảng Tác vụ của ReportsHub (có Mục tiêu & tên ngắn gọn) và chấm điểm hoàn thành trên KPI 8 nhân sự.'
  },
  {
    from: 'IQC (Phiếu kiểm nhập) & SQC (Báo cáo ngày)',
    to: 'Nhà cung cấp & Xếp hạng PPM',
    mechanism: 'Tổng hợp tự động số lượng nhập / số lỗi từ IQC để tính PPM và phân hạng A/B/C/D; gom nhật trình SQC theo từ khóa đối tác.'
  },
  {
    from: 'Phản ánh Thị trường & ĐG LK lỗi (BM-KTTD-01)',
    to: 'Hồ sơ CAPA → Thay đổi kỹ thuật ECO',
    mechanism: 'Tạo nhanh CAPA trực tiếp từ biên bản lỗi; theo dõi hiệu lực ECO (tự cảnh báo nếu lỗi cùng loại tái phát ≥ 3 lần sau ngày áp dụng).'
  },
  {
    from: 'PTSP (Model mới & Đánh giá LK mẫu)',
    to: 'Lập kế hoạch CL & Tiêu chuẩn IQC',
    mechanism: 'Kéo lỗi mẫu mở / phiếu ĐG mẫu chưa đạt vào Kế hoạch tuần/tháng; xuất Excel 2 sheet & in BBXN 4 ngôn ngữ Việt–Trung–Anh chốt chuẩn với NCC.'
  },
  {
    from: 'Toàn bộ phân hệ (Ảnh & Lưu trữ)',
    to: 'Firebase Storage • SafeStorage • Cloud Realtime',
    mechanism: '100% ảnh đính kèm nén nhẹ và lưu lên Firebase Storage (in phiếu CAPA/ECO/PAKH/IQC/PQC/PTSP đều có ảnh); dữ liệu chữ bảo vệ bởi safeStorage + cờ isDirty + đồng bộ realtime.'
  }
];

const FAQ_2026 = [
  {
    q: 'Quy trình chuẩn khi phát sinh sự cố chất lượng nghiêm trọng từ Thị trường hoặc Xưởng là gì?',
    a: 'Bước 1: Ghi nhận sự cố tại "Phản ánh Thị trường" (hoặc IQC/PQC/OQC) kèm ảnh chụp thực tế. Bước 2: Nếu là linh kiện bảo hành gửi về, lập biên bản thẩm định BM-KTTD-01 để phân định Lỗi NCC / SX / KH. Bước 3: Mở hồ sơ "CAPA" ấn định nguyên nhân gốc và hạn xử lý. Bước 4: Nếu cần sửa thiết kế/vật liệu/quy trình, ban hành "ECO" và đưa vào "Lập kế hoạch Chất lượng" để theo dõi đến khi đạt hiệu lực.'
  },
  {
    q: 'Làm sao để lập Kế hoạch Tuần/Tháng nhanh mà không phải gõ lại việc cũ?',
    a: 'Trong phân hệ "Lập kế hoạch Chất lượng Tổng thể", anh em dùng 2 nút: (1) "Kế thừa tuần trước / tháng trước" để kéo toàn bộ việc chưa xong sang cột 1. Tồn đọng; (2) "Lấy việc từ hệ thống" để tích chọn nhanh CAPA mở, lỗi mẫu PTSP, ECO và Phản ánh KH. Khi nhập việc mới chỉ cần chọn Mục tiêu, tích chọn 1 hoặc nhiều người phụ trách, chọn ưu tiên A/B/C và bấm "Lưu & Thêm tiếp".'
  },
  {
    q: 'Danh mục Dòng xe (Model) và Danh mục Linh kiện dùng chung toàn hệ thống lấy ở đâu?',
    a: 'Danh sách Dòng xe (Model) toàn app được đồng bộ tự động từ "Bảng mã xe OQC" (trong tab OQC của phân hệ Nhập liệu). Danh mục Linh kiện BOM tra cứu tại đường dẫn /lk và toàn bộ 8 Bản giao nhiệm vụ / Biểu mẫu QMS quản lý tại /bm.'
  },
  {
    q: 'Dữ liệu và hình ảnh được lưu trữ, đồng bộ giữa các máy như thế nào?',
    a: 'Mọi bản ghi đều lưu cục bộ an toàn qua SafeStorage (có cờ bảo vệ isDirty) và đồng bộ tức thời qua Firestore Cloud giữa máy tính và điện thoại. Toàn bộ ảnh tải lên được lưu trực tiếp trên Firebase Storage nên không gây tràn bộ nhớ trình duyệt và luôn hiển thị đầy đủ khi in phiếu.'
  }
];

export default function QMSWorkflowTab({
  iqcRecords = [],
  pqcRecords = [],
  oqcRecords = [],
  defects = [],
  ecos = [],
  dailyLogs = [],
  suppliers = [],
  models = [],
  staff = [],
  capas = [],
  planningTasks = [],
  ptspModels = [],
  ptspSampleEvaluations = [],
  partEvaluations = [],
  equipmentIncidents = [],
  copqs = [],
  oqcColorChanges = [],
  supplierProductionAudits = [],
  onNavigateTab
}: QMSWorkflowProps) {
  const [selectedSubTab, setSelectedSubTab] = useState<'map' | 'handbook'>('map');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('planning');
  const [handbookSearch, setHandbookSearch] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const todayYmd = getLocalYmd(new Date());

  // Tính toán 100% số liệu thật & cảnh báo điểm nghẽn thời gian thực
  const liveMetrics = useMemo(() => {
    // 1. Planning tasks
    const openPlanTasks = planningTasks.filter((t: any) => t?.status !== 'Completed');
    const overduePlanTasks = openPlanTasks.filter(
      (t: any) => t?.deadline && /^\d{4}-\d{2}-\d{2}$/.test(String(t.deadline).trim()) && String(t.deadline).trim() < todayYmd
    );

    // 2. Daily logs
    const todayDmy = todayYmd.split('-').reverse().join('/');
    const todayLogsCount = dailyLogs.filter((l: any) => l?.date === todayDmy || l?.date === todayYmd).length;

    // 3. PTSP
    const openPtspIssues = ptspModels.reduce(
      (acc: number, m: any) => acc + (Array.isArray(m?.issues) ? m.issues.filter((i: any) => i?.status !== 'Đã chốt').length : 0),
      0
    );
    const pendingSampleSheets = ptspSampleEvaluations.filter((s: any) => s?.overallConclusion !== 'Đạt (Duyệt mẫu)').length;

    // 4. IQC
    const iqcTotal = iqcRecords.length;
    const iqcFailed = iqcRecords.filter((r: any) => r?.result === 'Lỗi').length;
    const iqcPassRate = iqcTotal > 0 ? (((iqcTotal - iqcFailed) / iqcTotal) * 100).toFixed(1) : '—';

    // 5. PQC
    const pqcTotal = pqcRecords.length;
    const pqcActive = pqcRecords.filter((r: any) => r?.status === 'Đang cải tiến').length;

    // 6. OQC
    const oqcTotal = oqcRecords.length;
    const oqcFailed = oqcRecords.filter((r: any) => r?.status === 'Lỗi').length;
    const oqcYield = oqcTotal > 0 ? (((oqcTotal - oqcFailed) / oqcTotal) * 100).toFixed(1) : '—';

    // 7. Market defects & Part evaluations
    const openDefects = defects.filter((d: any) => {
      const st = String(d?.status || '').toLowerCase();
      return !st.includes('đã đóng') && !st.includes('đã xử lý') && !st.includes('hoàn thành');
    }).length;

    // 8. CAPA
    const openCapas = capas.filter((c: any) => {
      const st = String(c?.status || c?.Status || '').toLowerCase();
      return !st.includes('đóng') && !st.includes('closed') && !st.includes('hoàn thành');
    }).length;

    // 9. ECO
    const activeEcos = ecos.filter((e: any) => {
      const st = String(e?.status || '').toLowerCase();
      return (!st.includes('đã áp dụng') && !st.includes('executed')) || Boolean(e?.isIneffective);
    }).length;
    const ineffectiveEcos = ecos.filter((e: any) => Boolean(e?.isIneffective)).length;

    // 10. Equipment
    const openEquipIncidents = equipmentIncidents.filter((e: any) => e?.status !== 'Resolved').length;

    // 11. COPQ total (Triệu VNĐ)
    const totalCopqMillion = copqs.reduce((sum: number, c: any) => {
      if (c?.totalAmount !== undefined) return sum + (Number(c.totalAmount) || 0) / 1_000_000;
      if (c?.quantity !== undefined && c?.unitPrice !== undefined) {
        return sum + ((Number(c.quantity) || 0) * (Number(c.unitPrice) || 0)) / 1_000_000;
      }
      return sum + (Number(c?.amount) || 0);
    }, 0);

    const byNode: Record<string, { primary: string; secondary: string; alertCount: number; alertLabel?: string }> = {
      planning: {
        primary: `${planningTasks.length} tác vụ`,
        secondary: `${openPlanTasks.length} chưa xong`,
        alertCount: overduePlanTasks.length,
        alertLabel: overduePlanTasks.length > 0 ? `${overduePlanTasks.length} quá hạn` : undefined
      },
      daily_logs: {
        primary: `${dailyLogs.length} bản ghi`,
        secondary: `Hôm nay: ${todayLogsCount} việc`,
        alertCount: 0
      },
      reports_kpi: {
        primary: `${staff.length || 8} nhân sự`,
        secondary: `${models.length} dòng xe`,
        alertCount: 0
      },
      ptsp: {
        primary: `${ptspModels.length} model • ${ptspSampleEvaluations.length} phiếu mẫu`,
        secondary: `${pendingSampleSheets} phiếu đang ĐG`,
        alertCount: openPtspIssues,
        alertLabel: openPtspIssues > 0 ? `${openPtspIssues} lỗi mẫu mở` : undefined
      },
      sqc_suppliers: {
        primary: `${suppliers.length} NCC`,
        secondary: `${supplierProductionAudits.length} đợt SQC`,
        alertCount: 0
      },
      iqc: {
        primary: `${iqcTotal} phiếu IQC`,
        secondary: iqcTotal > 0 ? `Đạt ${iqcPassRate}%` : 'Chưa có dữ liệu',
        alertCount: iqcFailed,
        alertLabel: iqcFailed > 0 ? `${iqcFailed} lô lỗi` : undefined
      },
      pqc: {
        primary: `${pqcTotal} sự cố PQC`,
        secondary: pqcActive > 0 ? `${pqcActive} đang cải tiến` : 'Chuyền ổn định',
        alertCount: pqcActive,
        alertLabel: pqcActive > 0 ? `${pqcActive} đang xử lý` : undefined
      },
      oqc: {
        primary: `${oqcTotal} xe KCS`,
        secondary: oqcTotal > 0 ? `Yield ${oqcYield}% • ${oqcColorChanges.length} đổi màu` : `${oqcColorChanges.length} đổi màu`,
        alertCount: oqcTotal > 0 && Number(oqcYield) < 95 ? oqcFailed : 0,
        alertLabel: oqcTotal > 0 && Number(oqcYield) < 95 ? `Yield ${oqcYield}%` : undefined
      },
      market_defects: {
        primary: `${defects.length} PAKH • ${partEvaluations.length} ĐG LK`,
        secondary: openDefects > 0 ? `${openDefects} chưa đóng` : 'Đã xử lý hết',
        alertCount: openDefects,
        alertLabel: openDefects > 0 ? `${openDefects} chưa đóng` : undefined
      },
      capa: {
        primary: `${capas.length} hồ sơ CAPA`,
        secondary: openCapas > 0 ? `${openCapas} đang mở` : 'Đã đóng 100%',
        alertCount: openCapas,
        alertLabel: openCapas > 0 ? `${openCapas} CAPA mở` : undefined
      },
      eco: {
        primary: `${ecos.length} hồ sơ ECO`,
        secondary: `${activeEcos} đang triển khai`,
        alertCount: ineffectiveEcos,
        alertLabel: ineffectiveEcos > 0 ? `${ineffectiveEcos} chưa đạt hiệu lực` : undefined
      },
      equipment: {
        primary: `${equipmentIncidents.length} sự cố TB`,
        secondary: openEquipIncidents > 0 ? `${openEquipIncidents} chưa xong` : 'Thiết bị ổn định',
        alertCount: openEquipIncidents,
        alertLabel: openEquipIncidents > 0 ? `${openEquipIncidents} sự cố mở` : undefined
      },
      copq: {
        primary: `${totalCopqMillion.toFixed(1)} Tr VNĐ`,
        secondary: `${copqs.length} khoản chi phí`,
        alertCount: 0
      }
    };

    const bottlenecks = [
      overduePlanTasks.length > 0 && {
        nodeId: 'planning',
        label: `${overduePlanTasks.length} tác vụ kế hoạch quá hạn`,
        tab: 'quality_planning'
      },
      openCapas > 0 && {
        nodeId: 'capa',
        label: `${openCapas} hồ sơ CAPA đang mở`,
        tab: 'tasks'
      },
      openPtspIssues > 0 && {
        nodeId: 'ptsp',
        label: `${openPtspIssues} lỗi xe mẫu PTSP chưa chốt`,
        tab: 'ptsp'
      },
      pqcActive > 0 && {
        nodeId: 'pqc',
        label: `${pqcActive} sự cố PQC đang cải tiến`,
        tab: 'quality_inspection_records',
        qcSubTab: 'pqc' as const
      },
      openDefects > 0 && {
        nodeId: 'market_defects',
        label: `${openDefects} phản ánh thị trường chưa đóng`,
        tab: 'defects'
      },
      openEquipIncidents > 0 && {
        nodeId: 'equipment',
        label: `${openEquipIncidents} sự cố thiết bị mở`,
        tab: 'machinery_maintenance'
      },
      ineffectiveEcos > 0 && {
        nodeId: 'eco',
        label: `${ineffectiveEcos} ECO hiệu lực chưa đạt`,
        tab: 'ecos'
      }
    ].filter(Boolean) as { nodeId: string; label: string; tab: string; qcSubTab?: 'iqc' | 'pqc' | 'oqc' | 'color_change' | 'supplier_monitoring' }[];

    return { byNode, bottlenecks };
  }, [
    planningTasks,
    dailyLogs,
    staff,
    models,
    ptspModels,
    ptspSampleEvaluations,
    suppliers,
    supplierProductionAudits,
    iqcRecords,
    pqcRecords,
    oqcRecords,
    oqcColorChanges,
    defects,
    partEvaluations,
    capas,
    ecos,
    equipmentIncidents,
    copqs,
    todayYmd
  ]);

  const selectedNode = PROCESS_NODES.find(n => n.id === selectedNodeId) || PROCESS_NODES[0];
  const SelectedIcon = selectedNode.icon;
  const selectedStat = liveMetrics.byNode[selectedNode.id];

  const tier1Nodes = PROCESS_NODES.filter(n => n.tier === 'tier1_management');
  const tier2Nodes = PROCESS_NODES.filter(n => n.tier === 'tier2_operations');
  const tier3Nodes = PROCESS_NODES.filter(n => n.tier === 'tier3_support');

  const filteredHandbookNodes = useMemo(() => {
    const q = handbookSearch.trim().toLowerCase();
    if (!q) return PROCESS_NODES;
    return PROCESS_NODES.filter(
      n =>
        n.title.toLowerCase().includes(q) ||
        n.code.toLowerCase().includes(q) ||
        n.desc.toLowerCase().includes(q) ||
        n.owner.toLowerCase().includes(q) ||
        n.howToUse.toLowerCase().includes(q)
    );
  }, [handbookSearch]);

  const handleOpenModule = (tab: string, qcSubTab?: 'iqc' | 'pqc' | 'oqc' | 'color_change' | 'supplier_monitoring') => {
    if (onNavigateTab) {
      onNavigateTab(tab, qcSubTab);
    }
  };

  const renderTierNodeCard = (node: ProcessNodeConfig, showRightArrow = false) => {
    const Icon = node.icon;
    const isActive = selectedNodeId === node.id;
    const stat = liveMetrics.byNode[node.id];
    const hasAlert = Boolean(stat?.alertLabel);

    return (
      <div key={node.id} className="relative flex items-stretch">
        <button
          type="button"
          onClick={() => setSelectedNodeId(node.id)}
          className={`w-full text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
            isActive
              ? 'bg-blue-50/70 border-blue-600 shadow-sm ring-2 ring-blue-500/15'
              : hasAlert
                ? 'bg-white border-rose-300 hover:border-blue-500 shadow-2xs'
                : 'bg-white border-slate-300 hover:border-blue-500 shadow-2xs'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`p-1.5 rounded-lg border shrink-0 ${
                  isActive ? 'bg-blue-600 text-white border-blue-700' : 'bg-slate-50 text-blue-600 border-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-black font-mono uppercase tracking-wider text-slate-500 truncate">
                {node.code}
              </span>
            </div>
            {hasAlert ? (
              <span className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-extrabold whitespace-nowrap shrink-0">
                {stat.alertLabel}
              </span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0" title="Đang ổn định" />
            )}
          </div>

          <div>
            <div className={`text-xs font-extrabold leading-snug ${isActive ? 'text-blue-800' : 'text-slate-900'}`}>
              {node.shortTitle}
            </div>
            <div className="text-[11px] font-bold text-slate-700 font-mono mt-1 truncate">
              {stat?.primary || '—'}
            </div>
            <div className="text-[10.5px] text-slate-500 truncate">
              {stat?.secondary || ''}
            </div>
          </div>
        </button>

        {showRightArrow && (
          <div className="hidden xl:flex items-center justify-center -mr-2.5 z-10 pointer-events-none">
            <div className="w-5 h-5 rounded-full bg-white border border-slate-300 text-blue-600 flex items-center justify-center shadow-2xs">
              <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5" id="qms_observation_workflow_view">
      {/* 1. HEADER — ĐỒNG BỘ PHONG CÁCH BÁO CÁO & PHẢN ÁNH KHÁCH HÀNG */}
      <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-extrabold uppercase tracking-wider">
              DKBike • Xe cho cả gia đình
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-bold">
              Công ty TNHH Xe điện DK Việt Nhật
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
              ISO 9001:2015 • DK QMS 2026
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-600 shrink-0" />
            Bản Đồ Vận Hành Chu Trình Chất Lượng QMS (3 Tầng)
          </h2>
          <p className="text-xs text-slate-500 max-w-3xl">
            Bản đồ tương tác quá trình sống của <strong>Phòng Quản lý chất lượng (QLCL)</strong> — đồng bộ số liệu thật thời gian thực, phát hiện điểm nghẽn, nhảy thẳng vào từng phân hệ và đào tạo nhân sự mới.
          </p>
        </div>

        {/* Lối tắt nhanh sang /bm và /lk */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/bm"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-300 text-slate-800 text-xs font-extrabold flex items-center gap-1.5 transition"
            title="Mở Trung tâm Biểu mẫu & 8 Bản giao nhiệm vụ (/bm)"
          >
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            <span>Biểu mẫu (/bm)</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </a>
          <a
            href="/lk"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-300 text-slate-800 text-xs font-extrabold flex items-center gap-1.5 transition"
            title="Mở Danh mục Linh kiện BOM (/lk)"
          >
            <Package className="w-3.5 h-3.5 text-blue-600" />
            <span>Danh mục LK (/lk)</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </a>
        </div>
      </div>

      {/* 2. THANH CHUYỂN 2 TAB CHÍNH */}
      <div className="flex flex-col sm:flex-row border-2 border-slate-300 gap-1.5 bg-slate-100 p-1.5 rounded-xl shadow-xs">
        <button
          type="button"
          onClick={() => setSelectedSubTab('map')}
          className={`flex-1 py-2.5 px-3 text-center rounded-lg text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            selectedSubTab === 'map'
              ? 'bg-blue-600 text-white shadow-sm border border-blue-700'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>1. Sơ đồ Quy trình 3 Tầng (Số liệu sống)</span>
        </button>
        <button
          type="button"
          onClick={() => setSelectedSubTab('handbook')}
          className={`flex-1 py-2.5 px-3 text-center rounded-lg text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            selectedSubTab === 'handbook'
              ? 'bg-blue-600 text-white shadow-sm border border-blue-700'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>2. Cẩm nang Phân hệ &amp; Luồng liên thông (2026)</span>
        </button>
      </div>

      {/* ==================== TAB 1: SƠ ĐỒ QUY TRÌNH 3 TẦNG (LIVE) ==================== */}
      {selectedSubTab === 'map' && (
        <div className="space-y-5">
          {/* Thanh cảnh báo điểm nghẽn thực tế (nếu có) */}
          {liveMetrics.bottlenecks.length > 0 ? (
            <div className="bg-rose-50/70 border-2 border-rose-200 rounded-2xl p-3.5 flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-800 mr-1">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Điểm nghẽn cần chú ý ngay ({liveMetrics.bottlenecks.length}):</span>
              </div>
              {liveMetrics.bottlenecks.map((b, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedNodeId(b.nodeId)}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 border border-rose-300 text-rose-800 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                  title="Bấm để xem chi tiết công đoạn này"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                  <span>{b.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-3.5 flex items-center gap-2 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Toàn bộ chuỗi QMS hiện đang ổn định — chưa phát hiện điểm nghẽn quá hạn hay hồ sơ tồn đọng nghiêm trọng.</span>
            </div>
          )}

          {/* BẢN ĐỒ 3 TẦNG CHUẨN ISO 9001 */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-blue-600" />
                Bản đồ tương tác 13 công đoạn theo 3 tầng quản trị
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">
                Bấm vào bất kỳ ô nào để xem quy trình chi tiết &amp; mở nhanh phân hệ
              </span>
            </div>

            {/* TẦNG 1: HOẠCH ĐỊNH & ĐIỀU HÀNH */}
            <div className="bg-blue-50/40 border border-blue-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-800">
                  Tầng 1 • Hoạch định, Điều hành &amp; Đánh giá KPI (Plan / Check)
                </span>
                <span className="text-[10.5px] font-semibold text-blue-600">Định hướng mục tiêu &amp; Tổng hợp Ban Giám đốc</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {tier1Nodes.map(node => renderTierNodeCard(node, false))}
              </div>
            </div>

            {/* TẦNG 2: CHUỖI KIỂM SOÁT SẢN PHẨM & THỊ TRƯỜNG */}
            <div className="bg-slate-50 border border-slate-300 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800">
                  Tầng 2 • Chuỗi Kiểm soát Sản phẩm &amp; Thị trường (Core Value Chain)
                </span>
                <span className="text-[10.5px] font-semibold text-slate-500">PTSP → NCC/SQC → IQC → PQC → OQC → Thị trường</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                {tier2Nodes.map((node, idx) => renderTierNodeCard(node, idx < tier2Nodes.length - 1))}
              </div>
            </div>

            {/* TẦNG 3: HỖ TRỢ & CẢI TIẾN KHÉP KÍN */}
            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Tầng 3 • Hỗ trợ Kỹ thuật, Khắc phục &amp; Cải tiến (Support &amp; Act)
                </span>
                <span className="text-[10.5px] font-semibold text-slate-500">Đóng lỗi tận gốc, bảo trì thiết bị &amp; kiểm soát chi phí</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {tier3Nodes.map(node => renderTierNodeCard(node, false))}
              </div>
            </div>
          </div>

          {/* KHUNG CHI TIẾT CÔNG ĐOẠN ĐANG CHỌN */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm overflow-hidden">
            <div className="bg-slate-100 border-b-2 border-slate-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-xs shrink-0">
                  <SelectedIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black font-mono uppercase ${selectedNode.accentBadge}`}>
                      {selectedNode.code}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">{selectedNode.sub}</span>
                    {selectedStat?.alertLabel && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-extrabold">
                        Cảnh báo: {selectedStat.alertLabel}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
                    {selectedNode.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-1">
                    <span className="flex items-center gap-1 font-semibold">
                      <User className="w-3.5 h-3.5 text-blue-600" />
                      Phụ trách: <strong className="text-slate-900">{selectedNode.owner}</strong>
                    </span>
                    <span className="font-mono text-blue-700 font-bold">
                      Thực tế: {selectedStat?.primary} ({selectedStat?.secondary})
                    </span>
                  </div>
                </div>
              </div>

              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => handleOpenModule(selectedNode.targetTab, selectedNode.targetQcSubTab)}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer shrink-0"
                >
                  <span>Mở phân hệ này ngay</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Cột 1: Mục tiêu & Tiêu chuẩn */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wide text-slate-800 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-blue-600" />
                  1. Mục tiêu &amp; Tiêu chuẩn
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{selectedNode.desc}</p>
                <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                  <strong className="text-blue-700">Tiêu chuẩn áp dụng:</strong> {selectedNode.standards}
                </div>
              </div>

              {/* Cột 2: Thao tác chuẩn trên DK QMS */}
              <div className="bg-blue-50/40 border border-blue-200 rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wide text-blue-900 flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                  2. Hướng dẫn thao tác chuẩn
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">{selectedNode.howToUse}</p>
                <div className="pt-2 border-t border-blue-200/70 space-y-1 text-[11px] text-slate-700">
                  <div><strong>Đầu vào:</strong> {selectedNode.inputs}</div>
                  <div><strong>Đầu ra:</strong> {selectedNode.outputs}</div>
                </div>
              </div>

              {/* Cột 3: Liên thông dữ liệu */}
              <div className="bg-emerald-50/40 border border-emerald-200 rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wide text-emerald-900 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-emerald-600" />
                  3. Liên thông dữ liệu khép kín
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">{selectedNode.connections}</p>
                {selectedNode.id === 'reports_kpi' && onNavigateTab && (
                  <div className="pt-2 border-t border-emerald-200/70 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenModule('dashboard')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-blue-500 text-xs font-bold text-slate-800 cursor-pointer"
                    >
                      Mở Báo cáo ↗
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenModule('kpi_dashboard')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-blue-500 text-xs font-bold text-slate-800 cursor-pointer"
                    >
                      Mở KPI QLCL ↗
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: CẨM NANG PHÂN HỆ & LUỒNG LIÊN THÔNG (2026) ==================== */}
      {selectedSubTab === 'handbook' && (
        <div className="space-y-5">
          {/* Danh mục 13 phân hệ hiện hành + Tìm kiếm */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-blue-600" />
                  Cẩm nang 13 Phân hệ Nghiệp vụ DK QMS (Cập nhật 2026)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tra cứu nhanh chức năng, nhân sự phụ trách và cách sử dụng của từng phân hệ cho nhân sự mới &amp; đánh giá ISO 9001.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={handbookSearch}
                  onChange={e => setHandbookSearch(e.target.value)}
                  placeholder="Tìm tên phân hệ, nhân sự, tính năng..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredHandbookNodes.map(node => {
                const Icon = node.icon;
                const stat = liveMetrics.byNode[node.id];
                return (
                  <div
                    key={node.id}
                    className="bg-white rounded-xl border-2 border-slate-200 hover:border-blue-500 p-4 shadow-2xs transition flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black font-mono uppercase ${node.accentBadge}`}>
                          {node.code}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-500">
                          {stat?.primary}
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                        <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{node.title}</span>
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{node.desc}</p>
                      <div className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2">
                        <strong className="text-slate-900">Thao tác chính:</strong> {node.howToUse}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-600 truncate" title={node.owner}>
                        👤 {node.owner}
                      </span>
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => handleOpenModule(node.targetTab, node.targetQcSubTab)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 text-[11px] font-extrabold transition cursor-pointer shrink-0"
                        >
                          Mở ngay ↗
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bảng Luồng Liên Thông Dữ Liệu Tự Động */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm overflow-hidden">
            <div className="bg-slate-100 border-b-2 border-slate-300 px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-600" />
                6 Luồng Liên Thông Dữ Liệu Tự Động Trong DK QMS
              </h3>
              <span className="text-[11px] font-bold text-slate-500">Khép kín không nhập lặp 2 nơi</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 text-xs font-extrabold uppercase">
                  <tr>
                    <th className="p-3 w-56">Nguồn phát sinh</th>
                    <th className="p-3 w-56">Phân hệ tiếp nhận</th>
                    <th className="p-3">Cơ chế đồng bộ &amp; Giá trị quản trị</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {DATA_FLOW_LINKS.map((link, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-3 font-extrabold text-slate-900">{link.from}</td>
                      <td className="p-3 font-bold text-blue-700 flex items-center gap-1.5">
                        <ArrowRight className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                        <span>{link.to}</span>
                      </td>
                      <td className="p-3 text-slate-700 leading-relaxed">{link.mechanism}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* FAQ Vận hành 2026 */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 sm:p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-blue-600" />
              Câu hỏi thường gặp khi vận hành DK QMS (2026)
            </h3>
            <div className="space-y-2">
              {FAQ_2026.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={idx} className="border border-slate-300 rounded-xl overflow-hidden bg-white">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full text-left px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                        <FlaskConical className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        {faq.q}
                      </span>
                      <ChevronRight className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${isOpen ? 'rotate-90' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-3 pt-1 text-xs text-slate-700 leading-relaxed border-t border-slate-200 bg-slate-50/70">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Footer thương hiệu chuẩn */}
      <div className="text-center text-[11px] text-slate-500 font-semibold">
        Công ty TNHH Xe điện DK Việt Nhật — <strong>DKBike</strong> (<em>Xe cho cả gia đình</em>) • Phòng Quản lý chất lượng (QLCL / DK QMS)
      </div>
    </div>
  );
}
