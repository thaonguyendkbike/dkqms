import React, { useMemo, useState } from 'react';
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
  owner: string;
  standards: string;
  targetTab: string;
  targetQcSubTab?: 'iqc' | 'pqc' | 'oqc' | 'color_change' | 'supplier_monitoring';
  desc: string;
  inputs: string;
  outputs: string;
  howToUse: string;
  connections: string;
}

const PROCESS_NODES: ProcessNodeConfig[] = [
  // TẦNG 1: HOẠCH ĐỊNH & ĐIỀU HÀNH
  {
    id: 'planning',
    tier: 'tier1_management',
    code: 'PLAN',
    title: 'Lập Kế hoạch Chất lượng Tổng thể',
    shortTitle: 'Lập Kế hoạch Tuần / Tháng',
    owner: 'Nguyễn Xuân Thao • Toàn phòng QLCL',
    standards: 'ISO 9001:2015 (6.2 & 8.1) • Chu kỳ Tuần / Tháng DKBike',
    targetTab: 'quality_planning',
    desc: 'Lập kế hoạch lắp ráp và nhập hàng để tự sinh kế hoạch kiểm soát PQC, OQC, IQC, SQC; quản trị bảng tác vụ 5 phân ban và Bảng giao ban có Mục tiêu, ưu tiên A/B/C và phân công nhiều nhân sự.',
    inputs: 'Kế hoạch lắp ráp, lịch nhập vật tư NCC, lỗi thực tế OQC, việc tồn kỳ trước và hồ sơ mở từ CAPA/PTSP/ECO/PAKH.',
    outputs: 'Kế hoạch kiểm soát PQC/OQC/IQC/SQC tự động, Bảng tác vụ giao ban và file Excel Kế hoạch 3 sheet.',
    howToUse: 'Chọn Tuần/Tháng, dùng nút Kế thừa kỳ trước hoặc Lấy việc từ hệ thống để nạp nhanh đầu việc, điền Mục tiêu, tích chọn người phụ trách và đẩy 1 bấm sang Báo cáo ngày.',
    connections: 'Liên thông 2 chiều với Báo cáo Tuần/Tháng, đẩy trực tiếp sang Báo cáo ngày QLCL và tự động chấm điểm KPI Phòng & 8 nhân sự.'
  },
  {
    id: 'daily_logs',
    tier: 'tier1_management',
    code: 'DAILY',
    title: 'Báo cáo ngày QLCL',
    shortTitle: 'Báo cáo ngày QLCL',
    owner: 'Toàn bộ 8 nhân sự Phòng QLCL',
    standards: 'Quy chế báo cáo cuối ngày • Đồng bộ Gmail gửi Ban Giám đốc',
    targetTab: 'daily_logs',
    desc: 'Ghi nhận công việc thực hiện trong ngày và kế hoạch ngày mai theo từng mảng QMS (IQC, PQC, OQC, SQC/QA, PTSP, Cải tiến, Bảo hành), sắp xếp theo ngày mới nhất đến cũ nhất.',
    inputs: 'Tác vụ đẩy từ Lập kế hoạch chất lượng và đầu việc kiểm tra thực tế hằng ngày của các tổ.',
    outputs: 'Nhật ký báo cáo ngày có % hoàn thành, file Excel báo cáo ngày và Email Báo cáo ngày gọn gàng gửi qua Gmail.',
    howToUse: 'Thêm đầu việc mới hoặc đẩy từ Lập kế hoạch, cập nhật thực tế đạt và tiến độ %, sau đó sang phân hệ Báo cáo để gửi Gmail (có nút ẩn/hiện mục 2. OQC).',
    connections: 'Tự động tổng hợp sang Báo cáo Ngày/Tuần/Tháng, cung cấp nhật trình SQC sang Nhà cung cấp và tính điểm KPI nhân sự.'
  },
  {
    id: 'reports_kpi',
    tier: 'tier1_management',
    code: 'BÁO CÁO & KPI',
    title: 'Báo cáo Tổng hợp & KPI Phòng QLCL',
    shortTitle: 'Báo cáo & KPI Phòng QLCL',
    owner: 'Nguyễn Xuân Thao (Trưởng phòng QLCL)',
    standards: '8 Bản giao nhiệm vụ (/bm) • KPI Phòng (35% Chung + 65% Chuyên môn)',
    targetTab: 'dashboard',
    desc: 'Tổng hợp Báo cáo Ngày (Gmail), Báo cáo Tuần, Báo cáo Tháng và Hệ thống đánh giá KPI Phòng + KPI 8 nhân sự tự động đối soát số liệu trực tiếp từ 10 phân hệ nghiệp vụ.',
    inputs: 'Dữ liệu thực tế thời gian thực từ IQC, PQC, OQC, SQC, CAPA, Phản ánh KH, ĐG LK lỗi, PTSP, Thiết bị, COPQ, Kế hoạch và Báo cáo ngày.',
    outputs: 'Email báo cáo ngày gọn gàng, Báo cáo Tuần/Tháng (Excel/In), Bảng điểm KPI Phòng & 8 nhân sự (Excel 4 sheet / PDF) có truy vết bản ghi gốc.',
    howToUse: 'Vào Báo cáo để gửi Báo cáo ngày hoặc xuất Báo cáo Tuần/Tháng; vào Chỉ tiêu & KPI để chọn kỳ Tháng/Quý/Năm và bấm vào từng chỉ số để đối soát bản ghi gốc.',
    connections: 'Tổng hợp toàn bộ kết quả vận hành toàn nhà máy, làm căn cứ điều chỉnh mục tiêu và kế hoạch chu kỳ tiếp theo.'
  },

  // TẦNG 2: CHUỖI KIỂM SOÁT SẢN PHẨM & THỊ TRƯỜNG
  {
    id: 'ptsp',
    tier: 'tier2_operations',
    code: 'BƯỚC 1 • PTSP',
    title: 'Phát triển Sản phẩm & Đánh giá Mẫu',
    shortTitle: '1. PTSP & Đánh giá Mẫu',
    owner: 'Nguyễn Xuân Thao (Phó bộ phận PTSP)',
    standards: 'Đánh giá xe mẫu & Chốt SOP • BBXN chất lượng 4 ngôn ngữ Việt–Trung–Anh',
    targetTab: 'ptsp',
    desc: 'Quản lý vòng đời Model mới / nâng cấp (xe mẫu, lỗi tồn đọng, linh kiện mới, checklist SOP) và lập Phiếu đánh giá linh kiện mẫu nhiều dòng từ các NCC chào hàng.',
    inputs: 'Xe mẫu thử nghiệm, linh kiện mẫu NCC chào hàng, file Excel danh sách linh kiện và thông số kỹ thuật.',
    outputs: 'Hồ sơ chốt mẫu chuẩn SOP, Phiếu ĐG linh kiện mẫu (xuất Excel 2 sheet có link ảnh gọn), Biên bản xác nhận NCC 4 phiên bản ngôn ngữ.',
    howToUse: 'Tab 1 theo dõi Model PTSP, ghi lỗi mẫu kèm ảnh và chốt SOP. Tab 2 lập 1 phiếu đánh giá nhiều linh kiện mẫu, tải ảnh cũ/mới, xuất Excel và in BBXN.',
    connections: 'Lỗi mẫu mở và phiếu ĐG mẫu kéo thẳng vào Lập kế hoạch Tuần/Tháng; mẫu chuẩn đã duyệt làm tiêu chuẩn đối chiếu cho IQC.'
  },
  {
    id: 'sqc_suppliers',
    tier: 'tier2_operations',
    code: 'BƯỚC 2 • NCC / SQC',
    title: 'Nhà cung cấp, Chỉ số PPM & SQC',
    shortTitle: '2. Nhà cung cấp & SQC',
    owner: 'Nguyễn Văn Diệm • Nguyễn Xuân Thao',
    standards: 'Xếp hạng PPM: A (<500) • B (<2.000) • C (<5.000) • D (≥5.000)',
    targetTab: 'suppliers',
    desc: 'Quản lý danh mục nhà cung cấp, tự động tính chỉ số lỗi PPM, xếp hạng chất lượng A/B/C/D và tổng hợp nhật trình giám sát sản xuất tại nhà xưởng đối tác (SQC).',
    inputs: 'Danh mục NCC chuẩn, dữ liệu kiểm nhập IQC, biên bản giám sát tại xưởng NCC (SQC) và nhật ký SQC từ Báo cáo ngày.',
    outputs: 'Bảng xếp hạng PPM Nhà cung cấp, hồ sơ giám sát SQC và cảnh báo NCC hạng C/D.',
    howToUse: 'Theo dõi xếp hạng PPM tại phân hệ Nhà cung cấp & PPM; ghi nhận kiểm tra nhà xưởng đối tác tại tab SQC trong phân hệ Nhập liệu IQC-PQC-OQC.',
    connections: 'Tự động nhận số liệu lỗi từ IQC để tính PPM, liên kết với Kế hoạch nhập hàng và truy cứu trách nhiệm CAPA/COPQ.'
  },
  {
    id: 'iqc',
    tier: 'tier2_operations',
    code: 'BƯỚC 3 • IQC',
    title: 'Kiểm nhập Linh kiện Đầu vào (IQC)',
    shortTitle: '3. Kiểm nhập IQC',
    owner: 'Đoàn Anh Hùng • Nguyễn Văn Diệm',
    standards: 'Lấy mẫu AQL ISO 2859-1 • Đối chiếu mẫu chuẩn PTSP & Danh mục BOM (/lk)',
    targetTab: 'quality_inspection_records',
    targetQcSubTab: 'iqc',
    desc: 'Kiểm tra ngoại quan, kích thước, tính năng điện – cơ khí cho toàn bộ lô linh kiện nhập kho trước khi cấp phát lên dây chuyền lắp ráp.',
    inputs: 'Phiếu nhập kho Ecount / file Excel chi tiết mua hàng, bảng tra cứu AQL ISO 2859-1 và mẫu chuẩn từ PTSP.',
    outputs: 'Phiếu kiểm tra IQC (kèm ảnh lưu Firebase Storage & in phiếu có ảnh), tỷ lệ lô hàng Đạt/Lỗi theo NCC.',
    howToUse: 'Vào Nhập liệu IQC-PQC-OQC, chọn Tab IQC, dùng Nhập Ecount hoặc Nạp chi tiết Excel, tra cứu cỡ mẫu AQL và ghi nhận kết quả Đạt/Lỗi kèm ảnh.',
    connections: 'Cập nhật tự động chỉ số PPM sang Nhà cung cấp, truyền dữ liệu về KPI Phòng QLCL (mảng NCC & IQC 15%) và Báo cáo Tuần/Tháng.'
  },
  {
    id: 'pqc',
    tier: 'tier2_operations',
    code: 'BƯỚC 4 • PQC',
    title: 'Kiểm soát Quá trình Lắp ráp (PQC)',
    shortTitle: '4. Kiểm soát chuyền PQC',
    owner: 'Hoàng Văn Phấn (Tổ trưởng PQC)',
    standards: 'SOP công đoạn lắp ráp & Chốt chặn phòng ngừa từ lỗi OQC',
    targetTab: 'quality_inspection_records',
    targetQcSubTab: 'pqc',
    desc: 'Giám sát tuân thủ thao tác trên dây chuyền lắp ráp (lực siết, đi dây, căn chỉnh nhựa/phanh/động cơ), phát hiện sớm và ngăn chặn lỗi lặp lại ngay tại công đoạn.',
    inputs: 'Kế hoạch PQC tự sinh theo Model lắp ráp, cảnh báo lỗi lặp lại từ OQC và tiêu chuẩn công đoạn SOP.',
    outputs: 'Biên bản sự cố PQC (kèm ảnh hiện trường & in phiếu), trạng thái khắc phục tại chuyền.',
    howToUse: 'Vào Nhập liệu IQC-PQC-OQC, chọn Tab PQC, ghi nhận sự cố phát sinh trên chuyền kèm ảnh và cập nhật trạng thái cho đến khi đạt hoàn toàn.',
    connections: 'Nhận cảnh báo ngược tự động từ lỗi OQC trong Lập kế hoạch chất lượng; lỗi nghiêm trọng chuyển sang CAPA và tính điểm KPI (PQC & OQC 25%).'
  },
  {
    id: 'oqc',
    tier: 'tier2_operations',
    code: 'BƯỚC 5 • OQC',
    title: 'Nghiệm thu Xuất xưởng & Đổi màu xe',
    shortTitle: '5. Nghiệm thu OQC & Đổi màu',
    owner: 'Hà Khắc Việt • Liễu Tùng Lâm • Lành Xuân Hải',
    standards: 'QCVN 68 / Tiêu chuẩn xuất xưởng DKBike • Kiểm định 100% xe (FPY/Yield)',
    targetTab: 'quality_inspection_records',
    targetQcSubTab: 'oqc',
    desc: 'Kiểm định 100% xe thành phẩm cuối chuyền, theo dõi tỷ lệ đạt thẳng (FPY / Yield), phân tích Top lỗi theo Model, trình chiếu Tivi xưởng (TV Mode) và quản lý quét sêri đổi màu xe.',
    inputs: 'Xe thành phẩm cuối chuyền, Bảng mã xe OQC (nguồn danh mục Model toàn hệ thống) và lệnh đổi màu xe.',
    outputs: 'Hồ sơ KCS xuất xưởng, Dashboard OQC (TV Mode / Excel), danh sách bàn giao kho và Mục 2 trong Báo cáo ngày.',
    howToUse: 'Vào Tab OQC để ghi nhận KCS, xem Dashboard hoặc bật TV Mode; vào Tab Đổi màu xe để quét mã sêri hoặc nhập từ Excel.',
    connections: 'Tự động sinh Mục 2 Nghiệm thu OQC trong Báo cáo ngày (có nút ẩn/hiện), đẩy cảnh báo ngược lên PQC và đồng bộ danh mục Model toàn app.'
  },
  {
    id: 'market_defects',
    tier: 'tier2_operations',
    code: 'BƯỚC 6 • THỊ TRƯỜNG',
    title: 'Phản ánh Thị trường & Đánh giá LK lỗi',
    shortTitle: '6. Phản ánh KH & ĐG LK lỗi',
    owner: 'Trần Thế Quảng • Nguyễn Xuân Thao',
    standards: 'Biểu mẫu BM-KTTD-01 • Phân định Lỗi NCC / Lỗi SX / Lỗi KH',
    targetTab: 'defects',
    desc: 'Tiếp nhận phản ánh chất lượng từ Đại lý / Khách hàng trên toàn quốc và lập Biên bản thẩm định linh kiện lỗi (BM-KTTD-01) để phân định rõ trách nhiệm và hướng xử lý bảo hành.',
    inputs: 'Phản ánh lỗi từ đại lý/khách hàng, linh kiện bảo hành gửi về nhà máy và ảnh hiện trường lưu Firebase Storage.',
    outputs: 'Hồ sơ phản ánh thị trường (in phiếu kèm ảnh), Biên bản BM-KTTD-01 và thống kê tỷ lệ Lỗi NCC / SX / KH.',
    howToUse: 'Tab 1 ghi nhận phản ánh theo đại lý/model và theo dõi xử lý. Tab 2 lập đánh giá linh kiện lỗi BM-KTTD-01, in biên bản hoặc tạo nhanh hồ sơ CAPA.',
    connections: 'Tạo trực tiếp hồ sơ CAPA / Hành động cải tiến ECO, kéo vào Lập kế hoạch Tuần/Tháng và chấm điểm KPI mảng Bảo hành (15%).'
  },

  // TẦNG 3: HỖ TRỢ & CẢI TIẾN KHÉP KÍN
  {
    id: 'capa',
    tier: 'tier3_support',
    code: 'CAPA',
    title: 'Hồ sơ Khắc phục & Phòng ngừa (CAPA)',
    shortTitle: 'Hồ sơ CAPA',
    owner: 'Nguyễn Xuân Thao • Tổ trưởng liên quan',
    standards: 'ISO 9001:2015 (10.2) • Phân tích 5-Why & Xác nhận hiệu lực đóng hồ sơ',
    targetTab: 'tasks',
    desc: 'Quản lý toàn bộ biên bản khắc phục sự cố chất lượng trọng yếu từ IQC, PQC, OQC hoặc Thị trường; phân tích nguyên nhân gốc rễ, ấn định hạn và xác nhận đóng triệt để.',
    inputs: 'Lỗi nghiêm trọng/lặp lại từ IQC, PQC, OQC, Phản ánh khách hàng và Đánh giá linh kiện lỗi BM-KTTD-01.',
    outputs: 'Biên bản CAPA (dạng Bảng / Thẻ, in phiếu có ảnh minh chứng) và tỷ lệ đóng CAPA đúng hạn.',
    howToUse: 'Khai báo CAPA mới hoặc tạo trực tiếp từ Phản ánh KH / ĐG LK lỗi, cập nhật biện pháp khắc phục, đính ảnh kiểm chứng và đóng hồ sơ khi đạt hiệu lực.',
    connections: 'CAPA mở tự động hiện trên Lập kế hoạch chất lượng (Cột 2), Báo cáo Tuần/Tháng và tính điểm KPI Phòng QLCL.'
  },
  {
    id: 'eco',
    tier: 'tier3_support',
    code: 'ECO',
    title: 'Thay đổi Kỹ thuật & Cải tiến (ECO)',
    shortTitle: 'Thay đổi Kỹ thuật ECO',
    owner: 'Nguyễn Xuân Thao • Phòng Kỹ thuật / PTSP',
    standards: 'Kiểm soát thay đổi kỹ thuật & Đánh giá hiệu lực (cảnh báo nếu tái lỗi ≥ 3 lần)',
    targetTab: 'ecos',
    desc: 'Theo dõi các thay đổi thiết kế, vật liệu, dây chuyền, máy móc (ECO/ECR) và Bảng Hành động cải tiến liên kết với sự cố thị trường; tự động cảnh báo khi hiệu lực chưa đạt.',
    inputs: 'Đề xuất cải tiến từ CAPA, Phản ánh thị trường, kết quả đánh giá mẫu PTSP và tối ưu xưởng lắp ráp.',
    outputs: 'Hồ sơ ECO/ECR (kèm checklist đánh giá áp dụng & in phiếu có ảnh) và Bảng Hành động cải tiến.',
    howToUse: 'Lập hồ sơ ECO hoặc Hành động cải tiến, cập nhật tiến độ từ Chưa xử lý đến Đang thử nghiệm và Đã áp dụng, sau đó kiểm tra hiệu lực thực tế.',
    connections: 'Kéo thẳng sang Cột 5 của Lập kế hoạch chất lượng, khép kín vòng cải tiến quay lại chuẩn thiết kế PTSP và IQC/PQC/OQC.'
  },
  {
    id: 'equipment',
    tier: 'tier3_support',
    code: 'THIẾT BỊ',
    title: 'Thiết bị, Bảo trì & Chế tạo đồ gá',
    shortTitle: 'Thiết bị & Bảo trì',
    owner: 'Trần Thế Quảng • Kỹ thuật Thiết bị QLCL',
    standards: 'ISO 9001:2015 (7.1.5) • Kiểm soát thiết bị đo kiểm, bảo trì & đồ gá',
    targetTab: 'machinery_maintenance',
    desc: 'Quản lý danh mục máy móc thiết bị kiểm thử, lịch bảo trì/hiệu chuẩn, ghi nhận xử lý sự cố thiết bị và theo dõi các hạng mục chế tạo, sửa chữa đồ gá phục vụ sản xuất.',
    inputs: 'Hồ sơ thiết bị đo/kiểm thử, sự cố hỏng hóc phát sinh tại xưởng và yêu cầu chế tạo đồ gá KCS.',
    outputs: 'Nhật ký sự cố & bảo trì thiết bị, danh sách chế tạo sửa chữa và cảnh báo sự cố mở trên thanh Menu.',
    howToUse: 'Quản lý danh mục thiết bị, cập nhật lịch bảo trì định kỳ và ghi nhận xử lý sự cố cho đến khi hoàn tất.',
    connections: 'Hiển thị số sự cố mở trực tiếp trên thanh Menu và truyền số liệu chấm điểm KPI mảng Thiết bị (10%).'
  },
  {
    id: 'copq',
    tier: 'tier3_support',
    code: 'COPQ',
    title: 'Chi phí Chất lượng (COPQ)',
    shortTitle: 'Chi phí Chất lượng COPQ',
    owner: 'Nguyễn Xuân Thao • Phòng QLCL',
    standards: 'Phân bổ Tài khoản Kế toán (621, 622, 627, 641, 642) • Quy đổi VNĐ',
    targetTab: 'copq',
    desc: 'Theo dõi và lượng hóa thành tiền mọi chi phí phát sinh do lỗi chất lượng (nội bộ xưởng, nhà cung cấp, bảo hành thị trường, đầu tư phòng ngừa & 5S) theo tháng và tài khoản kế toán.',
    inputs: 'Chi phí sửa chữa/rework, linh kiện hỏng, chi phí bảo hành đại lý và chi phí đầu tư kiểm soát chất lượng.',
    outputs: 'Bảng kê chi phí COPQ chuẩn hóa TK Kế toán, Dashboard phân tích theo tháng/nhóm và file Excel.',
    howToUse: 'Bấm Nhập chi phí để ghi nhận bảng kê nhiều dòng, dùng Chuẩn hóa TK Kế toán, theo dõi Dashboard hoặc xuất Excel báo cáo.',
    connections: 'Hiển thị tổng lũy kế trực tiếp trên thanh Menu, tổng hợp vào Báo cáo Tuần/Tháng để ưu tiên cải tiến ECO hiệu quả nhất.'
  }
];

