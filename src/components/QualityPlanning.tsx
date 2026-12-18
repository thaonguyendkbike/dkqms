import { showQmsToast } from '../utils/qmsToast';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Fragment, useState, useMemo, FormEvent, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar,
  CalendarRange,
  Sparkles,
  ShieldAlert,
  TrendingUp,
  CheckCircle2,
  RefreshCw,
  Plus,
  Trash2,
  Check,
  User,
  Wrench,
  Clock,
  ChevronRight,
  FileCheck,
  AlertTriangle,
  Info,
  Layers,
  ArrowRightLeft,
  Settings,
  Truck,
  Cpu,
  Target,
  Edit,
  Workflow,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  ChevronDown,
  LayoutGrid,
  List,
  Copy,
  Search,
  Filter,
  Send,
  History,
  X
} from 'lucide-react';
import XLSXStyle from 'xlsx-js-style';
import { QualityStaff, DKBikeModel, Supplier, CAPA } from '../types';
import { safeStorage as localStorage } from '../safeStorage';
import { OQCRecord, deriveMasterModelsFromOqcPartCodes } from '../qualityTestData';
import { DAILY_LOG_DATA, DailyLogRecord } from '../dailyLogsData';
import {
  getMonthWeeks,
  getMonthWeekByNumber,
  getMonthWeekDayColumns,
  getWeekAndMonthFromDate as getWeekAndMonthFromDateUtil,
  getLocalYmd,
} from '../utils/dateUtils';

// Danh sách nhân viên lấy làm chuẩn từ hệ thống DKBike
const DEFAULT_STAFF: QualityStaff[] = [
  { id: 'STF-01', name: 'Nguyễn Xuân Thao', role: 'Trưởng phòng Quản lý chất lượng, phó bộ phận PTSP (QA/QC Head)', email: 'thaonguyendkbike@gmail.com' },
  { id: 'STF-02', name: 'Hà Khắc Việt', role: 'Phụ trách kiểm tra đầu ra (OQC Section Lead)', email: 'khacviet.ha@dkbike.vn' },
  { id: 'STF-03', name: 'Hoàng Văn Phấn', role: 'Tổ trưởng Tổ kiểm soát chất lượng lắp ráp (PQC Line Supervisor)', email: 'vanphan.hoang@dkbike.vn' },
  { id: 'STF-04', name: 'Đoàn Anh Hùng', role: 'Chuyên viên kiểm tra linh kiện đầu vào IQC', email: 'anhhung.doan@dkbike.vn' },
  { id: 'STF-05', name: 'Liễu Tùng Lâm', role: 'Sát hạch viên, nhân viên kiểm thử OQC', email: 'tunglam.lieu@dkbike.vn' },
  { id: 'STF-06', name: 'Lành Xuân Hải', role: 'Sát hạch viên, nhân viên kiểm thử OQC', email: 'xuanhai.lanh@dkbike.vn' },
  { id: 'STF-07', name: 'Nguyễn Văn Diệm', role: 'Kỹ sư giám sát quy trình, kiểm soát SQC/IQC Specialist', email: 'vandiem.nguyen@dkbike.vn' },
  { id: 'STF-15', name: 'Trần Thế Quảng', role: 'Nhân viên kỹ thuật (QLCL)', email: 'tranquangls1308@gmail.com' }
];

// Các model sản xuất thực tế tại nhà máy DKBike
const DEFAULT_MODELS = [
  { id: 'MDL-01', name: 'DK D2', status: 'Đang sản xuất' },
  { id: 'MDL-02', name: 'DK EZ3', status: 'Đang sản xuất' },
  { id: 'MDL-03', name: 'DK Gogo Smart', status: 'Đang sản xuất' },
  { id: 'MDL-04', name: 'DK Nova', status: 'Đang sản xuất' },
  { id: 'MDL-05', name: 'DK Roma SX V2', status: 'Đang sản xuất' },
  { id: 'MDL-06', name: 'DK S3', status: 'Đang sản xuất' },
  { id: 'MDL-07', name: 'DK V1', status: 'Đang sản xuất' },
  { id: 'MDL-08', name: 'DK V2', status: 'Đang sản xuất' }
];

// Danh sách nhà cung cấp linh kiện lớn liên kết trong hệ thống
const DEFAULT_SUPPLIERS = [
  { id: 'NCC-01', name: 'Nhà cung cấp Việt Nhật', material: 'Khung sườn, bát phuốc, chén bi' },
  { id: 'NCC-02', name: 'Nhà cung cấp Shin-Etsu', material: 'Rắc sạc đúc, vỏ nhựa cắm chịu nhiệt' },
  { id: 'NCC-03', name: 'Phụ tùng điện MOTO-DK', material: 'Động cơ điện, bộ điều tốc IC' },
  { id: 'NCC-04', name: 'Nhựa đúc Á Châu', material: 'Ốp nhựa đầu, yếm quây dập bavia' },
  { id: 'NCC-05', name: 'Ắc quy Chilwee Việt Nam', material: 'Lô ắc quy khô chì-axit' },
  { id: 'NCC-06', name: 'Taizhou Tianping Vehicle industry (CTy Thiên Bình)', material: 'Vành xe, nan hoa, đùm xe' },
  { id: 'NCC-07', name: 'Cty TNHH CT PTXGM ZHUAHAI (Giang Nam)', material: 'Cụm phanh dầu, đĩa phanh' },
  { id: 'NCC-08', name: 'Cty TNHH XNK Heli Bằng Tường_VN', material: 'Đèn pha LED, rắc kết nối nhôm' },
  { id: 'NCC-09', name: 'Nhà cung cấp Lương Huy', material: 'Gá để chân, giảm sóc sau' },
  { id: 'NCC-10', name: 'Công ty TNHH LICHUANG VIỆT NAM', material: 'Khung thép định hình, giảm chấn cổ' },
  { id: 'NCC-11', name: 'Công ty CP UNITED MOTOR Việt Nam (UMV)', material: 'Động cơ điện không chổi than' },
  { id: 'NCC-12', name: 'CTCPCN Sản xuất Lucky Bike', material: 'Xích tải, nhông xích' },
  { id: 'NCC-13', name: 'Công ty Hảo Vương (GN - khung)', material: 'Khung sườn hàn cơ khí' },
  { id: 'NCC-14', name: 'CÔNG TY TNHH NCI (VIỆT NAM)', material: 'Yên xe, da bọc cao cấp' },
  { id: 'NCC-15', name: 'CÔNG TY NHU BÌNH', material: 'Bộ chắn bùn nhựa composite' },
  { id: 'NCC-16', name: 'Cty TNHH TM và DV QUỐC TẾ THANH HÀ', material: 'Vỏ lót xích, hộp phụ tùng' },
  { id: 'NCC-17', name: 'CT TNHH CÔNG THƯƠNG TINH NHUỆ HƯNG YÊN', material: 'Cảng sau xe, giá đỡ hàng' },
  { id: 'NCC-18', name: 'Công ty TNHH Công nghệ cao Hồng Nhung', material: 'Sạc điện thông minh 12V-24V' },
  { id: 'NCC-19', name: 'Cty TNHH Công nghiệp Hoa Thái (Tem)', material: 'Tem nhãn chống lóa, đề can dán phủ' },
  { id: 'NCC-20', name: 'Công ty TNHH Thương Mại Và Dịch vụ Liên Hà', material: 'Gương chiếu hậu chống nhòe' },
  { id: 'NCC-21', name: 'Công ty Cao Su KENDA Việt Nam', material: 'Lốp không săm KENDA 10 inch' },
  { id: 'NCC-22', name: 'Cty CP Toàn Lực', material: 'Bộ sườn chịu lực inox' },
  { id: 'NCC-23', name: 'Cty CP Đúc CNC Việt Nam', material: 'Mâm đúc hợp kim nhôm nguyên bản' },
  { id: 'NCC-24', name: 'Công ty TNHH Liên Doanh Thiên Hoá', material: 'Dây cáp phanh, lõi thép bọc chống nước' }
];

// Bản đồ phân công chuyên môn chất lượng theo đúng chỉ định mới năm 2026
function getSupplierSpecialists(supplierName: string): { sqc: string; iqc: string } {
  if (!supplierName) {
    return { sqc: 'Nguyễn Văn Diệm', iqc: 'Đoàn Anh Hùng' };
  }
  const nameL = supplierName.toLowerCase();

  if (nameL.includes('tianping') || nameL.includes('thiên bình')) {
    return { sqc: 'Thao', iqc: 'Thao, Việt, Phấn' };
  }
  if (nameL.includes('zhuahai') || nameL.includes('giang nam')) {
    return { sqc: 'Thao', iqc: 'Thao, Việt, Phấn' };
  }
  if (nameL.includes('heli') || nameL.includes('bằng tường')) {
    return { sqc: 'Thao', iqc: 'Thao, Việt, Phấn' };
  }
  if (nameL.includes('lương huy')) {
    return { sqc: 'Thao', iqc: 'Phấn, Kiêm, Nhâm' };
  }
  if (nameL.includes('lichuang')) {
    return { sqc: 'Thao', iqc: 'Kiêm, Nhâm' };
  }
  if (nameL.includes('united motor') || nameL.includes('umv')) {
    return { sqc: 'Thao', iqc: 'Thao, Việt, Phấn, Sự' };
  }
  if (nameL.includes('lucky bike') || nameL.includes('luckybike')) {
    return { sqc: 'Xuyên', iqc: 'Long' };
  }
  if (nameL.includes('hảo vương') || nameL.includes('hao vuong')) {
    return { sqc: 'Thao', iqc: 'Việt, Phấn, Sự' };
  }
  if (nameL.includes('nci')) {
    return { sqc: 'Xuyên', iqc: 'Mến' };
  }
  if (nameL.includes('nhu bình') || nameL.includes('nhu binh')) {
    return { sqc: 'Xuyên', iqc: 'Mến' };
  }
  if (nameL.includes('thanh hà') || nameL.includes('thanh ha')) {
    return { sqc: 'Xuyên', iqc: 'Mến' };
  }
  if (nameL.includes('tinh nhuệ') || nameL.includes('hưng yên') || nameL.includes('tinh nhue') || nameL.includes('hung yen')) {
    return { sqc: 'Thao', iqc: 'Việt, Phấn, Sự, Tân' };
  }
  if (nameL.includes('hồng nhung') || nameL.includes('hong nhung')) {
    return { sqc: 'Thao', iqc: 'Việt, Mến' };
  }
  if (nameL.includes('hoa thái') || nameL.includes('hoa thai') || nameL.includes('tem')) {
    return { sqc: 'Xuyên', iqc: 'Mến' };
  }
  if (nameL.includes('liên hà') || nameL.includes('lien ha')) {
    return { sqc: 'Thao', iqc: 'Lỷ' };
  }
  if (nameL.includes('kenda')) {
    return { sqc: 'Thao', iqc: 'Sự' };
  }
  if (nameL.includes('toàn lực') || nameL.includes('toan luc')) {
    return { sqc: 'Thao', iqc: 'Phấn, Lỷ' };
  }
  if (nameL.includes('đúc cnc') || nameL.includes('duc cnc')) {
    return { sqc: 'Thao', iqc: 'Phấn, Lỷ' };
  }
  if (nameL.includes('thiên hoá') || nameL.includes('thiên hóa') || nameL.includes('thien hoa')) {
    return { sqc: 'Thao', iqc: 'Lâm' };
  }

  // Các nhà cung cấp cũ hệ thống giữ nguyên phân công mặc định
  if (nameL.includes('việt nhật') || nameL.includes('viet nhat')) {
    return { sqc: 'Nguyễn Văn Diệm', iqc: 'Đoàn Anh Hùng' };
  }
  if (nameL.includes('shin-etsu')) {
    return { sqc: 'Nguyễn Xuân Thao', iqc: 'Nguyễn Văn Diệm' };
  }
  if (nameL.includes('moto-dk')) {
    return { sqc: 'Nguyễn Văn Diệm', iqc: 'Nguyễn Văn Diệm' };
  }
  if (nameL.includes('á châu') || nameL.includes('a chau')) {
    return { sqc: 'Đoàn Anh Hùng', iqc: 'Đoàn Anh Hùng' };
  }

  return { sqc: 'Đoàn Anh Hùng', iqc: 'Kiểm định viên' };
}

// Lịch sử phát hiện lỗi thị trường / OQC kỳ trước để sử dụng trong cảnh báo thông minh PQC
const HISTORICAL_OQC_DEFECTS = [
  { model: 'DK Gogo Smart', defect: 'Sụt áp, sụt nguồn BMS đột ngột khi tải dốc cao', action: 'Yêu cầu PQC siết chặt lực kẹp tiếp tiếp điểm BMS 25N và sấy hạt keo keo phẳng đạt 65°C' },
  { model: 'DK Roma SX V2', defect: 'Rơ nhẹ trục cổ phuốc xe dốc hãm phanh gấp', action: 'Chú ý PQC kiểm tra lực ép thủy lực gá cổ phuốc chén bi đạt dung sai ±0.03mm' },
  { model: 'DK V2', defect: 'Lỗi rắc cắm sạc bị nóng chảy cao su bảo vệ khi sạc 15A', action: 'Thử nghiệm cắm rút sạc 100% lô rắc sạc đầu vào tại IQC, sấy nhiệt lò vòi súc đạt đúng chuẩn' }
];

// Hàm tự động sinh các hạng mục kiểm soát PQC thiết lập riêng cho từng dòng xe máy điện
const getDefaultControlItems = (model: string) => {
  const items: Array<{ id: string; type: 'incoming' | 'process'; name: string; frequencyDesc: string; explanation: string }> = [];
  const mLower = model.toLowerCase();

  if (mLower.includes('gogo')) {
    items.push({
      id: 'PQC-IN-GOGO',
      type: 'incoming',
      name: 'Kiểm soát chất lượng bộ đấu dây & sạc dự phòng đầu cực ắc quy xuất từ kho',
      frequencyDesc: '3 lượt / ca',
      explanation: 'Xử lý kiểm định độ khít, dập khuôn giắc kết nối nguồn trước khi bốc dỡ vào dây chuyền lắp ráp.'
    });
    items.push({
      id: 'PQC-PR-GOGO',
      type: 'process',
      name: 'Kiểm tra mô-men siết kẹp BMS và hơ lò sấy keo sáp chống nứt rụng rắc nối',
      frequencyDesc: '8 lượt / ca (Tăng cao do lịch sử cảnh báo lỗi sụt áp)',
      explanation: 'Giám sát siết kẹp lực 25N và sấy bọc dán epoxy bảo đảm tiếp tiếp điểm kín dính tuyệt đối, ngăn rủi ro sụt nguồn.'
    });
    items.push({
      id: 'PQC-PR-GOGO-2',
      type: 'process',
      name: 'Kiểm nghiệm thao tác gá đặt cách điện tấm chắn sườn khoang ắc quy',
      frequencyDesc: '4 lượt / ca',
      explanation: 'Giám sát kỹ thuật lắp màng lót cách điện sườn, hạn chế tối đa nguy cơ dập sát xước vỏ pin.'
    });
  } else if (mLower.includes('roma')) {
    items.push({
      id: 'PQC-IN-ROMA',
      type: 'incoming',
      name: 'Đo kiểm quang học bavia bệ cổ phuốc chén bi sườn xe mộc từ kho xuất',
      frequencyDesc: '3 lượt / ca',
      explanation: 'Kiểm định thủ công kích cỡ bệ đỡ, độ nhẵn bóng của bát phuốc chén mộc trước khi sơn mạ/lắp ráp.'
    });
    items.push({
      id: 'PQC-PR-ROMA',
      type: 'process',
      name: 'Thử áp lực ép thủy lực gá chén bát cổ phuốc (Chỉ tiêu ±0.03mm)',
      frequencyDesc: '6 lượt / ca (Tăng cao do lịch sử cảnh báo lỗi rơ cổ phuốc)',
      explanation: 'Bật định mức đập ép thủy lực, kiểm góc lái lệch và rơ cơ học phuốc bánh xe trước dốc dập phanh hãm.'
    });
    items.push({
      id: 'PQC-PR-ROMA-2',
      type: 'process',
      name: 'Hao chỉnh lực căng lò xo & kiểm tra dung dịch giảm chấn dầu thụt trước',
      frequencyDesc: '2 lượt / ca',
      explanation: 'Ráp thử hành trình nén nhô để định giá năng lực triệt rung lắc phuốc trước hâm phanh đột ngột.'
    });
  } else if (mLower.includes('volt') || mLower.includes('v2') || mLower.includes('v1')) {
    items.push({
      id: 'PQC-IN-VOLT',
      type: 'incoming',
      name: 'Kiểm tra độ dày tiết diện lõi đồng bộ dải dây dẫn điện xe Dòng V (DK V1, DK V2) từ kho',
      frequencyDesc: '3 lượt / ca',
      explanation: 'Đảm bảo lõi cáp truyền lực đạt tiêu chuẩn lõi lớn chịu tải an toàn.'
    });
    items.push({
      id: 'PQC-IN-VOLT-2',
      type: 'incoming',
      name: 'Thử cơ lý cắm rút nguội 100% lô rắc cắm sạc chịu nhiệt 15A nhập xưởng',
      frequencyDesc: '6 lượt / ca (Tăng cao do rủi ro nóng chảy rắc sạc)',
      explanation: 'Kiểm tra độ chặt mút rắc dán nếp đồng tiếp mát sạc dự trữ trước khi đưa lên sườn xe.'
    });
    items.push({
      id: 'PQC-PR-VOLT',
      type: 'process',
      name: 'Kiểm soát lò hơ sấy co sấy ống sáp keo Epoxy đầu rắc kết nối sạc',
      frequencyDesc: '6 lượt / ca (Tăng cao do lịch sử lỗi của rắc sạc sấy không chuẩn)',
      explanation: 'Giám sát kỹ thuật hơ sấy lò sấy đúng tiêu chuẩn 65°C liên tục 12 phút để keo đúc kết kết dính kiên cố.'
    });
  } else {
    items.push({
      id: `PQC-IN-${model}`,
      type: 'incoming',
      name: `Kiểm soát linh kiện kim loại lắp ráp cơ bản của dòng xe ${model}`,
      frequencyDesc: '2 lượt / ca',
      explanation: 'Sơ sát ngoại quan bề mặt, gỉ sét cục bộ, bavia ren lỗ bắt vít trước khi chuyển tới dây chuyền.'
    });
    items.push({
      id: `PQC-PR-${model}`,
      type: 'process',
      name: 'Kiểm tra lực siết tô vít điện bắn vít gá bắt khung bệ chính',
      frequencyDesc: '3 lượt / ca (Chuẩn SOP phòng ngừa)',
      explanation: 'Dùng tua-vít cân lực rà soát thử ngẫu nhiên mẻ bắn đảm bảo mô-men siết đúng thông số SOP.'
    });
  }
  return items;
};

// Hàm động sinh các hạng mục kiểm soát PQC thiết lập dựa trên dữ liệu lỗi OQC thực tế của từng dòng xe
const getDynamicControlItems = (model: string, matchingDefects: OQCRecord[]) => {
  const items: Array<{ id: string; type: 'incoming' | 'process'; name: string; frequencyDesc: string; explanation: string }> = [];

  if (matchingDefects.length > 0) {
    // Sắp xếp các lỗi theo tần suất xuất hiện (failedCount) từ cao xuống thấp
    const sortedDefects = [...matchingDefects].sort((a, b) => {
      const countA = typeof a.failedCount === 'number' ? a.failedCount : 0;
      const countB = typeof b.failedCount === 'number' ? b.failedCount : 0;
      return countB - countA;
    });

    // Chỉ lấy tối đa 3 lỗi có số lượng cao nhất
    const top3Defects = sortedDefects.slice(0, 3);

    // Có lỗi OQC thực tế! Sinh hạng mục kiểm soát đặc trưng dựa trên lỗi thực tế
    top3Defects.forEach((rec, index) => {
      const defectLower = (rec.defectDetail || '').toLowerCase();
      // Phân loại lỗi thuộc về 'incoming' (linh kiện đầu vào) hay 'process' (thao tác lắp ráp) dựa trên từ khoá
      const isIncoming = defectLower.includes('linh kiện') ||
        defectLower.includes('phụ tùng') ||
        defectLower.includes('bms') ||
        defectLower.includes('rắc cắm') ||
        defectLower.includes('pin') ||
        defectLower.includes('vỏ nhựa') ||
        defectLower.includes('ắc quy') ||
        defectLower.includes('đèn') ||
        defectLower.includes('má phanh');

      items.push({
        id: `PQC-OQC-ERR-${rec.id || index}`,
        type: isIncoming ? 'incoming' : 'process',
        name: `Kiểm soát ngăn ngừa lỗi KCS OQC thực tế: ${rec.defectDetail}`,
        frequencyDesc: `Top ${index + 1} lỗi nhiều nhất (${rec.failedCount} lượt) - ${rec.failedCount > 1 ? Math.min(rec.failedCount * 3, 10) : 5} lượt / ca`,
        explanation: `Biện pháp phòng ngừa triệt để lỗi xuất xưởng: "${rec.defectDetail}". Nguyên nhân gốc: ${rec.rootCause || 'Được báo cáo thực tế từ xưởng kiểm định'}. ${rec.treatment ? `Phương án xử lý: ${rec.treatment}` : 'Yêu cầu kiểm tra kỹ càng trước khi xuất xưởng và tu chuẩn lắp ráp.'}`
      });
    });
  } else {
    // Không có lỗi OQC thực tế, sinh ra các hạng mục cơ bản phòng ngừa dự phòng để không bỏ trống
    items.push({
      id: `PQC-STD-IN-${model.replace(/\s+/g, '')}`,
      type: 'incoming',
      name: `Kiểm soát linh kiện kim loại & cụm mạch kho của dòng xe ${model}`,
      frequencyDesc: '2 lượt / ca',
      explanation: 'Hạng mục chuẩn phòng ngừa (Hệ thống không ghi nhận lỗi OQC lỗi cũ). Kiểm tra ngoại quan bavia kim loại mộc trước khi phân bổ vào chuyền.'
    });
    items.push({
      id: `PQC-STD-PR-${model.replace(/\s+/g, '')}`,
      type: 'process',
      name: `Rà soát lực vặn mô-men siết ren sườn của dòng xe ${model}`,
      frequencyDesc: '3 lượt / ca',
      explanation: 'Hạng mục chuẩn phòng ngừa (Hệ thống không ghi nhận lỗi OQC lỗi cũ). Rà siết lực đòn xoắn bục cơ điện theo SOP.'
    });
  }
  return items;
};

// Interface cho Tác vụ quản lý kế hoạch
export interface QualityTask {
  id: string;
  section: 'backlog' | 'capa' | 'ptsp' | 'coordination' | 'eco';
  title: string;
  target?: string;
  assignee: string;
  deadline: string;
  status: 'Pending' | 'In_Progress' | 'Completed';
  priority: 'High' | 'Medium' | 'Low';
  notes?: string;
  evaluation?: string;
  modelOrSupplier?: string;
  pushedToDailyLogDate?: string;
  month?: number;
  year?: number;
  week?: string;
  updatedAt?: string;
}

export const getInitialQmsPlanningTasks = (month: number, year: number): QualityTask[] => {
  return [];
};

// Các hàm sinh dữ liệu kế hoạch mẫu thông minh khác biệt cho từng tuần / từng tháng để người dùng thấy sự thay đổi rõ rệt
function getDefaultWeeklyAssembly(year: number, month: number, week: string, masterModels: string[]) {
  return {};
}

function getDefaultMonthlyAssembly(year: number, month: number, masterModels: string[]) {
  return {};
}

function getDefaultWeeklySupply(year: number, month: number, week: string, masterSuppliers: string[]) {
  return {};
}

function getDefaultMonthlySupply(year: number, month: number, masterSuppliers: string[]) {
  return {};
}

const isStringArrayEqual = (a: string[], b: string[]): boolean => {
  if (a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
};

// Rút gọn họ tên nhân sự Việt Nam để hiển thị gọn gàng (VD: "Nguyễn Xuân Thao" -> "Thao")
function getShortPersonName(rawName: string): string {
  const clean = (rawName || '').trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  // Giữ nguyên nếu là tên phòng ban / tổ nhóm chung
  if (
    lower.startsWith('phòng ') ||
    lower.startsWith('ban ') ||
    lower.startsWith('tổ ') ||
    lower.startsWith('xưởng ') ||
    lower.startsWith('bp ') ||
    lower.includes('qlcl') ||
    lower.includes('kỹ thuật') ||
    lower.includes('sản xuất')
  ) {
    return clean;
  }
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return parts[parts.length - 1];
  }
  return clean;
}

function parseAssigneeList(raw?: string): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  raw
    .split(/[,;/|+&]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .forEach(item => {
      const k = item.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
    });
  return out;
}

function formatShortAssignees(raw?: string): string {
  const list = parseAssigneeList(raw);
  if (list.length === 0) return '';
  const shortList: string[] = [];
  const seen = new Set<string>();
  list.forEach(item => {
    const sh = getShortPersonName(item);
    const k = sh.toLowerCase();
    if (sh && !seen.has(k)) {
      seen.add(k);
      shortList.push(sh);
    }
  });
  return shortList.join(', ');
}

function assigneeIncludesPerson(raw: string | undefined, targetName: string): boolean {
  if (!raw || !targetName) return false;
  const targetFull = targetName.trim().toLowerCase();
  const targetShort = getShortPersonName(targetName).toLowerCase();
  return parseAssigneeList(raw).some(tok => {
    const tFull = tok.toLowerCase();
    const tShort = getShortPersonName(tok).toLowerCase();
    return tFull === targetFull || tFull === targetShort || tShort === targetShort;
  });
}

interface SearchableSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder: string;
  className?: string;
  containerClassName?: string;
  focusColor?: 'indigo' | 'emerald';
  allowCustom?: boolean;
}

function SearchableSelect({
  value,
  onChange,
  options,
  placeholder,
  className = '',
  containerClassName = '',
  focusColor = 'indigo',
  allowCustom = false
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync search input with value when changed from outside or initially
  useEffect(() => {
    setSearch(value);
  }, [value]);

  const filteredOptions = useMemo(() => {
    if (!search || search === value) return options;
    return options.filter(opt => opt.toLowerCase().includes(search.toLowerCase()));
  }, [search, options, value]);

  // Handle click outside to close
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        if (allowCustom) {
          onChange(search.trim());
        } else {
          // Reset search to current value if they click away
          setSearch(value);
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [value, allowCustom, search, onChange]);

  const activeFocusClass = focusColor === 'emerald'
    ? 'focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500'
    : 'focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-600';

  const hoverOptionClass = focusColor === 'emerald'
    ? 'hover:bg-emerald-50 hover:text-emerald-900'
    : 'hover:bg-blue-50 hover:text-blue-900';

  const selectedOptionClass = focusColor === 'emerald'
    ? 'bg-emerald-600 text-white'
    : 'bg-blue-600 text-white';

  return (
    <div ref={containerRef} className={`relative text-xs inline-block text-left ${containerClassName || 'w-full sm:w-[240px]'}`}>
      {/* Hidden select for compatibility with any CSS selector-based automations or tests */}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      >
        <option value="">{placeholder}</option>
        {options.map(opt => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>

      {/* Visible Combobox UI */}
      <div className={`flex items-center bg-white border border-slate-300 rounded-lg shadow-xs transition duration-150 ${activeFocusClass} ${className}`}>
        <input
          type="text"
          className="w-full px-3 py-1.5 bg-transparent border-0 focus:outline-hidden font-bold text-slate-700 text-base sm:text-xs"
          placeholder={placeholder}
          value={search}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
            if (allowCustom) {
              onChange(e.target.value);
            } else if (!e.target.value) {
              onChange('');
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setIsOpen(!isOpen)}
          className="px-2 py-1 text-slate-400 hover:text-slate-600 focus:outline-hidden"
        >
          <ChevronDown className={`w-4 h-4 transform transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto font-bold text-slate-700">
          <div className="py-1">
            <div
              onClick={() => {
                onChange('');
                setSearch('');
                setIsOpen(false);
              }}
              className="px-3 py-2 text-slate-400 hover:bg-slate-50 cursor-pointer italic font-normal"
            >
              {placeholder}
            </div>
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-2 text-slate-400 text-center font-normal">
                Không tìm thấy kết quả
              </div>
            ) : (
              filteredOptions.map((opt) => (
                <div
                  key={opt}
                  onClick={() => {
                    onChange(opt);
                    setSearch(opt);
                    setIsOpen(false);
                  }}
                  className={`px-3 py-2 cursor-pointer transition ${value === opt ? selectedOptionClass : `text-slate-700 ${hoverOptionClass}`
                    }`}
                >
                  {opt}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Helper to parse date string and get year & month robustly
export function parseDateYearMonth(dateStr: string | undefined, defaultMonth: number, defaultYear: number) {
  if (!dateStr || typeof dateStr !== 'string') return { month: defaultMonth, year: defaultYear };
  const clean = dateStr.trim();
  const matchesYMD = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  const matchesDMY = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (matchesYMD) {
    return { month: Number(matchesYMD[2]), year: Number(matchesYMD[1]) };
  } else if (matchesDMY) {
    return { month: Number(matchesDMY[2]), year: Number(matchesDMY[3]) };
  } else {
    const parts = clean.split(/[-/. ]+/);
    if (parts.length >= 3) {
      if (parts[0].length === 4) {
        return { month: Number(parts[1]) || defaultMonth, year: Number(parts[0]) || defaultYear };
      } else {
        return { month: Number(parts[1]) || defaultMonth, year: Number(parts[2]) || defaultYear };
      }
    }
  }
  return { month: defaultMonth, year: defaultYear };
}

const LEGACY_WEEKLY_TIMELINE = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
const LEGACY_MONTHLY_TIMELINE = ['Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4', 'Tuần 5'];

function getDefaultWeeklyTimeline(year: number, month: number, weekKey: string): string[] {
  return getMonthWeekDayColumns(year, month, weekKey).map((col) => col.columnKey);
}

function getDefaultMonthlyTimeline(year: number, month: number): string[] {
  return getMonthWeeks(year, month).map((w) => `Tuần ${w.weekNum}`);
}

function normalizeLoadedWeeklyTimeline(
  loaded: string[] | undefined,
  year: number,
  month: number,
  weekKey: string
): string[] {
  const canonical = getDefaultWeeklyTimeline(year, month, weekKey);
  if (!Array.isArray(loaded) || loaded.length === 0) return canonical;
  if (
    loaded.length === LEGACY_WEEKLY_TIMELINE.length &&
    loaded.every((v, idx) => v === LEGACY_WEEKLY_TIMELINE[idx])
  ) {
    return canonical;
  }
  return loaded;
}

function normalizeLoadedMonthlyTimeline(
  loaded: string[] | undefined,
  year: number,
  month: number
): string[] {
  const canonical = getDefaultMonthlyTimeline(year, month);
  if (!Array.isArray(loaded) || loaded.length === 0) return canonical;
  if (
    loaded.length === LEGACY_MONTHLY_TIMELINE.length &&
    loaded.every((v, idx) => v === LEGACY_MONTHLY_TIMELINE[idx])
  ) {
    return canonical;
  }
  return loaded;
}

// Helper to get start Date object for a given week number strictly inside month/year
export function getMondayOfWeek(year: number, month: number, weekNum: number): Date {
  return getMonthWeekByNumber(year, month, weekNum).startDate;
}

// Helper to get start and end date of a week strictly inside a month
export function getWeekDates(year: number, month: number, weekKey: string): string {
  return getMonthWeekByNumber(year, month, weekKey).rangeLabel;
}

// Helper to get exact date (DD/MM) for a column in a given week, month, year (never spills outside month)
export function getExactDateForWeekDay(year: number, month: number, weekKey: string, dayIndex: number, timeLabel?: string): string {
  const cols = getMonthWeekDayColumns(year, month, weekKey);
  if (timeLabel) {
    // 1. Exact columnKey match (covers both standard weekdays and merged columns like 'CN (01/11)')
    const exactMatch = cols.find((c) => c.columnKey === timeLabel);
    if (exactMatch) return exactMatch.dateLabel;

    // 2. Embedded DD/MM in label (e.g. 'CN (01/11)' or 'Thứ 2 (30/11)')
    const embeddedDate = timeLabel.match(/(\d{1,2}\/\d{1,2})/);
    if (embeddedDate) return embeddedDate[1];

    // 3. Match by Vietnamese weekday name against actual days in this week
    const norm = timeLabel.trim().toLowerCase();
    let targetDow: number | null = null;
    if (norm.includes('thứ 2') || norm.includes('thứ hai') || norm === 't2') targetDow = 1;
    else if (norm.includes('thứ 3') || norm.includes('thứ ba') || norm === 't3') targetDow = 2;
    else if (norm.includes('thứ 4') || norm.includes('thứ tư') || norm === 't4') targetDow = 3;
    else if (norm.includes('thứ 5') || norm.includes('thứ năm') || norm === 't5') targetDow = 4;
    else if (norm.includes('thứ 6') || norm.includes('thứ sáu') || norm === 't6') targetDow = 5;
    else if (norm.includes('thứ 7') || norm.includes('thứ bảy') || norm === 't7') targetDow = 6;
    else if (norm.includes('chủ nhật') || norm === 'cn') targetDow = 0;

    if (targetDow !== null) {
      const dowMatch = cols.find((c) => c.dow === targetDow);
      return dowMatch ? dowMatch.dateLabel : '';
    }
    return '';
  }

  return cols[dayIndex]?.dateLabel || '';
}

// Helper to get a sample target YYYY-MM-DD date strictly within a week
export function getDateInWeek(year: number, month: number, weekKey: string): string {
  const week = getMonthWeekByNumber(year, month, weekKey);
  const midDay = Math.floor((week.startDay + week.endDay) / 2);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${year}-${pad(month)}-${pad(midDay)}`;
}

// Helper to determine week of month (W1-W5) from a date string using canonical month-week rule
export function getWeekFromDateString(dateStr: string | undefined): string {
  if (!dateStr || typeof dateStr !== 'string') return 'W1';
  const info = getWeekAndMonthFromDateUtil(dateStr);
  return info.week.replace(/^T/i, 'W');
}

export default function QualityPlanning({
  modelsProp,
  suppliersProp,
  weeklyPlans,
  setWeeklyPlans,
  monthlyPlans,
  setMonthlyPlans,
  planningTasksProp,
  setPlanningTasksProp
}: {
  modelsProp?: any[];
  suppliersProp?: any[];
  weeklyPlans?: any[];
  setWeeklyPlans?: (plans: any[]) => void;
  monthlyPlans?: any[];
  setMonthlyPlans?: (plans: any[]) => void;
  planningTasksProp?: QualityTask[];
  setPlanningTasksProp?: (tasks: QualityTask[]) => void;
} = {}) {
  const currentDate = new Date();
  const defaultYear = currentDate.getFullYear();
  const defaultMonth = currentDate.getMonth() + 1;
  const defaultWeek = getWeekFromDateString(getLocalYmd(currentDate));

  const [planningMode, setPlanningMode] = useState<'weekly' | 'monthly'>('weekly');
  const [forceRefresh, setForceRefresh] = useState(0);
  const [selectedMonth, setSelectedMonth] = useState<number>(defaultMonth);
  const [selectedYear, setSelectedYear] = useState<number>(defaultYear);
  const [selectedWeek, setSelectedWeek] = useState<string>(defaultWeek);
  const weeksInSelectedMonth = useMemo(
    () => getMonthWeeks(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  );

  useEffect(() => {
    const wNum = parseInt((selectedWeek || 'W1').replace(/\D/g, ''), 10) || 1;
    if (wNum > weeksInSelectedMonth.length) {
      setSelectedWeek(`W${weeksInSelectedMonth.length}`);
    }
  }, [selectedYear, selectedMonth, selectedWeek, weeksInSelectedMonth.length]);
  const [fpyTarget, setFpyTarget] = useState<number>(98.5); // % chỉ tiêu sản phẩm đạt ngay từ lần đầu cho OQC
  const [oqcRecords, setOqcRecords] = useState<OQCRecord[]>(() => {
    try {
      const saved = localStorage.getItem('dk_oqc_records');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Error loading oqcRecords in QualityPlanning', e);
    }
    return [];
  });

  // Master Models from 'dk_models' or modelsProp
  const [masterStaff, setMasterStaff] = useState<QualityStaff[]>(() => {
    try {
      const saved = localStorage.getItem('dk_staff');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Error loading Master Staff in QualityPlanning', e);
    }
    return DEFAULT_STAFF;
  });

  const [masterModelNames, setMasterModelNames] = useState<string[]>(() => {
    if (modelsProp && Array.isArray(modelsProp) && modelsProp.length > 0) {
      return Array.from(new Set(modelsProp.map((m: any) => m.name || m.id).filter(Boolean)));
    }
    try {
      const savedPartCodes = localStorage.getItem('dk_oqc_part_codes');
      if (savedPartCodes) {
        const parsed = JSON.parse(savedPartCodes);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return deriveMasterModelsFromOqcPartCodes(parsed).map(m => m.name);
        }
      }
    } catch (e) {
      console.error('Error loading Master Models from dk_oqc_part_codes in QualityPlanning', e);
    }
    return deriveMasterModelsFromOqcPartCodes(null).map(m => m.name);
  });

  // Master Suppliers from 'dk_suppliers' or suppliersProp
  const [masterSupplierNames, setMasterSupplierNames] = useState<string[]>(() => {
    if (suppliersProp && Array.isArray(suppliersProp) && suppliersProp.length > 0) {
      const loadedNames = suppliersProp.map((s: any) => s.SupplierName || s.name || s.id).filter(Boolean);
      return Array.from(new Set([...loadedNames, ...DEFAULT_SUPPLIERS.map(s => s.name)]));
    }
    try {
      const saved = localStorage.getItem('dk_suppliers');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const loadedNames = parsed.map((s: any) => s.SupplierName || s.name || s.id).filter(Boolean);
          return Array.from(new Set([...loadedNames, ...DEFAULT_SUPPLIERS.map(s => s.name)]));
        }
      }
    } catch (e) {
      console.error('Error loading Master Suppliers in QualityPlanning', e);
    }
    // Fallback if empty to static list
    return DEFAULT_SUPPLIERS.map(s => s.name);
  });

  // Listen and sync immediately when modelsProp or suppliersProp change in parent state
  useEffect(() => {
    if (modelsProp && Array.isArray(modelsProp)) {
      const newVal = Array.from(new Set(modelsProp.map((m: any) => m.name || m.id).filter(Boolean)));
      setMasterModelNames(prev => isStringArrayEqual(prev, newVal) ? prev : newVal);
    }
  }, [modelsProp]);

  useEffect(() => {
    if (suppliersProp && Array.isArray(suppliersProp)) {
      const loadedNames = suppliersProp.map((s: any) => s.SupplierName || s.name || s.id).filter(Boolean);
      const newVal = Array.from(new Set([...loadedNames, ...DEFAULT_SUPPLIERS.map(s => s.name)]));
      setMasterSupplierNames(prev => isStringArrayEqual(prev, newVal) ? prev : newVal);
    }
  }, [suppliersProp]);

  // Tự động đồng bộ hoá dữ liệu OQC & Master từ localStorage khi có sự kiện thay đổi dữ liệu
  useEffect(() => {
    try {
      const saved = localStorage.getItem('dk_oqc_records');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setOqcRecords(parsed);
        }
      }
    } catch (e) {
      console.error('Error refreshing oqc_records', e);
    }

    try {
      const savedStaff = localStorage.getItem('dk_staff');
      if (savedStaff) {
        const parsed = JSON.parse(savedStaff);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMasterStaff(parsed);
        }
      }
    } catch (e) {
      console.error('Error refreshing Master Staff in QualityPlanning', e);
    }

    try {
      const savedPartCodes = localStorage.getItem('dk_oqc_part_codes');
      if (savedPartCodes) {
        const parsed = JSON.parse(savedPartCodes);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const newVal = deriveMasterModelsFromOqcPartCodes(parsed).map(m => m.name);
          setMasterModelNames(prev => isStringArrayEqual(prev, newVal) ? prev : newVal);
        }
      }
    } catch (e) {
      console.error('Error refreshing Master Models from dk_oqc_part_codes in QualityPlanning', e);
    }

    try {
      const savedSuppliers = localStorage.getItem('dk_suppliers');
      if (savedSuppliers) {
        const parsed = JSON.parse(savedSuppliers);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const loadedNames = parsed.map((s: any) => s.SupplierName || s.name || s.id).filter(Boolean);
          const newVal = Array.from(new Set([...loadedNames, ...DEFAULT_SUPPLIERS.map(s => s.name)]));
          setMasterSupplierNames(prev => isStringArrayEqual(prev, newVal) ? prev : newVal);
        }
      }
    } catch (e) {
      console.error('Error refreshing Master Suppliers in QualityPlanning', e);
    }
  }, [forceRefresh]);

  // --- KHO KHỞI TẠO BẢNG NHẬP LIỆU (INPUT GRIDS) ---

  // Derived active period keys
  const weekSuffix = `${selectedYear}_M${selectedMonth}_${selectedWeek}`;
  const monthSuffix = `${selectedYear}_M${selectedMonth}`;

  const MOCK_MONTHLY_SUPPLIERS = new Set([
    'Nhà cung cấp Việt Nhật',
    'Nhà cung cấp Shin-Etsu',
    'Phụ tùng điện MOTO-DK',
    'Nhựa đúc Á Châu',
    'Ắc quy Chilwee Việt Nam'
  ]);

  const cleanMonthlySampleData = <T,>(allKey: string, data: T): T => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return data;
    const obj = data as Record<string, any>;
    if (allKey === 'dk_monthly_assemblies_all') {
      const keys = Object.keys(obj);
      const isExactLegacySample =
        keys.length > 0 &&
        keys.every(k => ['DK Roma SX V2', 'DK Gogo Smart', 'DK Nova', 'DK V2'].includes(k)) &&
        obj['DK Roma SX V2']?.['Tuần 1'] === 180 &&
        obj['DK Gogo Smart']?.['Tuần 1'] === 220;
      if (isExactLegacySample) return {} as T;
    }
    if (allKey === 'dk_monthly_supplies_all') {
      const cleaned: Record<string, any> = {};
      Object.keys(obj).forEach(k => {
        if (!MOCK_MONTHLY_SUPPLIERS.has(k)) {
          cleaned[k] = obj[k];
        }
      });
      return cleaned as T;
    }
    return data;
  };

  // Ưu tiên đọc từ khóa tổng hợp đồng bộ Cloud (*_all[suffix]) trước, sau đó mới fallback sang khóa theo kỳ; KHÔNG đọc khóa legacy chung để tránh tự nạp dữ liệu mẫu/tháng khác
  const loadPlanningPeriodData = <T,>(
    allKey: string,
    suffixKey: string,
    _legacyKey: string,
    suffix: string,
    fallback: () => T
  ): T => {
    try {
      const savedAll = localStorage.getItem(allKey);
      if (savedAll) {
        const parsedAll = JSON.parse(savedAll);
        if (parsedAll && typeof parsedAll === 'object' && parsedAll[suffix] !== undefined) {
          return cleanMonthlySampleData(allKey, parsedAll[suffix]);
        }
      }
      const saved = localStorage.getItem(suffixKey);
      if (saved) return cleanMonthlySampleData(allKey, JSON.parse(saved));
    } catch (e) { }
    return fallback();
  };

  // 1. Weekly Assembly Support State
  const [weeklyAssembly, setWeeklyAssemblyState] = useState<{ [model: string]: { [day: string]: number } }>(() =>
    loadPlanningPeriodData(
      'dk_weekly_assemblies_all',
      `dk_weekly_assembly_${weekSuffix}`,
      'dk_weekly_assembly',
      weekSuffix,
      () => getDefaultWeeklyAssembly(defaultYear, defaultMonth, defaultWeek, DEFAULT_MODELS.map(m => m.name))
    )
  );

  // 2. Monthly Assembly Support State
  const [monthlyAssembly, setMonthlyAssemblyState] = useState<{ [model: string]: { [week: string]: number } }>(() =>
    loadPlanningPeriodData(
      'dk_monthly_assemblies_all',
      `dk_monthly_assembly_${monthSuffix}`,
      'dk_monthly_assembly',
      monthSuffix,
      () => getDefaultMonthlyAssembly(defaultYear, defaultMonth, DEFAULT_MODELS.map(m => m.name))
    )
  );

  // 3. Weekly Supply Support State
  const [weeklySupply, setWeeklySupplyState] = useState<{ [supplier: string]: { [day: string]: string } }>(() =>
    loadPlanningPeriodData(
      'dk_weekly_supplies_all',
      `dk_weekly_supply_${weekSuffix}`,
      'dk_weekly_supply',
      weekSuffix,
      () => getDefaultWeeklySupply(defaultYear, defaultMonth, defaultWeek, DEFAULT_SUPPLIERS.map(s => s.name))
    )
  );

  // 4. Monthly Supply Support State
  const [monthlySupply, setMonthlySupplyState] = useState<{ [supplier: string]: { [week: string]: string } }>(() =>
    loadPlanningPeriodData(
      'dk_monthly_supplies_all',
      `dk_monthly_supply_${monthSuffix}`,
      'dk_monthly_supply',
      monthSuffix,
      () => getDefaultMonthlySupply(defaultYear, defaultMonth, DEFAULT_SUPPLIERS.map(s => s.name))
    )
  );

  // 5. Weekly Timeline Support State
  const [weeklyTimeline, setWeeklyTimelineState] = useState<string[]>(() =>
    normalizeLoadedWeeklyTimeline(
      loadPlanningPeriodData(
        'dk_weekly_timelines_all',
        `dk_weekly_timeline_${weekSuffix}`,
        'dk_weekly_timeline',
        weekSuffix,
        () => getDefaultWeeklyTimeline(defaultYear, defaultMonth, defaultWeek)
      ),
      defaultYear,
      defaultMonth,
      defaultWeek
    )
  );

  // 6. Monthly Timeline Support State
  const [monthlyTimeline, setMonthlyTimelineState] = useState<string[]>(() =>
    normalizeLoadedMonthlyTimeline(
      loadPlanningPeriodData(
        'dk_monthly_timelines_all',
        `dk_monthly_timeline_${monthSuffix}`,
        'dk_monthly_timeline',
        monthSuffix,
        () => getDefaultMonthlyTimeline(defaultYear, defaultMonth)
      ),
      defaultYear,
      defaultMonth
    )
  );

  // --- DYNAMICALLY SYNC / LOAD CORRESPONDING PERIOD DATA WHEN TIME/MODE MODIFIED ---
  useEffect(() => {
    setWeeklyAssemblyState(
      loadPlanningPeriodData(
        'dk_weekly_assemblies_all',
        `dk_weekly_assembly_${weekSuffix}`,
        'dk_weekly_assembly',
        weekSuffix,
        () => getDefaultWeeklyAssembly(selectedYear, selectedMonth, selectedWeek, masterModelNames)
      )
    );
    setMonthlyAssemblyState(
      loadPlanningPeriodData(
        'dk_monthly_assemblies_all',
        `dk_monthly_assembly_${monthSuffix}`,
        'dk_monthly_assembly',
        monthSuffix,
        () => getDefaultMonthlyAssembly(selectedYear, selectedMonth, masterModelNames)
      )
    );
    setWeeklySupplyState(
      loadPlanningPeriodData(
        'dk_weekly_supplies_all',
        `dk_weekly_supply_${weekSuffix}`,
        'dk_weekly_supply',
        weekSuffix,
        () => getDefaultWeeklySupply(selectedYear, selectedMonth, selectedWeek, masterSupplierNames)
      )
    );
    setMonthlySupplyState(
      loadPlanningPeriodData(
        'dk_monthly_supplies_all',
        `dk_monthly_supply_${monthSuffix}`,
        'dk_monthly_supply',
        monthSuffix,
        () => getDefaultMonthlySupply(selectedYear, selectedMonth, masterSupplierNames)
      )
    );
    setWeeklyTimelineState(
      normalizeLoadedWeeklyTimeline(
        loadPlanningPeriodData(
          'dk_weekly_timelines_all',
          `dk_weekly_timeline_${weekSuffix}`,
          'dk_weekly_timeline',
          weekSuffix,
          () => getDefaultWeeklyTimeline(selectedYear, selectedMonth, selectedWeek)
        ),
        selectedYear,
        selectedMonth,
        selectedWeek
      )
    );
    setMonthlyTimelineState(
      normalizeLoadedMonthlyTimeline(
        loadPlanningPeriodData(
          'dk_monthly_timelines_all',
          `dk_monthly_timeline_${monthSuffix}`,
          'dk_monthly_timeline',
          monthSuffix,
          () => getDefaultMonthlyTimeline(selectedYear, selectedMonth)
        ),
        selectedYear,
        selectedMonth
      )
    );
  }, [selectedYear, selectedMonth, selectedWeek, masterModelNames, masterSupplierNames, weekSuffix, monthSuffix]);

  // --- UNIFIED WRAPPED SETTERS THAT SAVE SYNCHRONOUSLY TO PREVENT RACE CONDITIONS ---
  const saveAndSync = (key: string, data: any) => {
    const serialized = JSON.stringify(data);
    localStorage.setItem(key, serialized);
    localStorage.setItem(`${key}_is_dirty`, 'true');
    if (typeof (window as any).syncToServer === 'function') {
      (window as any).syncToServer(key, data);
    }
    try {
      window.dispatchEvent(new CustomEvent('dk_planning_reload_state', { detail: { key, value: serialized, skipDuplicateSync: true } }));
      window.dispatchEvent(new Event('storage'));
    } catch (err) { }
  };

  const setWeeklyAssembly = (updateFnOrValue: any) => {
    setWeeklyAssemblyState(prev => {
      const nextVal = typeof updateFnOrValue === 'function' ? updateFnOrValue(prev) : updateFnOrValue;
      localStorage.setItem(`dk_weekly_assembly_${weekSuffix}`, JSON.stringify(nextVal));

      const savedDictStr = localStorage.getItem('dk_weekly_assemblies_all');
      let savedDict = {};
      try {
        if (savedDictStr) savedDict = JSON.parse(savedDictStr);
      } catch (e) { }
      const targetVal = { ...savedDict, [weekSuffix]: nextVal };
      saveAndSync('dk_weekly_assemblies_all', targetVal);
      return nextVal;
    });
  };

  const setMonthlyAssembly = (updateFnOrValue: any) => {
    setMonthlyAssemblyState(prev => {
      const nextVal = typeof updateFnOrValue === 'function' ? updateFnOrValue(prev) : updateFnOrValue;
      localStorage.setItem(`dk_monthly_assembly_${monthSuffix}`, JSON.stringify(nextVal));

      const savedDictStr = localStorage.getItem('dk_monthly_assemblies_all');
      let savedDict = {};
      try {
        if (savedDictStr) savedDict = JSON.parse(savedDictStr);
      } catch (e) { }
      const targetVal = { ...savedDict, [monthSuffix]: nextVal };
      saveAndSync('dk_monthly_assemblies_all', targetVal);
      return nextVal;
    });
  };

  const setWeeklySupply = (updateFnOrValue: any) => {
    setWeeklySupplyState(prev => {
      const nextVal = typeof updateFnOrValue === 'function' ? updateFnOrValue(prev) : updateFnOrValue;
      localStorage.setItem(`dk_weekly_supply_${weekSuffix}`, JSON.stringify(nextVal));

      const savedDictStr = localStorage.getItem('dk_weekly_supplies_all');
      let savedDict = {};
      try {
        if (savedDictStr) savedDict = JSON.parse(savedDictStr);
      } catch (e) { }
      const targetVal = { ...savedDict, [weekSuffix]: nextVal };
      saveAndSync('dk_weekly_supplies_all', targetVal);
      return nextVal;
    });
  };

  const setMonthlySupply = (updateFnOrValue: any) => {
    setMonthlySupplyState(prev => {
      const nextVal = typeof updateFnOrValue === 'function' ? updateFnOrValue(prev) : updateFnOrValue;
      localStorage.setItem(`dk_monthly_supply_${monthSuffix}`, JSON.stringify(nextVal));

      const savedDictStr = localStorage.getItem('dk_monthly_supplies_all');
      let savedDict = {};
      try {
        if (savedDictStr) savedDict = JSON.parse(savedDictStr);
      } catch (e) { }
      const targetVal = { ...savedDict, [monthSuffix]: nextVal };
      saveAndSync('dk_monthly_supplies_all', targetVal);
      return nextVal;
    });
  };

  const setWeeklyTimeline = (updateFnOrValue: any) => {
    setWeeklyTimelineState(prev => {
      const nextVal = typeof updateFnOrValue === 'function' ? updateFnOrValue(prev) : updateFnOrValue;
      localStorage.setItem(`dk_weekly_timeline_${weekSuffix}`, JSON.stringify(nextVal));
      localStorage.setItem('dk_weekly_timeline', JSON.stringify(nextVal));

      const savedDictStr = localStorage.getItem('dk_weekly_timelines_all');
      let savedDict = {};
      try {
        if (savedDictStr) savedDict = JSON.parse(savedDictStr);
      } catch (e) { }
      const targetVal = { ...savedDict, [weekSuffix]: nextVal };
      saveAndSync('dk_weekly_timelines_all', targetVal);
      return nextVal;
    });
  };

  const setMonthlyTimeline = (updateFnOrValue: any) => {
    setMonthlyTimelineState(prev => {
      const nextVal = typeof updateFnOrValue === 'function' ? updateFnOrValue(prev) : updateFnOrValue;
      localStorage.setItem(`dk_monthly_timeline_${monthSuffix}`, JSON.stringify(nextVal));
      localStorage.setItem('dk_monthly_timeline', JSON.stringify(nextVal));

      const savedDictStr = localStorage.getItem('dk_monthly_timelines_all');
      let savedDict = {};
      try {
        if (savedDictStr) savedDict = JSON.parse(savedDictStr);
      } catch (e) { }
      const targetVal = { ...savedDict, [monthSuffix]: nextVal };
      saveAndSync('dk_monthly_timelines_all', targetVal);
      return nextVal;
    });
  };

  // States cho việc tạo mới trực tiếp trên bảng
  const [newModelInput, setNewModelInput] = useState('');
  const [newSupplierInput, setNewSupplierInput] = useState('');
  const [newTimelineInput, setNewTimelineInput] = useState('');

  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);

  // --- TRẠNG THÁI QUẢN TRỊ CHI TIẾT CHO THÊM / SỬA / XÓA PQC CONTROL ITEMS ---
  const [customPqcItems, setCustomPqcItems] = useState<{ [model: string]: Array<{ id: string; type: 'incoming' | 'process'; name: string; frequencyDesc: string; explanation: string }> }>(() => {
    try {
      const saved = localStorage.getItem('dk_custom_pqc_items');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Error loading custom PQC items', e);
    }
    return {};
  });

  // Tự động lưu trữ dứt điểm hạng mục PQC tùy biến
  useEffect(() => {
    const serialized = JSON.stringify(customPqcItems);
    if (localStorage.getItem('dk_custom_pqc_items') !== serialized) {
      saveAndSync('dk_custom_pqc_items', customPqcItems);
    }
  }, [customPqcItems]);

  // Trạng thái lưu trữ lịch sử tiêu chí PQC thiết lập riêng để tái sử dụng xuyên suốt các dòng xe và tháng/kế hoạch khác nhau
  const [pqcSavedHistoryTemplates, setPqcSavedHistoryTemplates] = useState<Array<{ id?: string; type: 'incoming' | 'process'; name: string; frequencyDesc: string; explanation: string }>>(() => {
    try {
      const saved = localStorage.getItem('dk_pqc_saved_history_templates');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Tự động đồng bộ dốc mẫu định dạng PQC lịch sử khi có biến động
  useEffect(() => {
    const serialized = JSON.stringify(pqcSavedHistoryTemplates);
    if (localStorage.getItem('dk_pqc_saved_history_templates') !== serialized) {
      saveAndSync('dk_pqc_saved_history_templates', pqcSavedHistoryTemplates);
    }
  }, [pqcSavedHistoryTemplates]);

  // Trạng thái FPY tùy biến theo model sản phẩm (cho OQC)
  const [customFpyTargets, setCustomFpyTargets] = useState<{ [model: string]: number }>(() => {
    try {
      const saved = localStorage.getItem('dk_custom_fpy_targets');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const updateModelFpyTarget = (model: string, value: number) => {
    setCustomFpyTargets(prev => {
      const next = { ...prev, [model]: value };
      saveAndSync('dk_custom_fpy_targets', next);
      return next;
    });
  };

  // Trạng thái SQC tùy biến theo nhà cung cấp
  const [customSqcItems, setCustomSqcItems] = useState<{ [supplier: string]: { taskDescription: string; targetSpecs: string } }>(() => {
    try {
      const saved = localStorage.getItem('dk_custom_sqc_items');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const updateCustomSqcItem = (supplier: string, taskDescription: string, targetSpecs: string) => {
    setCustomSqcItems(prev => {
      const next = { ...prev, [supplier]: { taskDescription, targetSpecs } };
      saveAndSync('dk_custom_sqc_items', next);
      return next;
    });
  };

  const [editingSqcSupplier, setEditingSqcSupplier] = useState<string | null>(null);
  const [sqcFormTask, setSqcFormTask] = useState('');
  const [sqcFormSpecs, setSqcFormSpecs] = useState('');

  // SỬA ĐỔI GHI CHÚ IQC KIỂM TRA ĐẦU VÀO (Lưu giữ để lần sau chọn)
  const [customIqcNotes, setCustomIqcNotes] = useState<{ [key: string]: string }>(() => {
    try {
      const saved = localStorage.getItem('dk_custom_iqc_notes');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const [savedIqcNoteTemplates, setSavedIqcNoteTemplates] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('dk_iqc_saved_notes');
      return saved ? JSON.parse(saved) : [
        'Kiểm tra kích thước lỗ hàn, vết móp sườn gá sườn',
        'Đo lực uốn sản phẩm mẫu, kiểm độ dày lớp sơn tĩnh điện chống sét gỉ',
        'Đánh giá kiểm tra khả năng tỳ lực khít pin BMS',
        'Đo dung lượng áp đầu vào bộ sạc và dây co điện nhiệt',
        'Thử ngâm nước kiểm rò rỉ khớp nối silicon bảo vệ sạc',
        'Kiểm ngoại quan mâm đúc nhôm chống bavia sắc cạnh mối hàn',
        'Kiểm tra độ khít nẹp nhựa chắn bùn và mô-men xoắn siết ốc sườn xe'
      ];
    } catch (e) {
      return [];
    }
  });

  const [editingIqcRowId, setEditingIqcRowId] = useState<string | null>(null);
  const [iqcRowNoteText, setIqcRowNoteText] = useState('');
  const [showNoteTemplateDropdown, setShowNoteTemplateDropdown] = useState(false);

  const updateIqcNote = (supplier: string, material: string, note: string) => {
    const compositeKey = `${supplier}||${material}`;
    setCustomIqcNotes(prev => {
      const next = { ...prev, [compositeKey]: note };
      saveAndSync('dk_custom_iqc_notes', next);
      return next;
    });

    if (note.trim().length > 3) {
      setSavedIqcNoteTemplates(prev => {
        const trimmed = note.trim();
        if (!prev.includes(trimmed)) {
          const next = [trimmed, ...prev].slice(0, 50); // Giới hạn tối đa 50 mẫu tiện ích
          saveAndSync('dk_iqc_saved_notes', next);
          return next;
        }
        return prev;
      });
    }
    setEditingIqcRowId(null);
  };

  // Bộ sưu tập các hạng mục lưu trữ hoặc mẫu gợi ý nhanh chuyên biệt
  const pqcHistorySuggestions = useMemo(() => {
    const list: Array<{ name: string; frequencyDesc: string; explanation: string; type: 'incoming' | 'process' }> = [];
    const seen = new Set<string>();

    // 1. Nạp từ danh sách lịch sử chính thức do người dùng tự lưu thiết lập riêng (Được ưu tiên lên đầu)
    if (Array.isArray(pqcSavedHistoryTemplates)) {
      pqcSavedHistoryTemplates.forEach(item => {
        const key = `${(item.name || '').trim().toLowerCase()}||${item.type}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            name: item.name,
            frequencyDesc: item.frequencyDesc,
            explanation: item.explanation,
            type: item.type
          });
        }
      });
    }

    // 2. Thu thập từ customPqcItems hiện có của tất cả dòng máy để làm gợi ý cho xưởng
    Object.keys(customPqcItems || {}).forEach(model => {
      const items = customPqcItems[model];
      if (Array.isArray(items)) {
        items.forEach(item => {
          const key = `${(item.name || '').trim().toLowerCase()}||${item.type}`;
          if (!seen.has(key)) {
            seen.add(key);
            list.push({
              name: item.name,
              frequencyDesc: item.frequencyDesc,
              explanation: item.explanation,
              type: item.type
            });
          }
        });
      }
    });

    // Các mẫu gợi ý mặc định chất lượng cao của hãng để người dùng không cần gõ phím nhiều
    const fallbackTemplates: Array<{ name: string; frequencyDesc: string; explanation: string; type: 'incoming' | 'process' }> = [
      { type: 'incoming', name: 'Kiểm soát bộ đấu cáp tín hiệu & dải dây dẫn nguồn điện', frequencyDesc: '3 lượt / ca', explanation: 'Đảm bảo lõi dải điện tải cực lớn bọc silicone dán kín, lực bóp rắc pin vừa mút tuyệt đối.' },
      { type: 'process', name: 'Đo mẻ mô-men siết tô vít cân lực bắt gá cụm máy động cơ', frequencyDesc: '4 lượt / ca (SOP cải tiến)', explanation: 'Rút ngẫu nhiên mẻ bắn rô-to đạt dung sai siết siết chặt 35 N.m, kiểm sóng hồi vô hại.' },
      { type: 'incoming', name: 'Kiểm tra 100% rắc cắm sạc hơ sấy lò sấy Epoxy', frequencyDesc: '6 lượt / ca', explanation: 'Sấy vòi lò sấy thun chuẩn 65°C liên tục 12 phút để chống rò điện, co keo gỉ rác cực.' },
      { type: 'incoming', name: 'Đo nhẵn nhẵn quang học bệ dập cơ bản cổ phuốc xe mộc', frequencyDesc: '2 lượt / ca', explanation: 'Kiểm định bavia khuôn ép bát phuốc chén mộc trước khi sơn phủ, loại trừ lệch dốc lái.' },
      { type: 'process', name: 'Ép thủy lực gá đặt màng đệm cao su giảm chấn giảm xóc trước', frequencyDesc: '6 lượt / ca', explanation: 'Đập hành trình nhả nén nún thử rơ nhẹ cổ phuốc chép bi của dòng xe dốc dập phanh khẩn cấp.' },
      { type: 'incoming', name: 'Kiểm soát ma sát má phanh dầu, đĩa phanh trước/sau nhập xưởng', frequencyDesc: '3 lượt / ca', explanation: 'Thử mài nhám, rà trơn bọt cặn dầu phanh để chống nguy cơ bó cứng bánh dốc hãm dột ngột.' },
      { type: 'process', name: 'Kiểm tra độ bám dính nhãn tem chống ẩm & in phản quang', frequencyDesc: '2 lượt / ca', explanation: 'Hút phẳng decal đề can dán không phồng dải hơi nhãn lụa sườn vỏ nhựa bóng.' }
    ];

    fallbackTemplates.forEach(tpl => {
      const key = `${tpl.name.trim().toLowerCase()}||${tpl.type}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(tpl);
      }
    });

    return list;
  }, [customPqcItems, pqcSavedHistoryTemplates]);

  // Trạng thái modal và form cho PQC Item
  const [showPqcModal, setShowPqcModal] = useState(false);
  const [pqcModalMode, setPqcModalMode] = useState<'add' | 'edit'>('add');
  const [pqcActiveModel, setPqcActiveModel] = useState<string>('');
  const [pqcActiveItemIndex, setPqcActiveItemIndex] = useState<number | null>(null);

  const [pqcFormType, setPqcFormType] = useState<'incoming' | 'process'>('incoming');
  const [pqcFormName, setPqcFormName] = useState('');
  const [pqcFormFrequency, setPqcFormFrequency] = useState('');
  const [pqcFormExplanation, setPqcFormExplanation] = useState('');

  const handleOpenAddPqcItem = (model: string) => {
    setPqcActiveModel(model);
    setPqcModalMode('add');
    setPqcActiveItemIndex(null);
    setPqcFormType('incoming');
    setPqcFormName('');
    setPqcFormFrequency('3 lượt / ca');
    setPqcFormExplanation('');
    setShowPqcModal(true);
  };

  const handleOpenEditPqcItem = (model: string, index: number, item: { id: string; type: 'incoming' | 'process'; name: string; frequencyDesc: string; explanation: string }) => {
    setPqcActiveModel(model);
    setPqcModalMode('edit');
    setPqcActiveItemIndex(index);
    setPqcFormType(item.type);
    setPqcFormName(item.name);
    setPqcFormFrequency(item.frequencyDesc);
    setPqcFormExplanation(item.explanation);
    setShowPqcModal(true);
  };

  const handleSavePqcItem = (e: FormEvent) => {
    e.preventDefault();
    if (!pqcFormName.trim() || !pqcFormExplanation.trim()) return;

    const trimmedName = pqcFormName.trim();
    const trimmedFrequency = pqcFormFrequency.trim() || '3 lượt / ca';
    const trimmedExplanation = pqcFormExplanation.trim();
    const curType = pqcFormType;

    setCustomPqcItems(prev => {
      const modelItems = prev[pqcActiveModel] !== undefined
        ? [...prev[pqcActiveModel]]
        : [...getDefaultControlItems(pqcActiveModel)];

      const newItem = {
        id: pqcModalMode === 'edit' && pqcActiveItemIndex !== null && modelItems[pqcActiveItemIndex]
          ? modelItems[pqcActiveItemIndex].id
          : `PQC-CUSTOM-${Date.now()}`,
        type: curType,
        name: trimmedName,
        frequencyDesc: trimmedFrequency,
        explanation: trimmedExplanation
      };

      if (pqcModalMode === 'edit' && pqcActiveItemIndex !== null) {
        modelItems[pqcActiveItemIndex] = newItem;
      } else {
        modelItems.push(newItem);
      }

      return {
        ...prev,
        [pqcActiveModel]: modelItems
      };
    });

    // Tự động lưu hoặc cập nhật vào thư viện lịch sử thiết lập riêng
    setPqcSavedHistoryTemplates(prev => {
      const existingIdx = prev.findIndex(item =>
        (item.name || '').trim().toLowerCase() === trimmedName.toLowerCase() &&
        item.type === curType
      );

      const newHistoryItem = {
        id: `PQC-HIST-${Date.now()}`,
        type: curType,
        name: trimmedName,
        frequencyDesc: trimmedFrequency,
        explanation: trimmedExplanation
      };

      if (existingIdx !== -1) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          frequencyDesc: trimmedFrequency,
          explanation: trimmedExplanation
        };
        return next;
      } else {
        return [newHistoryItem, ...prev].slice(0, 100); // Giới hạn tối đa 100 mẫu lịch sử
      }
    });

    setShowPqcModal(false);
  };

  const handleDeletePqcItem = (model: string, index: number) => {
    if (window.confirm('Bạn có chắc chắn muốn xóa hạng mục kiểm soát PQC này?')) {
      setCustomPqcItems(prev => {
        const modelItems = prev[model] !== undefined
          ? [...prev[model]]
          : [...getDefaultControlItems(model)];

        modelItems.splice(index, 1);
        return {
          ...prev,
          [model]: modelItems
        };
      });
    }
  };

  // Danh sách gợi ý các model lấy QUYẾT ĐỊNH từ Quản lý danh sách (master)
  const modelSuggestions = useMemo(() => {
    return masterModelNames;
  }, [masterModelNames]);

  // Bộ lọc model đang gõ
  const filteredModelSuggestions = useMemo(() => {
    if (!newModelInput) return modelSuggestions;
    return modelSuggestions.filter(m => m.toLowerCase().includes(newModelInput.toLowerCase()));
  }, [newModelInput, modelSuggestions]);

  // Danh sách gợi ý các nhà cung cấp lấy QUYẾT ĐỊNH từ Quản lý danh sách (master)
  const supplierSuggestions = useMemo(() => {
    return masterSupplierNames;
  }, [masterSupplierNames]);

  // Bộ lọc nhà cung cấp đang gõ
  const filteredSupplierSuggestions = useMemo(() => {
    if (!newSupplierInput) return supplierSuggestions;
    return supplierSuggestions.filter(s => s.toLowerCase().includes(newSupplierInput.toLowerCase()));
  }, [newSupplierInput, supplierSuggestions]);

  // --- QUẢN LÝ DÒNG XE (MODEL ROWS) ---
  const handleAddModel = () => {
    if (!newModelInput.trim()) return;
    const m = newModelInput.trim();

    // Kiểm tra dòng xe bắt buộc phải thuộc danh sách master
    const isValid = masterModelNames.some(name => name.toLowerCase() === m.toLowerCase());
    if (!isValid) {
      showQmsToast(`⚠️ Không tìm thấy dòng xe "${m}" trong Quản lý danh sách (master)! Vui lòng đăng ký dòng xe này ở phân hệ quản trị danh mục trước.`);
      return;
    }

    // Lấy tên chuẩn hoa từ master
    const matchedName = masterModelNames.find(name => name.toLowerCase() === m.toLowerCase()) || m;

    if (planningMode === 'weekly') {
      if (weeklyAssembly[matchedName]) {
        showQmsToast('Model xe đã tồn tại trong kế hoạch!');
        return;
      }
      setWeeklyAssembly(prev => ({
        ...prev,
        [matchedName]: weeklyTimeline.reduce((acc, t) => ({ ...acc, [t]: 0 }), {})
      }));
    } else {
      if (monthlyAssembly[matchedName]) {
        showQmsToast('Model xe đã tồn tại trong kế hoạch!');
        return;
      }
      setMonthlyAssembly(prev => ({
        ...prev,
        [matchedName]: monthlyTimeline.reduce((acc, t) => ({ ...acc, [t]: 0 }), {})
      }));
    }
    setNewModelInput('');
  };

  const handleRenameModel = (oldName: string) => {
    const newName = prompt(`Đổi tên Model "${oldName}" thành:`, oldName);
    if (!newName || !newName.trim() || newName === oldName) return;
    const target = newName.trim();
    if (planningMode === 'weekly') {
      setWeeklyAssembly(prev => {
        const updated = { ...prev };
        updated[target] = updated[oldName] || {};
        delete updated[oldName];
        return updated;
      });
    } else {
      setMonthlyAssembly(prev => {
        const updated = { ...prev };
        updated[target] = updated[oldName] || {};
        delete updated[oldName];
        return updated;
      });
    }
  };

  const handleDeleteModel = (model: string) => {
    if (window.confirm(`Bạn có chắc chắn muốn xoá dòng xe "${model}" khỏi kế hoạchắp ráp?`)) {
      if (planningMode === 'weekly') {
        setWeeklyAssembly(prev => {
          const updated = { ...prev };
          delete updated[model];
          return updated;
        });
      } else {
        setMonthlyAssembly(prev => {
          const updated = { ...prev };
          delete updated[model];
          return updated;
        });
      }
    }
  };

  // --- QUẢN LÝ NHÀ CUNG CẤP (SUPPLIER ROWS) ---
  const handleAddSupplier = () => {
    if (!newSupplierInput.trim()) return;
    const s = newSupplierInput.trim();

    // Kiểm tra nhà cung cấp bắt buộc phải thuộc danh sách master
    const isValid = masterSupplierNames.some(name => name.toLowerCase() === s.toLowerCase());
    if (!isValid) {
      showQmsToast(`⚠️ Không tìm thấy nhà cung cấp "${s}" trong Quản lý danh sách (master)! Vui lòng đăng ký nhà cung cấp này ở phân hệ quản trị danh mục trước.`);
      return;
    }

    // Lấy tên chuẩn hoa từ master
    const matchedName = masterSupplierNames.find(name => name.toLowerCase() === s.toLowerCase()) || s;

    if (planningMode === 'weekly') {
      if (weeklySupply[matchedName]) {
        showQmsToast('Nhà cung cấp đã tồn tại trong kế hoạch!');
        return;
      }
      setWeeklySupply(prev => ({
        ...prev,
        [matchedName]: weeklyTimeline.reduce((acc, t) => ({ ...acc, [t]: '' }), {})
      }));
    } else {
      if (monthlySupply[matchedName]) {
        showQmsToast('Nhà cung cấp đã tồn tại trong kế hoạch!');
        return;
      }
      setMonthlySupply(prev => ({
        ...prev,
        [matchedName]: monthlyTimeline.reduce((acc, t) => ({ ...acc, [t]: '' }), {})
      }));
    }
    setNewSupplierInput('');
  };

  const handleRenameSupplier = (oldName: string) => {
    const newName = prompt(`Đổi tên Nhà cung cấp "${oldName}" thành:`, oldName);
    if (!newName || !newName.trim() || newName === oldName) return;
    const target = newName.trim();
    if (planningMode === 'weekly') {
      setWeeklySupply(prev => {
        const updated = { ...prev };
        updated[target] = updated[oldName] || {};
        delete updated[oldName];
        return updated;
      });
    } else {
      setMonthlySupply(prev => {
        const updated = { ...prev };
        updated[target] = updated[oldName] || {};
        delete updated[oldName];
        return updated;
      });
    }
  };

  const handleDeleteSupplier = (supplier: string) => {
    if (window.confirm(`Bạn có chắc muốn xoá nhà cung cấp "${supplier}" khỏi kế hoạch hàng về?`)) {
      if (planningMode === 'weekly') {
        setWeeklySupply(prev => {
          const updated = { ...prev };
          delete updated[supplier];
          return updated;
        });
      } else {
        setMonthlySupply(prev => {
          const updated = { ...prev };
          delete updated[supplier];
          return updated;
        });
      }
    }
  };

  // --- QUẢN LÝ CỘT THỜI GIAN (COLUMNS) ---
  const handleAddColumn = () => {
    if (!newTimelineInput.trim()) return;
    const col = newTimelineInput.trim();
    if (planningMode === 'weekly') {
      if (weeklyTimeline.includes(col)) {
        showQmsToast('Cột mốc thời gian này đã tồn tại!');
        return;
      }
      setWeeklyTimeline(prev => [...prev, col]);
    } else {
      if (monthlyTimeline.includes(col)) {
        showQmsToast('Cột mốc thời gian này đã tồn tại!');
        return;
      }
      setMonthlyTimeline(prev => [...prev, col]);
    }
    setNewTimelineInput('');
  };

  const handleRenameColumn = (oldCol: string) => {
    const newCol = prompt(`Đổi tên cột mốc "${oldCol}" thành:`, oldCol);
    if (!newCol || !newCol.trim() || newCol === oldCol) return;
    const target = newCol.trim();

    if (planningMode === 'weekly') {
      setWeeklyTimeline(prev => prev.map(c => c === oldCol ? target : c));
      setWeeklyAssembly(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(k => {
          if (updated[k][oldCol] !== undefined) {
            updated[k][target] = updated[k][oldCol];
            delete updated[k][oldCol];
          }
        });
        return updated;
      });
      setWeeklySupply(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(k => {
          if (updated[k][oldCol] !== undefined) {
            updated[k][target] = updated[k][oldCol];
            delete updated[k][oldCol];
          }
        });
        return updated;
      });
    } else {
      setMonthlyTimeline(prev => prev.map(c => c === oldCol ? target : c));
      setMonthlyAssembly(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(k => {
          if (updated[k][oldCol] !== undefined) {
            updated[k][target] = updated[k][oldCol];
            delete updated[k][oldCol];
          }
        });
        return updated;
      });
      setMonthlySupply(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(k => {
          if (updated[k][oldCol] !== undefined) {
            updated[k][target] = updated[k][oldCol];
            delete updated[k][oldCol];
          }
        });
        return updated;
      });
    }
  };

  const handleDeleteColumn = (col: string) => {
    if (window.confirm(`Bạn có chắc chắn muốn xoá cột mốc "${col}"? Toàn bộ số liệu đã điền trong cột này sẽ bị loại bỏ!`)) {
      if (planningMode === 'weekly') {
        setWeeklyTimeline(prev => prev.filter(c => c !== col));
      } else {
        setMonthlyTimeline(prev => prev.filter(c => c !== col));
      }
    }
  };

  // --- QUẢN LÝ TÁC VỤ CHẤT LƯỢNG (TASK SECTIONS) ---
  const [tasks, setTasks] = useState<QualityTask[]>(() => {
    if (Array.isArray(planningTasksProp) && planningTasksProp.length > 0) {
      return planningTasksProp;
    }
    try {
      const saved = localStorage.getItem('dk_qms_quality_planning_tasks');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error(e);
    }
    return getInitialQmsPlanningTasks(6, 2026);
  });

  const skipNextTaskSyncRef = useRef(false);

  // Chỉ lưu & đồng bộ lên Cloud khi có thao tác thực sự của người dùng (KHÔNG bao giờ tự đẩy mảng rỗng/dữ liệu mẫu lúc mới mount)
  const commitTasksUpdate = (updater: QualityTask[] | ((prev: QualityTask[]) => QualityTask[])) => {
    const baseList = Array.isArray(stateRef.current?.tasks) ? stateRef.current.tasks : tasks;
    const nextTasks = typeof updater === 'function' ? updater(baseList) : updater;
    if (stateRef.current) {
      stateRef.current.tasks = nextTasks;
    }
    skipNextTaskSyncRef.current = true;
    setTasks(nextTasks);
    try {
      saveAndSync('dk_qms_quality_planning_tasks', nextTasks);
      if (typeof setPlanningTasksProp === 'function') {
        setPlanningTasksProp(nextTasks);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Lắng nghe dữ liệu mới được đẩy từ bên ngoài qua props (ví dụ Firestore onSnapshot từ thiết bị khác)
  useEffect(() => {
    if (Array.isArray(planningTasksProp) && planningTasksProp.length > 0) {
      const incomingStr = JSON.stringify(planningTasksProp);
      if (JSON.stringify(tasks) !== incomingStr) {
        skipNextTaskSyncRef.current = true;
        setTasks(planningTasksProp);
      }
    }
  }, [planningTasksProp]);

  const stateRef = useRef({
    customPqcItems,
    pqcSavedHistoryTemplates,
    customFpyTargets,
    customSqcItems,
    customIqcNotes,
    savedIqcNoteTemplates,
    tasks,
    weeklyAssembly,
    monthlyAssembly,
    weeklySupply,
    monthlySupply,
    weeklyTimeline,
    monthlyTimeline
  });

  useEffect(() => {
    stateRef.current = {
      customPqcItems,
      pqcSavedHistoryTemplates,
      customFpyTargets,
      customSqcItems,
      customIqcNotes,
      savedIqcNoteTemplates,
      tasks,
      weeklyAssembly,
      monthlyAssembly,
      weeklySupply,
      monthlySupply,
      weeklyTimeline,
      monthlyTimeline
    };
  }, [
    customPqcItems,
    pqcSavedHistoryTemplates,
    customFpyTargets,
    customSqcItems,
    customIqcNotes,
    savedIqcNoteTemplates,
    tasks,
    weeklyAssembly,
    monthlyAssembly,
    weeklySupply,
    monthlySupply,
    weeklyTimeline,
    monthlyTimeline
  ]);

  // Listen to window storage events & remote db restorations to auto sync state with deep-equality checks
  useEffect(() => {
    const handleStorageChange = () => {
      setForceRefresh(prev => prev + 1);
    };

    const handleReloadState = (e: any) => {
      const { key, value } = e.detail || {};
      if (!key) return;
      try {
        const parsed = JSON.parse(value);
        let updated = false;

        const currentStates = stateRef.current;

        if (key === 'dk_custom_pqc_items') {
          if (JSON.stringify(currentStates.customPqcItems) !== value) {
            setCustomPqcItems(parsed);
            updated = true;
          }
        } else if (key === 'dk_pqc_saved_history_templates') {
          if (JSON.stringify(currentStates.pqcSavedHistoryTemplates) !== value) {
            setPqcSavedHistoryTemplates(parsed);
            updated = true;
          }
        } else if (key === 'dk_custom_fpy_targets') {
          if (JSON.stringify(currentStates.customFpyTargets) !== value) {
            setCustomFpyTargets(parsed);
            updated = true;
          }
        } else if (key === 'dk_custom_sqc_items') {
          if (JSON.stringify(currentStates.customSqcItems) !== value) {
            setCustomSqcItems(parsed);
            updated = true;
          }
        } else if (key === 'dk_custom_iqc_notes') {
          if (JSON.stringify(currentStates.customIqcNotes) !== value) {
            setCustomIqcNotes(parsed);
            updated = true;
          }
        } else if (key === 'dk_iqc_saved_notes') {
          if (JSON.stringify(currentStates.savedIqcNoteTemplates) !== value) {
            setSavedIqcNoteTemplates(parsed);
            updated = true;
          }
        } else if (key === 'dk_qms_quality_planning_tasks') {
          if (JSON.stringify(currentStates.tasks) !== value) {
            skipNextTaskSyncRef.current = true;
            setTasks(parsed);
            updated = true;
          }
        } else if (key === `dk_weekly_assembly_${weekSuffix}` || (key === 'dk_weekly_assemblies_all' && parsed[weekSuffix])) {
          const targetVal = key === `dk_weekly_assembly_${weekSuffix}` ? parsed : parsed[weekSuffix];
          if (JSON.stringify(currentStates.weeklyAssembly) !== JSON.stringify(targetVal)) {
            setWeeklyAssemblyState(targetVal);
            updated = true;
          }
        } else if (key === `dk_monthly_assembly_${monthSuffix}` || (key === 'dk_monthly_assemblies_all' && parsed[monthSuffix])) {
          const targetVal = key === `dk_monthly_assembly_${monthSuffix}` ? parsed : parsed[monthSuffix];
          if (JSON.stringify(currentStates.monthlyAssembly) !== JSON.stringify(targetVal)) {
            setMonthlyAssemblyState(targetVal);
            updated = true;
          }
        } else if (key === `dk_weekly_supply_${weekSuffix}` || (key === 'dk_weekly_supplies_all' && parsed[weekSuffix])) {
          const targetVal = key === `dk_weekly_supply_${weekSuffix}` ? parsed : parsed[weekSuffix];
          if (JSON.stringify(currentStates.weeklySupply) !== JSON.stringify(targetVal)) {
            setWeeklySupplyState(targetVal);
            updated = true;
          }
        } else if (key === `dk_monthly_supply_${monthSuffix}` || (key === 'dk_monthly_supplies_all' && parsed[monthSuffix])) {
          const targetVal = key === `dk_monthly_supply_${monthSuffix}` ? parsed : parsed[monthSuffix];
          if (JSON.stringify(currentStates.monthlySupply) !== JSON.stringify(targetVal)) {
            setMonthlySupplyState(targetVal);
            updated = true;
          }
        } else if (key === `dk_weekly_timeline_${weekSuffix}` || (key === 'dk_weekly_timelines_all' && parsed[weekSuffix])) {
          const rawTargetVal = key === `dk_weekly_timeline_${weekSuffix}` ? parsed : parsed[weekSuffix];
          const targetVal = normalizeLoadedWeeklyTimeline(rawTargetVal, selectedYear, selectedMonth, selectedWeek);
          if (JSON.stringify(currentStates.weeklyTimeline) !== JSON.stringify(targetVal)) {
            setWeeklyTimelineState(targetVal);
            updated = true;
          }
        } else if (key === `dk_monthly_timeline_${monthSuffix}` || (key === 'dk_monthly_timelines_all' && parsed[monthSuffix])) {
          const rawTargetVal = key === `dk_monthly_timeline_${monthSuffix}` ? parsed : parsed[monthSuffix];
          const targetVal = normalizeLoadedMonthlyTimeline(rawTargetVal, selectedYear, selectedMonth);
          if (JSON.stringify(currentStates.monthlyTimeline) !== JSON.stringify(targetVal)) {
            setMonthlyTimelineState(targetVal);
            updated = true;
          }
        }

        if (updated) {
          setForceRefresh(prev => prev + 1);
        }
      } catch (err) { }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('dk_planning_reload_state', handleReloadState);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('dk_planning_reload_state', handleReloadState);
    };
  }, [weekSuffix, monthSuffix]);

  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<QualityTask | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskTarget, setNewTaskTarget] = useState('');
  const [newTaskNotes, setNewTaskNotes] = useState('');
  const [newTaskSection, setNewTaskSection] = useState<'backlog' | 'capa' | 'ptsp' | 'coordination' | 'eco'>('backlog');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [newTaskDeadline, setNewTaskDeadline] = useState('');
  const [newTaskRef, setNewTaskRef] = useState('');
  const [newTaskModel, setNewTaskModel] = useState('');
  const [newTaskSupplier, setNewTaskSupplier] = useState('');
  const [newTaskStatus, setNewTaskStatus] = useState<'Pending' | 'In_Progress' | 'Completed'>('Pending');
  const saveAndContinueRef = useRef(false);

  // Trạng thái mở rộng bảng KanBan, chế độ Bảng giao ban, lọc nhanh & kéo việc hệ thống
  const [boardLayout, setBoardLayout] = useState<'grid' | 'scroll' | 'table'>('grid');
  const [tableGroupBy, setTableGroupBy] = useState<'section' | 'assignee'>('assignee');
  const [zoomedColumn, setZoomedColumn] = useState<'backlog' | 'capa' | 'ptsp' | 'coordination' | 'eco' | null>(null);
  const [taskFilterSearch, setTaskFilterSearch] = useState('');
  const [taskFilterAssignee, setTaskFilterAssignee] = useState<string>('All');
  const [taskFilterStatus, setTaskFilterStatus] = useState<'All' | 'Pending' | 'In_Progress' | 'Completed' | 'Overdue'>('All');
  const [taskFilterPriority, setTaskFilterPriority] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [showImportSystemModal, setShowImportSystemModal] = useState(false);
  const [importSystemTab, setImportSystemTab] = useState<'capa' | 'ptsp' | 'eco' | 'defects'>('capa');
  const [importSelectedKeys, setImportSelectedKeys] = useState<string[]>([]);
  const [taskActionNotice, setTaskActionNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setTaskActionNotice(msg);
    setTimeout(() => {
      setTaskActionNotice(prev => (prev === msg ? null : prev));
    }, 4000);
  };

  // --- TỰ ĐỘNG CHUYỂN CÁC CÔNG VIỆC PTSP TRONG BẢNG TỒN ĐỌNG (BACKLOG) SANG BẢNG PTSP ---
  useEffect(() => {
    let changed = false;
    const updatedTasks = tasks.map(t => {
      const titleLower = (t.title || '').toLowerCase().trim();
      const notesLower = (t.notes || '').toLowerCase().trim();
      const refLower = (t.modelOrSupplier || '').toLowerCase().trim();

      const isPtsp = titleLower.includes('ptsp') ||
        titleLower.includes('phát triển') ||
        titleLower.includes('mẫu xe') ||
        titleLower.includes('xe mẫu') ||
        titleLower.includes('r&d') ||
        notesLower.includes('ptsp') ||
        notesLower.includes('phát triển') ||
        refLower.includes('ptsp');

      if (t.section === 'backlog' && isPtsp) {
        changed = true;
        // Trưởng phòng QLCL Nguyễn Xuân Thao chịu trách nhiệm chính về mảng PTSP
        return {
          ...t,
          section: 'ptsp' as const,
          assignee: t.assignee === 'Đoàn Anh Hùng' ? 'Nguyễn Xuân Thao' : t.assignee
        };
      }
      return t;
    });

    if (changed) {
      setTasks(updatedTasks);
    }
  }, [tasks]);

  // --- TỰ ĐỘNG ĐIỀN MẶC ĐỊNH CÁN BỘ PHỤ TRÁCH KHI MỞ FORM THÊM MỚI ---
  useEffect(() => {
    if (showAddTaskModal && !editingTask && !newTaskAssignee) {
      if (newTaskSection === 'backlog') {
        setNewTaskAssignee('Đoàn Anh Hùng');
      } else if (newTaskSection === 'capa') {
        setNewTaskAssignee('Hoàng Văn Phấn');
      } else {
        setNewTaskAssignee('Nguyễn Xuân Thao');
      }
    }
  }, [newTaskSection, showAddTaskModal, editingTask, newTaskAssignee]);

  const timelineKeys = planningMode === 'weekly' ? weeklyTimeline : monthlyTimeline;

  // Tính tổng sản lượng xe lắp ráp theo từng dòng Model
  const modelProductionTotals = useMemo(() => {
    const totals: { [model: string]: number } = {};
    const dataset = (planningMode === 'weekly' ? weeklyAssembly : monthlyAssembly) || {};

    Object.keys(dataset).forEach(model => {
      let sum = 0;
      if (Array.isArray(timelineKeys)) {
        timelineKeys.forEach(t => {
          sum += (dataset[model]?.[t] || 0);
        });
      }
      totals[model] = sum;
    });
    return totals;
  }, [planningMode, weeklyAssembly, monthlyAssembly, timelineKeys, forceRefresh]);

  const grandTotalProduction = useMemo(() => {
    return Object.values(modelProductionTotals || {}).reduce((a: number, b: number) => a + b, 0);
  }, [modelProductionTotals]);

  // --- HÀM XỬ LÝ SỰ KIỆN CO GIÃN ĐIỀU CHỈNH CELL NỘI BỘ ---

  // Chỉnh sửa số lượng xe trong biểu đồ lắp ráp trực quan
  const handleAssemblyChange = (model: string, time: string, value: string) => {
    const num = parseInt(value) || 0;
    if (planningMode === 'weekly') {
      setWeeklyAssembly(prev => ({
        ...prev,
        [model]: {
          ...(prev[model] || {}),
          [time]: num
        }
      }));
    } else {
      setMonthlyAssembly(prev => ({
        ...prev,
        [model]: {
          ...(prev[model] || {}),
          [time]: num
        }
      }));
    }
    setForceRefresh(prev => prev + 1);
  };

  // Chỉnh sửa vật tư cung ứng của nhà cung cấp
  const handleSupplyChange = (supplier: string, time: string, value: string) => {
    if (planningMode === 'weekly') {
      setWeeklySupply(prev => ({
        ...prev,
        [supplier]: {
          ...(prev[supplier] || {}),
          [time]: value
        }
      }));
    } else {
      setMonthlySupply(prev => ({
        ...prev,
        [supplier]: {
          ...(prev[supplier] || {}),
          [time]: value
        }
      }));
    }
    setForceRefresh(prev => prev + 1);
  };

  // Xóa trắng dữ liệu kỳ hiện tại (không nạp dữ liệu mẫu giả lập)
  const handleResetData = () => {
    const label = planningMode === 'weekly' ? `Tuần ${selectedWeek} Tháng ${selectedMonth}/${selectedYear}` : `Tháng ${selectedMonth}/${selectedYear}`;
    if (window.confirm(`Bạn có chắc muốn xóa trắng toàn bộ dữ liệu kế hoạch lắp ráp & nhập hàng của ${label} không?`)) {
      if (planningMode === 'weekly') {
        const defaultWTimeline = getDefaultWeeklyTimeline(selectedYear, selectedMonth, selectedWeek);
        setWeeklyTimeline(defaultWTimeline);
        setWeeklyAssembly({});
        setWeeklySupply({});
      } else {
        const defaultMTimeline = getDefaultMonthlyTimeline(selectedYear, selectedMonth);
        setMonthlyTimeline(defaultMTimeline);
        setMonthlyAssembly({});
        setMonthlySupply({});
      }
      setForceRefresh(prev => prev + 1);
    }
  };

  // --- LOGIC TỰ ĐỘNG SINH KẾ HOẠCH (AUTO-GENERATED QUALITY TARGETS & INTERVENTIONS) ---

  // 1. KẾ HOẠCH PQC (Sản phẩm dở dang trong chuyền ráp)
  // Quy tắc tự động: Sinh 2-3 hạng mục kiểm soát đặc thù cho mỗi dòng xe (model)
  // Phân chia thành: Kiểm soát linh kiện từ kho xuất vào & Kiểm tra thao tác công đoạn.
  // Số lượt (tần suất) tăng cường đặc thù dựa trên độ cảnh báo / lịch sử lỗi KCS của ô model đó.
  const generatedPqcPlan = useMemo(() => {
    return Object.keys(modelProductionTotals || {}).map(model => {
      const prodQty = modelProductionTotals[model] || 0;

      // Khớp chéo cảnh báo lỗi thực tế từ dữ liệu OQC nhập liệu phía trước
      const modelDefects = oqcRecords.filter(rec => {
        if (!rec.model || !model) return false;
        const rModel = rec.model.trim().toLowerCase();
        const mModel = model.trim().toLowerCase();
        return rec.status === 'Lỗi' && (rModel === mModel || rModel.includes(mModel) || mModel.includes(rModel));
      });

      // Sắp xếp các lỗi theo tần suất xuất hiện (failedCount) từ cao xuống thấp
      const sortedDefects = [...modelDefects].sort((a, b) => {
        const countA = typeof a.failedCount === 'number' ? a.failedCount : 0;
        const countB = typeof b.failedCount === 'number' ? b.failedCount : 0;
        return countB - countA;
      });

      // Chỉ lấy tối đa 3 lỗi có số lượng cao nhất
      const top3Defects = sortedDefects.slice(0, 3);

      let defectAlert = null;
      let remedyAction = null;

      if (modelDefects.length > 0) {
        defectAlert = `Phát hiện ${modelDefects.length} lỗi thực tế ở khâu OQC (hiện thị Top 3 lỗi nhiều nhất): ` + top3Defects.map(d => `${d.defectDetail} (${d.failedCount} lượt)`).filter(Boolean).join('; ');
        remedyAction = `Nguyên nhân & Đối sách: ` + top3Defects.map(d => `${d.defectDetail} -> ${d.rootCause || 'Kiểm soát lắp ráp'}${d.treatment ? ` (${d.treatment})` : ''}`).filter(Boolean).join(' | ');
      }

      // Lấy từ custom hoặc sinh động dựa trên lỗi OQC thực tế
      const finalItems = customPqcItems[model] !== undefined
        ? customPqcItems[model]
        : getDynamicControlItems(model, modelDefects);

      return {
        model,
        prodQty,
        assignee: 'Hoàng Văn Phấn', // Chuyên môn hóa PQC Line Supervisor
        defectAlert,
        remedyAction,
        controlItems: finalItems
      };
    });
  }, [modelProductionTotals, customPqcItems, oqcRecords, forceRefresh]);

  // 2. KẾ HOẠCH OQC (Kiểm thử vận hành & Sát hạch xe thành phẩm xuất xưởng)
  // Quy tắc tự động: Kiểm thử sụt sạt 100% sản lượng ra lò xe máy để đảm bảo xuất xưởng an toàn tuyệt đối
  const generatedOqcPlan = useMemo(() => {
    return Object.keys(modelProductionTotals || {}).map(model => {
      const prodQty = modelProductionTotals[model] || 0;
      // Do OQC cần sát hạch 100% xe ráp được, số lượng cần test là 100% của sản lượng lắp ráp.
      const oqcTestQty = prodQty;

      // Sắp xếp người phụ trách sát hạch viên OQC
      let inspector = 'Liễu Tùng Lâm';
      if (model && (model.includes('Roma') || model.includes('EZ3'))) {
        inspector = 'Lành Xuân Hải';
      } else if (model && (model.includes('Volt') || model.includes('V2') || model.includes('V1'))) {
        inspector = 'Hà Khắc Việt'; // Trưởng ban OQC đích thân giám sát Volt v2 / V2
      }

      const specificFpy = customFpyTargets[model] !== undefined ? customFpyTargets[model] : fpyTarget;

      return {
        model,
        prodQty,
        oqcTestQty,
        fpyTarget: `${specificFpy}%`,
        rawFpyTarget: specificFpy,
        assignee: inspector,
        auditCriteria: model && (model.includes('Gogo') || model.includes('Volt') || model.includes('V2') || model.includes('V1'))
          ? 'Kiểm tra tỳ lực BMS & đoản mạch nguồn tích hợp sạc nhanh'
          : 'Thử phuốc giảm chấn cổ & sát hạch phanh thủy lực dốc cao'
      };
    });
  }, [modelProductionTotals, fpyTarget, customFpyTargets, forceRefresh]);

  // 3. KẾ HOẠCH SQC & IQC (Xem xét và tách xuất các lô hàng vật liệu nhập cảng NCC)
  // Quy tắc tự động: Phân rã chuỗi "Linh kiện / Số lượng" từ Kế hoạch nhập hàng để tạo mảng kiểm định IQC
  const generatedIqcSupplyPlan = useMemo(() => {
    const list: Array<{ id: string; supplier: string; material: string; qty: number; timeline: string; assignee: string }> = [];
    const dataset = (planningMode === 'weekly' ? weeklySupply : monthlySupply) || {};
    let index = 1;

    Object.keys(dataset).forEach(supplier => {
      if (Array.isArray(timelineKeys)) {
        timelineKeys.forEach(t => {
          const rawText = dataset[supplier]?.[t];
          const text = typeof rawText === 'string' ? rawText : (rawText != null ? String(rawText) : '');
          if (text.trim() !== '') {
            // Parse tách cụm: "Khung sườn / 100" thành tên="Khung sườn" và qty=100
            const parts = text.split('/');
            const matName = parts[0] ? parts[0].trim() : 'Linh kiện gốc';
            const qtyVal = parts[1] ? (parseInt(parts[1].replace(/[^0-9]/g, '')) || 100) : 100;

            // Phân công phụ trách chuyên biệt dựa trên bản đồ phân công 2026 mới
            const specs = getSupplierSpecialists(supplier);
            const assignee = specs.iqc;

            list.push({
              id: `IQC-GEN-${index.toString().padStart(3, '0')}`,
              supplier: supplier || 'Nhà cung cấp gốc',
              material: matName,
              qty: qtyVal,
              timeline: t,
              assignee
            });
            index++;
          }
        });
      }
    });
    return list;
  }, [planningMode, weeklySupply, monthlySupply, timelineKeys, forceRefresh]);

  // 3b. ĐẦU VIỆC KIỂM TRA NHÀ CUNG CẤP (SQC Plan - Supplier Quality Control)
  // Trích lọc các hoạt động can thiệp chất lượng tại nhà xưởng đối tác để ngăn ngừa lỗi dập cục bộ, bavia rỉ sét
  const generatedSqcPlan = useMemo(() => {
    const uniqueSuppliersWithDeliveries = Array.from(new Set(generatedIqcSupplyPlan.map(x => x.supplier))) as string[];

    return uniqueSuppliersWithDeliveries.map((sup, idx) => {
      const specs = getSupplierSpecialists(sup);
      let assignee = specs.sqc;

      let taskDesc = 'Chưa thiết lập nội dung giám sát SQC. Vui lòng bấm sửa để ghi nhận.';
      let criteria = 'Chưa thiết lập tiêu chuẩn kiểm soát dứt điểm.';

      if (customSqcItems[sup]) {
        taskDesc = customSqcItems[sup].taskDescription || taskDesc;
        criteria = customSqcItems[sup].targetSpecs || criteria;
      }

      return {
        id: `SQC-GEN-${(idx + 1).toString().padStart(3, '0')}`,
        supplier: sup,
        taskDescription: taskDesc,
        targetSpecs: criteria,
        assignee
      };
    });
  }, [generatedIqcSupplyPlan, customSqcItems, forceRefresh]);

  // Đồng bộ toàn bộ kế hoạch tự động sinh vào Bảng quản lý tác vụ (Thành phần 3)
  const handleSyncAutoPlansToWorkboard = () => {
    const newTasksToSync: QualityTask[] = [];
    const dateStr = `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`;

    // 1. Đồng bộ PQC
    generatedPqcPlan.forEach((plan, pIdx) => {
      if (plan.prodQty > 0) {
        plan.controlItems.forEach((item, iIdx) => {
          const typeLabel = item.type === 'incoming' ? 'KT LK vào chuyền' : 'KT công đoạn';
          newTasksToSync.push({
            id: `T-PQC-${plan.model.replace(/\s+/g, '')}-${iIdx}-${selectedMonth}`,
            section: 'capa',
            title: `[Tự động PQC] ${typeLabel}: ${item.name} dòng xe ${plan.model} (${plan.prodQty} xe, tần suất: ${item.frequencyDesc})`,
            assignee: plan.assignee,
            deadline: dateStr,
            status: 'Pending',
            priority: 'Medium',
            modelOrSupplier: plan.model,
            month: selectedMonth,
            year: selectedYear
          });
        });
      }
    });

    // 2. Đồng bộ OQC
    generatedOqcPlan.forEach((plan, idx) => {
      if (plan.prodQty > 0) {
        newTasksToSync.push({
          id: `T-OQC-${plan.model.replace(/\s+/g, '')}-${selectedMonth}`,
          section: 'backlog',
          title: `[Tự động OQC] Sát hạch kiểm thử xe xuất xưởng ${plan.model} (${plan.oqcTestQty} xe, chỉ tiêu FPY đạt: ${plan.fpyTarget})`,
          assignee: plan.assignee,
          deadline: dateStr,
          status: 'Pending',
          priority: 'High',
          modelOrSupplier: plan.model,
          month: selectedMonth,
          year: selectedYear
        });
      }
    });

    // 3. Đồng bộ IQC nhập linh kiện
    generatedIqcSupplyPlan.forEach((iqc, idx) => {
      if (iqc.qty > 0) {
        newTasksToSync.push({
          id: `T-IQC-${iqc.supplier.replace(/\s+/g, '')}-${idx}-${selectedMonth}`,
          section: 'backlog',
          title: `[Tự động IQC] Kiểm định chất lượng vật tư ${iqc.material} từ NCC ${iqc.supplier} (Số lượng: ${iqc.qty} bộ, mốc: ${iqc.timeline})`,
          assignee: iqc.assignee,
          deadline: dateStr,
          status: 'Pending',
          priority: 'Medium',
          modelOrSupplier: iqc.supplier,
          month: selectedMonth,
          year: selectedYear
        });
      }
    });

    // 4. Đồng bộ SQC đánh giá nhà thầu/đối tác
    generatedSqcPlan.forEach((sqc, idx) => {
      newTasksToSync.push({
        id: `T-SQC-${sqc.supplier.replace(/\s+/g, '')}-${idx}-${selectedMonth}`,
        section: 'coordination',
        title: `[Tự động SQC] Giám sát kỹ thuật tại xưởng ${sqc.supplier}: ${sqc.taskDescription} (${sqc.targetSpecs})`,
        assignee: sqc.assignee,
        deadline: dateStr,
        status: 'Pending',
        priority: 'High',
        modelOrSupplier: sqc.supplier,
        month: selectedMonth,
        year: selectedYear
      });
    });

    if (newTasksToSync.length === 0) {
      showQmsToast("⚠️ Không phát hiện sản lượng lắp ráp hoặc mốc bàn giao linh kiện nhà cung cấp nào hằng tuần để đồng bộ! Vui lòng điền thông số vào bảng Kế hoạch lắp ráp hoặc bảng Kế hoạch nhập hàng góc trên trước.");
      return;
    }

    commitTasksUpdate(prev => {
      // Loại bỏ các tác vụ tự động sinh trước đó ở cùng kỳ tháng/năm để tránh trùng lặp chồng lấn số liệu cũ
      const filtered = prev.filter(t => {
        const isCurrentPeriod = (t.month === selectedMonth && t.year === selectedYear);
        const isAutoTask = t.title.startsWith('[Tự động PQC]') ||
          t.title.startsWith('[Tự động OQC]') ||
          t.title.startsWith('[Tự động IQC]') ||
          t.title.startsWith('[Tự động SQC]');
        return !(isCurrentPeriod && isAutoTask);
      });

      const stampedNew = newTasksToSync.map(t => ({ ...t, updatedAt: new Date().toISOString() }));
      return [...filtered, ...stampedNew];
    });

    showQmsToast(`✅ Đã cập nhật & đồng bộ thành công ${newTasksToSync.length} tác vụ chuyên môn (PQC/OQC/IQC/SQC) tự động sinh vào Bảng Phân Tác Vụ QMS của Tháng ${selectedMonth}/${selectedYear} ở bên dưới!`);
  };

  const handleSyncPlansToReportsSystem = (quiet = false) => {
    const normWeek = selectedWeek.replace('W', 'T');
    const targetsToPush: any[] = [];

    // 1. OQC Targets (from generatedOqcPlan)
    generatedOqcPlan.forEach((plan, idx) => {
      if (plan.prodQty > 0) {
        targetsToPush.push({
          id: `wt-oqc-${plan.model.replace(/\s+/g, '')}-${normWeek}-${selectedMonth}-${selectedYear}`,
          category: "OQC",
          content: `[OQC] Kiểm nghiệm sát hạch xe xuất xưởng dòng xe ${plan.model} (${plan.oqcTestQty} xe, chỉ tiêu FPY đạt: ${plan.fpyTarget})`,
          unit: "Xe",
          targetValue: `${plan.oqcTestQty} xe`,
          actualValue: "",
          achieved: undefined,
          explanation: `Sản lượng lắp ráp kế hoạch: ${plan.prodQty} xe.`,
          assignee: plan.assignee,
          collaborator: "Tổ KCS đầu ra"
        });
      }
    });

    // 2. IQC Targets (from generatedIqcSupplyPlan)
    generatedIqcSupplyPlan.forEach((iqc, idx) => {
      if (iqc.qty > 0) {
        targetsToPush.push({
          id: `wt-iqc-${iqc.supplier.replace(/\s+/g, '')}-${idx}-${normWeek}-${selectedMonth}-${selectedYear}`,
          category: "IQC",
          content: `[IQC] Kiểm định chi tiết linh kiện ${iqc.material} từ nhà cung cấp ${iqc.supplier} (Lô hàng: ${iqc.qty} bộ)`,
          unit: "Lô hàng",
          targetValue: `${iqc.qty} bộ`,
          actualValue: "",
          achieved: undefined,
          explanation: `Bắt buộc kiểm thử mốc giao nhận: ${iqc.timeline}. ${customIqcNotes[iqc.supplier]?.noteText || ''}`,
          assignee: iqc.assignee,
          collaborator: "Bộ phận Kho / Linh kiện"
        });
      }
    });

    // 3. PQC Targets (from generatedPqcPlan)
    generatedPqcPlan.forEach((plan, pIdx) => {
      if (plan.prodQty > 0) {
        plan.controlItems.forEach((item, iIdx) => {
          const typeLabel = item.type === 'incoming' ? 'KT LK vào chuyền' : 'KT công đoạn';
          targetsToPush.push({
            id: `wt-pqc-${plan.model.replace(/\s+/g, '')}-${pIdx}-${iIdx}-${normWeek}-${selectedMonth}-${selectedYear}`,
            category: "PQC",
            content: `[PQC] ${typeLabel}: ${item.name} dòng xe ${plan.model} (${plan.prodQty} xe)`,
            unit: "Lượt",
            targetValue: item.frequencyDesc,
            actualValue: "",
            achieved: undefined,
            explanation: `Tiêu chuẩn kiểm soát công đoạn ráp dứt điểm. ${item.explanation}`,
            assignee: plan.assignee,
            collaborator: "Phòng QLCL & Xưởng lắp ráp"
          });
        });
      }
    });

    // 4. SQC Targets (from generatedSqcPlan)
    generatedSqcPlan.forEach((sqc, idx) => {
      targetsToPush.push({
        id: `wt-sqc-${sqc.supplier.replace(/\s+/g, '')}-${idx}-${normWeek}-${selectedMonth}-${selectedYear}`,
        category: "SQC/QA",
        content: `[SQC] Đánh giá chất lượng trực địa tại nhà máy ${sqc.supplier}: ${sqc.taskDescription}`,
        unit: "Lần",
        targetValue: "1",
        actualValue: "",
        achieved: undefined,
        explanation: `Khắc phục dứt điểm rủi ro: ${sqc.targetSpecs}`,
        assignee: sqc.assignee,
        collaborator: "Tổ SQC & Ban Mua hàng"
      });
    });

    // 5. ECO Targets (from localStorage dk_ecos)
    try {
      const savedEcosStr = localStorage.getItem('dk_ecos');
      if (savedEcosStr) {
        const parsed = JSON.parse(savedEcosStr);
        if (Array.isArray(parsed)) {
          parsed.forEach((eco: any) => {
            const applyD = eco.applyDate || eco.ImplementationDate;
            const { month: ecoMonth, year: ecoYear } = parseDateYearMonth(applyD, selectedMonth, selectedYear);

            if (ecoMonth === selectedMonth && ecoYear === selectedYear) {
              // For weekly planning, check if it matches the selected week
              let matchesPeriod = true;
              if (planningMode === 'weekly') {
                const ecoWeek = getWeekFromDateString(applyD || "");
                matchesPeriod = (ecoWeek === selectedWeek);
              }

              if (matchesPeriod) {
                targetsToPush.push({
                  id: `wt-eco-${eco.id}-${normWeek}-${selectedMonth}-${selectedYear}`,
                  category: "ECO",
                  content: `[Thay đổi ECO - ${eco.category || 'KT'}] ${eco.ecrId || eco.id}: ${eco.content} (Model: ${eco.model || 'Chung'})`,
                  unit: "Bộ phận",
                  targetValue: eco.component || "Cấu kiện thay đổi",
                  actualValue: eco.status === 'Đã áp dụng' ? "Đã áp dụng" : (eco.status || "Chờ thực hiện"),
                  achieved: eco.status === 'Đã áp dụng' ? true : false,
                  explanation: `Người đề xuất: ${eco.proposer || 'Nguyễn Xuân Thao'}. Ngày áp dụng: ${applyD || 'Đang rà soát'}.`,
                  assignee: eco.proposer || 'Nguyễn Xuân Thao',
                  collaborator: "Phòng QLCL & Kỹ Thuật"
                });
              }
            }
          });
        }
      }
    } catch (_) { }

    if (targetsToPush.length === 0) {
      if (!quiet) showQmsToast("⚠️ Không biên soạn được chỉ tiêu kiểm soát nào! Vui lòng cập nhật số lượng lắp ráp hoặc giao nhận linh kiện trước.");
      return;
    }

    if (planningMode === 'weekly') {
      if (!setWeeklyPlans || !weeklyPlans) {
        if (!quiet) showQmsToast("⚠️ Không tìm thấy hệ thống trạng thái kế hoạch tuần toàn cục.");
        return;
      }

      const planId = `wplan-${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${normWeek}`;
      const existingPlan = weeklyPlans.find(p => p.id === planId);

      if (existingPlan) {
        const mergedTargets = [...existingPlan.targets];
        targetsToPush.forEach(newT => {
          const idx = mergedTargets.findIndex(t => t.id === newT.id || (t.category === newT.category && t.content === newT.content));
          if (idx !== -1) {
            mergedTargets[idx] = { ...mergedTargets[idx], ...newT, actualValue: mergedTargets[idx].actualValue || newT.actualValue };
          } else {
            mergedTargets.push(newT);
          }
        });

        setWeeklyPlans(weeklyPlans.map(p => p.id === planId ? { ...p, targets: mergedTargets } : p));
      } else {
        const newPlan = {
          id: planId,
          year: selectedYear,
          month: selectedMonth,
          week: normWeek,
          status: 'Approved',
          targets: targetsToPush
        };
        setWeeklyPlans([newPlan, ...weeklyPlans]);
      }
      if (!quiet) showQmsToast(`✅ Đã đồng bộ thành công ${targetsToPush.length} chỉ tiêu tác vụ vào Kế Hoạch & BÁO CÁO TUẦN ${normWeek} - Tháng ${selectedMonth}/${selectedYear}!`);
    } else {
      if (!setMonthlyPlans || !monthlyPlans) {
        if (!quiet) showQmsToast("⚠️ Không tìm thấy hệ thống trạng thái kế hoạch tháng toàn cục.");
        return;
      }

      const planId = `mplan-${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
      const existingPlan = monthlyPlans.find(p => p.id === planId);

      if (existingPlan) {
        const mergedTargets = [...existingPlan.targets];
        targetsToPush.forEach(newT => {
          const idx = mergedTargets.findIndex(t => t.id === newT.id || (t.category === newT.category && t.content === newT.content));
          if (idx !== -1) {
            mergedTargets[idx] = { ...mergedTargets[idx], ...newT, actualValue: mergedTargets[idx].actualValue || newT.actualValue };
          } else {
            mergedTargets.push(newT);
          }
        });

        setMonthlyPlans(monthlyPlans.map(p => p.id === planId ? { ...p, targets: mergedTargets } : p));
      } else {
        const newPlan = {
          id: planId,
          year: selectedYear,
          month: selectedMonth,
          status: 'Approved',
          targets: targetsToPush
        };
        setMonthlyPlans([newPlan, ...monthlyPlans]);
      }
      if (!quiet) showQmsToast(`✅ Đã đồng bộ thành công ${targetsToPush.length} chỉ tiêu tác vụ vào Kế Hoạch & BÁO CÁO THÁNG ${selectedMonth}/${selectedYear}!`);
    }
  };

  // --- HÀM XUẤT TOÀN BỘ KẾ HOẠCH RA FILE EXCEL (XLSX STYLE) ---
  const handleExportPlanningExcel = () => {
    const COLOR_ACCENT = "1E3A8A"; // Navy DKBike Accent
    const COLOR_BG_LIGHT = "F8FAFC"; // Light Slate background
    const cellBordersNormal = {
      top: { style: "thin", color: { rgb: "CBD5E1" } },
      bottom: { style: "thin", color: { rgb: "CBD5E1" } },
      left: { style: "thin", color: { rgb: "CBD5E1" } },
      right: { style: "thin", color: { rgb: "CBD5E1" } }
    };

    const styleSheet = (ws: any, rowTracker: any[], columnsCount: number) => {
      const decodedRange = XLSXStyle.utils.decode_range(ws['!ref'] || `A1:K1`);
      let dataStripeIdx = 0;

      for (let r = decodedRange.s.r; r <= decodedRange.e.r; r++) {
        const rowInfo = rowTracker[r];
        const type = rowInfo?.type;
        const isDataType =
          type === 'table-data-model-plan' ||
          type === 'table-data-supplier-plan' ||
          type === 'table-data-plan-target' ||
          type === 'table-data-log' ||
          type === 'table-data-task-v2';
        const isZebra = isDataType && dataStripeIdx % 2 === 1;
        if (isDataType) dataStripeIdx++;
        else if (type === 'table-header' || type === 'section-heading') dataStripeIdx = 0;

        for (let c = decodedRange.s.c; c < columnsCount; c++) {
          const cellRef = XLSXStyle.utils.encode_cell({ r, c });
          let cell = ws[cellRef];
          if (!cell) {
            cell = { t: "s", v: "" };
            ws[cellRef] = cell;
          }

          cell.s = {
            font: { name: "Arial", sz: 9.5, color: { rgb: "334155" } },
            alignment: { horizontal: "left", vertical: "center" }
          };

          if (type === 'header-company') {
            cell.s = {
              fill: { fgColor: { rgb: COLOR_ACCENT } },
              font: { name: "Arial", sz: 11, bold: true, color: { rgb: "FFFFFF" } },
              alignment: { horizontal: c >= 4 ? "right" : "left", vertical: "center", wrapText: true }
            };
          } else if (type === 'header-slogan') {
            cell.s = {
              fill: { fgColor: { rgb: "EFF6FF" } },
              font: { name: "Arial", sz: 9.5, italic: true, bold: true, color: { rgb: COLOR_ACCENT } },
              border: { bottom: { style: "thin", color: { rgb: "93C5FD" } } },
              alignment: { horizontal: c >= 4 ? "right" : "left", vertical: "center", wrapText: true }
            };
          } else if (type === 'header-meta') {
            cell.s = {
              font: { name: "Arial", sz: 8.5, italic: true, color: { rgb: "64748B" } },
              border: { bottom: { style: "thin", color: { rgb: "CBD5E1" } } },
              alignment: { horizontal: c >= 4 ? "right" : "left", vertical: "center", wrapText: true }
            };
          } else if (type === 'main-title') {
            cell.s = {
              font: { name: "Arial", sz: 14, bold: true, color: { rgb: COLOR_ACCENT } },
              alignment: { horizontal: "center", vertical: "center", wrapText: true }
            };
          } else if (type === 'main-subtitle') {
            cell.s = {
              font: { name: "Arial", sz: 9.5, bold: true, italic: true, color: { rgb: "334155" } },
              alignment: { horizontal: "center", vertical: "center", wrapText: true }
            };
          } else if (type === 'section-heading') {
            cell.s = {
              fill: { fgColor: { rgb: "E0E7FF" } },
              font: { name: "Arial", sz: 10.5, bold: true, color: { rgb: COLOR_ACCENT } },
              alignment: { horizontal: "left", vertical: "center", indent: 1, wrapText: true },
              border: {
                top: { style: "thin", color: { rgb: "93C5FD" } },
                bottom: { style: "thin", color: { rgb: "93C5FD" } },
                left: { style: c === 0 ? "medium" : "thin", color: { rgb: c === 0 ? "1D4ED8" : "93C5FD" } },
                right: { style: "thin", color: { rgb: "93C5FD" } }
              }
            };
          } else if (type === 'table-header') {
            cell.s = {
              fill: { fgColor: { rgb: "1E40AF" } },
              font: { name: "Arial", sz: 9.5, bold: true, color: { rgb: "FFFFFF" } },
              alignment: { horizontal: "center", vertical: "center", wrapText: true },
              border: cellBordersNormal
            };
          } else if (type === 'total-row') {
            cell.s = {
              fill: { fgColor: { rgb: "E2E8F0" } },
              font: { name: "Arial", sz: 10, bold: true, color: { rgb: "0F172A" } },
              alignment: { horizontal: c === 0 || c === columnsCount - 1 ? "center" : "right", vertical: "center", wrapText: true },
              border: {
                top: { style: "medium", color: { rgb: "64748B" } },
                bottom: { style: "medium", color: { rgb: "64748B" } },
                left: { style: "thin", color: { rgb: "CBD5E1" } },
                right: { style: "thin", color: { rgb: "CBD5E1" } }
              }
            };
          } else if (type === 'table-header-group') {
            cell.s = {
              fill: { fgColor: { rgb: "EFF6FF" } },
              font: { name: "Arial", sz: 9.5, bold: true, color: { rgb: "1E3A8A" } },
              alignment: { horizontal: "left", vertical: "center", indent: 1, wrapText: true },
              border: cellBordersNormal
            };
          } else if (type === 'table-data-model-plan') {
            cell.s = {
              fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
              font: { name: "Arial", sz: 9.5, color: { rgb: "0F172A" } },
              alignment: (c === 0 || c >= 2) ? { horizontal: "center", vertical: "center", wrapText: true } : { horizontal: "left", vertical: "center", wrapText: true },
              border: cellBordersNormal
            };
            if (c === 1) {
              cell.s.font = { name: "Arial", sz: 9.5, bold: true, color: { rgb: "0F172A" } };
            }
          } else if (type === 'table-data-supplier-plan') {
            cell.s = {
              fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
              font: { name: "Arial", sz: 9.5, color: { rgb: "0F172A" } },
              alignment: (c === 0 || c === 1 || c === columnsCount - 1) ? { horizontal: "center", vertical: "center", wrapText: true } : { horizontal: "left", vertical: "center", wrapText: true },
              border: cellBordersNormal
            };
            if (c === columnsCount - 1 && rowInfo?.pctVal !== undefined) {
              const val = rowInfo.pctVal;
              cell.s.fill = { fgColor: { rgb: val === 100 ? "D1FAE5" : (val >= 50 ? "DBEAFE" : "FEF3C7") } };
              cell.s.font = { name: "Arial", sz: 9.2, bold: true, color: { rgb: val === 100 ? "065F46" : (val >= 50 ? "1E40AF" : "92400E") } };
            }
          } else if (type === 'table-data-plan-target') {
            cell.s = {
              fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
              font: { name: "Arial", sz: 9.5, color: { rgb: "0F172A" } },
              alignment: (c === 0 || c === 1 || c === 3 || c === 4 || c === 5 || c === 6) ? { horizontal: "center", vertical: "center", wrapText: true } : { horizontal: "left", vertical: "center", wrapText: true },
              border: cellBordersNormal
            };
            if (c === 6 && rowInfo?.pctVal !== undefined) {
              const val = rowInfo.pctVal;
              cell.s.fill = { fgColor: { rgb: val === 100 ? "D1FAE5" : "FEF3C7" } };
              cell.s.font = { name: "Arial", sz: 9.2, bold: true, color: { rgb: val === 100 ? "065F46" : "92400E" } };
            }
          } else if (type === 'table-data-log') {
            cell.s = {
              fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
              font: { name: "Arial", sz: 9.5, color: { rgb: "0F172A" } },
              alignment: (c === 0 || c === 1 || c === 3 || c === 4 || c === 5 || c === 6 || c === 7) ? { horizontal: "center", vertical: "center", wrapText: true } : { horizontal: "left", vertical: "center", wrapText: true },
              border: cellBordersNormal
            };
            if (c === 6) {
              const val = rowInfo?.pctVal || 0;
              cell.s.fill = { fgColor: { rgb: val === 100 ? "D1FAE5" : (val >= 50 ? "DBEAFE" : "FEF3C7") } };
              cell.s.font = { name: "Arial", sz: 9.2, bold: true, color: { rgb: val === 100 ? "065F46" : (val >= 50 ? "1E40AF" : "92400E") } };
            }
          } else if (type === 'summary-strip') {
            cell.s = {
              fill: { fgColor: { rgb: "EFF6FF" } },
              font: { name: "Arial", sz: 9.5, bold: true, color: { rgb: "1E3A8A" } },
              alignment: { horizontal: "center", vertical: "center", wrapText: true },
              border: {
                top: { style: "thin", color: { rgb: "93C5FD" } },
                bottom: { style: "thin", color: { rgb: "93C5FD" } },
                left: { style: "thin", color: { rgb: "93C5FD" } },
                right: { style: "thin", color: { rgb: "93C5FD" } }
              }
            };
          } else if (type === 'table-data-task-v2') {
            const isCenterCol = c === 0 || c === 1 || c === 4 || c === 5 || c === 6 || c === 7;
            cell.s = {
              fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
              font: { name: "Arial", sz: 9.5, bold: c === 2, color: { rgb: c === 3 ? "1E40AF" : "0F172A" } },
              alignment: { horizontal: isCenterCol ? "center" : "left", vertical: "center", wrapText: true },
              border: cellBordersNormal
            };
            if (c === 7) {
              const isOv = Boolean(rowInfo?.isOverdue);
              const val = rowInfo?.pctVal || 0;
              if (isOv) {
                cell.s.fill = { fgColor: { rgb: "FEE2E2" } };
                cell.s.font = { name: "Arial", sz: 9.2, bold: true, color: { rgb: "B91C1C" } };
              } else if (val === 100) {
                cell.s.fill = { fgColor: { rgb: "D1FAE5" } };
                cell.s.font = { name: "Arial", sz: 9.2, bold: true, color: { rgb: "065F46" } };
              } else if (val >= 50) {
                cell.s.fill = { fgColor: { rgb: "DBEAFE" } };
                cell.s.font = { name: "Arial", sz: 9.2, bold: true, color: { rgb: "1E40AF" } };
              } else {
                cell.s.fill = { fgColor: { rgb: "FEF3C7" } };
                cell.s.font = { name: "Arial", sz: 9.2, bold: true, color: { rgb: "92400E" } };
              }
            }
          } else if (type === 'signature-label') {
            cell.s = {
              font: { name: "Arial", sz: 10, bold: true, color: { rgb: "0F172A" } },
              alignment: { horizontal: "center", vertical: "center", wrapText: true }
            };
          } else if (type === 'signature-sub') {
            cell.s = {
              font: { name: "Arial", sz: 8.5, italic: true, color: { rgb: "64748B" } },
              alignment: { horizontal: "center", vertical: "center", wrapText: true }
            };
          } else if (type === 'signature-name') {
            cell.s = {
              font: { name: "Arial", sz: 10.5, bold: true, color: { rgb: "0F172A" } },
              alignment: { horizontal: "center", vertical: "center", wrapText: true }
            };
          } else if (type === 'table-data-empty') {
            cell.s = {
              font: { name: "Arial", sz: 9.5, italic: true, color: { rgb: "64748B" } },
              alignment: { horizontal: c === 0 ? "center" : "left", vertical: "center", wrapText: true },
              border: cellBordersNormal
            };
          }
        }
      }
      ws['!pageSetup'] = { paperSize: 9, orientation: 'landscape', fitToWidth: 1, fitToHeight: 0 };
    };

    const setRowHeights = (ws: any, rowTracker: any[], aoaData: any[][], colWidths: { wch: number }[]) => {
      const heights: any[] = [];
      for (let r = 0; r < rowTracker.length; r++) {
        const rType = rowTracker[r]?.type;
        if (rType === 'header-company' || rType === 'header-slogan' || rType === 'header-meta') heights.push({ hpt: 19 });
        else if (rType === 'spacer') heights.push({ hpt: 10 });
        else if (rType === 'main-title') heights.push({ hpt: 30 });
        else if (rType === 'main-subtitle') heights.push({ hpt: 20 });
        else if (rType === 'section-heading') heights.push({ hpt: 26 });
        else if (rType === 'table-header') heights.push({ hpt: 28 });
        else if (rType === 'table-header-group') heights.push({ hpt: 23 });
        else if (rType === 'table-data-empty') heights.push({ hpt: 24 });
        else if (rType === 'spacer-sig') heights.push({ hpt: 48 });
        else if (rType === 'signature-label' || rType === 'signature-name') heights.push({ hpt: 24 });
        else if (rType === 'signature-sub') heights.push({ hpt: 18 });
        else {
          let maxLines = 1;
          const rowData = aoaData[r] || [];
          rowData.forEach((val, cIdx) => {
            if (val !== undefined && val !== null) {
              const str = String(val);
              const cWidth = colWidths[cIdx]?.wch || 20;
              const explicitLines = str.split('\n');
              let lineCount = 0;
              explicitLines.forEach(l => {
                lineCount += Math.max(1, Math.ceil(l.length / Math.max(8, cWidth - 3)));
              });
              if (lineCount > maxLines) maxLines = lineCount;
            }
          });
          heights.push({ hpt: Math.min(180, Math.max(24, maxLines * 16 + 6)) });
        }
      }
      ws['!rows'] = heights;
    };

    const today = new Date();
    const dateStrLoc = `Lạng Sơn, ngày ${today.getDate().toString().padStart(2, '0')} tháng ${(today.getMonth() + 1).toString().padStart(2, '0')} năm ${today.getFullYear()}`;
    const curPeriodLabel = planningMode === 'weekly'
      ? `TUẦN ${selectedWeek} - THÁNG ${selectedMonth}/${selectedYear}`
      : `THÁNG ${selectedMonth}/${selectedYear}`;

    // Tính toán số lượt hàng về trên toàn bộ nhà cung cấp
    let totalIncomingDeliveries = 0;
    const calcSupplyDataset = (planningMode === 'weekly' ? weeklySupply : monthlySupply) || {};
    Object.keys(calcSupplyDataset).forEach(sup => {
      if (Array.isArray(timelineKeys)) {
        timelineKeys.forEach(t => {
          const val = calcSupplyDataset[sup]?.[t];
          if (val && val !== '-' && val !== 0 && String(val).trim() !== '') {
            totalIncomingDeliveries++;
          }
        });
      }
    });

    // ==========================================
    // SHEET 1: KẾ HOẠCH LẮP RÁP & CUNG ỨNG VẬT TƯ
    // ==========================================
    const aoaData1: any[][] = [];
    const rowTracker1: any[] = [];
    const merges1: any[] = [];
    const totalCols1 = timelineKeys.length + 3; // STT, Model, timelineKeys..., Total

    function addMerge1(sr: number, sc: number, er: number, ec: number) {
      merges1.push({ s: { r: sr, c: sc }, e: { r: er, c: ec } });
    }

    // Company Header
    aoaData1.push(["CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT", "", "", "", ...new Array(Math.max(0, totalCols1 - 4)).fill(""), "HỆ THỐNG QUẢN TRỊ CHẤT LƯỢNG QMS"]);
    rowTracker1.push({ type: 'header-company' });
    addMerge1(0, 0, 0, 3);
    addMerge1(0, totalCols1 - 3, 0, totalCols1 - 1);

    aoaData1.push(["DKBike — Xe cho cả gia đình | Phòng Quản lý chất lượng (QLCL / DK QMS)", "", "", "", ...new Array(Math.max(0, totalCols1 - 4)).fill(""), "Tiêu chuẩn ISO 9001:2015"]);
    rowTracker1.push({ type: 'header-slogan' });
    addMerge1(1, 0, 1, 3);
    addMerge1(1, totalCols1 - 3, 1, totalCols1 - 1);

    const codeForm1 = `Mã kế hoạch: BM-DKB-QLCL-PLAN-${planningMode === 'weekly' ? 'W' : 'M'}-${selectedMonth.toString().padStart(2, '0')}`;
    aoaData1.push([codeForm1, "", "", "", ...new Array(Math.max(0, totalCols1 - 4)).fill(""), dateStrLoc]);
    rowTracker1.push({ type: 'header-meta' });
    addMerge1(2, 0, 2, 3);
    addMerge1(2, totalCols1 - 3, 2, totalCols1 - 1);

    // Spacer
    aoaData1.push(new Array(totalCols1).fill(""));
    rowTracker1.push({ type: 'spacer' });

    // Main Title
    const titleText = `BẢN KẾ HOẠCH LẮP RÁP VÀ CUNG ỨNG VẬT TƯ CHẤT LƯỢNG`;
    aoaData1.push([titleText, ...new Array(totalCols1 - 1).fill("")]);
    rowTracker1.push({ type: 'main-title' });
    addMerge1(4, 0, 4, totalCols1 - 1);

    aoaData1.push([`Chu kỳ triển khai: ${curPeriodLabel} | QMS Auto-Sync`, ...new Array(totalCols1 - 1).fill("")]);
    rowTracker1.push({ type: 'main-subtitle' });
    addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, totalCols1 - 1);

    // Chỉ số tổng hợp dốc chất lượng cực chất theo chỉ đạo của anh Thao
    const sumRowLabel = `🔥 CHU KỲ TRIỂN KHAI: [Tổng xe cần lắp ráp: ${grandTotalProduction} xe]  ||  [Tổng số lượt hàng về: ${totalIncomingDeliveries} lượt]`;
    aoaData1.push([sumRowLabel, ...new Array(totalCols1 - 1).fill("")]);
    rowTracker1.push({ type: 'main-subtitle' });
    addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, totalCols1 - 1);

    // Spacer
    aoaData1.push(new Array(totalCols1).fill(""));
    rowTracker1.push({ type: 'spacer' });

    // Section 1: Kế hoạch lắp ráp
    aoaData1.push(["I. KẾ HOẠCH LẮP RÁP XE THÀNH PHẨM (PRODUCTION PLAN - UNITS)", ...new Array(totalCols1 - 1).fill("")]);
    rowTracker1.push({ type: 'section-heading' });
    addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, totalCols1 - 1);

    // Table Header
    const excelTimelineHeaders = timelineKeys.map((t, idx) => {
      if (planningMode === 'weekly') {
        const dStr = getExactDateForWeekDay(selectedYear, selectedMonth, selectedWeek, idx, t);
        if (dStr && !t.includes(dStr)) return `${t} (${dStr})`;
        return t;
      }
      return t;
    });

    aoaData1.push(["STT", "Dòng Model sản phẩm", ...excelTimelineHeaders, "Tổng Sản Lượng"]);
    rowTracker1.push({ type: 'table-header' });

    // Assembly Data
    const assemblyDataset = (planningMode === 'weekly' ? weeklyAssembly : monthlyAssembly) || {};
    const assemblyModels = Object.keys(assemblyDataset);

    if (assemblyModels.length === 0) {
      aoaData1.push(["-", "Chưa điền danh sách model và số lượng lắp ráp cho kỳ này.", ...new Array(totalCols1 - 2).fill("")]);
      rowTracker1.push({ type: 'table-data-empty' });
      addMerge1(aoaData1.length - 1, 1, aoaData1.length - 1, totalCols1 - 1);
    } else {
      assemblyModels.forEach((model, idx) => {
        let rowSum = 0;
        const rowTimeValues = timelineKeys.map(t => {
          const val = assemblyDataset[model]?.[t] || 0;
          rowSum += val;
          return val;
        });
        aoaData1.push([
          idx + 1,
          model,
          ...rowTimeValues,
          rowSum
        ]);
        rowTracker1.push({ type: 'table-data-model-plan' });
      });
    }

    // Grand total row
    aoaData1.push(["", "TỔNG SẢN LƯỢNG LẮP RÁP TOÀN BAN", ...new Array(timelineKeys.length).fill(""), grandTotalProduction]);
    rowTracker1.push({ type: 'total-row' });
    addMerge1(aoaData1.length - 1, 1, aoaData1.length - 1, timelineKeys.length + 1);

    // Spacer
    aoaData1.push(new Array(totalCols1).fill(""));
    rowTracker1.push({ type: 'spacer' });

    // Section 2: Kế hoạch cung ứng
    aoaData1.push(["II. KẾ HOẠCH NHẬP HÀNG - CUNG ỨNG VẬT TƯ NCC (MATERIAL INCOMING PLAN)", ...new Array(totalCols1 - 1).fill("")]);
    rowTracker1.push({ type: 'section-heading' });
    addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, totalCols1 - 1);

    aoaData1.push(["STT", "Nhà cung cấp đối tác", ...excelTimelineHeaders, "Yêu cầu quy chuẩn"]);
    rowTracker1.push({ type: 'table-header' });

    const supplyDataset = (planningMode === 'weekly' ? weeklySupply : monthlySupply) || {};
    const supplySuppliers = Object.keys(supplyDataset);

    if (supplySuppliers.length === 0) {
      aoaData1.push(["-", "Chưa lập danh sách nhập linh kiện nhà cung cấp nào cho kỳ này.", ...new Array(totalCols1 - 2).fill("")]);
      rowTracker1.push({ type: 'table-data-empty' });
      addMerge1(aoaData1.length - 1, 1, aoaData1.length - 1, totalCols1 - 1);
    } else {
      supplySuppliers.forEach((sup, idx) => {
        const rowTimeValues = timelineKeys.map(t => supplyDataset[sup]?.[t] || "-");
        aoaData1.push([
          idx + 1,
          sup,
          ...rowTimeValues,
          "Đo kiểm QMS sụt sạt"
        ]);
        rowTracker1.push({ type: 'table-data-supplier-plan' });
      });
    }

    // Spacer
    aoaData1.push(new Array(totalCols1).fill(""));
    rowTracker1.push({ type: 'spacer' });

    // Section VI: Endorsement/Ký duyệt
    aoaData1.push(["Người lập biểu mẫu (KCS xác thực)", ...new Array(Math.floor(totalCols1 / 2) - 1).fill(""), "Trưởng phòng QLCL (Thẩm duyệt số liệu)", ...new Array(Math.ceil(totalCols1 / 2) - 1).fill(""), "Ban Giám Đốc Nhà Máy (Phê duyệt)"]);
    rowTracker1.push({ type: 'signature-label' });
    addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, Math.floor(totalCols1 / 2) - 1);
    addMerge1(aoaData1.length - 1, Math.floor(totalCols1 / 2), aoaData1.length - 1, totalCols1 - 3);
    addMerge1(aoaData1.length - 1, totalCols1 - 2, aoaData1.length - 1, totalCols1 - 1);

    aoaData1.push(["(Ký và ghi rõ họ tên)", ...new Array(Math.floor(totalCols1 / 2) - 1).fill(""), "(Ký và ghi rõ họ tên)", ...new Array(Math.ceil(totalCols1 / 2) - 1).fill(""), "(Phê duyệt / Chỉ đạo)"]);
    rowTracker1.push({ type: 'signature-sub' });
    addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, Math.floor(totalCols1 / 2) - 1);
    addMerge1(aoaData1.length - 1, Math.floor(totalCols1 / 2), aoaData1.length - 1, totalCols1 - 3);
    addMerge1(aoaData1.length - 1, totalCols1 - 2, aoaData1.length - 1, totalCols1 - 1);

    aoaData1.push(new Array(totalCols1).fill(""));
    rowTracker1.push({ type: 'spacer-sig' });
    addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, Math.floor(totalCols1 / 2) - 1);
    addMerge1(aoaData1.length - 1, Math.floor(totalCols1 / 2), aoaData1.length - 1, totalCols1 - 3);
    addMerge1(aoaData1.length - 1, totalCols1 - 2, aoaData1.length - 1, totalCols1 - 1);

    aoaData1.push(["Chuyên viên QMS Core", ...new Array(Math.floor(totalCols1 / 2) - 1).fill(""), "NGUYỄN XUÂN THAO", ...new Array(Math.ceil(totalCols1 / 2) - 1).fill(""), "BAN GIÁM ĐỐC DKBIKE"]);
    rowTracker1.push({ type: 'signature-name' });
    addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, Math.floor(totalCols1 / 2) - 1);
    addMerge1(aoaData1.length - 1, Math.floor(totalCols1 / 2), aoaData1.length - 1, totalCols1 - 3);
    addMerge1(aoaData1.length - 1, totalCols1 - 2, aoaData1.length - 1, totalCols1 - 1);

    const colWidths1 = [
      { wch: 6 },
      { wch: 28 },
      ...new Array(timelineKeys.length).fill({ wch: 14 }),
      { wch: 25 }
    ];
    const ws1 = XLSXStyle.utils.aoa_to_sheet(aoaData1);
    styleSheet(ws1, rowTracker1, totalCols1);
    ws1['!merges'] = merges1;
    ws1['!cols'] = colWidths1;
    setRowHeights(ws1, rowTracker1, aoaData1, colWidths1);


    // =========================================================================
    // SHEET 2: KẾ HOẠCH QMS CHUYÊN BIỆT TỰ ĐỘNG SINH (PQC/OQC/IQC/SQC AUTO PLANS)
    // =========================================================================
    const aoaData2: any[][] = [];
    const rowTracker2: any[] = [];
    const merges2: any[] = [];

    function addMerge2(sr: number, sc: number, er: number, ec: number) {
      merges2.push({ s: { r: sr, c: sc }, e: { r: er, c: ec } });
    }

    // Company Header
    aoaData2.push(["CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT", "", "", "", "THÀNH VIÊN BAN KIỂM SOÁT CL QMS CORE", "", ""]);
    rowTracker2.push({ type: 'header-company' });
    addMerge2(0, 0, 0, 3);
    addMerge2(0, 4, 0, 6);

    aoaData2.push(["Phòng: Quản lý Chất lượng (QLCL) - DK QMS", "", "", "", "Hệ thống liên thông dữ liệu tự động sinh", "", ""]);
    rowTracker2.push({ type: 'header-slogan' });
    addMerge2(1, 0, 1, 3);
    addMerge2(1, 4, 1, 6);

    const codeForm2 = `Mã kiểm soát: BM-DKB-AUTO-QMS-${planningMode === 'weekly' ? 'W' : 'M'}-${selectedMonth.toString().padStart(2, '0')}`;
    aoaData2.push([codeForm2, "", "", "", dateStrLoc, "", ""]);
    rowTracker2.push({ type: 'header-meta' });
    addMerge2(2, 0, 2, 3);
    addMerge2(2, 4, 2, 6);

    // Spacer
    aoaData2.push(["", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'spacer' });

    // Title
    aoaData2.push([`KẾ HOẠCH KIỂM SOÁT CHẤT LƯỢNG TỰ ĐỘNG SINH (AUTO-GENERATED QMS)`, "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'main-title' });
    addMerge2(4, 0, 4, 6);

    aoaData2.push([`Áp dụng chu kỳ: ${curPeriodLabel} | Đồng bộ lỗi sụt sát sang dây chuyền`, "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'main-subtitle' });
    addMerge2(5, 0, 5, 6);

    // Spacer
    aoaData2.push(["", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'spacer' });

    // PART A: PQC Plans
    aoaData2.push(["I. KẾ HOẠCH KIỂM SOÁT PQC TRONG DÂY CHUYỀN (PQC IN-LINE AUDIT PLAN)", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'section-heading' });
    addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 6);

    aoaData2.push(["Model xe", "Sản lượng", "Thao tác công đoạn / Cán bộ phụ trách", "Cảnh báo chất lượng / Tần suất", "Biện pháp kiểm soát chi tiết", "Sản lượng xe kiểm", "Đối sách phòng ngừa"]);
    rowTracker2.push({ type: 'table-header' });

    if (generatedPqcPlan.length === 0) {
      aoaData2.push(["-", "Chưa có dự kiến dòng sản xuất để trích lục kế hoạch PQC tự động.", "", "", "", "", ""]);
      rowTracker2.push({ type: 'table-data-empty' });
      addMerge2(aoaData2.length - 1, 1, aoaData2.length - 1, 6);
    } else {
      generatedPqcPlan.forEach(plan => {
        const firstCtrl = plan.controlItems[0];
        const nextCtrls = plan.controlItems.slice(1);

        aoaData2.push([
          plan.model,
          plan.prodQty,
          `${firstCtrl?.name || "Chốt chặn kiểm soát"} (${plan.assignee})`,
          firstCtrl?.frequencyDesc || "100% sụt sạt",
          firstCtrl?.explanation || "Chi tiết mô tả khuyến cáo kỹ thuật, SOP áp dụng hoặc đối sách lỗi",
          plan.prodQty,
          plan.defectAlert || "Không phát hiện tích lũy lỗi OQC từ tháng trước."
        ]);
        rowTracker2.push({ type: 'table-data-plan-target' });

        nextCtrls.forEach(ctrl => {
          aoaData2.push([
            "",
            "",
            ctrl.name,
            ctrl.frequencyDesc,
            ctrl.explanation || "Chi tiết mô tả khuyến cáo kỹ thuật, SOP áp dụng hoặc đối sách lỗi",
            "",
            ""
          ]);
          rowTracker2.push({ type: 'table-data-plan-target' });
        });
      });
    }

    // Spacer
    aoaData2.push(["", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'spacer' });

    // PART B: OQC Plans
    aoaData2.push(["II. KIỂM THỬ VẬN HÀNH & SÁT HẠCH XE THÀNH PHẨM XUẤT XƯỞNG (OQC OPERATIONAL TEST PLAN)", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'section-heading' });
    addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 6);

    aoaData2.push(["STT", "Dòng Model xe", "Sát hạch viên sụt khảo", "Sản lượng dự kiến", "Tiêu chuẩn kiểm nghiệm nghiêm ngặt", "Lực FPY mục tiêu (%)", "Số lượng xe kiểm (OQC)"]);
    rowTracker2.push({ type: 'table-header' });

    if (generatedOqcPlan.length === 0) {
      aoaData2.push(["-", "Chưa có dòng model xe sản xuất để sinh kế hoạch OQC thành phẩm.", "", "", "", "", ""]);
      rowTracker2.push({ type: 'table-data-empty' });
      addMerge2(aoaData2.length - 1, 1, aoaData2.length - 1, 6);
    } else {
      generatedOqcPlan.forEach((plan, idx) => {
        aoaData2.push([
          idx + 1,
          plan.model,
          plan.assignee,
          plan.prodQty,
          plan.auditCriteria,
          plan.fpyTarget,
          plan.oqcTestQty
        ]);
        rowTracker2.push({ type: 'table-data-plan-target' });
      });
    }

    // Spacer
    aoaData2.push(["", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'spacer' });

    // PART C: IQC Plans
    aoaData2.push(["III. KẾ HOẠCH KIỂM NGHIỆM VẬT TƯ ĐẦU CẢP BẾN (IQC INCOMING MATERIALS PLAN)", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'section-heading' });
    addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 6);

    aoaData2.push(["Mã QC sinh", "Nhà cung cấp đối tác", "Tên linh kiện bàn giao", "Khối lượng bàn giao bộ", "Ghi chú đo kiểm mẫu", "Kỹ sư IQC phụ trách", "Mốc giao nhận"]);
    rowTracker2.push({ type: 'table-header' });

    if (generatedIqcSupplyPlan.length === 0) {
      aoaData2.push(["-", "Thông tin vật tư nhà cung cấp trống. Vui lòng lập Kế hoạch cung ứng trước.", "", "", "", "", ""]);
      rowTracker2.push({ type: 'table-data-empty' });
      addMerge2(aoaData2.length - 1, 1, aoaData2.length - 1, 6);
    } else {
      generatedIqcSupplyPlan.forEach(iqc => {
        const compositeKey = `${iqc.supplier}||${iqc.material}`;
        const noteVal = customIqcNotes[compositeKey] || "Đo kiểm QMS dung sai mẫu mẫu / Bavia rỉ sét";
        aoaData2.push([
          iqc.id,
          iqc.supplier,
          iqc.material,
          iqc.qty,
          noteVal,
          iqc.assignee,
          iqc.timeline
        ]);
        rowTracker2.push({ type: 'table-data-plan-target' });
      });
    }

    // Spacer
    aoaData2.push(["", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'spacer' });

    // PART D: SQC Plans
    aoaData2.push(["IV. KẾ HOẠCH TUÂN TRA CAN THIỆP TRỰC ĐỊA XƯỞNG ĐÚC CỦA ĐỐI TÁC VỆ TINH (SQC SUPPLIER SITE INSPECTION PLAN)", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'section-heading' });
    addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 6);

    aoaData2.push(["Mã SQC sinh", "Nhà cung cấp vệ tinh", "Kỹ sư SQC phụ trách tuần tra", "Mục tiêu tuần tra can thiệp trực địa xưởng đúc của đối tác", "Tiêu chuẩn nghiệm thu tại nguồn", "Cơ cấu đo kiểm dung sai đúc khuôn", "Tần suất tuần tra"]);
    rowTracker2.push({ type: 'table-header' });

    if (generatedSqcPlan.length === 0) {
      aoaData2.push(["-", "Không có đầu việc SQC đối tác nhà cung cấp nào phát sinh trong chu kỳ này.", "", "", "", "", ""]);
      rowTracker2.push({ type: 'table-data-empty' });
      addMerge2(aoaData2.length - 1, 1, aoaData2.length - 1, 6);
    } else {
      generatedSqcPlan.forEach(sqc => {
        aoaData2.push([
          sqc.id,
          sqc.supplier,
          sqc.assignee,
          sqc.taskDescription.includes('Chưa thiết lập') ? `Tuần tra trực địa xưởng đúc, can thiệp kiểm soát bọt tĩnh khí, vết mẻ rỗ góc trên khuôn đúc hợp kim của ${sqc.supplier}` : sqc.taskDescription,
          sqc.targetSpecs.includes('Chưa thiết lập') ? `Sát hạch bavia đúc thô hằng ca tại nguồn lực đối tác` : sqc.targetSpecs,
          "Dung sai đúc khuôn ±0.05mm",
          `Tuần tra hiện trường định kỳ hằng tuần`
        ]);
        rowTracker2.push({ type: 'table-data-plan-target' });
      });
    }

    // Spacer
    aoaData2.push(["", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'spacer' });

    // Section VI: Endorsement/Ký duyệt
    aoaData2.push(["Người lập biểu mẫu (KCS xác thực)", "", "Trưởng phòng QLCL (Thẩm duyệt số liệu)", "", "Ban Giám Đốc Nhà Máy (Xác nhận thông báo)", "", ""]);
    rowTracker2.push({ type: 'signature-label' });
    addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 1);
    addMerge2(aoaData2.length - 1, 2, aoaData2.length - 1, 3);
    addMerge2(aoaData2.length - 1, 4, aoaData2.length - 1, 6);

    aoaData2.push(["(Bản điện tử phê chuẩn)", "", "(Đã duyệt ký trực tuyến)", "", "(Hồ sơ lưu trữ tự động)", "", ""]);
    rowTracker2.push({ type: 'signature-sub' });
    addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 1);
    addMerge2(aoaData2.length - 1, 2, aoaData2.length - 1, 3);
    addMerge2(aoaData2.length - 1, 4, aoaData2.length - 1, 6);

    aoaData2.push(["", "", "", "", "", "", ""]);
    rowTracker2.push({ type: 'spacer-sig' });
    addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 1);
    addMerge2(aoaData2.length - 1, 2, aoaData2.length - 1, 3);
    addMerge2(aoaData2.length - 1, 4, aoaData2.length - 1, 6);

    aoaData2.push(["Chuyên viên QMS Core", "", "NGUYỄN XUÂN THAO", "", "BAN GIÁM ĐỐC DKBIKE", "", ""]);
    rowTracker2.push({ type: 'signature-name' });
    addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 1);
    addMerge2(aoaData2.length - 1, 2, aoaData2.length - 1, 3);
    addMerge2(aoaData2.length - 1, 4, aoaData2.length - 1, 6);

    const colWidths2 = [
      { wch: 15 },
      { wch: 28 },
      { wch: 35 },
      { wch: 25 },
      { wch: 55 },
      { wch: 18 },
      { wch: 35 }
    ];
    const ws2 = XLSXStyle.utils.aoa_to_sheet(aoaData2);
    styleSheet(ws2, rowTracker2, 7);
    ws2['!merges'] = merges2;
    ws2['!cols'] = colWidths2;
    setRowHeights(ws2, rowTracker2, aoaData2, colWidths2);


    // =========================================================================
    // SHEET 3: GỘP TOÀN BỘ "KHU VỰC PHÂN BAN & QUẢN LÝ TÁC VỤ HÀNH ĐỘNG" (1 SHEET DUY NHẤT)
    // Bao gồm 5 phân mục:
    //   I.   Công việc tồn đọng QMS (Backlogs)
    //   II.  Biên bản khắc phục CAPA đang mở (Open CAPAs)
    // =========================================================================
    // SHEET 3: BẢNG PHÂN BAN & QUẢN LÝ TÁC VỤ CHẤT LƯỢNG (9 CỘT — CÓ MỤC TIÊU, GHI CHÚ & CẢNH BÁO QUÁ HẠN)
    // =========================================================================
    const COLS3 = 9;
    const aoaData3: any[][] = [];
    const rowTracker3: any[] = [];
    const merges3: any[] = [];

    function addMerge3(sr: number, sc: number, er: number, ec: number) {
      merges3.push({ s: { r: sr, c: sc }, e: { r: er, c: ec } });
    }

    const formatPriorityVi = (p?: string) =>
      p === 'High' ? 'A' : p === 'Low' ? 'C' : 'B';

    const formatTaskStatusForExcel = (t: QualityTask) => {
      const ov = isTaskOverdue(t);
      const prio = formatPriorityVi(t.priority);
      const stLabel = t.status === 'Completed' ? 'Đã xong' : t.status === 'In_Progress' ? 'Đang làm' : 'Chưa làm';
      const pctVal = t.status === 'Completed' ? 100 : t.status === 'In_Progress' ? 50 : 0;
      return {
        text: ov ? `${prio} | ${stLabel} (QUÁ HẠN)` : `${prio} | ${stLabel}`,
        pctVal,
        isOverdue: ov
      };
    };

    const taskTableHeaderRow3 = [
      "STT",
      "Mã tác vụ",
      "Nội dung công việc",
      "Mục tiêu / Kết quả cần đạt",
      "Dòng xe / Nhà cung cấp",
      "Cán bộ phụ trách",
      "Hạn hoàn thành",
      "Ưu tiên & Trạng thái",
      "Ghi chú tiến độ / Vướng mắc"
    ];

    // Company Header (9 cột: 0..3 bên trái, 4..8 bên phải)
    aoaData3.push(["CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike", "", "", "", "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "", "", "", ""]);
    rowTracker3.push({ type: 'header-company' });
    addMerge3(0, 0, 0, 3);
    addMerge3(0, 4, 0, 8);

    aoaData3.push(["Phòng Quản lý chất lượng (QLCL / DK QMS) • Xe cho cả gia đình", "", "", "", "Độc lập - Tự do - Hạnh phúc", "", "", "", ""]);
    rowTracker3.push({ type: 'header-slogan' });
    addMerge3(1, 0, 1, 3);
    addMerge3(1, 4, 1, 8);

    const codeForm3 = `Mã biểu mẫu: BM-DKB-TASK-BOARDS-${selectedMonth}/${selectedYear}`;
    aoaData3.push([codeForm3, "", "", "", dateStrLoc, "", "", "", ""]);
    rowTracker3.push({ type: 'header-meta' });
    addMerge3(2, 0, 2, 3);
    addMerge3(2, 4, 2, 8);

    // Spacer
    aoaData3.push(new Array(COLS3).fill(""));
    rowTracker3.push({ type: 'spacer' });

    // Main Title & Subtitle
    aoaData3.push(["KHU VỰC PHÂN BAN & QUẢN LÝ TÁC VỤ HÀNH ĐỘNG CHẤT LƯỢNG (QUALITY ACTIONS TRACKER)", "", "", "", "", "", "", "", ""]);
    rowTracker3.push({ type: 'main-title' });
    addMerge3(4, 0, 4, 8);

    aoaData3.push([`Chu kỳ thực hiện: ${curPeriodLabel} | Công việc tồn đọng • Biên bản CAPA mở • Phát triển xe mới (PTSP) • Phối hợp liên ban • Cải tiến kỹ thuật (ECO)`, "", "", "", "", "", "", "", ""]);
    rowTracker3.push({ type: 'main-subtitle' });
    addMerge3(5, 0, 5, 8);

    // Thanh tổng kết tiến độ kỳ
    aoaData3.push([
      `TỔNG HỢP TIẾN ĐỘ KỲ:  Tổng ${periodTaskStats.total} tác vụ  •  Đã xong: ${periodTaskStats.completed} (${periodTaskStats.pct}%)  •  Đang làm: ${periodTaskStats.inProgress}  •  Chưa làm: ${periodTaskStats.pending}  •  Quá hạn: ${periodTaskStats.overdue}`,
      "", "", "", "", "", "", "", ""
    ]);
    rowTracker3.push({ type: 'summary-strip' });
    addMerge3(6, 0, 6, 8);

    // Spacer
    aoaData3.push(new Array(COLS3).fill(""));
    rowTracker3.push({ type: 'spacer' });

    // -------------------------------------------------------------------------
    // PHẦN I: CÔNG VIỆC TỒN ĐỌNG QMS (BACKLOGS)
    // -------------------------------------------------------------------------
    aoaData3.push(["I. CÔNG VIỆC TỒN ĐỌNG QMS (BACKLOGS)", "", "", "", "", "", "", "", ""]);
    rowTracker3.push({ type: 'section-heading' });
    addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);

    aoaData3.push(taskTableHeaderRow3);
    rowTracker3.push({ type: 'table-header' });

    if (backlogTasks.length === 0) {
      aoaData3.push(["-", "Không có công việc tồn đọng nào trong kỳ này.", "", "", "", "", "", "", ""]);
      rowTracker3.push({ type: 'table-data-empty' });
      addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
    } else {
      backlogTasks.forEach((item, idx) => {
        const st = formatTaskStatusForExcel(item);
        aoaData3.push([
          idx + 1,
          item.id,
          item.title,
          item.target || "Hoàn thành dứt điểm đúng hạn",
          item.modelOrSupplier || "—",
          formatShortAssignees(item.assignee) || "Phòng QLCL",
          item.deadline || "Trong kỳ",
          st.text,
          item.notes || ""
        ]);
        rowTracker3.push({ type: 'table-data-task-v2', pctVal: st.pctVal, isOverdue: st.isOverdue });
      });
    }

    aoaData3.push(new Array(COLS3).fill(""));
    rowTracker3.push({ type: 'spacer' });

    // -------------------------------------------------------------------------
    // PHẦN II: BIÊN BẢN CAPA ĐANG MỞ (OPEN CAPAS) — GỘP CẢ TÁC VỤ CAPA TRONG KẾ HOẠCH & HỒ SƠ CAPA
    // -------------------------------------------------------------------------
    aoaData3.push(["II. BIÊN BẢN KHẮC PHỤC & PHÒNG NGỪA CAPA ĐANG MỞ (ISO 9001:2015)", "", "", "", "", "", "", "", ""]);
    rowTracker3.push({ type: 'section-heading' });
    addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);

    aoaData3.push(taskTableHeaderRow3);
    rowTracker3.push({ type: 'table-header' });

    const capaExportRows: {
      id: string;
      title: string;
      target: string;
      ref: string;
      assignee: string;
      deadline: string;
      statusText: string;
      pctVal: number;
      isOverdue: boolean;
      notes: string;
    }[] = [];
    const seenCapaKeys = new Set<string>();

    // 2a. Các tác vụ CAPA trong bảng kế hoạch kỳ này
    openCapaTasks.forEach(item => {
      const key = (item.title || '').trim().toLowerCase();
      seenCapaKeys.add(key);
      const st = formatTaskStatusForExcel(item);
      capaExportRows.push({
        id: item.id,
        title: item.title,
        target: item.target || "Khắc phục triệt để và đóng biên bản CAPA",
        ref: item.modelOrSupplier || "—",
        assignee: formatShortAssignees(item.assignee) || "Phòng QLCL",
        deadline: item.deadline || "Trong kỳ",
        statusText: st.text,
        pctVal: st.pctVal,
        isOverdue: st.isOverdue,
        notes: item.notes || ""
      });
    });

    // 2b. Bổ sung các hồ sơ CAPA mở trong dk_capas cùng tháng/năm nếu chưa có
    try {
      const savedCapasStr = localStorage.getItem('dk_capas');
      if (savedCapasStr) {
        const parsed = JSON.parse(savedCapasStr);
        if (Array.isArray(parsed)) {
          parsed.forEach((c: any) => {
            const statusStr = (c.Status || c.status || '').toLowerCase();
            const isOpen = !statusStr.includes('đóng') && !statusStr.includes('closed') && !statusStr.includes('đã đạt');
            if (!isOpen) return;
            const due = c.DueDate || c.targetDate || '';
            const { month: mVal, year: yVal } = parseDateYearMonth(due, selectedMonth, selectedYear);
            if (mVal !== selectedMonth || yVal !== selectedYear) return;
            const titleStr = c.Issue || c.title || "Xử lý biên bản CAPA";
            if (seenCapaKeys.has(titleStr.trim().toLowerCase())) return;
            seenCapaKeys.add(titleStr.trim().toLowerCase());
            const isOv = Boolean(due && /^\d{4}-\d{2}-\d{2}$/.test(due) && due < todayYmd);
            capaExportRows.push({
              id: String(c.CAPAID || c.id || "CAPA"),
              title: titleStr,
              target: c.Correction || c.actions || c.CorrectiveAction || "Khắc phục triệt để và đóng CAPA",
              ref: [c.modelName || c.model, c.supplierName || c.supplier].filter(Boolean).join(" | ") || "—",
              assignee: formatShortAssignees(c.Owner || c.assignee) || "Phòng QLCL",
              deadline: due || "Trong kỳ",
              statusText: isOv ? `Khẩn cấp | ${c.Status || c.status || 'Mở'} (QUÁ HẠN)` : `Khẩn cấp | ${c.Status || c.status || 'Mở'}`,
              pctVal: statusStr.includes('đang') ? 50 : 0,
              isOverdue: isOv,
              notes: c.RootCause || c.rootCause ? `Nguyên nhân: ${c.RootCause || c.rootCause}` : ""
            });
          });
        }
      }
    } catch (_) { }

    if (capaExportRows.length === 0) {
      aoaData3.push(["-", "Không có biên bản CAPA mở nào trong kỳ này.", "", "", "", "", "", "", ""]);
      rowTracker3.push({ type: 'table-data-empty' });
      addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
    } else {
      capaExportRows.forEach((row, idx) => {
        aoaData3.push([
          idx + 1,
          row.id,
          row.title,
          row.target,
          row.ref,
          row.assignee,
          row.deadline,
          row.statusText,
          row.notes
        ]);
        rowTracker3.push({ type: 'table-data-task-v2', pctVal: row.pctVal, isOverdue: row.isOverdue });
      });
    }

    aoaData3.push(new Array(COLS3).fill(""));
    rowTracker3.push({ type: 'spacer' });

    // -------------------------------------------------------------------------
    // PHẦN III: DỰ ÁN PHÁT TRIỂN XE MỚI (PTSP - NEW VEHICLES)
    // -------------------------------------------------------------------------
    aoaData3.push(["III. PHÁT TRIỂN SẢN PHẨM MỚI & ĐÁNH GIÁ MẪU (PTSP)", "", "", "", "", "", "", "", ""]);
    rowTracker3.push({ type: 'section-heading' });
    addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);

    aoaData3.push(taskTableHeaderRow3);
    rowTracker3.push({ type: 'table-header' });

    const ptspTasksForExport = currentMonthTasks.filter(t => t.section === 'ptsp');

    if (ptspTasksForExport.length === 0) {
      aoaData3.push(["-", "Chưa phát sinh tác vụ Phát triển sản phẩm (PTSP) nào trong kỳ này.", "", "", "", "", "", "", ""]);
      rowTracker3.push({ type: 'table-data-empty' });
      addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
    } else {
      const ptspGroups: Record<string, QualityTask[]> = {};
      ptspTasksForExport.forEach(task => {
        let model = (task.modelOrSupplier || '').trim();
        if (model.includes('|')) {
          model = model.split('|')[0].trim();
        }
        const groupName = model ? `Dòng xe: ${model}` : 'Chung / Các mẫu xe thử nghiệm khác';
        if (!ptspGroups[groupName]) ptspGroups[groupName] = [];
        ptspGroups[groupName].push(task);
      });

      const orderedPtspKeys = Object.keys(ptspGroups).sort((a, b) => {
        if (a.startsWith('Chung')) return 1;
        if (b.startsWith('Chung')) return -1;
        return a.localeCompare(b, 'vi');
      });

      const sortTasksByDeadline = (taskList: QualityTask[]) => {
        return [...taskList].sort((a, b) => (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31'));
      };

      let sttPtsp = 1;
      orderedPtspKeys.forEach(groupKey => {
        const sortedGroupTasks = sortTasksByDeadline(ptspGroups[groupKey]);
        if (sortedGroupTasks.length > 0) {
          aoaData3.push([groupKey.toUpperCase(), "", "", "", "", "", "", "", ""]);
          rowTracker3.push({ type: 'table-header-group' });
          addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);

          sortedGroupTasks.forEach(item => {
            const st = formatTaskStatusForExcel(item);
            aoaData3.push([
              sttPtsp++,
              item.id,
              item.title,
              item.target || "Đạt chuẩn mẫu & tiến độ PTSP",
              item.modelOrSupplier || "Mẫu xe mới",
              formatShortAssignees(item.assignee) || "Thao",
              item.deadline || "Trong kỳ",
              st.text,
              item.notes || ""
            ]);
            rowTracker3.push({ type: 'table-data-task-v2', pctVal: st.pctVal, isOverdue: st.isOverdue });
          });
        }
      });
    }

    aoaData3.push(new Array(COLS3).fill(""));
    rowTracker3.push({ type: 'spacer' });

    // -------------------------------------------------------------------------
    // PHẦN IV: KẾ HOẠCH PHỐI HỢP LIÊN PHÒNG BAN (COORDINATIONS)
    // -------------------------------------------------------------------------
    aoaData3.push(["IV. KẾ HOẠCH PHỐI HỢP LIÊN PHÒNG BAN / LIÊN XƯỞNG (COORDINATIONS)", "", "", "", "", "", "", "", ""]);
    rowTracker3.push({ type: 'section-heading' });
    addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);

    aoaData3.push(taskTableHeaderRow3);
    rowTracker3.push({ type: 'table-header' });

    const coordinationTasksForExport = currentMonthTasks.filter(t => t.section === 'coordination');

    if (coordinationTasksForExport.length === 0) {
      aoaData3.push(["-", "Không phát sinh tác vụ phối hợp liên phòng ban nào trong kỳ này.", "", "", "", "", "", "", ""]);
      rowTracker3.push({ type: 'table-data-empty' });
      addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
    } else {
      coordinationTasksForExport.forEach((item, idx) => {
        const st = formatTaskStatusForExcel(item);
        aoaData3.push([
          idx + 1,
          item.id,
          item.title,
          item.target || "Hoàn thành phối hợp đúng tiến độ",
          item.modelOrSupplier || "Liên phòng ban",
          formatShortAssignees(item.assignee) || "Thao",
          item.deadline || "Trong kỳ",
          st.text,
          item.notes || ""
        ]);
        rowTracker3.push({ type: 'table-data-task-v2', pctVal: st.pctVal, isOverdue: st.isOverdue });
      });
    }

    aoaData3.push(new Array(COLS3).fill(""));
    rowTracker3.push({ type: 'spacer' });

    // -------------------------------------------------------------------------
    // PHẦN V: CẢI TIẾN KỸ THUẬT & THAY ĐỔI VẬT LIỆU (ECO)
    // -------------------------------------------------------------------------
    aoaData3.push(["V. CẢI TIẾN KỸ THUẬT & THAY ĐỔI VẬT LIỆU (ECO)", "", "", "", "", "", "", "", ""]);
    rowTracker3.push({ type: 'section-heading' });
    addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);

    aoaData3.push(taskTableHeaderRow3);
    rowTracker3.push({ type: 'table-header' });

    let activeEcos: any[] = [];
    try {
      const savedEcosStr = localStorage.getItem('dk_ecos');
      if (savedEcosStr) {
        const parsed = JSON.parse(savedEcosStr);
        if (Array.isArray(parsed)) activeEcos = parsed;
      }
    } catch (_) { }

    const ecoTasksForExport = currentMonthTasks.filter(t => t.section === 'eco');

    if (ecoTasksForExport.length === 0) {
      aoaData3.push(["-", "Không có tác vụ cải tiến kỹ thuật (ECO) nào phát sinh trong kỳ này.", "", "", "", "", "", "", ""]);
      rowTracker3.push({ type: 'table-data-empty' });
      addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
    } else {
      const resolvedList = ecoTasksForExport.map(task => {
        let ecrId = task.id;
        let content = task.title;
        let target = task.target || "Hoàn thành cải tiến & xác nhận hiệu lực ECO";
        let rawModel = task.modelOrSupplier || "Toàn bộ";
        let model = rawModel.includes("|") ? rawModel.split("|")[0].trim() : rawModel;
        let proposer = task.assignee || "Nguyễn Xuân Thao";
        let applyDate = task.deadline || "Trong kỳ";
        const st = formatTaskStatusForExcel(task);
        let statusText = st.text;
        let pctVal = st.pctVal;
        let isOverdue = st.isOverdue;
        let notes = task.notes || "";

        if (task.id.startsWith('LINK-ECO-')) {
          const realId = task.id.replace('LINK-ECO-', '');
          const originalEco = activeEcos.find(e => String(e.id) === realId);
          if (originalEco) {
            ecrId = originalEco.ecrId || originalEco.id || ecrId;
            content = originalEco.content || content;
            target = task.target || originalEco.rootCause || target;
            model = originalEco.model || model;
            proposer = originalEco.proposer || proposer;
            applyDate = originalEco.applyDate || originalEco.ImplementationDate || applyDate;
            if (originalEco.status) {
              const applied = originalEco.status.toLowerCase().includes('đã áp dụng');
              pctVal = applied ? 100 : 50;
              statusText = `${formatPriorityVi(task.priority)} | ${originalEco.status}`;
            }
          }
        }

        return {
          ecrId,
          content,
          target,
          ref: rawModel,
          model: (model || '').trim(),
          proposer,
          applyDate,
          statusText,
          pctVal,
          isOverdue,
          notes
        };
      });

      const ecoGroups: Record<string, typeof resolvedList> = {};
      resolvedList.forEach(item => {
        const m = item.model;
        const groupName = (m && m !== "Toàn bộ") ? `Dòng xe: ${m}` : 'Chung / Áp dụng toàn bộ';
        if (!ecoGroups[groupName]) ecoGroups[groupName] = [];
        ecoGroups[groupName].push(item);
      });

      const orderedEcoKeys = Object.keys(ecoGroups).sort((a, b) => {
        if (a.startsWith('Chung')) return 1;
        if (b.startsWith('Chung')) return -1;
        return a.localeCompare(b, 'vi');
      });

      let sttEco = 1;
      orderedEcoKeys.forEach(groupKey => {
        const sortedGroupTasks = [...ecoGroups[groupKey]].sort((a, b) => (a.applyDate || '').localeCompare(b.applyDate || ''));
        if (sortedGroupTasks.length > 0) {
          aoaData3.push([groupKey.toUpperCase(), "", "", "", "", "", "", "", ""]);
          rowTracker3.push({ type: 'table-header-group' });
          addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);

          sortedGroupTasks.forEach(item => {
            aoaData3.push([
              sttEco++,
              item.ecrId,
              item.content,
              item.target,
              item.ref || "Toàn bộ",
              formatShortAssignees(item.proposer) || "Thao",
              item.applyDate,
              item.statusText,
              item.notes
            ]);
            rowTracker3.push({ type: 'table-data-task-v2', pctVal: item.pctVal, isOverdue: item.isOverdue });
          });
        }
      });
    }

    // Spacer
    aoaData3.push(new Array(COLS3).fill(""));
    rowTracker3.push({ type: 'spacer' });

    // -------------------------------------------------------------------------
    // KHỐI CHỮ KÝ PHÊ DUYỆT CUỐI TRANG (9 cột: 0..2 | 3..5 | 6..8)
    // -------------------------------------------------------------------------
    aoaData3.push(["Người lập kế hoạch", "", "", "Trưởng phòng Quản lý chất lượng", "", "", "Ban Giám đốc phê duyệt", "", ""]);
    rowTracker3.push({ type: 'signature-label' });
    addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 2);
    addMerge3(aoaData3.length - 1, 3, aoaData3.length - 1, 5);
    addMerge3(aoaData3.length - 1, 6, aoaData3.length - 1, 8);

    aoaData3.push(["(Ký và ghi rõ họ tên)", "", "", "(Ký và ghi rõ họ tên)", "", "", "(Phê duyệt / Chỉ đạo)", "", ""]);
    rowTracker3.push({ type: 'signature-sub' });
    addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 2);
    addMerge3(aoaData3.length - 1, 3, aoaData3.length - 1, 5);
    addMerge3(aoaData3.length - 1, 6, aoaData3.length - 1, 8);

    aoaData3.push(new Array(COLS3).fill(""));
    rowTracker3.push({ type: 'spacer-sig' });
    addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 2);
    addMerge3(aoaData3.length - 1, 3, aoaData3.length - 1, 5);
    addMerge3(aoaData3.length - 1, 6, aoaData3.length - 1, 8);

    aoaData3.push(["Phòng QLCL (DK QMS)", "", "", "NGUYỄN XUÂN THAO", "", "", "BAN GIÁM ĐỐC DKBIKE", "", ""]);
    rowTracker3.push({ type: 'signature-name' });
    addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 2);
    addMerge3(aoaData3.length - 1, 3, aoaData3.length - 1, 5);
    addMerge3(aoaData3.length - 1, 6, aoaData3.length - 1, 8);

    const colWidths3 = [
      { wch: 6 },
      { wch: 18 },
      { wch: 42 },
      { wch: 36 },
      { wch: 24 },
      { wch: 20 },
      { wch: 15 },
      { wch: 24 },
      { wch: 30 }
    ];
    const ws3 = XLSXStyle.utils.aoa_to_sheet(aoaData3);
    styleSheet(ws3, rowTracker3, COLS3);
    ws3['!merges'] = merges3;
    ws3['!cols'] = colWidths3;
    setRowHeights(ws3, rowTracker3, aoaData3, colWidths3);

    // ==========================================
    // SAVE WORKBOOK (3 Sheets: Lắp ráp & Cung ứng | Kế hoạch QMS Auto | Bảng Tác vụ QMS)
    // ==========================================
    const wb = XLSXStyle.utils.book_new();
    XLSXStyle.utils.book_append_sheet(wb, ws1, "Lắp ráp & Cung ứng");
    XLSXStyle.utils.book_append_sheet(wb, ws2, "Kế hoạch QMS Auto");
    XLSXStyle.utils.book_append_sheet(wb, ws3, "Bảng Tác vụ QMS");
    XLSXStyle.writeFile(wb, `DKBike_KE_HOACH_QMS_${planningMode === 'weekly' ? `TUAN_${selectedWeek}` : `THANG_${selectedMonth}`}_${selectedYear}.xlsx`);
  };

  // --- THỰC THI THÊM/SỬA/XOÁ CÁC TÁC VỤ CHO THÀNH PHẦN 3 ---

  const openAddTaskForSection = (section: 'backlog' | 'capa' | 'ptsp' | 'coordination' | 'eco' = 'backlog') => {
    setEditingTask(null);
    setNewTaskTitle('');
    setNewTaskTarget('');
    setNewTaskNotes('');
    setNewTaskSection(section);
    setNewTaskAssignee(
      section === 'backlog' ? 'Đoàn Anh Hùng' : section === 'capa' ? 'Hoàng Văn Phấn' : 'Nguyễn Xuân Thao'
    );
    setNewTaskRef('');
    setNewTaskModel('');
    setNewTaskSupplier('');
    setNewTaskPriority('Medium');
    setNewTaskStatus('Pending');
    const defaultDate = planningMode === 'weekly'
      ? getDateInWeek(selectedYear, selectedMonth, selectedWeek)
      : `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`;
    setNewTaskDeadline(defaultDate);
    setShowAddTaskModal(true);
  };

  const handleDuplicateTask = (task: QualityTask) => {
    setEditingTask(null);
    setNewTaskTitle(task.title);
    setNewTaskTarget(task.target || '');
    setNewTaskNotes(task.notes || '');
    setNewTaskSection(task.section);
    setNewTaskAssignee(task.assignee || 'Nguyễn Xuân Thao');
    setNewTaskPriority(task.priority || 'Medium');
    const defaultDate = planningMode === 'weekly'
      ? getDateInWeek(selectedYear, selectedMonth, selectedWeek)
      : `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`;
    setNewTaskDeadline(task.deadline || defaultDate);

    const rawRef = task.modelOrSupplier || '';
    setNewTaskRef(rawRef);
    if (rawRef.includes(' | ')) {
      const parts = rawRef.split(' | ');
      setNewTaskModel(parts[0] || '');
      setNewTaskSupplier(parts[1] || '');
    } else {
      const lowerRef = rawRef.toLowerCase().trim();
      const foundSupplier = masterSupplierNames.find(s => s.toLowerCase().trim() === lowerRef);
      if (foundSupplier) {
        setNewTaskModel('');
        setNewTaskSupplier(foundSupplier);
      } else {
        setNewTaskModel(rawRef);
        setNewTaskSupplier('');
      }
    }
    setNewTaskStatus('Pending');
    setShowAddTaskModal(true);
  };

  const handleOpenEditModal = (task: QualityTask) => {
    setEditingTask(task);
    setNewTaskTitle(task.title);
    setNewTaskTarget(task.target || '');
    setNewTaskNotes(task.notes || '');
    setNewTaskSection(task.section);
    setNewTaskAssignee(task.assignee);
    setNewTaskPriority(task.priority);
    setNewTaskDeadline(task.deadline || `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`);

    const rawRef = task.modelOrSupplier || '';
    setNewTaskRef(rawRef);

    let matchedModel = '';
    let matchedSupplier = '';

    if (rawRef.includes(' | ')) {
      const parts = rawRef.split(' | ');
      matchedModel = parts[0] || '';
      matchedSupplier = parts[1] || '';
    } else {
      const lowerRef = rawRef.toLowerCase().trim();
      const foundModel = masterModelNames.find(m => {
        const lm = m.toLowerCase().trim();
        return lowerRef === lm || lowerRef.includes(lm);
      });
      const foundSupplier = masterSupplierNames.find(s => {
        const ls = s.toLowerCase().trim();
        return lowerRef === ls || lowerRef.includes(ls);
      });

      if (foundModel) matchedModel = foundModel;
      if (foundSupplier) matchedSupplier = foundSupplier;

      if (!foundModel && !foundSupplier && rawRef) {
        matchedModel = rawRef;
      }
    }

    setNewTaskModel(matchedModel);
    setNewTaskSupplier(matchedSupplier);
    setNewTaskStatus(task.status || 'Pending');
    setShowAddTaskModal(true);
  };

  const handleCreateTask = (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    let refStr = '';
    if (newTaskModel.trim() && newTaskSupplier.trim()) {
      refStr = `${newTaskModel.trim()} | ${newTaskSupplier.trim()}`;
    } else if (newTaskModel.trim()) {
      refStr = newTaskModel.trim();
    } else if (newTaskSupplier.trim()) {
      refStr = newTaskSupplier.trim();
    }

    const finalDeadline = newTaskDeadline || (planningMode === 'weekly' ? getDateInWeek(selectedYear, selectedMonth, selectedWeek) : `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`);
    const calculatedWeek = planningMode === 'weekly' ? selectedWeek : getWeekFromDateString(finalDeadline);

    const newTask: QualityTask = {
      id: `T-USER-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      section: newTaskSection,
      title: newTaskTitle.trim(),
      target: newTaskTarget.trim() || undefined,
      notes: newTaskNotes.trim() || undefined,
      assignee: newTaskAssignee || 'Nguyễn Xuân Thao',
      deadline: finalDeadline,
      status: newTaskStatus || 'Pending',
      priority: newTaskPriority,
      modelOrSupplier: refStr || undefined,
      month: selectedMonth,
      year: selectedYear,
      week: calculatedWeek,
      updatedAt: new Date().toISOString()
    };

    commitTasksUpdate(prev => [newTask, ...prev]);
    setNewTaskTitle('');
    setNewTaskTarget('');
    setNewTaskNotes('');
    setNewTaskRef('');
    setNewTaskModel('');
    setNewTaskSupplier('');

    if (saveAndContinueRef.current) {
      saveAndContinueRef.current = false;
      showNotice(`Đã lưu tác vụ "${newTask.title}" — tiếp tục nhập tác vụ mới.`);
    } else {
      setShowAddTaskModal(false);
      showNotice(`Đã thêm tác vụ "${newTask.title}".`);
    }
  };

  const handleSaveEditTask = (e: FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    if (!newTaskTitle.trim()) return;

    const id = editingTask.id;

    let refStr = '';
    if (newTaskModel && newTaskSupplier) {
      refStr = `${newTaskModel} | ${newTaskSupplier}`;
    } else if (newTaskModel) {
      refStr = newTaskModel;
    } else if (newTaskSupplier) {
      refStr = newTaskSupplier;
    }

    if (id.startsWith('LINK-CAPA-')) {
      const realId = id.replace('LINK-CAPA-', '');
      try {
        const saved = localStorage.getItem('dk_capas');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((c: any) => {
              const capID = c.CAPAID || c.id;
              if (String(capID) === realId) {
                return {
                  ...c,
                  Issue: newTaskTitle,
                  title: newTaskTitle,
                  Owner: newTaskAssignee,
                  assignee: newTaskAssignee,
                  DueDate: newTaskDeadline,
                  targetDate: newTaskDeadline,
                  modelName: refStr,
                  supplierName: refStr
                };
              }
              return c;
            });
            saveAndSync('dk_capas', updated);
            window.dispatchEvent(new Event('storage'));
          }
        }
      } catch (err) {
        console.error(err);
      }
    } else if (id.startsWith('LINK-PTSP-')) {
      const realId = id.replace('LINK-PTSP-', '');
      try {
        const saved = localStorage.getItem('dk_projects');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((p: any) => {
              if (p.id === realId) {
                return {
                  ...p,
                  name: newTaskTitle,
                  manager: newTaskAssignee,
                  massProductionDate: newTaskDeadline
                };
              }
              return p;
            });
            saveAndSync('dk_projects', updated);
            window.dispatchEvent(new Event('storage'));
          }
        }
      } catch (err) {
        console.error(err);
      }
    } else if (id.startsWith('LINK-TASK-')) {
      const realId = id.replace('LINK-TASK-', '');
      try {
        const saved = localStorage.getItem('dk_tasks');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((t: any) => {
              const workId = t.WorkID || t.id;
              if (String(workId) === realId) {
                return {
                  ...t,
                  TaskDescription: newTaskTitle,
                  content: newTaskTitle,
                  Owner: newTaskAssignee,
                  assignee: newTaskAssignee,
                  DueDate: newTaskDeadline,
                  date: newTaskDeadline,
                  SupplierReference: refStr,
                  modelOrSupplier: refStr,
                  priority: newTaskPriority
                };
              }
              return t;
            });
            saveAndSync('dk_tasks', updated);
            window.dispatchEvent(new Event('storage'));
          }
        }
      } catch (err) {
        console.error(err);
      }
    } else if (id.startsWith('LINK-DAILYLOG-')) {
      const parts = id.split('-');
      const indexStr = parts[2];
      try {
        const saved = localStorage.getItem('dk_daily_logs');
        const logsArray = saved ? JSON.parse(saved) : [];
        if (Array.isArray(logsArray)) {
          const updated = logsArray.map((item: any, idx: number) => {
            if (String(idx) === indexStr || String(item.stt || idx) === indexStr) {
              return {
                ...item,
                content: newTaskTitle,
                assignee: newTaskAssignee,
                deadline: newTaskDeadline,
                date: newTaskDeadline.includes('-') && newTaskDeadline.split('-').length === 3
                  ? newTaskDeadline.split('-').reverse().join('/')
                  : newTaskDeadline,
                category: refStr
              };
            }
            return item;
          });
          saveAndSync('dk_daily_logs', updated);
          window.dispatchEvent(new Event('storage'));
        }
      } catch (err) {
        console.error(err);
      }
    } else if (id.startsWith('LINK-ECO-')) {
      const realId = id.replace('LINK-ECO-', '');
      try {
        const saved = localStorage.getItem('dk_ecos');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((e: any) => {
              if (String(e.id) === realId) {
                return {
                  ...e,
                  content: newTaskTitle,
                  proposer: newTaskAssignee,
                  applyDate: newTaskDeadline,
                  ImplementationDate: newTaskDeadline,
                  model: refStr
                };
              }
              return e;
            });
            saveAndSync('dk_ecos', updated);
            window.dispatchEvent(new Event('storage'));
          }
        }
      } catch (err) {
        console.error(err);
      }
    } else {
      // Custom task
      commitTasksUpdate(prev => prev.map(t => {
        if (t.id === id) {
          const { month: dMonth, year: dYear } = parseDateYearMonth(newTaskDeadline, selectedMonth, selectedYear);
          const dWeek = getWeekFromDateString(newTaskDeadline);
          return {
            ...t,
            title: newTaskTitle.trim(),
            target: newTaskTarget.trim() || undefined,
            notes: newTaskNotes.trim() || undefined,
            section: newTaskSection,
            assignee: newTaskAssignee,
            priority: newTaskPriority,
            deadline: newTaskDeadline,
            modelOrSupplier: refStr || undefined,
            status: newTaskStatus,
            month: dMonth,
            year: dYear,
            week: dWeek,
            updatedAt: new Date().toISOString()
          };
        }
        return t;
      }));
    }

    setForceRefresh(prev => prev + 1);
    setNewTaskTitle('');
    setNewTaskTarget('');
    setNewTaskNotes('');
    setNewTaskRef('');
    setNewTaskModel('');
    setNewTaskSupplier('');
    setEditingTask(null);
    setShowAddTaskModal(false);
    showNotice('Đã cập nhật tác vụ thành công.');
  };

  const handleSubmitTask = (e: FormEvent) => {
    if (editingTask) {
      handleSaveEditTask(e);
    } else {
      handleCreateTask(e);
    }
  };

  const handleToggleTaskStatus = (id: string) => {
    // Check if it is a linked task
    if (id.startsWith('LINK-CAPA-')) {
      const realId = id.replace('LINK-CAPA-', '');
      try {
        const saved = localStorage.getItem('dk_capas');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((c: any) => {
              const capID = c.CAPAID || c.id;
              if (String(capID) === realId) {
                // Toggle Status of CAPA through states: Mở (Pending) -> Đang xử lý (In_Progress) -> Đã đóng (Completed)
                const currentStatus = (c.Status || c.status || 'Mở').toLowerCase();
                let nextStatus = 'Đang xử lý';
                if (currentStatus.includes('đóng') || currentStatus.includes('closed') || currentStatus.includes('xong')) {
                  nextStatus = 'Mở';
                } else if (currentStatus.includes('tiến hành') || currentStatus.includes('process') || currentStatus.includes('đang') || currentStatus.includes('xử lý')) {
                  nextStatus = 'Đã đóng';
                } else {
                  nextStatus = 'Đang xử lý';
                }
                return { ...c, Status: nextStatus, status: nextStatus };
              }
              return c;
            });
            saveAndSync('dk_capas', updated);
            window.dispatchEvent(new Event('storage'));
          }
        }
      } catch (err) {
        console.error(err);
      }
      setForceRefresh(prev => prev + 1);
      return;
    }

    if (id.startsWith('LINK-PTSP-')) {
      const realId = id.replace('LINK-PTSP-', '');
      try {
        const saved = localStorage.getItem('dk_projects');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((p: any) => {
              if (p.id === realId) {
                // Cycle: 0 -> 50 -> 100 -> 0
                const currentProg = p.progress || 0;
                let nextProg = 0;
                if (currentProg === 0) nextProg = 50;
                else if (currentProg === 50) nextProg = 100;
                else nextProg = 0;
                return { ...p, progress: nextProg };
              }
              return p;
            });
            saveAndSync('dk_projects', updated);
            window.dispatchEvent(new Event('storage'));
          }
        }
      } catch (err) {
        console.error(err);
      }
      setForceRefresh(prev => prev + 1);
      return;
    }

    if (id.startsWith('LINK-TASK-')) {
      const realId = id.replace('LINK-TASK-', '');
      try {
        const saved = localStorage.getItem('dk_tasks');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((t: any) => {
              const tId = t.WorkID || t.id;
              if (String(tId) === String(realId)) {
                // Cycle: Pending -> In_Progress -> Completed -> Pending
                const currentStatus = t.status || t.Status || 'Pending';
                let nextStatus = 'Pending';
                if (currentStatus === 'Pending') {
                  nextStatus = 'In_Progress';
                } else if (currentStatus === 'In_Progress') {
                  nextStatus = 'Completed';
                } else {
                  nextStatus = 'Pending';
                }
                return { ...t, status: nextStatus, Status: nextStatus };
              }
              return t;
            });
            saveAndSync('dk_tasks', updated);
            window.dispatchEvent(new Event('storage'));
          }
        }
      } catch (err) {
        console.error(err);
      }
      setForceRefresh(prev => prev + 1);
      return;
    }

    if (id.startsWith('LINK-DAILYLOG-')) {
      const parts = id.split('-');
      const indexStr = parts[2];
      try {
        const saved = localStorage.getItem('dk_daily_logs');
        const logsArray = saved ? JSON.parse(saved) : [];
        if (Array.isArray(logsArray)) {
          const updated = logsArray.map((item: any, idx: number) => {
            if (String(idx) === indexStr || String(item.stt || idx) === indexStr) {
              // Cycle: 0% -> 50% -> 100% -> 0%
              const currentPercent = item.statusPercent || '0%';
              let nextPercent = '0%';
              if (currentPercent === '0%') {
                nextPercent = '50%';
              } else if (currentPercent === '50%') {
                nextPercent = '100%';
              } else {
                nextPercent = '0%';
              }
              return { ...item, statusPercent: nextPercent };
            }
            return item;
          });
          saveAndSync('dk_daily_logs', updated);
          window.dispatchEvent(new Event('storage'));
        }
      } catch (err) {
        console.error(err);
      }
      setForceRefresh(prev => prev + 1);
      return;
    }

    if (id.startsWith('LINK-ECO-')) {
      const realId = id.replace('LINK-ECO-', '');
      try {
        const saved = localStorage.getItem('dk_ecos');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((e: any) => {
              if (String(e.id) === realId) {
                // Cycle: Chờ áp dụng (Pending) -> Đang thử nghiệm (In_Progress) -> Đã áp dụng (Completed) -> Chờ áp dụng
                const currentStatus = e.status || 'Chờ áp dụng';
                let nextStatus = 'Chờ áp dụng';
                if (currentStatus === 'Chờ áp dụng' || currentStatus === 'Pending') {
                  nextStatus = 'Đang thử nghiệm';
                } else if (currentStatus === 'Đang thử nghiệm' || currentStatus === 'In_Progress') {
                  nextStatus = 'Đã áp dụng';
                } else {
                  nextStatus = 'Chờ áp dụng';
                }
                return { ...e, status: nextStatus };
              }
              return e;
            });
            saveAndSync('dk_ecos', updated);
            window.dispatchEvent(new Event('storage'));
          }
        }
      } catch (err) {
        console.error(err);
      }
      setForceRefresh(prev => prev + 1);
      return;
    }

    commitTasksUpdate(prev => prev.map(t => {
      if (t.id === id) {
        const nextStatus = t.status === 'Pending' ? 'In_Progress' : (t.status === 'In_Progress' ? 'Completed' : 'Pending');
        return { ...t, status: nextStatus, updatedAt: new Date().toISOString() };
      }
      return t;
    }));
  };

  const handleDeleteTask = (id: string) => {
    if (window.confirm("Bạn có muốn xoá bỏ tác vụ này khỏi kế hoạch hành động không?")) {
      if (id.startsWith('LINK-CAPA-')) {
        const realId = id.replace('LINK-CAPA-', '');
        try {
          const saved = localStorage.getItem('dk_capas');
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              const updated = parsed.filter((c: any) => (c.CAPAID || c.id) !== realId);
              saveAndSync('dk_capas', updated);
              window.dispatchEvent(new Event('storage'));
            }
          }
        } catch (_) { }
        setForceRefresh(prev => prev + 1);
        return;
      }

      if (id.startsWith('LINK-PTSP-')) {
        const realId = id.replace('LINK-PTSP-', '');
        try {
          const saved = localStorage.getItem('dk_projects');
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              const updated = parsed.filter((p: any) => p.id !== realId);
              saveAndSync('dk_projects', updated);
              window.dispatchEvent(new Event('storage'));
            }
          }
        } catch (_) { }
        setForceRefresh(prev => prev + 1);
        return;
      }

      if (id.startsWith('LINK-TASK-')) {
        const realId = id.replace('LINK-TASK-', '');
        try {
          const saved = localStorage.getItem('dk_tasks');
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              const updated = parsed.filter((t: any) => (t.WorkID || t.id) !== realId);
              saveAndSync('dk_tasks', updated);
              window.dispatchEvent(new Event('storage'));
            }
          }
        } catch (_) { }
        setForceRefresh(prev => prev + 1);
        return;
      }

      if (id.startsWith('LINK-DAILYLOG-')) {
        const parts = id.split('-');
        const indexStr = parts[2];
        try {
          const saved = localStorage.getItem('dk_daily_logs');
          const logsArray = saved ? JSON.parse(saved) : [];
          if (Array.isArray(logsArray)) {
            const updated = logsArray.filter((item: any, idx: number) => String(idx) !== indexStr && String(item.stt || idx) !== indexStr);
            saveAndSync('dk_daily_logs', updated);
            window.dispatchEvent(new Event('storage'));
          }
        } catch (_) { }
        setForceRefresh(prev => prev + 1);
        return;
      }

      if (id.startsWith('LINK-ECO-')) {
        const realId = id.replace('LINK-ECO-', '');
        try {
          const saved = localStorage.getItem('dk_ecos');
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              const updated = parsed.filter((e: any) => String(e.id) !== realId);
              saveAndSync('dk_ecos', updated);
              window.dispatchEvent(new Event('storage'));
            }
          }
        } catch (_) { }
        setForceRefresh(prev => prev + 1);
        return;
      }

      if (typeof (window as any).trackDeletedId === 'function') {
        (window as any).trackDeletedId('dk_qms_quality_planning_tasks', id);
      }
      commitTasksUpdate(prev => prev.filter(t => t.id !== id));
    }
  };

  // --- LIÊN THÔNG BÁO CÁO KỲ TRƯỚC & ĐỀ XUẤT CƠ SỞ LẬP KẾ HOẠCH ---
  const prevMonth = selectedMonth === 1 ? 12 : selectedMonth - 1;
  const prevYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear;

  const prevUncompletedTasks = useMemo(() => {
    return tasks.filter(t => {
      const parsed = parseDateYearMonth(t.deadline, t.month || prevMonth, t.year || prevYear);
      const m = parsed.month;
      const y = parsed.year;
      return m === prevMonth && y === prevYear && t.status !== 'Completed';
    });
  }, [tasks, prevMonth, prevYear]);

  const prevCompletedTasks = useMemo(() => {
    return tasks.filter(t => {
      const parsed = parseDateYearMonth(t.deadline, t.month || prevMonth, t.year || prevYear);
      const m = parsed.month;
      const y = parsed.year;
      return m === prevMonth && y === prevYear && t.status === 'Completed';
    });
  }, [tasks, prevMonth, prevYear]);

  const handleAutoCarryOver = () => {
    if (prevUncompletedTasks.length === 0) {
      showQmsToast("Không tìm thấy tác vụ dở dang nào ở Tháng trước cần chuyển tiếp!");
      return;
    }

    const carryTs = Date.now();
    const clonedTasks = prevUncompletedTasks.map((t, idx) => {
      const dline = `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`;
      return {
        ...t,
        id: `T-CARRY-${carryTs}-${idx + 1}`,
        title: `[Tồn đọng chuyển tiếp từ T${prevMonth}] ${t.title}`,
        status: 'Pending' as const,
        month: selectedMonth,
        year: selectedYear,
        week: getWeekFromDateString(dline),
        deadline: dline,
        updatedAt: new Date().toISOString()
      };
    });

    commitTasksUpdate(prev => {
      // Ngăn trùng tác vụ chuyển tiếp
      const filtered = prev.filter(p => !p.title.startsWith(`[Tồn đọng chuyển tiếp từ T${prevMonth}]`));
      return [...clonedTasks, ...filtered];
    });

    showQmsToast(`Đã tự động chuyển tiếp thành công ${prevUncompletedTasks.length} tác vụ dở dang từ Báo cáo chất lượng Tháng ${prevMonth} sang Kế hoạch Tháng ${selectedMonth}!`);
  };

  // Dynamic Recommendations based on actual OQC defects
  const dynamicRecommendations = useMemo(() => {
    // Filter OQC records from the previous month that are marked as "Lỗi" or have failedCount > 0
    const failedOqc = oqcRecords.filter(rec => {
      return rec.month === prevMonth && rec.year === prevYear && (rec.status === 'Lỗi' || (rec.failedCount && rec.failedCount > 0));
    });

    if (failedOqc.length === 0) {
      return [];
    }

    // Group / deduplicate by unique combination of model and defect detail
    const seen = new Set<string>();
    const list: OQCRecord[] = [];
    failedOqc.forEach(rec => {
      const key = `${rec.model}-${rec.defectDetail}`.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(rec);
      }
    });

    return list.slice(0, 3); // top 3 actual recorded defects
  }, [oqcRecords, prevMonth, prevYear]);

  const applyDynamicRecommendation = (record: OQCRecord) => {
    const title = `[Phòng ngừa CAPA T${prevMonth}] Khắc phục triệt để lỗi "${record.defectDetail}" trên dòng xe ${record.model}`;
    const section = 'capa';
    const assignee = 'Hoàng Văn Phấn'; // default section lead
    const modelOrSupplier = record.model;
    const priority = (record.failedCount && record.failedCount > 5) ? 'High' : 'Medium';

    const exists = tasks.some(t => t.title.includes(title) && t.month === selectedMonth && t.year === selectedYear);
    if (exists) {
      showQmsToast("Khuyến nghị này đã được phân định gán lập vào Kế hoạch chất lượng tháng này!");
      return;
    }

    const finalDeadline = `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`;
    const newTask: QualityTask = {
      id: `T-REC-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      section,
      title,
      assignee,
      deadline: finalDeadline,
      status: 'Pending',
      priority,
      modelOrSupplier,
      month: selectedMonth,
      year: selectedYear,
      week: getWeekFromDateString(finalDeadline),
      updatedAt: new Date().toISOString()
    };

    commitTasksUpdate(prev => [newTask, ...prev]);
    showQmsToast(`Đã phân bổ kế hoạch phòng ngừa dứt điểm lỗi "${record.defectDetail}" cho dòng xe ${record.model} thành công!`);
  };

  // Chia mảng tác vụ theo các Section riêng biệt yêu cầu (Lọc liên thông theo kỳ được chọn + liên thông live với CSDL toàn cục)
  const linkedTasks = useMemo(() => {
    const list: QualityTask[] = [];

    // 1. Đồng bộ lặp từ dk_capas
    try {
      const savedCapas = localStorage.getItem('dk_capas');
      if (savedCapas) {
        const parsed = JSON.parse(savedCapas);
        if (Array.isArray(parsed)) {
          parsed.forEach((c: any, index: number) => {
            const capId = c.CAPAID || c.id || `CAPA-LK-${index}`;
            const due = c.DueDate || c.targetDate;
            const { month: mValue, year: yValue } = parseDateYearMonth(due, selectedMonth, selectedYear);
            const capaWeek = getWeekFromDateString(due);

            let isMatch = (mValue === selectedMonth && yValue === selectedYear);
            if (planningMode === 'weekly') {
              isMatch = isMatch && (capaWeek === selectedWeek);
            }

            if (isMatch) {
              const statusStr = (c.Status || c.status || '').toLowerCase();
              const isCompleted = statusStr.includes('closed') || statusStr.includes('đóng') || statusStr.includes('xong');
              const isProgress = statusStr.includes('tiến_hành') || statusStr.includes('mở') || statusStr.includes('process');
              list.push({
                id: `LINK-CAPA-${capId}`,
                section: 'capa',
                title: `${c.Issue || c.title || 'Biên bản cải tiến'} (${capId})`,
                assignee: c.Owner || c.assignee || 'Hoàng Văn Phấn',
                deadline: due || `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`,
                status: isCompleted ? 'Completed' : (isProgress ? 'In_Progress' : 'Pending'),
                priority: c.isRepeated ? 'High' : 'Medium',
                modelOrSupplier: c.modelName || c.supplierName || '',
                month: mValue,
                year: yValue,
                week: capaWeek
              });
            }
          });
        }
      }
    } catch (_) { }

    // 2. Đồng bộ từ dk_projects / dk_ptsp_tasks - ĐÃ HỦY ĐỒNG BỘ theo yêu cầu của anh Thao để nhập thủ công

    // 3. Đã bỏ đồng bộ từ bảng dk_tasks cũ (không còn dùng để tránh dữ liệu mẫu)

    // 4. Đồng bộ các bản ghi công việc chưa thực hiện (statusPercent !== '100%') trong Báo cáo ngày QLCL 'dk_daily_logs'
    try {
      const savedDailyLogs = localStorage.getItem('dk_daily_logs');
      const dailyLogsArray = savedDailyLogs ? JSON.parse(savedDailyLogs) : [];
      if (Array.isArray(dailyLogsArray)) {
        dailyLogsArray.forEach((item: any, index: number) => {
          if (item.statusPercent !== "100%") {
            const logDate = item.deadline || item.date;
            const { month: logMonth, year: logYear } = parseDateYearMonth(logDate, selectedMonth, selectedYear);
            const logWeek = logDate
              ? getWeekFromDateString(logDate)
              : String(item.week || 'W1').replace(/^T/i, 'W');

            let isMatch = false;
            if (planningMode === 'monthly') {
              isMatch = (logMonth === prevMonth && logYear === prevYear);
            } else {
              // planningMode === 'weekly'
              const selWNum = parseInt((selectedWeek || 'W1').replace(/\D/g, ''), 10) || 1;
              let prevWeek = 'W1';
              let prevWeekMonth = selectedMonth;
              let prevWeekYear = selectedYear;
              if (selWNum > 1) {
                prevWeek = `W${selWNum - 1}`;
              } else {
                prevWeekMonth = selectedMonth === 1 ? 12 : selectedMonth - 1;
                prevWeekYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
                const prevMonthWeeks = getMonthWeeks(prevWeekYear, prevWeekMonth);
                prevWeek = `W${prevMonthWeeks.length}`;
              }

              isMatch = (logMonth === prevWeekMonth && logYear === prevWeekYear && logWeek === prevWeek);
            }

            if (isMatch) {
              list.push({
                id: `LINK-DAILYLOG-${index}-${(item.date || '').replace(/\//g, '-')}`,
                section: 'backlog',
                title: item.content || '',
                assignee: item.assignee || 'Đoàn Anh Hùng',
                deadline: logDate || `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`,
                status: item.statusPercent === '100%' ? 'Completed' : (item.statusPercent === '0%' ? 'Pending' : 'In_Progress'),
                priority: item.statusPercent === '0%' ? 'High' : 'Medium',
                modelOrSupplier: item.category || 'Hành động QLCL',
                month: logMonth,
                year: logYear,
                week: logWeek
              });
            }
          }
        });
      }
    } catch (_) { }

    // 5. Đồng bộ tất cả các công việc thay đổi kỹ thuật ECO nằm trong kỳ kế hoạch
    try {
      const savedEcos = localStorage.getItem('dk_ecos');
      if (savedEcos) {
        const parsedEcos = JSON.parse(savedEcos);
        if (Array.isArray(parsedEcos)) {
          parsedEcos.forEach((eco: any) => {
            const applyD = eco.applyDate || eco.ImplementationDate;
            const { month: ecoMonth, year: ecoYear } = parseDateYearMonth(applyD, selectedMonth, selectedYear);
            const ecoWeek = getWeekFromDateString(applyD);

            let isMatch = (ecoMonth === selectedMonth && ecoYear === selectedYear);
            if (planningMode === 'weekly') {
              isMatch = isMatch && (ecoWeek === selectedWeek);
            }

            if (isMatch) {
              const mappedStatus = eco.status === 'Đã áp dụng' ? 'Completed' : (eco.status === 'Đang thử nghiệm' ? 'In_Progress' : 'Pending');
              list.push({
                id: `LINK-ECO-${eco.id}`,
                section: 'eco',
                title: `[Thay đổi ECO - ${eco.category || 'KT'}] ${eco.ecrId || eco.id}: ${eco.content} (Model: ${eco.model || 'Chung'}) - Trạng thái: ${eco.status || 'Chờ áp dụng'}`,
                assignee: eco.proposer || 'Nguyễn Xuân Thao',
                deadline: applyD || `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`,
                status: mappedStatus,
                priority: eco.category === 'Thiết kế' || eco.category === 'Vật liệu' ? 'High' : 'Medium',
                modelOrSupplier: eco.model || '',
                month: ecoMonth,
                year: ecoYear,
                week: ecoWeek
              });
            }
          });
        }
      }
    } catch (_) { }

    return list;
  }, [selectedMonth, selectedYear, forceRefresh, tasks, planningMode, selectedWeek]);

  // Chia mảng tác vụ theo các Section riêng biệt yêu cầu (Lọc liên thông theo tháng năm chọn lập kế hoạch và tuần nếu ở chế độ lập kế hoạch tuần)
  const currentMonthTasks = useMemo(() => {
    const filteredTasks = tasks.filter(t => {
      let taskMonth = t.month;
      let taskYear = t.year;
      let taskWeek = t.week;

      if (t.deadline && typeof t.deadline === 'string') {
        if (!taskMonth || !taskYear) {
          const parsed = parseDateYearMonth(t.deadline, selectedMonth, selectedYear);
          taskYear = taskYear || parsed.year;
          taskMonth = taskMonth || parsed.month;
        }
        if (!taskWeek) {
          taskWeek = getWeekFromDateString(t.deadline);
        }
      }

      const isMonthMatch = (taskMonth === selectedMonth) && (taskYear === selectedYear);
      if (!isMonthMatch) return false;

      // Filter by week strictly when planningMode === 'weekly'
      if (planningMode === 'weekly') {
        const normTaskWeek = taskWeek ? `W${String(taskWeek).replace(/\D/g, '') || '1'}` : '';
        if (normTaskWeek !== selectedWeek) {
          return false;
        }
      }

      return true;
    });

    const existingIds = new Set(filteredTasks.map(t => t.id));
    const uniqueLinked = linkedTasks.filter(t => !existingIds.has(t.id));

    return [...filteredTasks, ...uniqueLinked];
  }, [tasks, linkedTasks, selectedMonth, selectedYear, planningMode, selectedWeek]);

  const backlogTasks = currentMonthTasks.filter(t => t.section === 'backlog' && !t.title.includes('[Tự động OQC]'));
  const allCapaTasks = currentMonthTasks.filter(t => t.section === 'capa' && !t.title.includes('[Tự động PQC]'));
  const openCapaTasks = currentMonthTasks.filter(t => t.section === 'capa' && t.status !== 'Completed' && !t.title.includes('[Tự động PQC]'));
  const ptspTasks = currentMonthTasks.filter(t => t.section === 'ptsp');
  const coordinationTasks = currentMonthTasks.filter(t => t.section === 'coordination');
  const ecoTasks = currentMonthTasks.filter(t => t.section === 'eco');

  // --- HELPER: KIỂM TRA QUÁ HẠN / SẮP ĐẾN HẠN ---
  const todayYmd = getLocalYmd(new Date());
  const isTaskOverdue = (t: QualityTask): boolean => {
    if (t.status === 'Completed' || !t.deadline) return false;
    const norm = t.deadline.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(norm)) {
      return norm < todayYmd;
    }
    return false;
  };

  // --- TỔNG HỢP THỐNG KÊ TIẾN ĐỘ & TẢI CÔNG VIỆC KỲ HIỆN TẠI ---
  const allVisiblePeriodTasks = useMemo(
    () => [...backlogTasks, ...openCapaTasks, ...ptspTasks, ...coordinationTasks, ...ecoTasks],
    [backlogTasks, openCapaTasks, ptspTasks, coordinationTasks, ecoTasks]
  );

  const periodTaskStats = useMemo(() => {
    const total = allVisiblePeriodTasks.length;
    let completed = 0;
    let inProgress = 0;
    let pending = 0;
    let overdue = 0;
    const assigneeMap: Record<string, { total: number; done: number; overdue: number }> = {};

    allVisiblePeriodTasks.forEach(t => {
      if (t.status === 'Completed') completed++;
      else if (t.status === 'In_Progress') inProgress++;
      else pending++;

      const ov = isTaskOverdue(t);
      if (ov) overdue++;

      const assignees = parseAssigneeList(t.assignee);
      const peopleList = assignees.length > 0 ? assignees : ['Chưa phân công'];
      peopleList.forEach(rawPerson => {
        // Chuẩn hóa về tên đầy đủ trong danh sách nhân sự nếu trùng tên ngắn
        const matchedStaff = masterStaff.find(
          s =>
            s.name.toLowerCase() === rawPerson.toLowerCase() ||
            getShortPersonName(s.name).toLowerCase() === rawPerson.toLowerCase()
        );
        const canonical = matchedStaff ? matchedStaff.name : rawPerson;
        if (!assigneeMap[canonical]) assigneeMap[canonical] = { total: 0, done: 0, overdue: 0 };
        assigneeMap[canonical].total++;
        if (t.status === 'Completed') assigneeMap[canonical].done++;
        if (ov) assigneeMap[canonical].overdue++;
      });
    });

    const assigneeList = Object.entries(assigneeMap)
      .map(([name, st]) => ({ name, shortName: getShortPersonName(name), ...st }))
      .sort((a, b) => b.total - a.total);

    return {
      total,
      completed,
      inProgress,
      pending,
      overdue,
      pct: total > 0 ? Math.round((completed / total) * 100) : 0,
      assigneeList
    };
  }, [allVisiblePeriodTasks, todayYmd]);

  // --- LỌC NHANH TRÊN BẢNG TÁC VỤ ---
  const matchesTaskFilters = (t: QualityTask): boolean => {
    if (taskFilterAssignee !== 'All' && !assigneeIncludesPerson(t.assignee, taskFilterAssignee)) return false;
    if (taskFilterPriority !== 'All' && t.priority !== taskFilterPriority) return false;
    if (taskFilterStatus === 'Overdue') {
      if (!isTaskOverdue(t)) return false;
    } else if (taskFilterStatus !== 'All' && t.status !== taskFilterStatus) {
      return false;
    }
    if (taskFilterSearch.trim()) {
      const q = taskFilterSearch.trim().toLowerCase();
      const hay = `${t.title || ''} ${t.target || ''} ${t.notes || ''} ${t.assignee || ''} ${formatShortAssignees(t.assignee)} ${t.modelOrSupplier || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const filteredBacklogTasks = backlogTasks.filter(matchesTaskFilters);
  const filteredOpenCapaTasks = openCapaTasks.filter(matchesTaskFilters);
  const filteredPtspTasks = ptspTasks.filter(matchesTaskFilters);
  const filteredCoordinationTasks = coordinationTasks.filter(matchesTaskFilters);
  const filteredEcoTasks = ecoTasks.filter(matchesTaskFilters);
  const filteredAllVisibleTasks = allVisiblePeriodTasks.filter(matchesTaskFilters);

  const hasActiveTaskFilters = Boolean(
    taskFilterSearch.trim() ||
    taskFilterAssignee !== 'All' ||
    taskFilterStatus !== 'All' ||
    taskFilterPriority !== 'All'
  );

  // --- GỢI Ý NHANH TỪ LỊCH SỬ TÁC VỤ ĐÃ LẬP ---
  const taskHistoryTemplates = useMemo(() => {
    const seen = new Set<string>();
    const list: { title: string; target?: string; section: QualityTask['section']; assignee: string }[] = [];
    const sorted = [...tasks].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    for (const t of sorted) {
      const cleanTitle = (t.title || '').trim();
      if (!cleanTitle || cleanTitle.includes('[Tự động')) continue;
      const key = cleanTitle.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ title: cleanTitle, target: t.target, section: t.section, assignee: t.assignee });
      if (list.length >= 12) break;
    }
    return list;
  }, [tasks]);

  // --- KẾ THỪA VIỆC CHƯA XONG TỪ TUẦN / THÁNG TRƯỚC SANG CỘT 1 (CÔNG VIỆC TỒN ĐỌNG) ---
  const handleCarryOverUnfinishedTasks = () => {
    let prevMonth = selectedMonth;
    let prevYear = selectedYear;
    let prevWeek = selectedWeek;
    let prevLabel = '';

    if (planningMode === 'weekly') {
      const wNum = parseInt((selectedWeek || 'W1').replace(/\D/g, ''), 10) || 1;
      if (wNum > 1) {
        prevWeek = `W${wNum - 1}`;
      } else {
        prevMonth = selectedMonth === 1 ? 12 : selectedMonth - 1;
        prevYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
        const prevWeeks = getMonthWeeks(prevYear, prevMonth);
        prevWeek = `W${prevWeeks.length}`;
      }
      prevLabel = `Tuần ${prevWeek.replace('W', '')} Tháng ${prevMonth}/${prevYear}`;
    } else {
      prevMonth = selectedMonth === 1 ? 12 : selectedMonth - 1;
      prevYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
      prevLabel = `Tháng ${prevMonth}/${prevYear}`;
    }

    const candidates = tasks.filter(t => {
      if (t.status === 'Completed' || (t.title || '').includes('[Tự động')) return false;
      let tMonth = t.month;
      let tYear = t.year;
      let tWeek = t.week;
      if (t.deadline && (!tMonth || !tYear || !tWeek)) {
        const parsed = parseDateYearMonth(t.deadline, selectedMonth, selectedYear);
        tMonth = tMonth || parsed.month;
        tYear = tYear || parsed.year;
        tWeek = tWeek || getWeekFromDateString(t.deadline);
      }
      if (tMonth !== prevMonth || tYear !== prevYear) return false;
      if (planningMode === 'weekly') {
        const normW = tWeek ? `W${String(tWeek).replace(/\D/g, '') || '1'}` : '';
        return normW === prevWeek;
      }
      return true;
    });

    if (candidates.length === 0) {
      showNotice(`Không có việc chưa hoàn thành nào ở ${prevLabel} để kế thừa.`);
      return;
    }

    const existingTitlesInPeriod = new Set(
      currentMonthTasks.map(t => (t.title || '').trim().toLowerCase())
    );
    const defaultDeadline = planningMode === 'weekly'
      ? getDateInWeek(selectedYear, selectedMonth, selectedWeek)
      : `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`;

    const toAdd: QualityTask[] = [];
    candidates.forEach((src, i) => {
      const normTitle = (src.title || '').trim().toLowerCase();
      if (existingTitlesInPeriod.has(normTitle)) return;
      existingTitlesInPeriod.add(normTitle);
      toAdd.push({
        id: `T-CARRY-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
        section: 'backlog',
        title: src.title,
        target: src.target,
        notes: src.notes ? `[Kế thừa từ ${prevLabel}] ${src.notes}` : `Kế thừa việc tồn từ ${prevLabel}`,
        assignee: src.assignee,
        deadline: defaultDeadline,
        status: src.status === 'In_Progress' ? 'In_Progress' : 'Pending',
        priority: src.priority === 'Low' ? 'Medium' : src.priority,
        modelOrSupplier: src.modelOrSupplier,
        month: selectedMonth,
        year: selectedYear,
        week: planningMode === 'weekly' ? selectedWeek : getWeekFromDateString(defaultDeadline),
        updatedAt: new Date().toISOString()
      });
    });

    if (toAdd.length === 0) {
      showNotice(`Tất cả việc tồn từ ${prevLabel} đã có trong kỳ hiện tại.`);
      return;
    }

    commitTasksUpdate(prev => [...toAdd, ...prev]);
    showNotice(`Đã kế thừa ${toAdd.length} công việc chưa xong từ ${prevLabel} vào cột 1. Công việc tồn đọng.`);
  };

  // --- ĐẨY TÁC VỤ SANG PHÂN HỆ BÁO CÁO NGÀY QLCL (1 BẤM) ---
  const handlePushTaskToDailyLog = (task: QualityTask) => {
    try {
      const raw = localStorage.getItem('dk_daily_logs');
      const existingLogs: DailyLogRecord[] = raw ? JSON.parse(raw) : [];
      const logsArr = Array.isArray(existingLogs) ? existingLogs : [];

      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yyyy = now.getFullYear();
      const dateDisplay = `${dd}/${mm}/${yyyy}`;
      const weekInfo = getWeekAndMonthFromDateUtil(getLocalYmd(now));

      const catMap: Record<QualityTask['section'], string> = {
        backlog: 'Cải tiến hiện trường',
        capa: 'PQC',
        ptsp: 'Phát triển sản phẩm',
        coordination: 'SQC/QA',
        eco: 'Cải tiến hiện trường'
      };

      const maxStt = logsArr.reduce((mx, item) => Math.max(mx, Number(item.stt) || 0), 0);
      const pctStr = task.status === 'Completed' ? '100%' : task.status === 'In_Progress' ? '50%' : '0%';
      const noteParts: string[] = [];
      if (task.modelOrSupplier) noteParts.push(`Đối tượng: ${task.modelOrSupplier}`);
      if (task.notes) noteParts.push(task.notes);
      noteParts.push(`[Từ KH ${planningMode === 'weekly' ? selectedWeek : `T${selectedMonth}`}/${selectedYear}]`);

      const newLog: DailyLogRecord = {
        id: `LOG-PLAN-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        stt: maxStt + 1,
        date: dateDisplay,
        week: weekInfo.week || 'T1',
        category: catMap[task.section] || 'Cải tiến hiện trường',
        content: task.title,
        target: task.target || 'Hoàn thành đúng hạn',
        unit: 'Hạng mục',
        assignee: task.assignee || 'Nguyễn Xuân Thao',
        timeWork: [],
        result: task.status === 'Completed' ? 'Hoàn thành' : task.status === 'In_Progress' ? 'Đang xử lý' : 'Chưa thực hiện',
        deadline: task.deadline || getLocalYmd(now),
        statusPercent: pctStr,
        note: noteParts.join(' • '),
        year: yyyy
      };

      const updatedLogs = [newLog, ...logsArr];
      saveAndSync('dk_daily_logs', updatedLogs);

      if (!task.id.startsWith('LINK-')) {
        commitTasksUpdate(prev =>
          prev.map(t => (t.id === task.id ? { ...t, pushedToDailyLogDate: dateDisplay, updatedAt: new Date().toISOString() } : t))
        );
      }

      showNotice(`Đã đẩy tác vụ "${task.title}" sang Báo cáo ngày QLCL (${dateDisplay}).`);
    } catch (err) {
      console.error('Error pushing task to daily log:', err);
      showNotice('Không thể đẩy sang Báo cáo ngày, vui lòng thử lại.');
    }
  };

  // --- DANH SÁCH ĐẦU VIỆC NGUỒN TỪ CÁC PHÂN HỆ KHÁC ĐỂ KÉO VÀO KẾ HOẠCH ---
  interface SystemImportCandidate {
    key: string;
    source: 'capa' | 'ptsp' | 'eco' | 'defects';
    section: QualityTask['section'];
    code: string;
    title: string;
    target: string;
    assignee: string;
    modelOrSupplier: string;
    deadline: string;
    priority: 'High' | 'Medium' | 'Low';
    badge: string;
  }

  const systemImportCandidates = useMemo<SystemImportCandidate[]>(() => {
    if (!showImportSystemModal) return [];
    const results: SystemImportCandidate[] = [];
    const defaultDeadline = planningMode === 'weekly'
      ? getDateInWeek(selectedYear, selectedMonth, selectedWeek)
      : `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`;

    // 1. CAPA mở
    try {
      const raw = localStorage.getItem('dk_capas');
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) {
        arr.forEach((c: any) => {
          const st = String(c.Status || c.status || '').toLowerCase();
          if (st.includes('đóng') || st.includes('closed') || st.includes('hoàn thành')) return;
          const code = String(c.CAPAID || c.id || '');
          results.push({
            key: `capa:${code}`,
            source: 'capa',
            section: 'capa',
            code,
            title: `[CAPA ${code}] ${c.Issue || c.title || 'Xử lý hồ sơ CAPA'}`,
            target: c.Correction || c.CorrectiveAction || c.actions || 'Khắc phục triệt để và đóng biên bản CAPA',
            assignee: c.Owner || c.assignee || 'Hoàng Văn Phấn',
            modelOrSupplier: [c.modelName || c.model, c.supplierName || c.supplier].filter(Boolean).join(' | '),
            deadline: c.DueDate || c.targetDate || defaultDeadline,
            priority: 'High',
            badge: c.Status || c.status || 'Mở'
          });
        });
      }
    } catch { }

    // 2. PTSP (Lỗi mẫu mở trên Model PTSP + Phiếu đánh giá LK mẫu chưa đạt)
    try {
      const rawModels = localStorage.getItem('dk_ptsp_models');
      const modelsArr = rawModels ? JSON.parse(rawModels) : [];
      if (Array.isArray(modelsArr)) {
        modelsArr.forEach((m: any) => {
          if (Array.isArray(m.issues)) {
            m.issues.forEach((iss: any) => {
              if (iss.status === 'Đã chốt') return;
              results.push({
                key: `ptsp-issue:${m.id}:${iss.id}`,
                source: 'ptsp',
                section: 'ptsp',
                code: m.code || m.modelName || 'PTSP',
                title: `[PTSP ${m.modelName}] Xử lý lỗi mẫu: ${iss.partOrArea} — ${iss.description}`,
                target: 'Khắc phục dứt điểm lỗi xe mẫu, xác nhận đạt chuẩn trước SOP',
                assignee: m.manager || 'Nguyễn Xuân Thao',
                modelOrSupplier: m.modelName || '',
                deadline: iss.dueDate || defaultDeadline,
                priority: iss.severity === 'A' ? 'High' : 'Medium',
                badge: `Mức ${iss.severity || 'B'} • ${iss.status || 'Mở'}`
              });
            });
          }
        });
      }
      const rawSamples = localStorage.getItem('dk_ptsp_sample_evaluations');
      const sampleArr = rawSamples ? JSON.parse(rawSamples) : [];
      if (Array.isArray(sampleArr)) {
        sampleArr.forEach((s: any) => {
          if (s.overallConclusion === 'Đạt (Duyệt mẫu)') return;
          results.push({
            key: `ptsp-sample:${s.id}`,
            source: 'ptsp',
            section: 'ptsp',
            code: s.id || 'DGM',
            title: `[ĐG Mẫu] ${s.title || s.partName || 'Đánh giá linh kiện mẫu'} (${s.supplierName || 'NCC'})`,
            target: 'Hoàn tất đánh giá mẫu & chốt BBXN chất lượng với NCC',
            assignee: s.evaluator || 'Nguyễn Xuân Thao',
            modelOrSupplier: [s.modelName, s.supplierName].filter(Boolean).join(' | '),
            deadline: defaultDeadline,
            priority: 'Medium',
            badge: s.overallConclusion || 'Đang đánh giá'
          });
        });
      }
    } catch { }

    // 3. ECO đang triển khai / chưa xử lý
    try {
      const rawEco = localStorage.getItem('dk_ecos');
      const ecoArr = rawEco ? JSON.parse(rawEco) : [];
      if (Array.isArray(ecoArr)) {
        ecoArr.forEach((e: any) => {
          const st = String(e.status || '').toLowerCase();
          if (st.includes('đã áp dụng') && !e.isIneffective) return;
          results.push({
            key: `eco:${e.id}`,
            source: 'eco',
            section: 'eco',
            code: e.id || 'ECO',
            title: `[${e.id}] ${e.component ? `${e.component}: ` : ''}${e.content || 'Triển khai thay đổi kỹ thuật'}`,
            target: 'Hoàn thành áp dụng ECO & xác nhận hiệu lực sau cải tiến',
            assignee: e.proposer || 'Nguyễn Xuân Thao',
            modelOrSupplier: e.model || '',
            deadline: e.applyDate || defaultDeadline,
            priority: e.isIneffective ? 'High' : 'Medium',
            badge: e.isIneffective ? 'Hiệu lực chưa đạt' : (e.status || 'Đang xử lý')
          });
        });
      }
    } catch { }

    // 4. Phản ánh khách hàng / Thị trường chưa đóng
    try {
      const rawDef = localStorage.getItem('dk_defects');
      const defArr = rawDef ? JSON.parse(rawDef) : [];
      if (Array.isArray(defArr)) {
        defArr.slice(0, 60).forEach((d: any) => {
          const st = String(d.status || '').toLowerCase();
          if (st.includes('đã xử lý') || st.includes('đã đóng') || st.includes('hoàn thành')) return;
          results.push({
            key: `defect:${d.id}`,
            source: 'defects',
            section: 'coordination',
            code: d.id || 'PAKH',
            title: `[Phản ánh KH] ${d.model || ''} - ${d.component || d.symptom || 'Xử lý phản ánh thị trường'}`,
            target: 'Xác minh nguyên nhân, phản hồi đại lý & chốt phương án khắc phục',
            assignee: d.assignee || 'Nguyễn Xuân Thao',
            modelOrSupplier: [d.model, d.dealer].filter(Boolean).join(' | '),
            deadline: defaultDeadline,
            priority: d.severity === 'Cao' || d.severity === 'Nghiêm trọng' ? 'High' : 'Medium',
            badge: d.status || 'Đang xử lý'
          });
        });
      }
    } catch { }

    return results;
  }, [showImportSystemModal, planningMode, selectedYear, selectedMonth, selectedWeek]);

  const handleImportSelectedSystemItems = () => {
    if (importSelectedKeys.length === 0) return;
    const picked = systemImportCandidates.filter(c => importSelectedKeys.includes(c.key));
    const existingTitles = new Set(currentMonthTasks.map(t => (t.title || '').trim().toLowerCase()));
    const defaultDeadline = planningMode === 'weekly'
      ? getDateInWeek(selectedYear, selectedMonth, selectedWeek)
      : `${selectedYear}-${selectedMonth.toString().padStart(2, '0')}-28`;

    const toAdd: QualityTask[] = [];
    picked.forEach((item, idx) => {
      if (existingTitles.has(item.title.trim().toLowerCase())) return;
      existingTitles.add(item.title.trim().toLowerCase());
      toAdd.push({
        id: `T-SYS-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        section: item.section,
        title: item.title,
        target: item.target,
        assignee: item.assignee,
        deadline: item.deadline || defaultDeadline,
        status: 'Pending',
        priority: item.priority,
        modelOrSupplier: item.modelOrSupplier || undefined,
        month: selectedMonth,
        year: selectedYear,
        week: planningMode === 'weekly' ? selectedWeek : getWeekFromDateString(item.deadline || defaultDeadline),
        updatedAt: new Date().toISOString()
      });
    });

    if (toAdd.length > 0) {
      commitTasksUpdate(prev => [...toAdd, ...prev]);
      showNotice(`Đã kéo ${toAdd.length} đầu việc từ hệ thống vào kế hoạch kỳ này.`);
    } else {
      showNotice('Các đầu việc đã chọn đều đã có trong kế hoạch kỳ này.');
    }
    setImportSelectedKeys([]);
    setShowImportSystemModal(false);
  };

  const getZoomedDetails = () => {
    switch (zoomedColumn) {
      case 'backlog':
        return {
          title: "1. Công việc tồn đọng (Backlogs)",
          tasks: filteredBacklogTasks,
          icon: <Clock className="w-5 h-5 text-blue-600" />
        };
      case 'capa':
        return {
          title: "2. Biên bản CAPA đang mở",
          tasks: filteredOpenCapaTasks,
          icon: <AlertTriangle className="w-5 h-5 text-rose-600" />
        };
      case 'ptsp':
        return {
          title: "3. Phát triển sản phẩm (PTSP)",
          tasks: filteredPtspTasks,
          icon: <Cpu className="w-5 h-5 text-blue-600" />
        };
      case 'coordination':
        return {
          title: "4. Tác vụ phối hợp liên ban",
          tasks: filteredCoordinationTasks,
          icon: <ArrowRightLeft className="w-5 h-5 text-emerald-600" />
        };
      case 'eco':
        return {
          title: "5. Công việc Cải tiến (ECO)",
          tasks: filteredEcoTasks,
          icon: <Wrench className="w-5 h-5 text-amber-600" />
        };
      default:
        return null;
    }
  };


  return (
    <div className="space-y-8 pb-12" id="qms_quality_planning_workbench">

      {/* 1. TIÊU ĐỀ LỚN & VÙNG QUẢN LÝ TRẠNG THÁI CHUNG */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border-2 border-slate-300 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-extrabold uppercase tracking-wider">
              DKBike • Xe cho cả gia đình
            </span>
            <span className="text-[11px] font-bold text-slate-600 bg-slate-100 border border-slate-300 px-2.5 py-0.5 rounded-md">
              Công ty TNHH Xe điện DK Việt Nhật
            </span>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-blue-600 shrink-0" />
            Lập Kế Hoạch Chất Lượng Tổng Thể (Quality Planning)
          </h1>
          <p className="text-xs text-slate-500 max-w-3xl">
            Tự động hóa luồng dữ liệu từ <strong className="text-blue-600 font-semibold">Kế hoạch Sản xuất &amp; Nhập hàng</strong> sang các tác vụ kiểm tra chất lượng thực nghiệm <span className="font-semibold font-mono bg-slate-50 border border-slate-300 px-1.5 py-0.5 rounded text-blue-700">IQC - SQC - PQC - OQC</span>.
          </p>
        </div>
      </div>

      {/* THANH ĐIỀU CHỈNH CHẾ ĐỘ HOẠT ĐỘNG */}
      <div className="bg-slate-100 border-2 border-slate-300 p-2.5 rounded-2xl flex flex-col md:flex-row gap-3 justify-between items-center shadow-xs">

        {/* Toggle Weekly vs Monthly */}
        <div className="flex bg-white border border-slate-300 p-1 rounded-xl w-full md:w-auto gap-1">
          <button
            onClick={() => setPlanningMode('weekly')}
            className={`flex-1 md:flex-initial flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-xs font-extrabold tracking-tight transition-all uppercase cursor-pointer ${planningMode === 'weekly'
                ? 'bg-blue-600 text-white shadow-sm border border-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
          >
            <Calendar className="w-4 h-4" /> Kế hoạch Tuần (Weekly)
          </button>
          <button
            onClick={() => setPlanningMode('monthly')}
            className={`flex-1 md:flex-initial flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-xs font-extrabold tracking-tight transition-all uppercase cursor-pointer ${planningMode === 'monthly'
                ? 'bg-blue-600 text-white shadow-sm border border-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
          >
            <CalendarRange className="w-4 h-4" /> Kế hoạch Tháng (Monthly)
          </button>
        </div>

        {/* Tham số cài đặt phụ */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full md:w-auto justify-start md:justify-end">

          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">Mục tiêu FPY (OQC):</span>
            <input
              type="number"
              step="0.1"
              min="90"
              max="100"
              value={fpyTarget}
              onChange={(e) => setFpyTarget(parseFloat(e.target.value) || 98.5)}
              className="w-20 sm:w-16 px-1.5 py-1 text-center font-bold bg-white border rounded-lg border-slate-300 font-mono text-blue-700 text-base sm:text-xs"
            />
            <span className="font-bold text-slate-500">%</span>
          </div>

          <div className="h-5 w-px bg-slate-300 hidden sm:block"></div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="px-2.5 py-1.5 text-base sm:text-xs font-bold bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>Tháng {m}{m === 6 ? ' (Kỳ này)' : ''}</option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-2.5 py-1.5 text-base sm:text-xs font-bold bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map((y) => (
                  <option key={y} value={y}>Năm {y}{y === 2026 ? ' (Mặc định)' : ''}</option>
                ))}
              </select>
            </div>

            {planningMode === 'weekly' && (
              <select
                value={selectedWeek}
                onChange={(e) => setSelectedWeek(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 text-base sm:text-xs font-bold bg-white border border-slate-300 rounded-lg text-slate-700 font-mono"
              >
                {weeksInSelectedMonth.map((w) => (
                  <option key={w.weekNum} value={w.wKey}>
                    Tuần {w.weekNum} ({w.tKey}) [{w.rangeLabel}]
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            onClick={handleExportPlanningExcel}
            title={`Xuất excel kế hoạch chất lượng ${planningMode === 'weekly' ? 'Tuần' : 'Tháng'} tổng thể`}
            className="min-h-[40px] sm:min-h-0 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition shadow-sm cursor-pointer flex items-center gap-1.5 text-xs font-bold uppercase shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-white" /> Xuất KH {planningMode === 'weekly' ? 'Tuần' : 'Tháng'}
          </button>

          <button
            onClick={handleResetData}
            title="Nhập lại mẫu DKBike mặc định"
            className="min-h-[40px] sm:min-h-0 px-3 py-2 border border-slate-300 text-slate-600 bg-white hover:bg-slate-50 rounded-lg transition shadow-xs cursor-pointer flex items-center gap-1 text-xs font-bold uppercase shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-blue-600" /> Xóa trắng kỳ này
          </button>
        </div>
      </div>

      {/* Mobile Quick Section Jump Bar */}
      <div className="md:hidden sticky top-[56px] z-20 -mx-1 px-1 py-1.5 bg-slate-50/95 backdrop-blur-xs border-y border-slate-200 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'thanh_phan_1_input_grids', label: '1. Nhập KH' },
          { id: 'thanh_phan_2_auto_generation', label: '2. Tự động QMS' },
          { id: 'thanh_phan_3_task_management', label: '3. Tác vụ' }
        ].map(sec => (
          <button
            key={sec.id}
            type="button"
            onClick={() => document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="min-h-[36px] px-3 py-1.5 rounded-full bg-white border border-slate-300 text-xs font-extrabold text-slate-700 active:bg-blue-50 active:border-blue-400 active:text-blue-700 whitespace-nowrap shrink-0 shadow-2xs"
          >
            {sec.label}
          </button>
        ))}
      </div>

      {/* ========================================================== */}
      {/* THÀNH PHẦN 1: FORM NHẬP LIỆU (EDITABLE SPEADSHEET INPUT GRIDS) */}
      {/* ========================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="thanh_phan_1_input_grids">

        {/* GRIDS A: KẾ HOẠCH SẢN XUẤT - LẮP RÁP (ASSEMBLE PRODUCTION PLAN) */}
        <div className="bg-white rounded-2xl border-2 border-slate-300 overflow-hidden shadow-sm flex flex-col">
          <div className="bg-slate-100 border-b-2 border-slate-300 text-slate-900 p-4 flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-blue-50 rounded-lg shrink-0 border border-blue-200">
                <Cpu className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">Kế Hoạch Lắp Ráp Xe Thành Phẩm</h2>
                <p className="text-[11px] text-slate-500">Timeline: {planningMode === 'weekly' ? `Từng ngày trong tuần (${getWeekDates(selectedYear, selectedMonth, selectedWeek)})` : `Từng tuần trong tháng (T1 - T${weeksInSelectedMonth.length})`}</p>
              </div>
            </div>
            <div className="text-xs font-mono font-bold bg-blue-50 px-2.5 py-1 text-blue-700 border border-blue-200 rounded-md">
              Mã Biểu: MP-PROD-01
            </div>
          </div>

          {/* QUẢN TRỊ INLINE THÊM MODEL HOẶC THÊM CỘT TRỰC TUYẾN */}
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2.5 items-center text-xs justify-between">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <SearchableSelect
                value={newModelInput}
                onChange={setNewModelInput}
                options={masterModelNames}
                placeholder="-- Chọn Dòng Xe (Master) --"
                focusColor="indigo"
                containerClassName="flex-1 sm:w-[240px]"
              />
              <button
                onClick={handleAddModel}
                className="min-h-[40px] sm:min-h-0 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-black flex items-center gap-1 transition-all cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm xe
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                placeholder="Mốc TG mới..."
                value={newTimelineInput}
                onChange={(e) => setNewTimelineInput(e.target.value)}
                className="flex-1 sm:flex-initial px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:outline-hidden font-bold sm:max-w-[120px] text-base sm:text-xs"
              />
              <button
                onClick={handleAddColumn}
                className="min-h-[40px] sm:min-h-0 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-black flex items-center gap-1 transition-all cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm cột
              </button>
            </div>
          </div>

          <div className="p-3 sm:p-4">
            {Object.keys(planningMode === 'weekly' ? weeklyAssembly : monthlyAssembly).length === 0 ? (
              <div className="py-8 text-center text-slate-400 font-medium space-y-2">
                <p>Kế hoạch lắp ráp hiện chưa có dữ liệu dòng xe nào.</p>
                <p className="text-xs text-slate-400"><em>Sử dụng bảng phía trên hoặc nhấn "Reset Mẫu" để nạp dữ liệu chuẩn DKBike.</em></p>
              </div>
            ) : (
              <>
                {/* Mobile Stacked Edit Cards */}
                <div className="md:hidden space-y-2.5">
                  {Object.keys(planningMode === 'weekly' ? weeklyAssembly : monthlyAssembly).map(model => {
                    const dataRow = planningMode === 'weekly' ? weeklyAssembly[model] : monthlyAssembly[model];
                    return (
                      <div key={`m-asm-${model}`} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-slate-900 truncate">{model}</div>
                            <div className="text-xs font-mono font-black text-indigo-600">
                              Tổng: {modelProductionTotals[model] || 0} xe
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRenameModel(model)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600"
                              title="Sửa tên mẫu xe"
                            >
                              <Settings className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteModel(model)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600"
                              title="Xoá dòng xe"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {timelineKeys.map((time, idx) => {
                            const exactDate = planningMode === 'weekly' ? getExactDateForWeekDay(selectedYear, selectedMonth, selectedWeek, idx, time) : '';
                            const displayLabel = exactDate ? time.replace(new RegExp(`\\s*\\(${exactDate.replace('/', '\\/')}\\)$`), '') : time;
                            const val = dataRow?.[time] || 0;
                            const hasData = val > 0;
                            return (
                              <label key={`m-asm-${model}-${time}`} className="block space-y-1">
                                <span className="flex items-center justify-between gap-1 text-xs font-bold text-slate-600">
                                  <span className="truncate">{displayLabel}</span>
                                  {exactDate && <span className="text-[11px] font-mono text-indigo-600 shrink-0">{exactDate}</span>}
                                </span>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min="0"
                                  value={val}
                                  onChange={(e) => handleAssemblyChange(model, time, e.target.value)}
                                  className={`w-full py-1.5 px-2 text-center rounded-lg focus:outline-hidden transition font-black font-mono border text-base ${hasData
                                      ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs'
                                      : 'bg-white border-slate-300 text-slate-700'
                                    }`}
                                />
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-2.5 flex items-center justify-between text-sm font-black">
                    <span className="text-slate-700 uppercase text-xs">TỔNG XE LẮP KỲ NÀY</span>
                    <span className="font-mono text-indigo-700">{grandTotalProduction} xe</span>
                  </div>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[500px]">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="py-2.5 text-xs font-black text-slate-500 uppercase tracking-wider min-w-[130px]">Model Xe</th>
                        {timelineKeys.map((time, idx) => {
                          const exactDate = planningMode === 'weekly' ? getExactDateForWeekDay(selectedYear, selectedMonth, selectedWeek, idx, time) : '';
                          const displayLabel = exactDate ? time.replace(new RegExp(`\\s*\\(${exactDate.replace('/', '\\/')}\\)$`), '') : time;
                          return (
                            <th key={time} className="py-2 px-1 text-xs font-black text-slate-600 uppercase tracking-wider text-center bg-slate-50/50">
                              <div className="flex flex-col items-center justify-center gap-0.5 p-1 bg-slate-100/60 rounded">
                                <span className="text-[11px] font-black text-slate-800">{displayLabel}</span>
                                {exactDate && (
                                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-1.5 py-0.2 rounded-md tracking-tight">
                                    {exactDate}
                                  </span>
                                )}
                                <div className="flex items-center gap-1 mt-0.5">
                                  <button
                                    onClick={() => handleRenameColumn(time)}
                                    className="text-indigo-600 hover:text-indigo-800 p-0.5 hover:bg-indigo-50 rounded transition"
                                    title="Sửa cột mốc thời gian"
                                  >
                                    <Settings className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteColumn(time)}
                                    className="text-rose-600 hover:text-rose-800 p-0.5 hover:bg-rose-50 rounded transition"
                                    title="Xoá cột mốc thời gian"
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              </div>
                            </th>
                          );
                        })}
                        <th className="py-2.5 text-xs font-black text-slate-500 uppercase tracking-wider text-right">Tổng cộng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                      {Object.keys(planningMode === 'weekly' ? weeklyAssembly : monthlyAssembly).map(model => {
                        const dataRow = planningMode === 'weekly' ? weeklyAssembly[model] : monthlyAssembly[model];
                        return (
                          <tr key={model} className="hover:bg-indigo-50/10 transition-all">
                            <td className="py-2 text-[11px] font-black text-slate-800 pr-1">
                              <div className="flex items-center justify-between gap-1 group">
                                <span className="truncate max-w-[110px]" title={model}>{model}</span>
                                <div className="flex items-center gap-0.5 opacity-40 group-hover:opacity-100 transition duration-150">
                                  <button
                                    onClick={() => handleRenameModel(model)}
                                    className="text-slate-500 hover:text-indigo-600 p-0.5 rounded"
                                    title="Sửa tên mẫu xe"
                                  >
                                    <Settings className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteModel(model)}
                                    className="text-slate-400 hover:text-rose-600 p-0.5 rounded"
                                    title="Xoá dòng xe"
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              </div>
                            </td>
                            {timelineKeys.map(time => {
                              const val = dataRow?.[time] || 0;
                              const hasData = val > 0;
                              return (
                                <td key={time} className="py-0.5 px-0.5 bg-slate-50/20">
                                  <input
                                    type="number"
                                    min="0"
                                    value={val}
                                    onChange={(e) => handleAssemblyChange(model, time, e.target.value)}
                                    className={`w-full py-1 text-center rounded focus:outline-hidden transition font-black font-mono border text-[11px] ${hasData
                                        ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs focus:bg-emerald-600'
                                        : 'bg-white border-slate-200 text-slate-500 focus:border-indigo-500 hover:bg-slate-50'
                                      }`}
                                  />
                                </td>
                              );
                            })}
                            <td className="py-2 text-right font-black font-mono text-indigo-600 text-[11px] bg-indigo-50/10 uppercase">
                              {modelProductionTotals[model] || 0} xe
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-50/85 border-t border-slate-200 font-extrabold text-slate-800 text-[11px]">
                        <td className="py-2.5 uppercase font-black text-slate-600 text-[11px]">TỔNG XE LẮP</td>
                        {timelineKeys.map(time => {
                          let dayTotal = 0;
                          const dataset = planningMode === 'weekly' ? weeklyAssembly : monthlyAssembly;
                          Object.keys(dataset).forEach(model => {
                            dayTotal += (dataset[model]?.[time] || 0);
                          });
                          return (
                            <td key={time} className="py-2.5 text-center font-black font-mono text-slate-800">
                              {dayTotal}
                            </td>
                          );
                        })}
                        <td className="py-2.5 text-right font-black font-mono text-indigo-700 pl-1 uppercase">
                          {grandTotalProduction} xe
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>

        {/* GRIDS B: KẾ HOẠCH CUNG ỨNG - NHẬP HÀNG (IMPORT SUPPLIES PLAN) */}
        <div className="bg-white rounded-2xl border-2 border-slate-300 overflow-hidden shadow-sm flex flex-col">
          <div className="bg-slate-100 border-b-2 border-slate-300 text-slate-900 p-4 flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-emerald-50 rounded-lg shrink-0 border border-emerald-200">
                <Truck className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">Kế Hoạch Nhập Hàng - Vật Tư NCC</h2>
                <p className="text-[11px] text-slate-500">Định dạng ô: [Tên vật tư] / [Số lượng] (e.g. Khung sườn / 100)</p>
              </div>
            </div>
            <div className="text-xs font-mono font-bold bg-emerald-50 px-2.5 py-1 text-emerald-700 border border-emerald-200 rounded-md">
              Mã Biểu: MP-SUPP-02
            </div>
          </div>

          {/* QUẢN TRỊ INLINE THÊM NHÀ CUNG CẤP TRỰC TUYẾN */}
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2 items-center text-xs justify-between">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <SearchableSelect
                value={newSupplierInput}
                onChange={setNewSupplierInput}
                options={masterSupplierNames}
                placeholder="-- Chọn Nhà Cung Cấp (Master) --"
                focusColor="emerald"
                containerClassName="flex-1 sm:w-[260px]"
              />
              <button
                onClick={handleAddSupplier}
                className="min-h-[40px] sm:min-h-0 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-black flex items-center gap-1 transition-all cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm NCC
              </button>
            </div>

            <span className="text-xs sm:text-[10px] text-slate-500 sm:text-slate-400 font-medium">Sử dụng nút sửa ở cột tiêu đề để chỉnh ngày nhập</span>
          </div>

          <div className="p-3 sm:p-4">
            {Object.keys(planningMode === 'weekly' ? weeklySupply : monthlySupply).length === 0 ? (
              <div className="py-8 text-center text-slate-400 font-medium space-y-2">
                <p>Kế hoạch nhập hàng hiện chưa có nhà cung cấp nào.</p>
                <p className="text-xs text-slate-400"><em>Hãy nhập NCC mới hoặc nhấn "Reset Mẫu" để lập tức nạp cấu hình tiêu chuẩn.</em></p>
              </div>
            ) : (
              <>
                {/* Mobile Stacked Supply Edit Cards */}
                <div className="md:hidden space-y-2.5">
                  {Object.keys(planningMode === 'weekly' ? weeklySupply : monthlySupply).map(supplier => {
                    const dataRow = planningMode === 'weekly' ? weeklySupply[supplier] : monthlySupply[supplier];
                    return (
                      <div key={`m-sup-${supplier}`} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2.5">
                        <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-2">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-slate-900 break-words">{supplier}</div>
                            <div className="text-xs text-slate-500">
                              {DEFAULT_SUPPLIERS.find(s => s.name === supplier)?.material || 'Linh phụ kiện'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRenameSupplier(supplier)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600"
                              title="Sửa tên nhà cung cấp"
                            >
                              <Settings className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSupplier(supplier)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600"
                              title="Xoá nhà cung cấp"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="space-y-2">
                          {timelineKeys.map((time, idx) => {
                            const exactDate = planningMode === 'weekly' ? getExactDateForWeekDay(selectedYear, selectedMonth, selectedWeek, idx, time) : '';
                            const displayLabel = exactDate ? time.replace(new RegExp(`\\s*\\(${exactDate.replace('/', '\\/')}\\)$`), '') : time;
                            const cellText = dataRow?.[time] || '';
                            const hasData = cellText.trim() !== '';
                            return (
                              <label key={`m-sup-${supplier}-${time}`} className="flex items-center gap-2">
                                <span className="w-24 shrink-0 text-xs font-bold text-slate-600 leading-tight">
                                  {displayLabel}
                                  {exactDate && <span className="block text-[11px] font-mono text-emerald-700">{exactDate}</span>}
                                </span>
                                <input
                                  type="text"
                                  placeholder="Trống"
                                  value={cellText}
                                  onChange={(e) => handleSupplyChange(supplier, time, e.target.value)}
                                  className={`flex-1 py-1.5 px-2.5 rounded-lg focus:outline-hidden transition font-bold border text-base ${hasData
                                      ? 'bg-amber-400 text-amber-950 border-amber-500 shadow-xs'
                                      : 'bg-white border-slate-300 text-slate-700'
                                    }`}
                                />
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[550px]">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="py-2.5 text-xs font-black text-slate-500 uppercase tracking-wider min-w-[130px]">Nhà Cung Cấp</th>
                        {timelineKeys.map((time, idx) => {
                          const exactDate = planningMode === 'weekly' ? getExactDateForWeekDay(selectedYear, selectedMonth, selectedWeek, idx, time) : '';
                          const displayLabel = exactDate ? time.replace(new RegExp(`\\s*\\(${exactDate.replace('/', '\\/')}\\)$`), '') : time;
                          return (
                            <th key={time} className="py-2 px-1 text-xs font-black text-slate-600 uppercase tracking-wider text-center bg-slate-50/50">
                              <div className="flex flex-col items-center justify-center gap-0.5 p-1 bg-slate-100/60 rounded">
                                <span className="text-[11px] font-black text-slate-800">{displayLabel}</span>
                                {exactDate && (
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.2 rounded-md tracking-tight">
                                    {exactDate}
                                  </span>
                                )}
                                <div className="flex items-center gap-1 mt-0.5">
                                  <button
                                    onClick={() => handleRenameColumn(time)}
                                    className="text-emerald-700 hover:text-emerald-900 p-0.5 hover:bg-emerald-50 rounded transition"
                                    title="Sửa cột mốc thời gian"
                                  >
                                    <Settings className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteColumn(time)}
                                    className="text-rose-600 hover:text-rose-800 p-0.5 hover:bg-rose-50 rounded transition"
                                    title="Xoá cột mốc thời gian"
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                      {Object.keys(planningMode === 'weekly' ? weeklySupply : monthlySupply).map(supplier => {
                        const dataRow = planningMode === 'weekly' ? weeklySupply[supplier] : monthlySupply[supplier];
                        return (
                          <tr key={supplier} className="hover:bg-emerald-50/10 transition-all">
                            <td className="py-2 text-[11px] font-black text-slate-800 pr-1 max-w-[140px] leading-tight">
                              <div className="flex items-center justify-between group gap-1">
                                <div className="truncate">
                                  <span className="block truncate" title={supplier}>{supplier}</span>
                                  <span className="text-[10px] text-slate-400 font-normal block truncate">
                                    {DEFAULT_SUPPLIERS.find(s => s.name === supplier)?.material || 'Linh phụ kiện'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-0.5 opacity-40 group-hover:opacity-100 transition duration-150 shrink-0">
                                  <button
                                    onClick={() => handleRenameSupplier(supplier)}
                                    className="text-slate-500 hover:text-emerald-600 p-0.5 rounded"
                                    title="Sửa tên nhà cung cấp"
                                  >
                                    <Settings className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteSupplier(supplier)}
                                    className="text-slate-400 hover:text-rose-600 p-0.5 rounded"
                                    title="Xoá nhà cung cấp"
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              </div>
                            </td>
                            {timelineKeys.map(time => {
                              const cellText = dataRow?.[time] || '';
                              const hasData = cellText.trim() !== '';
                              return (
                                <td key={time} className="py-0.5 px-0.5 bg-slate-50/20">
                                  <input
                                    type="text"
                                    placeholder="Trống"
                                    value={cellText}
                                    onChange={(e) => handleSupplyChange(supplier, time, e.target.value)}
                                    className={`w-full py-1 px-1.5 text-center rounded focus:outline-hidden transition font-black border text-[10.5px] font-sans ${hasData
                                        ? 'bg-amber-400 text-amber-950 border-amber-500 shadow-xs focus:bg-amber-300'
                                        : 'bg-white border-slate-200 text-slate-500 focus:border-emerald-500 hover:bg-slate-50'
                                      }`}
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>

      </div>


      {/* ========================================================== */}
      {/* THÀNH PHẦN 2: LOGIC TỰ ĐỘNG SINH KẾ HOẠCH (AUTO GENERATION) */}
      {/* ========================================================== */}
      <div className="bg-slate-50/60 p-6 rounded-2xl border border-slate-200 space-y-6" id="thanh_phan_2_auto_generation">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center border-b border-slate-200 pb-4 gap-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-gradient-to-tr from-indigo-500 to-indigo-600 rounded-xl text-white shadow-sm shadow-indigo-100">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-black text-slate-800 tracking-tight">Kế Hoạch Chất Lượng Tự Động Sinh (Auto-Generated QMS)</h2>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded font-black text-[10px] animate-pulse">
                  SL CHÉO DỮ LIỆU LIVE ⚡
                </span>
              </div>
              <p className="text-xs text-slate-500">Cơ chế QSM tự động liên kết: Trích xuất lỗi KCS thực tế tại phân hệ <strong className="text-rose-600 font-semibold">OQC</strong> để tự động lập chốt chặn phòng ngừa <strong className="text-rose-600 font-semibold">PQC trong chuyền</strong>, đồng thời lên lực <strong className="text-indigo-600 font-semibold">IQC / SQC</strong> theo mốc nhập linh kiện.</p>
            </div>
          </div>
        </div>

        {/* 2.1 PQC PLAN TABLE CARD */}
        <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm overflow-hidden">
          <div className="bg-slate-100 border-b-2 border-slate-300 text-slate-900 p-3.5 flex flex-wrap justify-between items-center gap-2 px-4 sm:px-5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0"></span>
              <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-slate-900">
                1. Kế hoạch kiểm soát trong dây chuyền (PQC Quality Audit Plan)
              </h3>
            </div>
            <span className="text-xs sm:text-[11px] font-bold bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200 text-blue-700 font-sans">
              Kiểm soát kho & bục lắp ráp chuyên biệt
            </span>
          </div>

          <div className="p-3 sm:p-4">
            {/* Thanh thông báo chính sách đồng bộ tự động cao cấp */}
            <div className="mb-4 p-3 bg-indigo-50/70 border border-indigo-200 text-indigo-950 rounded-xl text-xs font-bold flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2 tracking-tight">
                <span className="p-1 px-2.5 bg-indigo-600 text-white font-extrabold uppercase text-[10px] rounded-md tracking-wider shrink-0">Đồng bộ tự động</span>
                <span>Các hạng mục PQC bạn thêm mới hoặc sửa đổi được lưu trữ thông suốt theo model sản phẩm, tự động áp dụng & gợi ý khi lập lịch tuần tới hoặc tháng tới.</span>
              </div>
              <span className="text-xs sm:text-[10px] bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md font-extrabold shrink-0 self-start md:self-auto">Tổng dòng xe: {generatedPqcPlan.length} model</span>
            </div>

            {/* Mobile Stacked PQC Cards */}
            <div className="md:hidden space-y-3">
              {generatedPqcPlan.map((plan) => (
                <div key={`m-pqc-${plan.model}`} className="rounded-xl border border-slate-200 border-l-4 border-l-indigo-500 bg-white p-3 space-y-2.5 shadow-2xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-indigo-950 text-sm">{plan.model}</div>
                      <div className="text-xs text-slate-500 font-semibold mt-0.5">Phụ trách: <strong className="text-slate-700">{plan.assignee}</strong></div>
                    </div>
                    <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-mono font-bold border border-slate-200 shrink-0">
                      {plan.prodQty} xe
                    </span>
                  </div>
                  {plan.defectAlert && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-900 rounded-lg space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-black text-rose-700 uppercase">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                        Phòng ngừa lỗi lịch sử:
                      </div>
                      <p className="text-xs text-slate-700 font-semibold leading-snug">{plan.defectAlert}</p>
                    </div>
                  )}
                  <div className="space-y-2">
                    {plan.controlItems.map((item, idx) => (
                      <div key={`m-pqc-item-${idx}`} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.type === 'incoming' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-xs font-black uppercase">
                              <Cpu className="w-3 h-3 shrink-0" /> KT LK vào chuyền
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-xs font-black uppercase">
                              <Wrench className="w-3 h-3 shrink-0" /> KT công đoạn
                            </span>
                          )}
                          <span className="font-black text-slate-800 text-xs">{item.name}</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{item.explanation}</p>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="inline-flex items-center text-xs font-bold px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
                            ⏱️ {item.frequencyDesc}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditPqcItem(plan.model, idx, item)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-indigo-600 bg-white border border-indigo-200 rounded-lg"
                              title="Sửa nội dung"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePqcItem(plan.model, idx)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-rose-600 bg-white border border-rose-200 rounded-lg"
                              title="Xóa hạng mục"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenAddPqcItem(plan.model)}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg font-bold text-xs transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4 shrink-0" /> Thêm hạng mục PQC cho {plan.model}
                  </button>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-rose-100 bg-rose-50/20 text-xs">
                    <th className="py-2 px-3 font-bold text-slate-500 w-[180px]">Model Sản Phẩm</th>
                    <th className="py-2 px-3 font-bold text-center text-slate-500 w-[110px]">Mẻ ráp</th>
                    <th className="py-2 px-3 font-bold text-slate-500">Hạng mục & tiêu chí PQC thiết lập riêng</th>
                    <th className="py-2 px-3 font-bold text-slate-500 w-[150px]">Người phụ trách</th>
                    <th className="py-2 px-3 font-bold text-slate-500 w-[180px]">Phòng ngừa lỗi lịch sử</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-slate-100 font-semibold text-slate-700">
                  {generatedPqcPlan.map((plan) => (
                    <tr key={plan.model} className="hover:bg-slate-50 transition border-l-4 border-l-indigo-500">
                      <td className="py-4 px-3 font-extrabold text-slate-800 align-top">
                        <div className="font-extrabold text-indigo-950 text-sm">{plan.model}</div>
                        <div className="text-[10px] text-indigo-500 uppercase font-bold mt-1 tracking-wider">Line PQC Active</div>
                        <button
                          onClick={() => handleOpenAddPqcItem(plan.model)}
                          className="mt-3.5 inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 hover:text-indigo-950 border border-indigo-200 hover:border-indigo-300 rounded font-bold text-[10px] shadow-2xs transition-all cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" /> Thêm hạng mục
                        </button>
                      </td>
                      <td className="py-4 px-3 text-center font-mono font-bold text-slate-600 align-top">
                        <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-bold border border-slate-200">
                          {plan.prodQty} xe
                        </span>
                      </td>
                      <td className="py-4 px-3">
                        <div className="space-y-2.5">
                          {plan.controlItems.map((item, idx) => (
                            <div key={idx} className="p-2.5 bg-slate-50/70 border border-slate-200/60 rounded-lg flex flex-col md:flex-row md:items-start justify-between gap-2.5 hover:border-indigo-200 hover:bg-indigo-50/10 transition-all group">
                              <div className="space-y-1 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {item.type === 'incoming' ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9.5px] font-black uppercase font-sans">
                                      <Cpu className="w-3 h-3 shrink-0" /> KT LK vào chuyền
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[9.5px] font-black uppercase font-sans">
                                      <Wrench className="w-3 h-3 shrink-0" /> KT công đoạn
                                    </span>
                                  )}
                                  <span className="font-black text-slate-800 text-xs">{item.name}</span>
                                </div>
                                <p className="text-[11.5px] text-slate-500 font-normal leading-relaxed">{item.explanation}</p>
                              </div>
                              <div className="shrink-0 flex items-center md:flex-col md:items-end justify-between md:justify-start gap-1.5">
                                <span className="inline-flex items-center justify-center text-[10px] font-black uppercase px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-900 whitespace-nowrap font-sans shrink-0">
                                  ⏱️ {item.frequencyDesc}
                                </span>
                                <div className="flex gap-1 mt-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
                                  <button
                                    onClick={() => handleOpenEditPqcItem(plan.model, idx, item)}
                                    className="p-1 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded border border-transparent hover:border-indigo-200 transition cursor-pointer"
                                    title="Sửa nội dung"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeletePqcItem(plan.model, idx)}
                                    className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded border border-transparent hover:border-rose-200 transition cursor-pointer"
                                    title="Xóa hạng mục"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-4 px-3 align-top">
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="w-5 h-5 rounded-full bg-indigo-100 flex items-center justify-center text-[10px] font-black text-indigo-700 uppercase">
                            HV
                          </div>
                          <span className="text-slate-700 font-extrabold">{plan.assignee}</span>
                        </div>
                      </td>
                      <td className="py-4 px-3 align-top">
                        {plan.defectAlert ? (
                          <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-900 rounded-lg space-y-1">
                            <div className="flex items-center gap-1.5 text-[10px] font-black text-rose-700 uppercase">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0 animate-pulse text-rose-600" />
                              Đã gán tần suất cao:
                            </div>
                            <p className="text-[11px] text-slate-700 font-semibold leading-snug">{plan.defectAlert}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400 font-normal block mt-1 leading-snug">Đạt chuẩn SOP, không có lỗi cũ.</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 2.2 OQC PLAN TABLE CARD */}
        <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm overflow-hidden">
          <div className="bg-slate-100 border-b-2 border-slate-300 text-slate-900 p-3.5 flex flex-wrap justify-between items-center gap-2 px-4 sm:px-5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0"></span>
              <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-slate-900">
                2. Kế hoạch nghiệm thu sát hạch xe xuất xưởng (OQC Finished Vehicle Inspection Plan)
              </h3>
            </div>
            <span className="text-xs sm:text-[11px] font-bold bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 text-emerald-700">
              Kiểm định cam kết 100% dòng xe xuất xưởng
            </span>
          </div>

          <div className="p-3 sm:p-4">
            {/* Mobile Stacked OQC Cards */}
            <div className="md:hidden space-y-2.5">
              {generatedOqcPlan.map((plan) => (
                <div key={`m-oqc-${plan.model}`} className="rounded-xl border border-slate-200 border-l-4 border-l-emerald-500 bg-white p-3 space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900 text-sm">{plan.model}</span>
                    <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-md font-mono text-xs font-black border border-emerald-200">
                      Nghiệm thu: {plan.oqcTestQty} xe
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600 font-semibold">Phụ trách: <strong className="text-slate-800">{plan.assignee}</strong></span>
                    <label className="flex items-center gap-1.5 font-bold text-slate-700">
                      <span>FPY:</span>
                      <input
                        type="number"
                        step="0.1"
                        min="90"
                        max="100"
                        value={plan.rawFpyTarget}
                        onChange={(e) => updateModelFpyTarget(plan.model, parseFloat(e.target.value) || fpyTarget)}
                        className="w-20 px-2 py-1 text-center font-bold bg-white border border-slate-300 rounded-lg font-mono text-indigo-600 text-base"
                      />
                      <span>%</span>
                    </label>
                  </div>
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2 leading-relaxed">{plan.auditCriteria}</p>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="border-b border-emerald-100 bg-emerald-50/20 text-xs">
                    <th className="py-2 px-3 font-bold text-slate-500">Model Sản Phẩm </th>
                    <th className="py-2 px-3 font-bold text-center text-slate-500">Sản lượng mẻ ráp</th>
                    <th className="py-2 px-3 font-bold text-center text-emerald-700">SL nghiệm thu 100% xưởng</th>
                    <th className="py-2 px-3 font-bold text-center text-slate-500">Mục tiêu FPY đột phá</th>
                    <th className="py-2 px-3 font-bold text-slate-500">Sát hạch viên phụ trách chính</th>
                    <th className="py-2 px-3 font-bold text-slate-500">Hạng mục kiểm nghiệm trọng tâm</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-slate-100 font-semibold text-slate-700">
                  {generatedOqcPlan.map((plan) => (
                    <tr key={plan.model} className="hover:bg-slate-50 transition border-l-4 border-l-emerald-500">
                      <td className="py-3 px-3 font-extrabold text-slate-800">{plan.model}</td>
                      <td className="py-3 px-3 text-center font-mono text-slate-600">{plan.prodQty} xe</td>
                      <td className="py-3 px-3 text-center bg-emerald-50/10">
                        <span className="px-2.5 py-1 bg-emerald-100/80 text-emerald-800 rounded-md font-mono font-black border border-emerald-200/50">
                          {plan.oqcTestQty} xe
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-indigo-700 font-extrabold">
                        <div className="flex items-center justify-center gap-1">
                          <input
                            type="number"
                            step="0.1"
                            min="90"
                            max="100"
                            value={plan.rawFpyTarget}
                            onChange={(e) => updateModelFpyTarget(plan.model, parseFloat(e.target.value) || fpyTarget)}
                            className="w-16 px-1.5 py-1 text-center font-bold bg-white border border-slate-300 rounded font-mono text-indigo-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                          <span className="text-slate-400 text-[10px]">%</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 animate-pulse">
                          <div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center text-[10px] font-black text-emerald-800 uppercase">
                            OQ
                          </div>
                          <span className="text-slate-700 font-bold">{plan.assignee}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-normal leading-tight">
                        <span className="inline-block px-1.5 py-0.5 bg-slate-100 border rounded text-[10px] text-slate-600 font-bold mb-1">Tiêu chuẩn ISO</span>
                        <p className="text-[11px]">{plan.auditCriteria}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 2.3 IQC & SQC PLAN TABLE CARD */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* IQC: KIỂM LINH KIỆN ĐẦU VÀO */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm overflow-hidden xl:col-span-2">
            <div className="bg-slate-100 border-b-2 border-slate-300 text-slate-900 p-3 flex flex-wrap justify-between items-center gap-2 px-4">
              <h4 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-slate-900">
                3A. Kế hoạch kiểm tra LK đầu vào (IQC Inspecting Plan)
              </h4>
              <span className="text-xs sm:text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-md gap-1 flex items-center">
                <Info className="w-3 h-3 text-amber-600 shrink-0" /> Tự lọc từ vật tư ráp NCC
              </span>
            </div>

            <div className="p-3">
              {generatedIqcSupplyPlan.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  Không phát hiện lịch trình bàn giao linh kiện nào trong Biểu mẫu kế hoạch nhập hàng. Vui lòng gõ vật tư đại diện vào ô trống.
                </div>
              ) : (
                <>
                  {/* Mobile Stacked IQC Cards */}
                  <div className="md:hidden space-y-2.5">
                    {generatedIqcSupplyPlan.map((iqc) => {
                      const compositeKey = `${iqc.supplier}||${iqc.material}`;
                      const noteVal = customIqcNotes[compositeKey] || '';
                      const isEditing = editingIqcRowId === iqc.id;
                      return (
                        <div key={`m-iqc-${iqc.id}`} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 shadow-2xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-mono font-bold text-slate-500">{iqc.timeline}</div>
                              <div className="text-sm font-extrabold text-slate-900 break-words">{iqc.supplier}</div>
                            </div>
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-xs font-black border border-amber-300/40 uppercase shrink-0">
                              Chờ kiểm mẫu
                            </span>
                          </div>
                          <div className="text-xs text-slate-700">
                            <span className="font-extrabold text-indigo-700">{iqc.material}</span> — SL:{' '}
                            <strong className="font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">{iqc.qty}</strong>
                            <span className="block text-slate-500 mt-0.5">Phụ trách: <strong className="text-slate-700">{iqc.assignee}</strong></span>
                          </div>
                          {isEditing ? (
                            <div className="space-y-2 pt-1">
                              <textarea
                                className="w-full text-base p-2 border border-indigo-300 rounded-lg font-normal bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500 min-h-[68px] text-slate-800"
                                value={iqcRowNoteText}
                                onChange={(e) => setIqcRowNoteText(e.target.value)}
                                placeholder="Gõ ghi chú đo kiểm mẫu cho linh kiện..."
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => setShowNoteTemplateDropdown(!showNoteTemplateDropdown)}
                                  className="min-h-[38px] px-2.5 py-1.5 text-xs text-indigo-700 font-bold bg-indigo-50 border border-indigo-200 rounded-lg"
                                >
                                  📋 Chọn mẫu ({savedIqcNoteTemplates.length})
                                </button>
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingIqcRowId(null);
                                      setShowNoteTemplateDropdown(false);
                                    }}
                                    className="min-h-[38px] px-3 py-1.5 text-xs font-bold bg-slate-100 text-slate-700 rounded-lg"
                                  >
                                    Hủy
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateIqcNote(iqc.supplier, iqc.material, iqcRowNoteText);
                                      setShowNoteTemplateDropdown(false);
                                    }}
                                    className="min-h-[38px] px-3 py-1.5 text-xs font-black bg-indigo-600 text-white rounded-lg"
                                  >
                                    ✓ Lưu
                                  </button>
                                </div>
                              </div>
                              {showNoteTemplateDropdown && (
                                <div className="w-full max-h-[200px] overflow-y-auto bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                                  {savedIqcNoteTemplates.length === 0 ? (
                                    <div className="p-3 text-slate-400 italic">Chưa lưu mẫu nào.</div>
                                  ) : (
                                    savedIqcNoteTemplates.map((tmpl, tIdx) => (
                                      <div key={tIdx} className="flex items-center justify-between gap-2 p-2">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setIqcRowNoteText(tmpl);
                                            setShowNoteTemplateDropdown(false);
                                          }}
                                          className="text-left flex-1 text-slate-700 font-medium"
                                        >
                                          {tmpl}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const next = savedIqcNoteTemplates.filter((_, idx) => idx !== tIdx);
                                            setSavedIqcNoteTemplates(next);
                                            saveAndSync('dk_iqc_saved_notes', next);
                                          }}
                                          className="min-h-[32px] min-w-[32px] flex items-center justify-center text-rose-600 bg-rose-50 rounded-lg shrink-0"
                                          title="Xóa mẫu này"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIqcRowId(iqc.id);
                                setIqcRowNoteText(noteVal);
                                setShowNoteTemplateDropdown(false);
                              }}
                              className="w-full text-left flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200 min-h-[40px]"
                            >
                              <span className={`text-xs flex-1 ${noteVal ? 'text-slate-700 italic' : 'text-slate-400 italic'}`}>
                                {noteVal || '✍ Thêm ghi chú đo kiểm mẫu...'}
                              </span>
                              <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded shrink-0">
                                SỬA
                              </span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px]">
                          <th className="py-2 text-slate-500 font-bold w-[12%]">Thời điểm</th>
                          <th className="py-2 text-slate-500 font-bold w-[18%]">Nhà cung ứng</th>
                          <th className="py-2 text-slate-500 font-bold w-[28%]">Tên vật tư / Số lượng lô</th>
                          <th className="py-2 text-slate-500 font-bold w-[32%]">Ghi chú đo kiểm mẫu</th>
                          <th className="py-2 text-slate-500 font-bold text-right w-[10%]">Lệnh IQC</th>
                        </tr>
                      </thead>
                      <tbody className="text-xs divide-y divide-slate-100 font-semibold text-slate-700">
                        {generatedIqcSupplyPlan.map((iqc) => {
                          const compositeKey = `${iqc.supplier}||${iqc.material}`;
                          const noteVal = customIqcNotes[compositeKey] || '';
                          const isEditing = editingIqcRowId === iqc.id;

                          return (
                            <tr key={iqc.id} className="hover:bg-slate-50 transition-colors">
                              <td className="py-2.5 font-bold text-slate-500 font-mono align-top">{iqc.timeline}</td>
                              <td className="py-2.5 font-extrabold text-slate-800 align-top">{iqc.supplier}</td>
                              <td className="py-2.5 font-normal text-slate-600 align-top">
                                <span className="font-extrabold text-indigo-700 font-sans">{iqc.material}</span> (Số lượng: <strong className="font-mono text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded">{iqc.qty}</strong>)
                                <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1 font-bold">
                                  <span>Phụ trách:</span>
                                  <span className="text-slate-600">{iqc.assignee}</span>
                                </div>
                              </td>
                              <td className="py-2.5 align-top">
                                {isEditing ? (
                                  <div className="space-y-1.5 pt-0.5 relative">
                                    <div className="flex gap-1 items-start">
                                      <textarea
                                        className="w-full text-xs p-1.5 border border-indigo-300 rounded font-normal bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500 min-h-[50px] shadow-xs leading-normal text-slate-800"
                                        value={iqcRowNoteText}
                                        onChange={(e) => setIqcRowNoteText(e.target.value)}
                                        placeholder="Gõ ghi chú đo kiểm mẫu cho linh kiện..."
                                        autoFocus
                                      />
                                    </div>

                                    <div className="flex items-center justify-between gap-2">
                                      {/* Dropdown gợi ý mẫu cũ đã lưu */}
                                      <div className="relative">
                                        <button
                                          type="button"
                                          onClick={() => setShowNoteTemplateDropdown(!showNoteTemplateDropdown)}
                                          className="text-[10px] text-indigo-600 hover:text-indigo-800 font-black flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.5 rounded transition cursor-pointer"
                                        >
                                          📋 Chọn nhanh từ mẫu ({savedIqcNoteTemplates.length}) ▾
                                        </button>

                                        {showNoteTemplateDropdown && (
                                          <div className="absolute left-0 mt-1 w-72 max-h-[220px] overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-xl z-30 divide-y divide-slate-100 text-[11px] font-normal font-sans">
                                            <div className="p-2 text-[9px] font-black text-slate-400 uppercase tracking-wider bg-slate-50 flex items-center justify-between">
                                              <span>Lịch sử ghi chú kiểm định</span>
                                              <span className="text-[8px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded-sm font-bold uppercase tracking-wide">Lựa chọn nhanh</span>
                                            </div>
                                            {savedIqcNoteTemplates.length === 0 ? (
                                              <div className="p-3 text-slate-400 italic text-[10px]">Chưa lưu mẫu nào. Gõ ghi chú ở trên & nhấn Lưu đề ghi nhận tự động vào lịch sử.</div>
                                            ) : (
                                              savedIqcNoteTemplates.map((tmpl, tIdx) => (
                                                <div
                                                  key={tIdx}
                                                  className="w-full hover:bg-slate-50 text-slate-700 flex items-center justify-between gap-2 p-2 group transition"
                                                >
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      setIqcRowNoteText(tmpl);
                                                      setShowNoteTemplateDropdown(false);
                                                    }}
                                                    className="text-left flex-1 cursor-pointer leading-tight break-words font-medium hover:text-indigo-900"
                                                  >
                                                    {tmpl}
                                                  </button>

                                                  <button
                                                    type="button"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      const next = savedIqcNoteTemplates.filter((_, idx) => idx !== tIdx);
                                                      setSavedIqcNoteTemplates(next);
                                                      saveAndSync('dk_iqc_saved_notes', next);
                                                    }}
                                                    className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1 text-rose-500 hover:text-white hover:bg-rose-600 rounded transition duration-200 shrink-0 cursor-pointer"
                                                    title="Xóa mẫu này"
                                                  >
                                                    <Trash2 className="w-3 h-3" />
                                                  </button>
                                                </div>
                                              ))
                                            )}
                                          </div>
                                        )}
                                      </div>

                                      <div className="flex gap-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingIqcRowId(null);
                                            setShowNoteTemplateDropdown(false);
                                          }}
                                          className="px-2 py-0.5 text-[10px] font-bold bg-slate-100 text-slate-600 rounded hover:bg-slate-200 transition cursor-pointer"
                                        >
                                          Hủy
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            updateIqcNote(iqc.supplier, iqc.material, iqcRowNoteText);
                                            setShowNoteTemplateDropdown(false);
                                          }}
                                          className="px-2.5 py-0.5 text-[10px] font-black bg-indigo-600 text-white rounded hover:bg-indigo-700 transition flex items-center gap-0.5 cursor-pointer"
                                        >
                                          ✓ Lưu
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div
                                    onClick={() => {
                                      setEditingIqcRowId(iqc.id);
                                      setIqcRowNoteText(noteVal);
                                      setShowNoteTemplateDropdown(false);
                                    }}
                                    className="group/note flex items-start gap-1 cursor-pointer hover:bg-amber-50/50 p-1.5 rounded-lg transition min-h-[40px] border border-transparent hover:border-amber-200/50 w-full"
                                    title="Nhấp vào để thêm hoặc sửa ghi chú kiểm tra"
                                  >
                                    {noteVal ? (
                                      <p className="text-slate-600 text-[11px] font-normal leading-relaxed flex-1 italic">{noteVal}</p>
                                    ) : (
                                      <span className="text-slate-400 text-[10px] font-normal italic flex-1 flex items-center gap-1">
                                        ✍ Thêm ghi chú đo kiểm mẫu (Lưu để lần sau dùng)...
                                      </span>
                                    )}
                                    <span className="opacity-0 group-hover/note:opacity-100 text-[9px] font-bold text-amber-600 shrink-0 bg-amber-50 border border-amber-200 px-1 py-0.5 rounded transition">
                                      SỬA
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 text-right font-mono text-[10px] align-top">
                                <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-black border border-amber-300/40 uppercase">
                                  Chờ kiểm mẫu
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* SQC: ĐẦU VIỆC KIỂM TRA NHÀ CUNG CẤP LÂM SÀNG */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm overflow-hidden">
            <div className="bg-slate-100 border-b-2 border-slate-300 text-slate-900 p-3 flex justify-between items-center px-4">
              <h4 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-slate-900">
                3B. Giám sát kỹ thuật đối tác (SQC Audit Work)
              </h4>
            </div>

            <div className="p-3 divide-y divide-slate-100 md:max-h-[350px] md:overflow-y-auto">
              {generatedSqcPlan.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Chưa phát sinh hoạt động chất lượng nhà cung cấp do danh sách vật tư nhận trống.
                </div>
              ) : (
                generatedSqcPlan.map((sqc) => {
                  const isEditing = editingSqcSupplier === sqc.supplier;
                  return (
                    <div key={sqc.id} className="py-3 space-y-2 bg-slate-50/40 p-2.5 rounded-lg mb-2 border border-slate-200 relative group">
                      {isEditing ? (
                        <div className="space-y-2 pt-1 font-semibold">
                          <div className="text-xs sm:text-[10px] font-black text-slate-500 uppercase">Thiết lập SQC cho {sqc.supplier}</div>
                          <div>
                            <label className="block text-xs sm:text-[10px] text-slate-500 font-bold mb-0.5">Nhiệm vụ giám sát kỹ thuật:</label>
                            <textarea
                              rows={2}
                              value={sqcFormTask}
                              onChange={(e) => setSqcFormTask(e.target.value)}
                              className="w-full text-base sm:text-xs p-2 sm:p-1.5 border border-slate-300 rounded-lg font-normal bg-white"
                              placeholder="Ví dụ: Đo gắp mô-men siết ren sườn, bọt khí đúc mâm nhôm..."
                            />
                          </div>
                          <div>
                            <label className="block text-xs sm:text-[10px] text-slate-500 font-bold mb-0.5">Yêu cầu tiêu chuẩn kỹ thuật:</label>
                            <textarea
                              rows={2}
                              value={sqcFormSpecs}
                              onChange={(e) => setSqcFormSpecs(e.target.value)}
                              className="w-full text-base sm:text-xs p-2 sm:p-1.5 border border-slate-300 rounded-lg font-normal bg-white"
                              placeholder="Ví dụ: Dung sai kích thước mối hàn dưới 0.5mm, không rỗng nứt..."
                            />
                          </div>
                          <div className="flex justify-end gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingSqcSupplier(null)}
                              className="min-h-[38px] sm:min-h-0 px-3 sm:px-2 py-1.5 sm:py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs sm:text-[10px] font-bold cursor-pointer transition-all"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateCustomSqcItem(sqc.supplier, sqcFormTask, sqcFormSpecs);
                                setEditingSqcSupplier(null);
                              }}
                              className="min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs sm:text-[10px] font-black cursor-pointer transition-all"
                            >
                              Lưu lại
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between items-start gap-2">
                            <span className="text-xs sm:text-[10px] font-black text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded shrink-0">
                              Mã SQC: {sqc.id}
                            </span>
                            <span className="text-xs sm:text-[10.5px] font-extrabold text-slate-800 truncate max-w-[160px]">
                              {sqc.supplier}
                            </span>
                          </div>
                          <div className="text-xs font-extrabold text-slate-800 pt-1">
                            {sqc.taskDescription}
                          </div>
                          <div className="text-xs sm:text-[10.5px] text-slate-600 sm:text-slate-500 font-normal">
                            <strong className="text-slate-700 sm:text-slate-600 font-bold">Yêu cầu tiêu chuẩn:</strong> {sqc.targetSpecs}
                          </div>
                          <div className="flex justify-between items-center pt-2 border-t border-slate-100 mt-1 gap-2">
                            <div className="flex items-center gap-1 text-xs sm:text-[10px] text-slate-500 font-semibold">
                              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" /> Phụ trách: <strong>{sqc.assignee}</strong>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSqcSupplier(sqc.supplier);
                                setSqcFormTask(sqc.taskDescription === 'Chưa thiết lập nội dung giám sát SQC. Vui lòng bấm sửa để ghi nhận.' ? '' : sqc.taskDescription);
                                setSqcFormSpecs(sqc.targetSpecs === 'Chưa thiết lập tiêu chuẩn kiểm soát dứt điểm.' ? '' : sqc.targetSpecs);
                              }}
                              className="min-h-[36px] sm:min-h-0 text-xs sm:text-[9.5px] text-indigo-600 hover:underline font-bold flex items-center gap-1 cursor-pointer bg-indigo-50 hover:bg-indigo-100 px-2.5 sm:px-1.5 py-1 sm:py-0.5 rounded-lg border border-indigo-200 shrink-0"
                            >
                              <span>✏️ Thiết lập</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>
      </div>

      {/* ========================================================== */}
      {/* THÀNH PHẦN 3: PHÂN BAN QUẢN LÝ TÁC VỤ CHẤT LƯỢNG (TASK WORKBOARD) */}
      {/* ========================================================== */}
      <div className="space-y-4" id="thanh_phan_3_task_management">

        {/* Thanh Tiêu đề, Thao tác nhanh, Thống kê tiến độ & Bộ lọc — Đồng bộ phong cách Báo cáo & Phản ánh KH */}
        <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-blue-600 shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  Khu Vực Phân Ban &amp; Quản Lý Tác Vụ Hành Động
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Lập mục tiêu, phân công cán bộ, theo dõi quá hạn và đồng bộ trực tiếp sang Báo cáo ngày QLCL.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
              {/* Kế thừa việc chưa xong từ kỳ trước */}
              <button
                type="button"
                onClick={handleCarryOverUnfinishedTasks}
                className="bg-white hover:bg-slate-50 text-slate-800 border-2 border-slate-300 font-extrabold text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                title={`Chuyển toàn bộ việc chưa hoàn thành của ${planningMode === 'weekly' ? 'tuần trước' : 'tháng trước'} sang cột Tồn đọng kỳ này`}
              >
                <History className="w-3.5 h-3.5 text-blue-600" />
                <span>Kế thừa {planningMode === 'weekly' ? 'tuần trước' : 'tháng trước'}</span>
              </button>

              {/* Kéo đầu việc từ các phân hệ khác */}
              <button
                type="button"
                onClick={() => {
                  setImportSelectedKeys([]);
                  setImportSystemTab('capa');
                  setShowImportSystemModal(true);
                }}
                className="bg-white hover:bg-slate-50 text-slate-800 border-2 border-slate-300 font-extrabold text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                title="Lấy nhanh các đầu việc đang mở từ CAPA, PTSP, ECO và Phản ánh khách hàng"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>Lấy việc từ hệ thống</span>
              </button>

              {/* Chuyển chế độ hiển thị: 5 cột lưới / Cuộn ngang / Bảng giao ban */}
              <div className="inline-flex bg-slate-100 border-2 border-slate-300 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setBoardLayout('grid')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1 transition cursor-pointer ${
                    boardLayout === 'grid' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Hiển thị 5 cột dạng lưới"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">5 cột</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBoardLayout('scroll')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1 transition cursor-pointer ${
                    boardLayout === 'scroll' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Hiển thị 5 cột cuộn ngang rộng rãi"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Cuộn ngang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBoardLayout('table')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1 transition cursor-pointer ${
                    boardLayout === 'table' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Hiển thị dạng bảng họp giao ban theo Nhân sự hoặc Phân ban"
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Bảng giao ban</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => openAddTaskForSection('backlog')}
                className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs px-4 py-2 rounded-xl shadow-sm transition flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Thêm Tác Vụ
              </button>
            </div>
          </div>

          {/* Thông báo phản hồi nhanh */}
          {taskActionNotice && (
            <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                {taskActionNotice}
              </span>
              <button type="button" onClick={() => setTaskActionNotice(null)} className="text-blue-600 hover:text-blue-900 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Thanh Tổng kết tiến độ kỳ & Tải công việc theo nhân sự */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-slate-700">Tiến độ kỳ:</span>
                <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${periodTaskStats.pct}%` }} />
                </div>
                <span className="text-xs font-black font-mono text-blue-700">{periodTaskStats.pct}%</span>
              </div>
              <span className="text-slate-300 hidden sm:inline">|</span>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setTaskFilterStatus('All')}
                  className={`px-2 py-0.5 rounded-md border cursor-pointer transition ${
                    taskFilterStatus === 'All' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  Tổng: {periodTaskStats.total}
                </button>
                <button
                  type="button"
                  onClick={() => setTaskFilterStatus(taskFilterStatus === 'Completed' ? 'All' : 'Completed')}
                  className={`px-2 py-0.5 rounded-md border cursor-pointer transition ${
                    taskFilterStatus === 'Completed' ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  Đã xong: {periodTaskStats.completed}
                </button>
                <button
                  type="button"
                  onClick={() => setTaskFilterStatus(taskFilterStatus === 'In_Progress' ? 'All' : 'In_Progress')}
                  className={`px-2 py-0.5 rounded-md border cursor-pointer transition ${
                    taskFilterStatus === 'In_Progress' ? 'bg-amber-600 text-white border-amber-700' : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  Đang làm: {periodTaskStats.inProgress}
                </button>
                <button
                  type="button"
                  onClick={() => setTaskFilterStatus(taskFilterStatus === 'Pending' ? 'All' : 'Pending')}
                  className={`px-2 py-0.5 rounded-md border cursor-pointer transition ${
                    taskFilterStatus === 'Pending' ? 'bg-slate-700 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  Chưa làm: {periodTaskStats.pending}
                </button>
                {periodTaskStats.overdue > 0 && (
                  <button
                    type="button"
                    onClick={() => setTaskFilterStatus(taskFilterStatus === 'Overdue' ? 'All' : 'Overdue')}
                    className={`px-2 py-0.5 rounded-md border cursor-pointer transition ${
                      taskFilterStatus === 'Overdue' ? 'bg-rose-600 text-white border-rose-700' : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                    }`}
                  >
                    Quá hạn: {periodTaskStats.overdue}
                  </button>
                )}
              </div>
            </div>

            {/* Phân bổ tải công việc theo Nhân sự (bấm vào tên để lọc nhanh) */}
            {periodTaskStats.assigneeList.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500">Tải nhân sự:</span>
                {periodTaskStats.assigneeList.map(st => {
                  const isActive = taskFilterAssignee === st.name;
                  return (
                    <button
                      key={st.name}
                      type="button"
                      onClick={() => setTaskFilterAssignee(isActive ? 'All' : st.name)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                        isActive
                          ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-blue-400 hover:bg-blue-50/60'
                      }`}
                      title={`Bấm để lọc công việc của ${st.name} (Đã xong ${st.done}/${st.total})`}
                    >
                      <User className="w-3 h-3" />
                      <span>{st.shortName}</span>
                      <span className={`font-mono font-black ${isActive ? 'text-blue-100' : 'text-blue-700'}`}>({st.total})</span>
                      {st.overdue > 0 && (
                        <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-amber-300' : 'bg-rose-500'}`} title={`${st.overdue} việc quá hạn`} />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Thanh Bộ lọc nhanh */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2">
            <div className="relative lg:col-span-5">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={taskFilterSearch}
                onChange={(e) => setTaskFilterSearch(e.target.value)}
                placeholder="Tìm nội dung, mục tiêu, người phụ trách, dòng xe / NCC..."
                className="w-full pl-8 pr-3 py-2 sm:py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-base sm:text-xs font-medium text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none"
              />
            </div>

            <select
              value={taskFilterAssignee}
              onChange={(e) => setTaskFilterAssignee(e.target.value)}
              className="lg:col-span-3 px-2.5 py-2 sm:py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-base sm:text-xs font-bold text-slate-700 focus:bg-white focus:border-blue-600"
            >
              <option value="All">Tất cả cán bộ phụ trách</option>
              {masterStaff.map(s => (
                <option key={s.id} value={s.name}>{getShortPersonName(s.name)} ({s.name})</option>
              ))}
            </select>

            <select
              value={taskFilterStatus}
              onChange={(e) => setTaskFilterStatus(e.target.value as any)}
              className="lg:col-span-2 px-2.5 py-2 sm:py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-base sm:text-xs font-bold text-slate-700 focus:bg-white focus:border-blue-600"
            >
              <option value="All">Trạng thái: Tất cả</option>
              <option value="Pending">Chưa làm</option>
              <option value="In_Progress">Đang làm</option>
              <option value="Completed">Đã xong</option>
              <option value="Overdue">Quá hạn</option>
            </select>

            <div className="lg:col-span-2 flex items-center gap-1.5">
              <select
                value={taskFilterPriority}
                onChange={(e) => setTaskFilterPriority(e.target.value as any)}
                className="flex-1 px-2.5 py-2 sm:py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-base sm:text-xs font-bold text-slate-700 focus:bg-white focus:border-blue-600"
              >
                <option value="All">Ưu tiên: Tất cả</option>
                <option value="High">Mức A (Khẩn cấp)</option>
                <option value="Medium">Mức B (Trung bình)</option>
                <option value="Low">Mức C (Thấp)</option>
              </select>
              {hasActiveTaskFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setTaskFilterSearch('');
                    setTaskFilterAssignee('All');
                    setTaskFilterStatus('All');
                    setTaskFilterPriority('All');
                  }}
                  className="min-h-[40px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer shrink-0"
                  title="Xóa toàn bộ bộ lọc"
                >
                  Xóa lọc
                </button>
              )}
            </div>
          </div>
        </div>

        {/* CHẾ ĐỘ HIỂN THỊ BẢNG GIAO BAN (NHÓM THEO NHÂN SỰ HOẶC PHÂN BAN) */}
        {boardLayout === 'table' ? (
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm overflow-hidden">
            <div className="px-4 py-3 bg-slate-100 border-b-2 border-slate-300 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-slate-900 uppercase flex items-center gap-2">
                <List className="w-4 h-4 text-blue-600" />
                <span>Bảng Tác Vụ Giao Ban ({filteredAllVisibleTasks.length} đầu việc)</span>
              </div>
              <div className="inline-flex bg-white border border-slate-300 p-0.5 rounded-lg text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setTableGroupBy('assignee')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                    tableGroupBy === 'assignee' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Nhóm theo Nhân sự
                </button>
                <button
                  type="button"
                  onClick={() => setTableGroupBy('section')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                    tableGroupBy === 'section' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Nhóm theo Phân ban
                </button>
              </div>
            </div>

            {filteredAllVisibleTasks.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Không có tác vụ nào khớp với bộ lọc hiện tại.
              </div>
            ) : (
              <>
                {/* Mobile Grouped Task Cards */}
                <div className="md:hidden p-3 space-y-4">
                  {(() => {
                    const sectionLabels: Record<QualityTask['section'], string> = {
                      backlog: '1. Công việc tồn đọng',
                      capa: '2. Biên bản CAPA mở',
                      ptsp: '3. Phát triển xe mới',
                      coordination: '4. Phối hợp liên ban',
                      eco: '5. Cải tiến kỹ thuật (ECO)'
                    };
                    const groups: Record<string, QualityTask[]> = {};
                    filteredAllVisibleTasks.forEach(t => {
                      const key = tableGroupBy === 'assignee'
                        ? (formatShortAssignees(t.assignee) || 'Chưa phân công')
                        : sectionLabels[t.section];
                      if (!groups[key]) groups[key] = [];
                      groups[key].push(t);
                    });
                    return Object.entries(groups).map(([groupTitle, items]) => (
                      <div key={`m-grp-${groupTitle}`} className="space-y-2">
                        <div className="px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs font-extrabold text-blue-900 flex items-center justify-between">
                          <span>{groupTitle}</span>
                          <span className="font-mono text-blue-700">{items.length} việc</span>
                        </div>
                        <div className="space-y-2.5">
                          {items.map(task => (
                            <TaskCard
                              key={`m-tbl-${task.id}`}
                              task={task}
                              todayYmd={todayYmd}
                              onToggle={handleToggleTaskStatus}
                              onDelete={handleDeleteTask}
                              onEdit={handleOpenEditModal}
                              onDuplicate={handleDuplicateTask}
                              onPushDailyLog={handlePushTaskToDailyLog}
                            />
                          ))}
                        </div>
                      </div>
                    ));
                  })()}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 text-xs font-extrabold uppercase">
                      <tr>
                        <th className="p-3 w-10 text-center">STT</th>
                        <th className="p-3">Nội dung công việc</th>
                        <th className="p-3 w-64">Mục tiêu</th>
                        <th className="p-3 w-40">Phân ban / Đối tượng</th>
                        <th className="p-3 w-28">Phụ trách</th>
                        <th className="p-3 w-28 text-center">Hạn chót</th>
                        <th className="p-3 w-20 text-center">Ưu tiên</th>
                        <th className="p-3 w-28 text-center">Trạng thái</th>
                        <th className="p-3 w-28 text-center">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(() => {
                        const sectionLabels: Record<QualityTask['section'], string> = {
                          backlog: '1. Công việc tồn đọng',
                          capa: '2. Biên bản CAPA mở',
                          ptsp: '3. Phát triển xe mới',
                          coordination: '4. Phối hợp liên ban',
                          eco: '5. Cải tiến kỹ thuật (ECO)'
                        };
                        const groups: Record<string, QualityTask[]> = {};
                        filteredAllVisibleTasks.forEach(t => {
                          const key = tableGroupBy === 'assignee'
                            ? (formatShortAssignees(t.assignee) || 'Chưa phân công')
                            : sectionLabels[t.section];
                          if (!groups[key]) groups[key] = [];
                          groups[key].push(t);
                        });

                        let rowIdx = 0;
                        return Object.entries(groups).map(([groupTitle, items]) => (
                          <Fragment key={`grp-wrap-${groupTitle}`}>
                            <tr className="bg-blue-50/70 border-y border-blue-200">
                              <td colSpan={9} className="px-3 py-2 text-xs font-extrabold text-blue-900">
                                {groupTitle} <span className="font-mono text-blue-600 ml-1">({items.length} việc)</span>
                              </td>
                            </tr>
                            {items.map(task => {
                              rowIdx++;
                              const overdue = isTaskOverdue(task);
                              return (
                                <tr key={task.id} className={`hover:bg-slate-50 ${overdue ? 'bg-rose-50/40' : ''}`}>
                                  <td className="p-3 text-center font-mono font-bold text-slate-500">{rowIdx}</td>
                                  <td className="p-3">
                                    <div className="font-extrabold text-slate-900 leading-snug">{task.title}</div>
                                    {task.notes && (
                                      <div className="mt-1 text-[11px] text-slate-500 italic">Ghi chú: {task.notes}</div>
                                    )}
                                  </td>
                                  <td className="p-3 text-xs font-semibold text-blue-900 leading-snug">
                                    {task.target ? (
                                      <span>{task.target}</span>
                                    ) : (
                                      <span className="text-slate-300 font-normal">—</span>
                                    )}
                                  </td>
                                  <td className="p-3">
                                    <div className="text-[11px] font-bold text-slate-700">{sectionLabels[task.section]}</div>
                                    {task.modelOrSupplier && (
                                      <span className="mt-1 inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                                        {task.modelOrSupplier}
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-3 font-bold text-slate-800" title={task.assignee || ''}>
                                    {formatShortAssignees(task.assignee) || '—'}
                                  </td>
                                  <td className="p-3 text-center font-mono">
                                    <div className={`font-bold ${overdue ? 'text-rose-700' : 'text-slate-700'}`}>{task.deadline || '—'}</div>
                                    {overdue && (
                                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                                        Quá hạn
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-3 text-center">
                                    <span
                                      title={task.priority === 'High' ? 'Mức A — Khẩn cấp' : task.priority === 'Medium' ? 'Mức B — Trung bình' : 'Mức C — Thấp'}
                                      className={`inline-flex items-center justify-center w-7 h-6 text-xs font-black uppercase rounded-md border ${
                                        task.priority === 'High'
                                          ? 'bg-rose-50 border-rose-300 text-rose-700'
                                          : task.priority === 'Medium'
                                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                                            : 'bg-slate-100 border-slate-300 text-slate-600'
                                      }`}
                                    >
                                      {task.priority === 'High' ? 'A' : task.priority === 'Medium' ? 'B' : 'C'}
                                    </span>
                                  </td>
                                  <td className="p-3 text-center">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleTaskStatus(task.id)}
                                      className={`px-2.5 py-1 text-[11px] font-extrabold rounded-lg border cursor-pointer transition ${
                                        task.status === 'Completed'
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                          : task.status === 'In_Progress'
                                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                                            : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                                      }`}
                                    >
                                      {task.status === 'Completed' ? 'Đã xong' : task.status === 'In_Progress' ? 'Đang làm' : 'Chưa làm'}
                                    </button>
                                  </td>
                                  <td className="p-3">
                                    <div className="flex items-center justify-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handlePushTaskToDailyLog(task)}
                                        className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-700 cursor-pointer"
                                        title="Đẩy sang Báo cáo ngày QLCL"
                                      >
                                        <Send className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDuplicateTask(task)}
                                        className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 cursor-pointer"
                                        title="Nhân bản tác vụ"
                                      >
                                        <Copy className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditModal(task)}
                                        className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 cursor-pointer"
                                        title="Chỉnh sửa tác vụ"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteTask(task.id)}
                                        className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                                        title="Xóa tác vụ"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </Fragment>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        ) : (
          /* 5 COLUMNS SECTION LAYOUT — ĐỒNG BỘ HOÀN TOÀN ĐẦU SÁNG, VIỀN RÕ */
          <div className={boardLayout === 'scroll'
            ? "flex overflow-x-auto pb-4 gap-5 scrollbar-thin scrollbar-thumb-blue-500/30 scrollbar-track-slate-100 w-full"
            : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4"
          }>
            {([
              {
                key: 'backlog' as const,
                title: '1. Công việc tồn đọng',
                emptyText: 'Không còn công việc tồn đọng.',
                icon: <Clock className="w-4 h-4 text-blue-600 shrink-0" />,
                dotClass: 'bg-blue-600',
                list: filteredBacklogTasks
              },
              {
                key: 'capa' as const,
                title: '2. Biên bản CAPA mở',
                emptyText: 'Tuyệt vời! Toàn bộ CAPA đã được xử lý khắc phục dứt điểm.',
                icon: <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />,
                dotClass: 'bg-rose-600',
                list: filteredOpenCapaTasks
              },
              {
                key: 'ptsp' as const,
                title: '3. Phát triển xe mới',
                emptyText: 'Chưa ghi nhận tác vụ chất lượng PTSP nào.',
                icon: <Cpu className="w-4 h-4 text-blue-600 shrink-0" />,
                dotClass: 'bg-blue-600',
                list: filteredPtspTasks
              },
              {
                key: 'coordination' as const,
                title: '4. Phối hợp liên ban',
                emptyText: 'Không ghi nhận công việc phối hợp liên phòng.',
                icon: <ArrowRightLeft className="w-4 h-4 text-emerald-600 shrink-0" />,
                dotClass: 'bg-emerald-600',
                list: filteredCoordinationTasks
              },
              {
                key: 'eco' as const,
                title: '5. Cải tiến kỹ thuật (ECO)',
                emptyText: 'Chưa ghi nhận tác vụ thay đổi kỹ thuật ECO nào.',
                icon: <Wrench className="w-4 h-4 text-amber-600 shrink-0" />,
                dotClass: 'bg-amber-600',
                list: filteredEcoTasks
              }
            ]).map(col => (
              <div
                key={col.key}
                className={`${boardLayout === 'scroll' ? 'w-84 shrink-0' : ''} bg-white rounded-2xl border-2 border-slate-300 p-3.5 space-y-3 shadow-sm flex flex-col`}
              >
                <div className="flex justify-between items-center gap-1.5 bg-slate-100 border border-slate-300 text-slate-900 p-2.5 rounded-xl tracking-tight">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {col.icon}
                    <h3 className="text-xs font-extrabold uppercase truncate">{col.title}</h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openAddTaskForSection(col.key)}
                      className="p-1 bg-white hover:bg-blue-600 text-blue-600 hover:text-white border border-slate-300 hover:border-blue-700 rounded-md transition cursor-pointer"
                      title={`Thêm nhanh tác vụ vào cột ${col.title}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomedColumn(col.key)}
                      className="p-1 hover:bg-slate-200 rounded-md text-slate-500 hover:text-slate-900 transition cursor-pointer"
                      title={`Phóng to cột ${col.title}`}
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                    <span className="bg-white border border-slate-300 text-slate-800 font-mono font-black text-[10px] px-2 py-0.5 rounded-md">
                      {col.list.length}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 max-h-[520px] overflow-y-auto pr-0.5 flex-1">
                  {col.list.length === 0 ? (
                    <div className="py-10 px-3 text-center text-slate-400 text-xs font-normal border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                      {col.emptyText}
                    </div>
                  ) : (
                    col.list.map(task => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        todayYmd={todayYmd}
                        onToggle={handleToggleTaskStatus}
                        onDelete={handleDeleteTask}
                        onEdit={handleOpenEditModal}
                        onDuplicate={handleDuplicateTask}
                        onPushDailyLog={handlePushTaskToDailyLog}
                      />
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* OVERLAY MODAL: THÊM / SỬA TÁC VỤ CHẤT LƯỢNG — ĐỒNG BỘ PHONG CÁCH SÁNG, CÓ MỤC TIÊU, BỎ KHUYẾN NGHỊ QMS */}
      <AnimatePresence>
        {showAddTaskModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white rounded-t-2xl sm:rounded-2xl border-t-2 sm:border-2 border-slate-300 w-full max-w-2xl shadow-2xl relative overflow-hidden max-h-[92dvh] flex flex-col"
            >
              <div className="bg-slate-100 border-b-2 border-slate-300 text-slate-900 px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0">
                <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-tight flex items-center gap-2">
                  {editingTask ? <Edit className="w-4 h-4 text-blue-600" /> : <Plus className="w-4 h-4 text-blue-600" />}
                  {editingTask ? 'Cập nhật tác vụ chất lượng' : 'Khai báo tác vụ chất lượng mới'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddTaskModal(false);
                    setEditingTask(null);
                  }}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition cursor-pointer"
                >
                  <X className="w-5 h-5 sm:w-4 sm:h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitTask} className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <div className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto">
                  {/* Gợi ý nhanh từ lịch sử tác vụ (khi thêm mới) */}
                  {!editingTask && taskHistoryTemplates.length > 0 && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                      <div className="text-xs sm:text-[11px] font-extrabold text-slate-600 flex items-center gap-1">
                        <History className="w-3.5 h-3.5 text-blue-600" />
                        <span>Chọn nhanh từ lịch sử đầu việc đã lập:</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                        {taskHistoryTemplates.slice(0, 8).map((tpl, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setNewTaskTitle(tpl.title);
                              if (tpl.target) setNewTaskTarget(tpl.target);
                            }}
                            className="px-2.5 py-1.5 sm:py-1 rounded-lg bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-400 text-xs sm:text-[11px] font-semibold text-slate-700 hover:text-blue-800 truncate max-w-[260px] transition cursor-pointer"
                            title={tpl.target ? `${tpl.title} — Mục tiêu: ${tpl.target}` : tpl.title}
                          >
                            {tpl.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="col-span-1 md:col-span-2">
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        Nội dung công việc <span className="text-rose-600">*</span>
                      </label>
                      <textarea
                        required
                        rows={2}
                        placeholder="Nhập chi tiết đầu việc cần thực hiện (VD: Làm việc với NCC Trùng Việt về layout đèn xe Gogo...)"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-hidden focus:border-blue-600 text-base sm:text-xs font-semibold text-slate-900 placeholder-slate-400 bg-white"
                      />
                    </div>

                    {/* MỤC TIÊU CÔNG VIỆC — YÊU CẦU TRỌNG TÂM */}
                    <div className="col-span-1 md:col-span-2">
                      <label className="block text-xs font-extrabold text-blue-800 mb-1 flex items-center gap-1">
                        <Target className="w-3.5 h-3.5 text-blue-600" />
                        <span>Mục tiêu / Kết quả đầu ra cần đạt <span className="text-rose-600">*</span></span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="VD: Chốt bản vẽ & mẫu chuẩn trước 18/12, 100% xe đạt test kín nước, giảm tỷ lệ lỗi dưới 1%..."
                        value={newTaskTarget}
                        onChange={(e) => setNewTaskTarget(e.target.value)}
                        className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:outline-hidden focus:border-blue-600 text-base sm:text-xs font-semibold text-slate-900 placeholder-slate-400 bg-blue-50/30"
                      />
                    </div>

                    {/* CÁN BỘ PHỤ TRÁCH — TÍCH CHỌN 1 HOẶC NHIỀU NGƯỜI (HIỂN THỊ TÊN NGẮN GỌN) */}
                    <div className="col-span-1 md:col-span-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <label className="block text-xs font-extrabold text-slate-700">
                          Cán bộ phụ trách (tích chọn 1 hoặc nhiều người)
                        </label>
                        <span className="text-xs sm:text-[11px] font-bold text-blue-700">
                          {formatShortAssignees(newTaskAssignee) ? `Đã chọn: ${formatShortAssignees(newTaskAssignee)}` : 'Chưa chọn ai'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-slate-50 border border-slate-300">
                        {masterStaff.map(s => {
                          const shortLabel = getShortPersonName(s.name);
                          const isChecked = assigneeIncludesPerson(newTaskAssignee, s.name);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                const currentList = parseAssigneeList(newTaskAssignee);
                                if (isChecked) {
                                  const nextList = currentList.filter(
                                    tok =>
                                      tok.toLowerCase() !== s.name.toLowerCase() &&
                                      getShortPersonName(tok).toLowerCase() !== shortLabel.toLowerCase()
                                  );
                                  setNewTaskAssignee(nextList.join(', '));
                                } else {
                                  setNewTaskAssignee([...currentList, s.name].join(', '));
                                }
                              }}
                              title={`${s.name}${s.role ? ` — ${s.role}` : ''}`}
                              className={`min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer flex items-center gap-1.5 ${
                                isChecked
                                  ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                                  : 'bg-white text-slate-700 border-slate-300 hover:border-blue-400 hover:bg-blue-50/50'
                              }`}
                            >
                              <span
                                className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[10px] ${
                                  isChecked
                                    ? 'bg-white text-blue-600 border-white'
                                    : 'bg-white border-slate-400 text-transparent'
                                }`}
                              >
                                ✓
                              </span>
                              <span>{shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">Phân ban tác vụ</label>
                      <select
                        value={newTaskSection}
                        onChange={(e) => setNewTaskSection(e.target.value as any)}
                        className="w-full px-3 py-2 border rounded-lg border-slate-300 text-base sm:text-xs font-bold text-slate-800 bg-white focus:border-blue-600"
                      >
                        <option value="backlog">1. Công việc tồn đọng (Backlog)</option>
                        <option value="capa">2. Biên bản CAPA đang mở</option>
                        <option value="ptsp">3. Phát triển sản phẩm (PTSP)</option>
                        <option value="coordination">4. Phối hợp liên ban / liên xưởng</option>
                        <option value="eco">5. Cải tiến kỹ thuật (ECO)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">Hạn hoàn thành (Deadline)</label>
                      <input
                        type="date"
                        required
                        value={newTaskDeadline}
                        onChange={(e) => setNewTaskDeadline(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg border-slate-300 text-base sm:text-xs font-bold font-mono text-slate-800 focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">Độ khẩn / Ưu tiên</label>
                      <select
                        value={newTaskPriority}
                        onChange={(e) => setNewTaskPriority(e.target.value as any)}
                        className="w-full px-3 py-2 border rounded-lg border-slate-300 text-base sm:text-xs font-bold text-slate-800 bg-white focus:border-blue-600"
                      >
                        <option value="High">Mức A — Khẩn cấp</option>
                        <option value="Medium">Mức B — Trung bình</option>
                        <option value="Low">Mức C — Thấp</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">Trạng thái thực thi</label>
                      <select
                        value={newTaskStatus}
                        onChange={(e) => setNewTaskStatus(e.target.value as any)}
                        className="w-full px-3 py-2 border rounded-lg border-slate-300 text-base sm:text-xs font-bold text-slate-800 bg-white focus:border-blue-600"
                      >
                        <option value="Pending">Chưa làm (Pending)</option>
                        <option value="In_Progress">Đang thực hiện (In Progress)</option>
                        <option value="Completed">Đã hoàn thành (Completed)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">Dòng xe liên quan (chọn hoặc gõ tự do)</label>
                      <SearchableSelect
                        value={newTaskModel}
                        onChange={setNewTaskModel}
                        options={masterModelNames}
                        placeholder="-- Chọn hoặc gõ (VD: Các model) --"
                        focusColor="indigo"
                        containerClassName="w-full"
                        allowCustom
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">Nhà cung cấp liên quan (chọn hoặc gõ tự do)</label>
                      <SearchableSelect
                        value={newTaskSupplier}
                        onChange={setNewTaskSupplier}
                        options={masterSupplierNames}
                        placeholder="-- Chọn hoặc gõ tên NCC --"
                        focusColor="emerald"
                        containerClassName="w-full"
                        allowCustom
                      />
                    </div>

                    <div className="col-span-1 md:col-span-2">
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">Ghi chú tiến độ / Vướng mắc</label>
                      <input
                        type="text"
                        placeholder="VD: Đã gửi mẫu cho NCC, chờ phản hồi..."
                        value={newTaskNotes}
                        onChange={(e) => setNewTaskNotes(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg border-slate-300 text-base sm:text-xs font-medium text-slate-800 bg-white focus:border-blue-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="shrink-0 bg-white border-t border-slate-200 px-4 sm:px-6 py-3 pb-safe flex flex-wrap gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddTaskModal(false);
                      setEditingTask(null);
                    }}
                    className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-extrabold text-slate-700 hover:text-slate-900 bg-white border-2 border-slate-300 hover:bg-slate-50 rounded-xl shrink-0 cursor-pointer"
                  >
                    Hủy
                  </button>
                  {!editingTask && (
                    <button
                      type="submit"
                      onClick={() => {
                        saveAndContinueRef.current = true;
                      }}
                      className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-extrabold text-blue-700 bg-blue-50 hover:bg-blue-100 border-2 border-blue-300 rounded-xl shrink-0 cursor-pointer transition"
                    >
                      Lưu &amp; Thêm tiếp
                    </button>
                  )}
                  <button
                    type="submit"
                    onClick={() => {
                      saveAndContinueRef.current = false;
                    }}
                    className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial px-5 py-2 text-xs font-extrabold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition shrink-0 cursor-pointer"
                  >
                    {editingTask ? 'Cập nhật tác vụ' : 'Lưu tác vụ'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* OVERLAY MODAL: LẤY VIỆC TỪ HỆ THỐNG (CAPA / PTSP / ECO / PHẢN ÁNH KH) */}
      <AnimatePresence>
        {showImportSystemModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white rounded-t-2xl sm:rounded-2xl border-t-2 sm:border-2 border-slate-300 w-full max-w-3xl max-h-[92dvh] sm:max-h-[85vh] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="bg-slate-100 border-b-2 border-slate-300 px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2 shrink-0">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 uppercase flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Lấy Đầu Việc Đang Mở Từ Hệ Thống DK QMS</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Chọn các đầu việc đang mở từ CAPA, PTSP, ECO hoặc Phản ánh khách hàng để đưa nhanh vào kế hoạch kỳ này.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowImportSystemModal(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-lg cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5 sm:w-4 sm:h-4" />
                </button>
              </div>

              {/* 4 Tab nguồn dữ liệu */}
              <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-200 bg-white shrink-0">
                <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-300">
                  {([
                    { id: 'capa' as const, label: 'CAPA mở' },
                    { id: 'ptsp' as const, label: 'PTSP & ĐG mẫu' },
                    { id: 'eco' as const, label: 'Cải tiến ECO' },
                    { id: 'defects' as const, label: 'Phản ánh KH' }
                  ]).map(tb => {
                    const cnt = systemImportCandidates.filter(c => c.source === tb.id).length;
                    return (
                      <button
                        key={tb.id}
                        type="button"
                        onClick={() => setImportSystemTab(tb.id)}
                        className={`min-h-[38px] sm:min-h-0 sm:flex-1 py-1.5 px-3 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 transition cursor-pointer ${
                          importSystemTab === tb.id
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                        }`}
                      >
                        {tb.label} ({cnt})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Danh sách chọn */}
              <div className="p-4 sm:p-5 overflow-y-auto space-y-2 flex-1">
                {(() => {
                  const tabItems = systemImportCandidates.filter(c => c.source === importSystemTab);
                  if (tabItems.length === 0) {
                    return (
                      <div className="py-12 text-center text-xs text-slate-500 border-2 border-dashed border-slate-200 rounded-xl">
                        Không có đầu việc đang mở nào trong phân hệ này.
                      </div>
                    );
                  }
                  return tabItems.map(item => {
                    const checked = importSelectedKeys.includes(item.key);
                    return (
                      <label
                        key={item.key}
                        className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition ${
                          checked ? 'bg-blue-50/70 border-blue-500' : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setImportSelectedKeys(prev =>
                              prev.includes(item.key) ? prev.filter(k => k !== item.key) : [...prev, item.key]
                            );
                          }}
                          className="mt-1 w-5 h-5 sm:w-4 sm:h-4 accent-blue-600 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs sm:text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-700">
                              {item.code}
                            </span>
                            <span className="text-xs sm:text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                              {item.badge}
                            </span>
                            <span className="text-xs sm:text-[11px] font-bold text-slate-600 flex items-center gap-1" title={item.assignee}>
                              <User className="w-3 h-3 text-blue-600" /> {formatShortAssignees(item.assignee)}
                            </span>
                            {item.modelOrSupplier && (
                              <span className="text-xs sm:text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                                {item.modelOrSupplier}
                              </span>
                            )}
                          </div>
                          <div className="text-sm sm:text-xs font-extrabold text-slate-900">{item.title}</div>
                          <div className="text-xs sm:text-[11px] text-blue-800 font-semibold">Mục tiêu gợi ý: {item.target}</div>
                        </div>
                      </label>
                    );
                  });
                })()}
              </div>

              <div className="px-4 sm:px-5 py-3 pb-safe bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-bold text-slate-600">
                  Đã chọn: <strong className="text-blue-700">{importSelectedKeys.length}</strong> đầu việc
                </span>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setShowImportSystemModal(false)}
                    className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-extrabold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={importSelectedKeys.length === 0}
                    onClick={handleImportSelectedSystemItems}
                    className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm cursor-pointer"
                  >
                    Đưa vào kế hoạch ({importSelectedKeys.length})
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* OVERLAY MODAL: THÊM HOẶC SỬA HẠNG MỤC PQC */}
      <AnimatePresence>
        {showPqcModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 w-full max-w-xl max-h-[92dvh] shadow-2xl relative overflow-hidden flex flex-col"
            >
              <div className="bg-indigo-900 text-white px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0">
                <h3 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                  <Workflow className="w-4 h-4 shrink-0" />
                  {pqcModalMode === 'add' ? 'Thêm mới hạng mục kiểm soát PQC' : 'Cập nhật hạng mục kiểm soát PQC'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPqcModal(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg transition cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSavePqcItem} className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <div className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto">
                  <div className="px-3 py-2 bg-indigo-50 border border-indigo-200 rounded-lg text-xs text-indigo-900 font-bold flex items-center justify-between gap-2">
                    <span>Dòng xe đang áp dụng:</span>
                    <span className="bg-indigo-600 text-white px-2.5 py-0.5 rounded text-xs font-black">{pqcActiveModel}</span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Loại kiểm soát linh kiện hoặc công đoạn</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPqcFormType('incoming')}
                        className={`min-h-[42px] px-3 py-2 text-xs font-bold rounded-lg border flex items-center justify-center gap-2 transition-all cursor-pointer ${pqcFormType === 'incoming'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-400 font-black'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        <Cpu className="w-4 h-4 text-emerald-600 shrink-0" /> KT LK vào chuyền (Incoming)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPqcFormType('process')}
                        className={`min-h-[42px] px-3 py-2 text-xs font-bold rounded-lg border flex items-center justify-center gap-2 transition-all cursor-pointer ${pqcFormType === 'process'
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-400 font-black'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        <Wrench className="w-4 h-4 text-indigo-600 shrink-0" /> KT công đoạn (Process)
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Tên hạng mục & tiêu chí KCS</label>
                    <input
                      type="text"
                      required
                      placeholder="Nhập tên bục siết hoặc linh kiện (Ví dụ: Siết mẻ ốc bệ máy 40N, Đo dung sai chén bi...)"
                      value={pqcFormName}
                      onChange={(e) => setPqcFormName(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg border-slate-300 focus:outline-hidden focus:border-indigo-500 text-base sm:text-xs font-semibold placeholder-slate-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Tần suất đo kiểm thiết lập</label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: 3 lượt / ca, 100% lô cắm rút lạnh..."
                      value={pqcFormFrequency}
                      onChange={(e) => setPqcFormFrequency(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg border-slate-300 focus:outline-hidden focus:border-indigo-500 text-base sm:text-xs font-semibold placeholder-slate-400 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Chi tiết mô tả khuyến cáo kỹ thuật, SOP áp dụng hoặc đối sách lỗi</label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Mô tả kỹ phương pháp đo đạc, dùng thước cặp kẹp hay thử mô-men xoắn, mẻ keo bọc bảo dán, cách khắc phục lỗi..."
                      value={pqcFormExplanation}
                      onChange={(e) => setPqcFormExplanation(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg border-slate-300 focus:outline-hidden focus:border-indigo-500 text-base sm:text-xs font-semibold placeholder-slate-400"
                    />
                  </div>

                  {/* Phần gợi ý nhanh tinh xảo dựa trên lịch sử đã thêm hoặc Thư viện DKBike */}
                  {pqcHistorySuggestions.length > 0 && (
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80 space-y-2">
                      <div className="text-xs sm:text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 text-slate-600">⚡ Gợi ý nhanh từ lịch sử kiểm soát</span>
                        <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-bold uppercase tracking-wide shrink-0">Chạm để chọn</span>
                      </div>
                      <div className="max-h-[160px] overflow-y-auto space-y-1.5 pr-1 font-semibold">
                        {pqcHistorySuggestions.slice(0, 10).map((tpl, tIdx) => {
                          const isSavedHistory = Array.isArray(pqcSavedHistoryTemplates) && pqcSavedHistoryTemplates.some(hist =>
                            (hist.name || '').trim().toLowerCase() === (tpl.name || '').trim().toLowerCase() &&
                            hist.type === tpl.type
                          );

                          return (
                            <div
                              key={tIdx}
                              className="w-full rounded-lg bg-white hover:bg-slate-100 border border-slate-200/70 hover:border-indigo-400 transition text-xs sm:text-[11px] flex items-center justify-between gap-2 p-2 group"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setPqcFormType(tpl.type);
                                  setPqcFormName(tpl.name);
                                  setPqcFormFrequency(tpl.frequencyDesc);
                                  setPqcFormExplanation(tpl.explanation);
                                }}
                                className="text-left flex-1 flex flex-col gap-1 cursor-pointer min-w-0"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {tpl.type === 'incoming' ? (
                                    <span className="text-[10px] font-black uppercase tracking-wider px-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">Kho</span>
                                  ) : (
                                    <span className="text-[10px] font-black uppercase tracking-wider px-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">C.Đoạn</span>
                                  )}
                                  {isSavedHistory && (
                                    <span className="text-[10px] font-black uppercase tracking-wider px-1.5 bg-amber-100 text-amber-800 border border-amber-300 rounded shrink-0">Lịch sử</span>
                                  )}
                                  <span className="text-slate-800 line-clamp-1 flex-1 group-hover:text-indigo-950 font-bold">{tpl.name}</span>
                                  <span className="text-[10px] text-slate-500 font-mono font-bold shrink-0">⏱️ {tpl.frequencyDesc}</span>
                                </div>
                                <p className="text-xs sm:text-[10.5px] text-slate-500 font-normal line-clamp-1 italic text-left">{tpl.explanation}</p>
                              </button>

                              {isSavedHistory && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPqcSavedHistoryTemplates(prev =>
                                      prev.filter(hist => !(
                                        (hist.name || '').trim().toLowerCase() === (tpl.name || '').trim().toLowerCase() &&
                                        hist.type === tpl.type
                                      ))
                                    );
                                  }}
                                  className="opacity-100 md:opacity-0 md:group-hover:opacity-100 min-h-[34px] min-w-[34px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1 text-rose-500 hover:text-white hover:bg-rose-600 rounded-md transition duration-200 shrink-0 cursor-pointer"
                                  title="Xóa mẫu khỏi lịch sử"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="shrink-0 bg-white border-t border-slate-200 px-4 sm:px-6 py-3 pb-safe flex gap-2.5 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowPqcModal(false)}
                    className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-extrabold text-slate-600 hover:text-slate-800 bg-slate-100 rounded-xl shrink-0 cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial px-5 py-2 text-xs font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-sm transition shrink-0 cursor-pointer"
                  >
                    Lưu hạng mục
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* OVERLAY MODAL: PHÓNG TO CHI TIẾT PHÂN BAN (ZOOMED COLUMN VIEW) */}
      <AnimatePresence>
        {zoomedColumn && (() => {
          const details = getZoomedDetails();
          if (!details) return null;
          return (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-md">
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 p-4 sm:p-6 w-full max-w-5xl max-h-[92dvh] sm:max-h-[85vh] overflow-hidden flex flex-col shadow-2xl relative"
              >
                {/* Header */}
                <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-200 pb-3 sm:pb-4 mb-3 sm:mb-4 shrink-0">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="p-2 sm:p-2.5 bg-slate-100 rounded-xl shrink-0">
                      {details.icon}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-black uppercase text-slate-800 tracking-tight flex flex-wrap items-center gap-2">
                        <span className="truncate">{details.title}</span>
                        <span className="bg-indigo-100 text-indigo-700 text-xs font-mono font-black px-2.5 py-0.5 rounded-full shrink-0">
                          {details.tasks.length} tác vụ
                        </span>
                      </h3>
                      <p className="text-xs text-slate-500 font-semibold hidden sm:block">Xem bốc lớp tác vụ kích thước rộng rãi, bố cục lưới chi tiết chuẩn chỉ.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setZoomedColumn(null)}
                    className="min-h-[40px] px-3 py-2 hover:bg-slate-100 rounded-xl font-bold text-slate-600 hover:text-slate-950 transition duration-150 cursor-pointer flex items-center gap-1.5 border border-slate-200 sm:border-transparent sm:hover:border-slate-200 text-xs uppercase shrink-0"
                  >
                    <Minimize2 className="w-4 h-4 text-slate-500" /> Đóng
                  </button>
                </div>

                <ZoomedColumnContent
                  details={details}
                  zoomedColumn={zoomedColumn}
                  onToggle={handleToggleTaskStatus}
                  onDelete={handleDeleteTask}
                  onEdit={(task) => {
                    setZoomedColumn(null);
                    handleOpenEditModal(task);
                  }}
                  onDuplicate={(task) => {
                    setZoomedColumn(null);
                    handleDuplicateTask(task);
                  }}
                  onPushDailyLog={handlePushTaskToDailyLog}
                />
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

    </div>
  );
}

// Sub Component: Card Tác vụ Chất lượng — Hiện Mục tiêu, Cán bộ phụ trách, Cảnh báo quá hạn, Nhân bản & Đẩy BC ngày
function TaskCard({
  task,
  todayYmd,
  onToggle,
  onDelete,
  onEdit,
  onDuplicate,
  onPushDailyLog
}: {
  task: QualityTask;
  todayYmd?: string;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (task: QualityTask) => void;
  onDuplicate?: (task: QualityTask) => void;
  onPushDailyLog?: (task: QualityTask) => void;
  key?: string;
}) {
  const refToday = todayYmd || getLocalYmd(new Date());
  let deadlineDiffDays: number | null = null;
  if (task.status !== 'Completed' && task.deadline && /^\d{4}-\d{2}-\d{2}$/.test(task.deadline.trim())) {
    const d1 = new Date(`${refToday}T00:00:00`).getTime();
    const d2 = new Date(`${task.deadline.trim()}T00:00:00`).getTime();
    if (!isNaN(d1) && !isNaN(d2)) {
      deadlineDiffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
    }
  }
  const isOverdue = deadlineDiffDays !== null && deadlineDiffDays < 0;
  const isDueSoon = deadlineDiffDays !== null && deadlineDiffDays >= 0 && deadlineDiffDays <= 1;

  return (
    <div
      className={`rounded-xl p-3.5 shadow-xs hover:shadow-md transition-all duration-200 relative group space-y-2 border-2 ${
        isOverdue
          ? 'bg-rose-50/30 border-rose-300 hover:border-rose-400'
          : isDueSoon
            ? 'bg-amber-50/20 border-amber-300 hover:border-amber-400'
            : 'bg-white border-slate-200 hover:border-blue-400'
      }`}
    >
      {/* Hàng 1: Mức ưu tiên + Cảnh báo hạn + Nút thao tác */}
      <div className="flex justify-between items-center gap-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <span
            title={task.priority === 'High' ? 'Mức A — Khẩn cấp' : task.priority === 'Medium' ? 'Mức B — Trung bình' : 'Mức C — Thấp'}
            className={`px-2 py-0.5 text-xs sm:text-[10px] font-black uppercase rounded-md border ${
              task.priority === 'High'
                ? 'bg-rose-50 border-rose-300 text-rose-700'
                : task.priority === 'Medium'
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-slate-100 border-slate-300 text-slate-600'
            }`}
          >
            {task.priority === 'High' ? 'A' : task.priority === 'Medium' ? 'B' : 'C'}
          </span>
          {isOverdue && (
            <span className="px-1.5 py-0.5 text-xs sm:text-[9.5px] font-extrabold rounded-md bg-rose-600 text-white">
              Quá hạn {Math.abs(deadlineDiffDays!)} ngày
            </span>
          )}
          {!isOverdue && isDueSoon && (
            <span className="px-1.5 py-0.5 text-xs sm:text-[9.5px] font-extrabold rounded-md bg-amber-500 text-white">
              {deadlineDiffDays === 0 ? 'Hạn hôm nay' : 'Còn 1 ngày'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-90 group-hover:opacity-100 transition-opacity">
          {onPushDailyLog && (
            <button
              type="button"
              onClick={() => onPushDailyLog(task)}
              className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 sm:p-1 text-emerald-700 hover:bg-emerald-50 rounded-lg sm:rounded transition cursor-pointer"
              title="Đẩy sang Báo cáo ngày QLCL"
            >
              <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          )}
          {onDuplicate && (
            <button
              type="button"
              onClick={() => onDuplicate(task)}
              className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 sm:p-1 text-blue-600 hover:bg-blue-50 rounded-lg sm:rounded transition cursor-pointer"
              title="Nhân bản tác vụ này"
            >
              <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(task)}
            className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 sm:p-1 text-blue-600 hover:bg-blue-50 rounded-lg sm:rounded transition cursor-pointer"
            title="Sửa tác vụ"
          >
            <Edit className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 sm:p-1 text-rose-600 hover:bg-rose-50 rounded-lg sm:rounded transition cursor-pointer"
            title="Xóa tác vụ"
          >
            <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      </div>

      {/* Hàng 2: Nội dung công việc */}
      <div className="text-sm sm:text-xs font-extrabold text-slate-900 leading-snug">
        {task.title}
      </div>

      {/* Hàng 3: Mục tiêu cần đạt */}
      {task.target && (
        <div className="text-xs sm:text-[11px] font-semibold text-blue-900 bg-blue-50/80 border border-blue-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5 leading-snug">
          <Target className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
          <span><strong className="text-blue-700">Mục tiêu:</strong> {task.target}</span>
        </div>
      )}

      {/* Hàng 4: Người phụ trách (tên ngắn gọn) + Model / NCC */}
      <div className="flex flex-wrap items-center gap-1.5">
        {task.assignee && (
          <span
            className="inline-flex items-center gap-1 text-xs sm:text-[10px] font-extrabold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-300"
            title={`Phụ trách: ${task.assignee}`}
          >
            <User className="w-3 h-3 text-blue-600 shrink-0" />
            {formatShortAssignees(task.assignee)}
          </span>
        )}
        {task.modelOrSupplier && (
          <span className="inline-flex items-center gap-1 text-xs sm:text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
            {task.modelOrSupplier}
          </span>
        )}
        {task.pushedToDailyLogDate && (
          <span className="inline-flex items-center gap-1 text-xs sm:text-[9.5px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
            ✓ Đã đẩy BC ({task.pushedToDailyLogDate})
          </span>
        )}
      </div>

      {/* Ghi chú tiến độ (nếu có) */}
      {task.notes && (
        <div className="text-xs sm:text-[10.5px] text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 italic leading-snug">
          {task.notes}
        </div>
      )}

      <div className="h-px bg-slate-200/80"></div>

      {/* Hàng cuối: Hạn chót + Nút đổi trạng thái */}
      <div className="flex justify-between items-center gap-2">
        <div className="space-y-0.5">
          <span className="text-xs sm:text-[10px] text-slate-500 block font-medium">Hạn chót:</span>
          <span className={`text-xs sm:text-[10.5px] font-mono font-extrabold block ${isOverdue ? 'text-rose-700' : 'text-slate-700'}`}>
            {task.deadline}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onToggle(task.id)}
          className={`min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 text-xs sm:text-[10.5px] font-extrabold rounded-lg transition-all border flex items-center gap-1 cursor-pointer ${
            task.status === 'Completed'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
              : task.status === 'In_Progress'
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          {task.status === 'Completed' ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-emerald-600" /> Đã xong
            </>
          ) : task.status === 'In_Progress' ? (
            <>
              <Clock className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-amber-600" /> Đang làm
            </>
          ) : (
            <>Chưa làm</>
          )}
        </button>
      </div>
    </div>
  );
}

// Sub Component: Zoomed Column content with live search
function ZoomedColumnContent({
  details,
  zoomedColumn,
  onToggle,
  onDelete,
  onEdit,
  onDuplicate,
  onPushDailyLog
}: {
  details: { title: string; tasks: QualityTask[]; icon: any };
  zoomedColumn: 'backlog' | 'capa' | 'ptsp' | 'coordination' | 'eco';
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (task: QualityTask) => void;
  onDuplicate?: (task: QualityTask) => void;
  onPushDailyLog?: (task: QualityTask) => void;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'grid' : 'list'
  );

  const filteredTasks = useMemo(() => {
    return details.tasks.filter(t =>
      (t.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.assignee || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.modelOrSupplier || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [details.tasks, searchTerm]);

  const groupedTasks = useMemo(() => {
    const groups: { [key: string]: QualityTask[] } = {};

    filteredTasks.forEach(task => {
      let groupName = '';
      if (zoomedColumn === 'backlog') {
        const assignee = (task.assignee || '').trim();
        if (assignee === 'Nguyễn Xuân Thao') {
          groupName = 'Ban Chỉ Đạo & Giám Sát QLCL (QA/QC Head)';
        } else if (assignee === 'Đoàn Anh Hùng') {
          groupName = 'Phân Ban Kiểm Tra Linh Kiện Đầu Vào (IQC)';
        } else if (assignee === 'Hoàng Văn Phấn') {
          groupName = 'Phân Ban Kiểm Soát Lắp Ráp (PQC)';
        } else if (assignee === 'Hà Khắc Việt' || assignee === 'Liễu Tùng Lâm' || assignee === 'Lành Xuân Hải') {
          groupName = 'Phân Ban Kiểm Tra Đầu Ra (OQC)';
        } else if (assignee === 'Nguyễn Văn Diệm') {
          groupName = 'Phân Ban Giám Sát Quy Trình (SQC/IQC)';
        } else if (assignee === 'Trần Thế Quảng') {
          groupName = 'Nhân viên kỹ thuật (QLCL)';
        } else {
          groupName = 'Phân ban tác vụ khác / Chưa phân loại';
        }
      } else if (zoomedColumn === 'capa') {
        let model = (task.modelOrSupplier || '').trim();
        if (model.includes('|')) {
          model = model.split('|')[0].trim();
        }
        groupName = model ? `Dòng xe ${model}` : 'Chung / Các dòng xe khác';
      } else if (zoomedColumn === 'ptsp') {
        let model = (task.modelOrSupplier || '').trim();
        if (model.includes('|')) {
          model = model.split('|')[0].trim();
        }
        groupName = model ? `Dòng xe mới ${model}` : 'Chung / Mẫu xe thử nghiệm khác';
      } else if (zoomedColumn === 'coordination') {
        const titleLower = (task.title || '').toLowerCase();
        const refLower = (task.modelOrSupplier || '').toLowerCase();

        if (titleLower.includes('mua hàng') || refLower.includes('mua hàng') || titleLower.includes('ncc') || refLower.includes('nhà cung cấp')) {
          groupName = 'Phòng Mua Hàng (Purchasing) & Nhà Cung Cấp';
        } else if (titleLower.includes('kỹ thuật') || titleLower.includes('ptsp') || titleLower.includes('r&d') || titleLower.includes('thiết kế') || titleLower.includes('phát triển')) {
          groupName = 'Phòng Kỹ Thuật Công Nghệ & R&D';
        } else if (titleLower.includes('sản xuất') || titleLower.includes('lắp ráp') || titleLower.includes('xưởng') || titleLower.includes('hàn') || titleLower.includes('sơn')) {
          groupName = 'Xưởng Sản Xuất (Lắp ráp / Hàn / Sơn)';
        } else if (titleLower.includes('bảo hành') || titleLower.includes('khách hàng') || titleLower.includes('đại lý') || titleLower.includes('dịch vụ')) {
          groupName = 'Phòng Dịch Vụ Khách Hàng & Bảo Hành';
        } else if (titleLower.includes('kho') || titleLower.includes('vận chuyển') || titleLower.includes('vật tư')) {
          groupName = 'Phòng Logistics & Quản Lý Kho';
        } else {
          groupName = 'Phối Hợp Liên Ban QLCL (DK QMS)';
        }
      } else if (zoomedColumn === 'eco') {
        let model = (task.modelOrSupplier || '').trim();
        if (model.includes('|')) {
          model = model.split('|')[0].trim();
        }
        groupName = model ? `Dòng xe cải tiến ${model}` : 'Chung / Các hạng mục cải tiến khác';
      } else {
        groupName = 'Khác';
      }

      if (!groups[groupName]) {
        groups[groupName] = [];
      }
      groups[groupName].push(task);
    });

    let orderedKeys: string[] = [];
    if (zoomedColumn === 'backlog') {
      orderedKeys = [
        'Ban Chỉ Đạo & Giám Sát QLCL (QA/QC Head)',
        'Phân Ban Kiểm Tra Linh Kiện Đầu Vào (IQC)',
        'Phân Ban Kiểm Soát Lắp Ráp (PQC)',
        'Phân Ban Kiểm Tra Đầu Ra (OQC)',
        'Phân Ban Giám Sát Quy Trình (SQC/IQC)',
        'Phân ban tác vụ khác / Chưa phân loại'
      ];
    } else if (zoomedColumn === 'coordination') {
      orderedKeys = [
        'Xưởng Sản Xuất (Lắp ráp / Hàn / Sơn)',
        'Phòng Kỹ Thuật Công Nghệ & R&D',
        'Phòng Mua Hàng (Purchasing) & Nhà Cung Cấp',
        'Phòng Logistics & Quản Lý Kho',
        'Phòng Dịch Vụ Khách Hàng & Bảo Hành',
        'Phối Hợp Liên Ban QLCL (DK QMS)'
      ];
    } else {
      orderedKeys = Object.keys(groups).sort((a, b) => {
        if (a.startsWith('Chung')) return 1;
        if (b.startsWith('Chung')) return -1;
        return a.localeCompare(b, 'vi');
      });
    }

    const list: Array<{ groupName: string; tasks: QualityTask[] }> = [];

    const sortTasksByDeadline = (taskList: QualityTask[]) => {
      return [...taskList].sort((a, b) => {
        const dA = a.deadline || '';
        const dB = b.deadline || '';
        if (!dA && !dB) return 0;
        if (!dA) return 1;
        if (!dB) return -1;
        const dateA = new Date(dA).getTime();
        const dateB = new Date(dB).getTime();
        const isAValid = !isNaN(dateA);
        const isBValid = !isNaN(dateB);
        if (isAValid && isBValid) {
          return dateA - dateB;
        }
        return dA.localeCompare(dB);
      });
    };

    orderedKeys.forEach(key => {
      if (groups[key] && groups[key].length > 0) {
        list.push({
          groupName: key,
          tasks: sortTasksByDeadline(groups[key])
        });
      }
    });

    Object.keys(groups).forEach(key => {
      if (!orderedKeys.includes(key) && groups[key] && groups[key].length > 0) {
        list.push({
          groupName: key,
          tasks: sortTasksByDeadline(groups[key])
        });
      }
    });

    return list;
  }, [filteredTasks, zoomedColumn]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden space-y-4">
      {/* Search Filter bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <input
          type="text"
          placeholder="Lọc nhanh tác vụ chất lượng (Tìm theo tiêu đề, người phụ trách, model...)"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 w-full px-4 py-2 border border-slate-200 rounded-xl text-base sm:text-xs font-semibold text-slate-700 bg-slate-50/50 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
        />
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-end">
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 border border-slate-200 rounded-lg bg-white transition hover:bg-slate-50 cursor-pointer"
            >
              Xoá lọc
            </button>
          )}

          <div className="bg-slate-100 p-0.5 rounded-lg flex items-center border border-slate-200 shrink-0">
            <button
              onClick={() => setViewMode('grid')}
              className={`px-2.5 py-1 rounded-md text-xs font-black transition flex items-center gap-1 cursor-pointer ${viewMode === 'grid'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
              title="Xem dạng lưới"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Dạng lưới</span>
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1 rounded-md text-xs font-black transition flex items-center gap-1 cursor-pointer ${viewMode === 'list'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
              title="Xem dạng danh sách"
            >
              <List className="w-3.5 h-3.5" />
              <span>Dạng danh sách</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid or List View of Grouped Tasks */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-6">
        {groupedTasks.length === 0 ? (
          <div className="py-20 text-center text-slate-400 text-xs border border-dashed border-slate-200 bg-slate-50 rounded-2xl font-bold">
            Không tìm thấy tác vụ chất lượng nào khớp với từ khoá tìm kiếm.
          </div>
        ) : (
          groupedTasks.map((group) => (
            <div key={group.groupName} className="border border-slate-200 rounded-xl bg-slate-50/40 p-3 sm:p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 mb-2">
                <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shrink-0"></span>
                  {group.groupName}
                </h4>
                <span className="bg-indigo-100 text-indigo-700 text-[10px] font-mono font-black px-2.5 py-0.5 rounded-full shrink-0">
                  {group.tasks.length} tác vụ
                </span>
              </div>

              {viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {group.tasks.map(task => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onToggle={onToggle}
                      onDelete={onDelete}
                      onEdit={onEdit}
                      onDuplicate={onDuplicate}
                      onPushDailyLog={onPushDailyLog}
                    />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-xs">
                  <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        <th scope="col" className="w-[80px] px-4 py-2.5 text-left text-[10px] font-black uppercase text-slate-500 tracking-wider whitespace-nowrap">Ưu tiên</th>
                        <th scope="col" className="min-w-[450px] px-4 py-2.5 text-left text-[10px] font-black uppercase text-slate-500 tracking-wider">Nội dung công việc</th>
                        <th scope="col" className="px-4 py-2.5 text-left text-[10px] font-black uppercase text-slate-500 tracking-wider whitespace-nowrap">Người phụ trách</th>
                        <th scope="col" className="px-4 py-2.5 text-left text-[10px] font-black uppercase text-slate-500 tracking-wider whitespace-nowrap">Hạn chót</th>
                        <th scope="col" className="px-4 py-2.5 text-left text-[10px] font-black uppercase text-slate-500 tracking-wider whitespace-nowrap">Trạng thái</th>
                        <th scope="col" className="w-[80px] px-4 py-2.5 text-right text-[10px] font-black uppercase text-slate-500 tracking-wider whitespace-nowrap">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {group.tasks.map(task => (
                        <tr key={task.id} className="hover:bg-slate-50/50 transition duration-150">
                          {/* Priority */}
                          <td className="whitespace-nowrap px-4 py-3">
                              <span
                                title={task.priority === 'High' ? 'Mức A — Khẩn cấp' : task.priority === 'Medium' ? 'Mức B — Trung bình' : 'Mức C — Thấp'}
                                className={`inline-flex items-center justify-center w-6 h-5 text-[11px] font-black uppercase rounded-md border ${task.priority === 'High'
                                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                                  : task.priority === 'Medium'
                                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}>
                                {task.priority === 'High' ? 'A' : task.priority === 'Medium' ? 'B' : 'C'}
                              </span>
                          </td>
                          {/* Title & Target */}
                          <td className="px-4 py-3 text-xs font-extrabold text-slate-900 leading-snug min-w-[450px]">
                            <div>{task.title}</div>
                            {task.target && (
                              <div className="mt-1 text-[11px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded px-2 py-0.5 inline-block">
                                Mục tiêu: {task.target}
                              </div>
                            )}
                          </td>
                          {/* Assignee */}
                          <td className="whitespace-nowrap px-4 py-3 text-[11px] text-slate-700 font-bold" title={task.assignee || ''}>
                            {formatShortAssignees(task.assignee) || 'Phòng QLCL'}
                          </td>
                          {/* Deadline */}
                          <td className="whitespace-nowrap px-4 py-3 text-[10.5px] font-mono text-slate-500 font-extrabold">
                            {task.deadline}
                          </td>
                          {/* Status */}
                          <td className="whitespace-nowrap px-4 py-3">
                            <button
                              onClick={() => onToggle(task.id)}
                              className={`px-2.5 py-1 text-[9.5px] font-black rounded-md transition-all border flex items-center gap-1 cursor-pointer ${task.status === 'Completed'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : task.status === 'In_Progress'
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100/80'
                                }`}
                            >
                              {task.status === 'Completed' ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Đã xong
                                </>
                              ) : task.status === 'In_Progress' ? (
                                <>
                                  <Clock className="w-3 h-3 text-amber-500 animate-pulse" /> Đang làm
                                </>
                              ) : (
                                <>
                                  Chưa làm
                                </>
                              )}
                            </button>
                          </td>
                          {/* Actions */}
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1 justify-end">
                              <button
                                onClick={() => onEdit(task)}
                                className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded transition duration-150 cursor-pointer"
                                title="Sửa đổi tác vụ chất lượng"
                              >
                                <Edit className="w-3.5 h-3.5 text-indigo-600" />
                              </button>
                              <button
                                onClick={() => onDelete(task.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded transition duration-150 cursor-pointer"
                                title="Xoá bỏ tác vụ"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