const DATA_FLOW_LINKS = [
  {
    from: 'Nghiệm thu OQC (Lỗi thực tế)',
    to: 'Lập kế hoạch CL (PQC) & Báo cáo ngày',
    mechanism: 'Tự động cảnh báo chốt chặn lỗi lặp lại lên bảng kế hoạch PQC theo Model và tự tạo Mục 2 trong Email Báo cáo ngày (có nút ẩn/hiện).'
  },
  {
    from: 'Lập kế hoạch Chất lượng (Tuần / Tháng)',
    to: 'Báo cáo ngày • Báo cáo Tuần/Tháng • KPI QLCL',
    mechanism: 'Đẩy 1 bấm sang Báo cáo ngày QLCL; tự động đổ vào bảng Tác vụ của ReportsHub (có Mục tiêu & tên ngắn gọn) và chấm điểm KPI 8 nhân sự.'
  },
  {
    from: 'IQC (Phiếu kiểm nhập) & SQC (Báo cáo ngày)',
    to: 'Nhà cung cấp & Xếp hạng PPM',
    mechanism: 'Tổng hợp tự động số lượng nhập / số lỗi từ IQC để tính PPM và phân hạng A/B/C/D; gom nhật trình SQC theo tên đối tác.'
  },
  {
    from: 'Phản ánh Thị trường & ĐG LK lỗi (BM-KTTD-01)',
    to: 'Hồ sơ CAPA → Thay đổi kỹ thuật ECO',
    mechanism: 'Tạo nhanh CAPA trực tiếp từ biên bản lỗi; theo dõi hiệu lực ECO và tự cảnh báo nếu lỗi cùng loại tái phát từ 3 lần sau ngày áp dụng.'
  },
  {
    from: 'PTSP (Model mới & Đánh giá LK mẫu)',
    to: 'Lập kế hoạch CL & Tiêu chuẩn IQC',
    mechanism: 'Kéo lỗi mẫu mở / phiếu ĐG mẫu chưa đạt vào Kế hoạch tuần/tháng; xuất Excel 2 sheet & in BBXN 4 ngôn ngữ Việt–Trung–Anh chốt chuẩn với NCC.'
  },
  {
    from: 'Toàn bộ phân hệ (Ảnh & Lưu trữ)',
    to: 'Firebase Storage • SafeStorage • Cloud Realtime',
    mechanism: 'Toàn bộ ảnh đính kèm lưu lên Firebase Storage (in phiếu đều có ảnh); dữ liệu chữ bảo vệ bởi SafeStorage + cờ isDirty và đồng bộ realtime giữa các máy.'
  }
];

const FAQ_2026 = [
  {
    q: 'Quy trình chuẩn khi phát sinh sự cố chất lượng nghiêm trọng từ Thị trường hoặc Xưởng là gì?',
    a: 'Bước 1: Ghi nhận sự cố tại Phản ánh Thị trường (hoặc IQC/PQC/OQC) kèm ảnh chụp. Bước 2: Nếu là linh kiện bảo hành gửi về, lập biên bản thẩm định BM-KTTD-01 để phân định Lỗi NCC / SX / KH. Bước 3: Mở hồ sơ CAPA xác định nguyên nhân gốc và hạn xử lý. Bước 4: Nếu cần sửa thiết kế/vật liệu/quy trình, ban hành ECO và đưa vào Lập kế hoạch Chất lượng để theo dõi đến khi đạt hiệu lực.'
  },
  {
    q: 'Làm sao lập Kế hoạch Tuần/Tháng nhanh mà không phải gõ lại việc cũ?',
    a: 'Trong phân hệ Lập kế hoạch Chất lượng Tổng thể, dùng nút Kế thừa tuần trước / tháng trước để kéo toàn bộ việc chưa xong sang cột 1. Tồn đọng; dùng nút Lấy việc từ hệ thống để tích chọn nhanh CAPA mở, lỗi mẫu PTSP, ECO và Phản ánh KH. Khi nhập mới chỉ cần điền Mục tiêu, tích chọn 1 hoặc nhiều người phụ trách, chọn ưu tiên A/B/C và bấm Lưu & Thêm tiếp.'
  },
  {
    q: 'Danh mục Dòng xe (Model), Danh mục Linh kiện và Biểu mẫu dùng chung lấy ở đâu?',
    a: 'Danh sách Dòng xe (Model) toàn hệ thống đồng bộ tự động từ Bảng mã xe OQC (trong tab OQC của phân hệ Nhập liệu). Danh mục Linh kiện BOM tra cứu tại /lk và toàn bộ 8 Bản giao nhiệm vụ / Biểu mẫu quản lý tại /bm.'
  },
  {
    q: 'Dữ liệu và hình ảnh được lưu trữ, đồng bộ giữa các máy như thế nào?',
    a: 'Mọi bản ghi lưu cục bộ an toàn qua SafeStorage (có cờ bảo vệ isDirty) và đồng bộ thời gian thực qua Firestore Cloud. Toàn bộ ảnh tải lên được lưu trên Firebase Storage nên không gây tràn bộ nhớ trình duyệt và luôn hiển thị đầy đủ khi in phiếu.'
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
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [handbookSearch, setHandbookSearch] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const todayYmd = getLocalYmd(new Date());

  const liveMetrics = useMemo(() => {
    const openPlanTasks = planningTasks.filter((t: any) => t?.status !== 'Completed');
    const overduePlanTasks = openPlanTasks.filter(
      (t: any) => t?.deadline && /^\d{4}-\d{2}-\d{2}$/.test(String(t.deadline).trim()) && String(t.deadline).trim() < todayYmd
    );

    const todayDmy = todayYmd.split('-').reverse().join('/');
    const todayLogsCount = dailyLogs.filter((l: any) => l?.date === todayDmy || l?.date === todayYmd).length;

    const openPtspIssues = ptspModels.reduce(
      (acc: number, m: any) => acc + (Array.isArray(m?.issues) ? m.issues.filter((i: any) => i?.status !== 'Đã chốt').length : 0),
      0
    );
    const pendingSampleSheets = ptspSampleEvaluations.filter((s: any) => s?.overallConclusion !== 'Đạt (Duyệt mẫu)').length;

    const iqcTotal = iqcRecords.length;
    const iqcFailed = iqcRecords.filter((r: any) => r?.result === 'Lỗi').length;
    const iqcPassRate = iqcTotal > 0 ? (((iqcTotal - iqcFailed) / iqcTotal) * 100).toFixed(1) : '—';

    const pqcTotal = pqcRecords.length;
    const pqcActive = pqcRecords.filter((r: any) => r?.status === 'Đang cải tiến').length;

    const oqcTotal = oqcRecords.length;
    const oqcFailed = oqcRecords.filter((r: any) => r?.status === 'Lỗi').length;
    const oqcYield = oqcTotal > 0 ? (((oqcTotal - oqcFailed) / oqcTotal) * 100).toFixed(1) : '—';

    const openDefects = defects.filter((d: any) => {
      const st = String(d?.status || '').toLowerCase();
      return !st.includes('đã đóng') && !st.includes('đã xử lý') && !st.includes('hoàn thành');
    }).length;

    const openCapas = capas.filter((c: any) => {
      const st = String(c?.status || c?.Status || '').toLowerCase();
      return !st.includes('đóng') && !st.includes('closed') && !st.includes('hoàn thành');
    }).length;

    const activeEcos = ecos.filter((e: any) => {
      const st = String(e?.status || '').toLowerCase();
      return (!st.includes('đã áp dụng') && !st.includes('executed')) || Boolean(e?.isIneffective);
    }).length;
    const ineffectiveEcos = ecos.filter((e: any) => Boolean(e?.isIneffective)).length;

    const openEquipIncidents = equipmentIncidents.filter((e: any) => e?.status !== 'Resolved').length;

    const totalCopqMillion = copqs.reduce((sum: number, c: any) => {
      if (c?.totalAmount !== undefined) return sum + (Number(c.totalAmount) || 0) / 1_000_000;
      if (c?.quantity !== undefined && c?.unitPrice !== undefined) {
        return sum + ((Number(c.quantity) || 0) * (Number(c.unitPrice) || 0)) / 1_000_000;
      }
      return sum + (Number(c?.amount) || 0);
    }, 0);

    const byNode: Record<string, { primary: string; secondary: string; alertLabel?: string }> = {
      planning: {
        primary: `${planningTasks.length} tác vụ`,
        secondary: `${openPlanTasks.length} chưa hoàn thành`,
        alertLabel: overduePlanTasks.length > 0 ? `${overduePlanTasks.length} quá hạn` : undefined
      },
      daily_logs: {
        primary: `${dailyLogs.length} bản ghi`,
        secondary: `Hôm nay: ${todayLogsCount} việc`
      },
      reports_kpi: {
        primary: `${staff.length || 8} nhân sự`,
        secondary: `${models.length} dòng xe theo dõi`
      },
      ptsp: {
        primary: `${ptspModels.length} model • ${ptspSampleEvaluations.length} phiếu mẫu`,
        secondary: `${pendingSampleSheets} phiếu đang đánh giá`,
        alertLabel: openPtspIssues > 0 ? `${openPtspIssues} lỗi mẫu mở` : undefined
      },
      sqc_suppliers: {
        primary: `${suppliers.length} nhà cung cấp`,
        secondary: `${supplierProductionAudits.length} đợt giám sát SQC`
      },
      iqc: {
        primary: `${iqcTotal} phiếu IQC`,
        secondary: iqcTotal > 0 ? `Tỷ lệ đạt ${iqcPassRate}%` : 'Chưa có dữ liệu',
        alertLabel: iqcFailed > 0 ? `${iqcFailed} lô lỗi` : undefined
      },
      pqc: {
        primary: `${pqcTotal} sự cố PQC`,
        secondary: pqcActive > 0 ? `${pqcActive} đang cải tiến` : 'Dây chuyền ổn định',
        alertLabel: pqcActive > 0 ? `${pqcActive} đang xử lý` : undefined
      },
      oqc: {
        primary: `${oqcTotal} xe KCS`,
        secondary: oqcTotal > 0 ? `Yield ${oqcYield}% • ${oqcColorChanges.length} đổi màu` : `${oqcColorChanges.length} đổi màu`,
        alertLabel: oqcTotal > 0 && Number(oqcYield) < 95 ? `Yield ${oqcYield}%` : undefined
      },
      market_defects: {
        primary: `${defects.length} PAKH • ${partEvaluations.length} ĐG LK`,
        secondary: openDefects > 0 ? `${openDefects} chưa đóng` : 'Đã xử lý hết',
        alertLabel: openDefects > 0 ? `${openDefects} chưa đóng` : undefined
      },
      capa: {
        primary: `${capas.length} hồ sơ CAPA`,
        secondary: openCapas > 0 ? `${openCapas} đang mở` : 'Đã đóng 100%',
        alertLabel: openCapas > 0 ? `${openCapas} CAPA mở` : undefined
      },
      eco: {
        primary: `${ecos.length} hồ sơ ECO`,
        secondary: `${activeEcos} đang triển khai`,
        alertLabel: ineffectiveEcos > 0 ? `${ineffectiveEcos} chưa đạt hiệu lực` : undefined
      },
      equipment: {
        primary: `${equipmentIncidents.length} sự cố thiết bị`,
        secondary: openEquipIncidents > 0 ? `${openEquipIncidents} chưa xong` : 'Thiết bị ổn định',
        alertLabel: openEquipIncidents > 0 ? `${openEquipIncidents} sự cố mở` : undefined
      },
      copq: {
        primary: `${totalCopqMillion.toFixed(1)} Tr VNĐ`,
        secondary: `${copqs.length} khoản chi phí`
      }
    };

    const bottlenecks = [
      overduePlanTasks.length > 0 && { nodeId: 'planning', label: `${overduePlanTasks.length} tác vụ kế hoạch quá hạn` },
      openCapas > 0 && { nodeId: 'capa', label: `${openCapas} hồ sơ CAPA đang mở` },
      openPtspIssues > 0 && { nodeId: 'ptsp', label: `${openPtspIssues} lỗi xe mẫu PTSP chưa chốt` },
      pqcActive > 0 && { nodeId: 'pqc', label: `${pqcActive} sự cố PQC đang cải tiến` },
      openDefects > 0 && { nodeId: 'market_defects', label: `${openDefects} phản ánh thị trường chưa đóng` },
      openEquipIncidents > 0 && { nodeId: 'equipment', label: `${openEquipIncidents} sự cố thiết bị mở` },
      ineffectiveEcos > 0 && { nodeId: 'eco', label: `${ineffectiveEcos} ECO hiệu lực chưa đạt` }
    ].filter(Boolean) as { nodeId: string; label: string }[];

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

  const tier1Nodes = PROCESS_NODES.filter(n => n.tier === 'tier1_management');
  const tier2Nodes = PROCESS_NODES.filter(n => n.tier === 'tier2_operations');
  const tier2Row1 = tier2Nodes.slice(0, 3);
  const tier2Row2 = tier2Nodes.slice(3, 6);
  const tier3Nodes = PROCESS_NODES.filter(n => n.tier === 'tier3_support');

  const handleToggleNode = (nodeId: string) => {
    setSelectedNodeId(prev => (prev === nodeId ? null : nodeId));
  };

  const handleSelectBottleneck = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    setTimeout(() => {
      const el = document.getElementById(`qms_node_${nodeId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 40);
  };

  const renderInlineDetailPanel = (nodesInRow: ProcessNodeConfig[]) => {
    if (!selectedNodeId) return null;
    const node = nodesInRow.find(n => n.id === selectedNodeId);
    if (!node) return null;
    const stat = liveMetrics.byNode[node.id];

    return (
      <div className="bg-white rounded-2xl border-2 border-blue-600 shadow-sm overflow-hidden">
        <div className="bg-blue-50/70 border-b-2 border-blue-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-extrabold uppercase tracking-wide text-blue-700">
              {node.code}
            </div>
            <h4 className="text-lg font-extrabold text-slate-900">
              {node.title}
            </h4>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
              <span>
                Phụ trách: <strong className="text-slate-900">{node.owner}</strong>
              </span>
              <span>
                Số liệu hiện tại: <strong className="text-blue-700">{stat?.primary}</strong> ({stat?.secondary})
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {node.id === 'reports_kpi' && onNavigateTab ? (
              <>
                <button
                  type="button"
                  onClick={() => handleOpenModule('dashboard')}
                  className="px-4 py-2 min-h-[42px] sm:min-h-0 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold shadow-sm transition cursor-pointer"
                >
                  Mở Báo cáo
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenModule('kpi_dashboard')}
                  className="px-4 py-2 min-h-[42px] sm:min-h-0 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-300 text-slate-800 text-sm font-extrabold transition cursor-pointer"
                >
                  Mở KPI QLCL
                </button>
              </>
            ) : onNavigateTab ? (
              <button
                type="button"
                onClick={() => handleOpenModule(node.targetTab, node.targetQcSubTab)}
                className="px-4 py-2 min-h-[42px] sm:min-h-0 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold shadow-sm transition cursor-pointer"
              >
                Mở phân hệ này
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setSelectedNodeId(null)}
              className="px-3.5 py-2 min-h-[42px] sm:min-h-0 rounded-xl bg-white hover:bg-slate-100 border-2 border-slate-300 text-slate-700 text-sm font-bold transition cursor-pointer"
            >
              Thu gọn
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="space-y-2">
            <h5 className="text-sm font-extrabold text-slate-900 uppercase">
              1. Mục tiêu &amp; Tiêu chuẩn
            </h5>
            <p className="text-sm text-slate-700 leading-relaxed">{node.desc}</p>
            <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
              <strong className="text-slate-800">Tiêu chuẩn:</strong> {node.standards}
            </p>
          </div>

          <div className="space-y-2">
            <h5 className="text-sm font-extrabold text-slate-900 uppercase">
              2. Hướng dẫn thao tác
            </h5>
            <p className="text-sm text-slate-700 leading-relaxed">{node.howToUse}</p>
            <div className="text-xs text-slate-600 pt-2 border-t border-slate-200 space-y-1">
              <div><strong className="text-slate-800">Đầu vào:</strong> {node.inputs}</div>
              <div><strong className="text-slate-800">Đầu ra:</strong> {node.outputs}</div>
            </div>
          </div>

          <div className="space-y-2">
            <h5 className="text-sm font-extrabold text-slate-900 uppercase">
              3. Liên thông dữ liệu
            </h5>
            <p className="text-sm text-slate-700 leading-relaxed">{node.connections}</p>
          </div>
        </div>
      </div>
    );
  };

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

  const renderNodeCard = (node: ProcessNodeConfig) => {
    const isActive = selectedNodeId === node.id;
    const stat = liveMetrics.byNode[node.id];
    const hasAlert = Boolean(stat?.alertLabel);

    return (
      <div key={node.id} className="space-y-3">
        <button
          id={`qms_node_${node.id}`}
          type="button"
          onClick={() => handleToggleNode(node.id)}
          className={`w-full text-left p-4 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between gap-2.5 shadow-sm ${
            isActive
              ? 'bg-blue-50/70 border-blue-600'
              : hasAlert
                ? 'bg-white border-rose-300 hover:border-blue-500'
                : 'bg-white border-slate-300 hover:border-blue-500'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              {node.code}
            </span>
            {hasAlert ? (
              <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-300 text-xs font-bold whitespace-nowrap">
                {stat.alertLabel}
              </span>
            ) : (
              <span className="text-xs font-bold text-emerald-700">Ổn định</span>
            )}
          </div>

          <div>
            <div className={`text-base font-extrabold leading-snug ${isActive ? 'text-blue-700' : 'text-slate-900'}`}>
              {node.shortTitle}
            </div>
            <div className="text-lg font-black text-slate-900 mt-1.5">
              {stat?.primary || '—'}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 mt-1.5 border-t border-slate-200 pt-1.5">
              <span className="truncate">{stat?.secondary || ''}</span>
              <span className={`shrink-0 font-bold ${isActive ? 'text-blue-700' : 'text-slate-400'}`}>
                {isActive ? 'Thu gọn ▴' : 'Xem chi tiết ▾'}
              </span>
            </div>
          </div>
        </button>
        {isActive && (
          <div className="md:hidden">
            {renderInlineDetailPanel([node])}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6" id="qms_observation_workflow_view">
      {/* 1. TIÊU ĐỀ PHÂN HỆ — GỌN SẠCH, KHÔNG ICON ĐẦU CHỮ */}
      <div className="bg-white rounded-2xl border-2 border-slate-300 p-5 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Sơ đồ Quy trình Chất lượng QMS (3 Tầng)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Công ty TNHH Xe điện DK Việt Nhật — DKBike • Phòng Quản lý chất lượng (QLCL / DK QMS)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/bm"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-300 text-slate-800 text-sm font-bold transition"
          >
            Biểu mẫu (/bm)
          </a>
          <a
            href="/lk"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-300 text-slate-800 text-sm font-bold transition"
          >
            Danh mục linh kiện (/lk)
          </a>
        </div>
      </div>

      {/* 2. THANH CHUYỂN TAB CON */}
      <div className="flex flex-col sm:flex-row border-2 border-slate-300 gap-1.5 bg-slate-100 p-1.5 rounded-xl">
        <button
          type="button"
          onClick={() => setSelectedSubTab('map')}
          className={`flex-1 py-2.5 px-4 text-center rounded-lg text-sm font-extrabold transition cursor-pointer ${
            selectedSubTab === 'map'
              ? 'bg-blue-600 text-white shadow-sm border border-blue-700'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
          }`}
        >
          Sơ đồ Quy trình 3 Tầng
        </button>
        <button
          type="button"
          onClick={() => setSelectedSubTab('handbook')}
          className={`flex-1 py-2.5 px-4 text-center rounded-lg text-sm font-extrabold transition cursor-pointer ${
            selectedSubTab === 'handbook'
              ? 'bg-blue-600 text-white shadow-sm border border-blue-700'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
          }`}
        >
          Cẩm nang Phân hệ &amp; Luồng liên thông
        </button>
      </div>

      {/* ==================== TAB 1: SƠ ĐỒ QUY TRÌNH 3 TẦNG ==================== */}
      {selectedSubTab === 'map' && (
        <div className="space-y-6">
          {/* Cảnh báo điểm nghẽn mở (nếu có) */}
          {liveMetrics.bottlenecks.length > 0 && (
            <div className="bg-white border-2 border-rose-300 rounded-2xl p-4 shadow-sm flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold text-rose-700 mr-1">
                Cần chú ý ({liveMetrics.bottlenecks.length}):
              </span>
              {liveMetrics.bottlenecks.map((b, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSelectBottleneck(b.nodeId)}
                  className="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-sm font-bold transition cursor-pointer"
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}

          {/* TẦNG 1: HOẠCH ĐỊNH & ĐIỀU HÀNH */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-700">
                Tầng 1 — Hoạch định, Điều hành &amp; Đánh giá KPI
              </h3>
              <span className="text-xs font-medium text-slate-500">
                Bấm vào thẻ bất kỳ để mở rộng xem chi tiết ngay tại chỗ
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {tier1Nodes.map(renderNodeCard)}
            </div>
            <div className="hidden md:block">
              {renderInlineDetailPanel(tier1Nodes)}
            </div>
          </div>

          {/* TẦNG 2: CHUỖI KIỂM SOÁT SẢN PHẨM & THỊ TRƯỜNG (2 HÀNG ĐỂ MỞ DROPDOWN NGAY DƯỚI HÀNG ĐANG BẤM) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-700">
                Tầng 2 — Chuỗi Kiểm soát Sản phẩm &amp; Thị trường
              </h3>
              <span className="text-xs font-medium text-slate-500">
                Thứ tự: 1. PTSP → 2. NCC/SQC → 3. IQC → 4. PQC → 5. OQC → 6. Thị trường
              </span>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {tier2Row1.map(renderNodeCard)}
              </div>
              <div className="hidden md:block">
                {renderInlineDetailPanel(tier2Row1)}
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {tier2Row2.map(renderNodeCard)}
              </div>
              <div className="hidden md:block">
                {renderInlineDetailPanel(tier2Row2)}
              </div>
            </div>
          </div>

          {/* TẦNG 3: HỖ TRỢ & CẢI TIẾN KHÉP KÍN */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-700">
              Tầng 3 — Hỗ trợ Kỹ thuật, Khắc phục &amp; Cải tiến
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {tier3Nodes.map(renderNodeCard)}
            </div>
            <div className="hidden md:block">
              {renderInlineDetailPanel(tier3Nodes)}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: CẨM NANG PHÂN HỆ & LUỒNG LIÊN THÔNG ==================== */}
      {selectedSubTab === 'handbook' && (
        <div className="space-y-6">
          {/* Danh mục 13 phân hệ hiện hành */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Cẩm nang 13 Phân hệ Nghiệp vụ DK QMS
                </h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  Tra cứu chức năng, nhân sự phụ trách và cách sử dụng chuẩn của từng phân hệ.
                </p>
              </div>
              <input
                type="text"
                value={handbookSearch}
                onChange={e => setHandbookSearch(e.target.value)}
                placeholder="Tìm tên phân hệ, nhân sự, tính năng..."
                className="w-full sm:w-80 min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm font-medium text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredHandbookNodes.map(node => {
                const stat = liveMetrics.byNode[node.id];
                return (
                  <div
                    key={node.id}
                    className="bg-white rounded-2xl border-2 border-slate-200 hover:border-blue-500 p-4 transition flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase text-blue-700">
                          {node.code}
                        </span>
                        <span className="text-xs font-bold text-slate-500">
                          {stat?.primary}
                        </span>
                      </div>
                      <h4 className="text-base font-extrabold text-slate-900">
                        {node.title}
                      </h4>
                      <p className="text-sm text-slate-700 leading-relaxed">{node.desc}</p>
                      <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 leading-relaxed">
                        <strong className="text-slate-900">Thao tác chính:</strong> {node.howToUse}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-600 truncate" title={node.owner}>
                        Phụ trách: {node.owner}
                      </span>
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => handleOpenModule(node.targetTab, node.targetQcSubTab)}
                          className="px-3.5 py-2 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold transition cursor-pointer shrink-0"
                        >
                          Mở phân hệ
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bảng 6 Luồng Liên Thông Dữ Liệu Tự Động */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm overflow-hidden">
            <div className="bg-slate-100 border-b-2 border-slate-300 px-5 py-3.5">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                Luồng liên thông dữ liệu tự động giữa các phân hệ
              </h3>
            </div>
            {/* Mobile Card View (<768px) */}
            <div className="md:hidden divide-y divide-slate-200">
              {DATA_FLOW_LINKS.map((link, idx) => (
                <div key={idx} className="p-4 space-y-1.5">
                  <div className="text-sm font-extrabold text-slate-900">{link.from}</div>
                  <div className="text-xs font-bold text-blue-700 flex items-center gap-1">
                    <span>→</span>
                    <span>{link.to}</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed pt-1">{link.mechanism}</p>
                </div>
              ))}
            </div>

            {/* Desktop Table View (>=768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 text-xs font-extrabold uppercase">
                  <tr>
                    <th className="p-3.5 w-64">Nguồn phát sinh</th>
                    <th className="p-3.5 w-64">Phân hệ tiếp nhận</th>
                    <th className="p-3.5">Cơ chế đồng bộ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {DATA_FLOW_LINKS.map((link, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-3.5 font-extrabold text-slate-900 align-top">{link.from}</td>
                      <td className="p-3.5 font-bold text-blue-700 align-top">{link.to}</td>
                      <td className="p-3.5 text-slate-700 leading-relaxed align-top">{link.mechanism}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Câu hỏi thường gặp */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-800">
              Câu hỏi thường gặp khi vận hành DK QMS
            </h3>
            <div className="space-y-2.5">
              {FAQ_2026.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={idx} className="border-2 border-slate-200 rounded-xl overflow-hidden bg-white">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="text-sm font-extrabold text-slate-900">{faq.q}</span>
                      <span className="text-base font-extrabold text-slate-500 shrink-0">
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 pt-2 text-sm text-slate-700 leading-relaxed border-t border-slate-200 bg-slate-50/70">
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
      <div className="text-center text-xs text-slate-500 font-semibold">
        Công ty TNHH Xe điện DK Việt Nhật — DKBike (Xe cho cả gia đình) • Phòng Quản lý chất lượng (QLCL / DK QMS)
      </div>
    </div>
  );
}
