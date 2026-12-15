import { SupplierProductionAudit } from './types';

// Dòng linh kiện chi tiết trong 1 phiếu nhập kho Ecount (PNK)
export interface IQCLineItem {
  lineNo: number;
  partCode: string;        // Mã mặt hàng Ecount
  partName: string;        // Tên mặt hàng
  spec?: string;           // Thông số
  unit?: string;           // Đơn vị
  qty: number;             // Số lượng nhập
  aqlGroup?: string;       // Nhóm AQL (cùng tên khác màu gộp chung)
  sampleQty: number;       // Số mẫu kiểm phân bổ cho dòng
  failedQty: number;       // Số lỗi phát hiện
  defectType?: string;     // Loại lỗi
  defectDetail?: string;   // Mô tả lỗi
  result: 'Đạt' | 'Lỗi';
  imageUrls?: string[];    // Ảnh minh chứng (đã nén)
}

export interface IQCRecord {
  id: string;
  date: string;
  supplierId: string;
  supplierName: string;
  content: string;
  totalQty: number;
  checkedQty: number;
  checkedBy: string;
  failedQty: number;
  defectRate: number;
  itemSummary: string;
  result: 'Đạt' | 'Lỗi';
  defectDetail?: string;
  imageUrl?: string;
  imageUrls?: string[];
  updatedAt?: string;
  ecountVoucherNo?: string;  // Số phiếu Ecount (VD: PNK 11005)
  items?: IQCLineItem[];     // Chi tiết từng dòng linh kiện (optional - phiếu cũ không có)
}

export type PqcZoneName =
  | 'Tổ hợp Khung'
  | 'Tổ hợp Điện'
  | 'Tổ hợp Nhựa'
  | 'KCS & Hỗ trợ chuyền';

export type PqcCheckType =
  | 'Kiểm 1,5 giờ đầu lệnh'
  | 'Tuần tra công đoạn'
  | 'Tái kiểm sau dừng trạm'
  | 'Ghi nhận sự cố';

export interface PqcStationOption {
  code: string;
  zone: PqcZoneName;
  name: string;
  fullLabel: string;
}

export const PQC_DEFAULT_STATIONS: PqcStationOption[] = [
  // Tổ hợp Khung
  { code: 'BK', zone: 'Tổ hợp Khung', name: 'Bốc khung', fullLabel: 'Bốc khung' },
  { code: 'LC01', zone: 'Tổ hợp Khung', name: 'Kiểm tra số khung, ép bát phốt', fullLabel: 'Lắp chính 01 — Kiểm tra số khung, ép bát phốt' },
  { code: 'LC02', zone: 'Tổ hợp Khung', name: 'Lắp trục giữa, nhông', fullLabel: 'Lắp chính 02 — Lắp trục giữa, nhông' },
  { code: 'LC03', zone: 'Tổ hợp Khung', name: 'Lắp chắn càng sau, chân chống', fullLabel: 'Lắp chính 03 — Lắp chắn càng sau, chân chống' },
  { code: 'LC04', zone: 'Tổ hợp Khung', name: 'Lắp xích, động cơ, lò xo chân chống', fullLabel: 'Lắp chính 04 — Lắp xích, động cơ, lò xo chân chống' },
  { code: 'LC05', zone: 'Tổ hợp Khung', name: 'Đi dây tổng, lắp cổ phốt, khay AQ', fullLabel: 'Lắp chính 05 — Đi dây tổng, lắp cổ phốt, khay AQ' },
  { code: 'LP01', zone: 'Tổ hợp Khung', name: 'Lắp lốp vành trước, động cơ, đĩa', fullLabel: 'Lắp phụ 01 — Lắp lốp vành trước, động cơ, đĩa' },
  { code: 'LP02', zone: 'Tổ hợp Khung', name: 'Lắp lốp vành trước, động cơ, đĩa', fullLabel: 'Lắp phụ 02 — Lắp lốp vành trước, động cơ, đĩa' },
  { code: 'LP03', zone: 'Tổ hợp Khung', name: 'Chuẩn bị cụm càng trước, chắn bùn trước', fullLabel: 'Lắp phụ 03 — Chuẩn bị cụm càng trước, chắn bùn trước' },

  // Tổ hợp Điện
  { code: 'LC06', zone: 'Tổ hợp Điện', name: 'Lắp IC, dây động cơ', fullLabel: 'Lắp chính 06 — Lắp IC, dây động cơ' },
  { code: 'LC07', zone: 'Tổ hợp Điện', name: 'Lắp đổi nguồn, ghi đông, khay AQ, sắt bắt khóa cốp', fullLabel: 'Lắp chính 07 — Lắp đổi nguồn, ghi đông, khay AQ, sắt bắt khóa cốp' },
  { code: 'LC08', zone: 'Tổ hợp Điện', name: 'Lắp dây phanh, cụm tay phanh, nhựa ốp đầu cuối', fullLabel: 'Lắp chính 08 — Lắp dây phanh, cụm tay phanh, nhựa ốp đầu cuối' },
  { code: 'LC09', zone: 'Tổ hợp Điện', name: 'Cắm rắc dây tổng', fullLabel: 'Lắp chính 09 — Cắm rắc dây tổng' },
  { code: 'LC10', zone: 'Tổ hợp Điện', name: 'Lắp còi, khóa điện, attomat', fullLabel: 'Lắp chính 10 — Lắp còi, khóa điện, attomat' },
  { code: 'LP04', zone: 'Tổ hợp Điện', name: 'Chuẩn bị cụm ghi đông, đồng hồ, đèn pha, xi nhan, phản quang, đèn soi biển', fullLabel: 'Lắp phụ 04 — Chuẩn bị cụm ghi đông, đồng hồ, đèn pha, xi nhan trước, phản quang, đèn soi biển' },

  // Tổ hợp Nhựa
  { code: 'LC11', zone: 'Tổ hợp Nhựa', name: 'Làm số khung, số máy, lắp nhựa chắn xích, chắn bùn sau', fullLabel: 'Lắp chính 11 — Làm số khung, số máy, lắp nhựa chắn xích, chắn bùn sau' },
  { code: 'LC12', zone: 'Tổ hợp Nhựa', name: 'Lắp ủ đầu, kiểm tra hệ thống điện', fullLabel: 'Lắp chính 12 — Lắp ủ đầu, kiểm tra hệ thống điện' },
  { code: 'LC13', zone: 'Tổ hợp Nhựa', name: 'Lắp cụm sườn xe phải, sắt chắn nước', fullLabel: 'Lắp chính 13 — Lắp cụm sườn xe phải, sắt chắn nước' },
  { code: 'LC14', zone: 'Tổ hợp Nhựa', name: 'Lắp cụm sườn xe trái', fullLabel: 'Lắp chính 14 — Lắp cụm sườn xe trái' },
  { code: 'LC15', zone: 'Tổ hợp Nhựa', name: 'Lắp yếm sau, sườn sàn, móc treo, phản quang trái', fullLabel: 'Lắp chính 15 — Lắp yếm sau, sườn sàn, móc treo, phản quang trái' },
  { code: 'LC16', zone: 'Tổ hợp Nhựa', name: 'Lắp yếm trước P, để chân P, tay xách', fullLabel: 'Lắp chính 16 — Lắp yếm trước P, để chân P, tay xách' },
  { code: 'LC17', zone: 'Tổ hợp Nhựa', name: 'Lắp gầm, yếm trước, ốp càng trái, đùi, để chân trái', fullLabel: 'Lắp chính 17 — Lắp gầm, yếm trước, ốp càng trái, đùi, để chân trái' },
  { code: 'LC18', zone: 'Tổ hợp Nhựa', name: 'Lắp cụm cốp yên, đùi phải', fullLabel: 'Lắp chính 18 — Lắp cụm cốp yên, đùi phải' },
  { code: 'LP05', zone: 'Tổ hợp Nhựa', name: 'Chuẩn bị cụm chắn bùn sau, nhựa ốp bụng', fullLabel: 'Lắp phụ 05 — Chuẩn bị cụm chắn bùn sau, nhựa ốp bụng' },
  { code: 'LP06', zone: 'Tổ hợp Nhựa', name: 'Chuẩn bị cụm sườn', fullLabel: 'Lắp phụ 06 — Chuẩn bị cụm sườn' },
  { code: 'LP07', zone: 'Tổ hợp Nhựa', name: 'Chuẩn bị yếm trước, cốp yên', fullLabel: 'Lắp phụ 07 — Chuẩn bị yếm trước, cốp yên' },

  // KCS & Hỗ trợ chuyền
  { code: 'KCS1', zone: 'KCS & Hỗ trợ chuyền', name: 'KT điện, thử phụ kiện', fullLabel: 'KCS1 — KT điện, thử phụ kiện' },
  { code: 'KCS2', zone: 'KCS & Hỗ trợ chuyền', name: 'KT ngoại quan', fullLabel: 'KCS2 — KT ngoại quan' },
  { code: 'QLDC', zone: 'KCS & Hỗ trợ chuyền', name: 'Quản lý dây chuyền', fullLabel: 'Quản lý dây chuyền' },
  { code: 'SC', zone: 'KCS & Hỗ trợ chuyền', name: 'Sửa chữa', fullLabel: 'Sửa chữa' }
];

export const PQC_DEFAULT_SHARED_PERSONNEL: string[] = [
  'Nguyễn Xuân Thao',
  'Hà Khắc Việt',
  'Hoàng Văn Phấn',
  'Đoàn Anh Hùng',
  'Trần Thế Quảng',
  'Nguyễn Văn Diệm',
  'Tân',
  'Thể'
];

export interface PQCRecord {
  id: string;
  lsx: string;
  model: string;
  date: string;
  checkTime?: string;          // Giờ kiểm tra thực tế (HH:mm)
  checkType?: PqcCheckType;    // Kiểm 1,5 giờ đầu lệnh | Tuần tra công đoạn | Tái kiểm sau dừng trạm | Ghi nhận sự cố
  zone?: PqcZoneName;          // Tổ hợp Khung | Tổ hợp Điện | Tổ hợp Nhựa | KCS & Hỗ trợ chuyền
  stage?: string;              // Trạm công đoạn chi tiết theo Lưu đồ lắp ráp
  qty: number;                 // SLLR xe của lệnh SX
  sampleQty?: number;          // Số lượng xe kiểm tra mẫu trong lượt
  failedQty?: number;          // Số lượng xe phát hiện lỗi trong lượt
  checkedBy: string;           // Người kiểm tra (dùng chung danh sách cố định)
  auditedPerson?: string;      // Người được kiểm tra / Phụ trách trạm (dùng chung danh sách cố định)
  result?: 'Đạt' | 'Không đạt';// Kết luận lượt kiểm tra
  findings: string;            // Nội dung ghi nhận / lỗi phát hiện
  rootCause?: string;          // Nguyên nhân gốc (khóa QA03)
  treatment?: string;          // Biện pháp khắc phục / hướng xử lý
  repeatCount?: number;        // Số lần lỗi lặp cùng LSX + Trạm
  stationStopped?: boolean;    // Cờ kích hoạt quy tắc 3 lỗi lặp dừng trạm
  stopTime?: string;           // Giờ dừng trạm
  resumeTime?: string;         // Giờ xác nhận cho chạy lại trạm
  resumedBy?: string;          // Người xác nhận mở lại trạm
  status: 'Đang cải tiến' | 'Đã cải tiến' | 'Đạt hoàn toàn';
  imageUrl?: string;
  imageUrls?: string[];
  updatedAt?: string;
}

export interface OQCRecord {
  id: string;
  partCode: string;
  serialNo: string;
  chassisNo?: string;
  engineNo?: string;
  model: string;
  color: string;
  status: 'Đạt' | 'Lỗi' | 'Chưa kiểm tra';
  passFlag?: number;
  defectDetail: string;
  failedCount: number;
  rootCause: string;
  defectCauseDetail?: string;
  lsx: string;
  checkTime: string;
  date: string;
  month: number;
  year: number;
  totalLsr?: number;
  totalLlr: number;
  checkedBy?: string;
  imageUrl?: string;
  evaluation?: string;
  treatment?: string;
  oldColor?: string;
  oldModel?: string;
  colorChangeDate?: string;
  isColorChanged?: boolean;
  isStatusChanged?: boolean;
  updatedAt?: string;
  createdAt?: string;
}

export interface OqcColorChangeRecord {
  id: string;
  serialNo: string;
  model: string;
  oldColor: string;
  newColor: string;
  date: string; // dd/mm/yyyy
  flag?: string | boolean;
  createdAt?: string;
  note?: string;
  oldModel?: string;
  newModel?: string;
  changeType?: 'color' | 'status' | 'both';
}

export * from './oqcPartCodesData';
import type { DKBikeModel } from './types';
import { INITIAL_OQC_PART_CODES, OqcPartCodeItem } from './oqcPartCodesData';

export const INITIAL_IQC_DATA: IQCRecord[] = [];
export const INITIAL_PQC_DATA: PQCRecord[] = [];
export const INITIAL_OQC_DATA: OQCRecord[] = [];

export const INITIAL_SUPPLIER_AUDITS: SupplierProductionAudit[] = [];

function parsePartCodeUpdatedAtMs(val: unknown): number {
  const s = String(val || '').trim();
  if (!s) return 0;
  const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dm) {
    return Date.UTC(parseInt(dm[3], 10), parseInt(dm[2], 10) - 1, parseInt(dm[1], 10));
  }
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : 0;
}

/** Deduplicate Bảng mã xe by trimmed uppercase partCode, keeping the newest entry. */
export function deduplicateOqcPartCodes<T extends Record<string, any>>(records: T[]): T[] {
  if (!Array.isArray(records)) return [];
  const seen = new Map<string, T>();
  records.forEach((rawItem, idx) => {
    if (!rawItem || typeof rawItem !== 'object') return;
    const item =
      String(rawItem.model || '').trim().toLowerCase() === 'dk nova' &&
      /^dk\s+nova\s*x\b/i.test(String(rawItem.nameWithColor || '').trim())
        ? { ...rawItem, model: 'DK Nova X' }
        : rawItem;
    const code = String(item.partCode || item.code || '').trim().toUpperCase();
    const key = code || `__ID_${String(item.id || idx).trim()}`;
    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, item);
      return;
    }
    const existingTs = parsePartCodeUpdatedAtMs(existing.updatedAt);
    const nextTs = parsePartCodeUpdatedAtMs(item.updatedAt);
    if (nextTs >= existingTs) {
      seen.set(key, item);
    }
  });
  return Array.from(seen.values());
}

/**
 * Suy ra danh sách Dòng xe (DKBikeModel[]) chuẩn duy nhất từ Bảng mã xe & Màu sắc OQC (dk_oqc_part_codes).
 * Mọi dropdown chọn Model xe trên toàn hệ thống (CAPA, ECO, Phản ánh KH, BM-KTTD-01, Kế hoạch, IQC/PQC/OQC, /lk...)
 * đều dùng chung nguồn chuẩn duy nhất này.
 */
export function deriveMasterModelsFromOqcPartCodes(
  partCodes?: OqcPartCodeItem[] | null
): DKBikeModel[] {
  const source =
    Array.isArray(partCodes) && partCodes.length > 0
      ? deduplicateOqcPartCodes(partCodes)
      : deduplicateOqcPartCodes(INITIAL_OQC_PART_CODES);

  const uniqueMap = new Map<string, { name: string; code: string }>();
  source.forEach((item) => {
    const rawName = String(item?.model || '').trim();
    if (!rawName) return;
    const key = rawName.toLowerCase().replace(/\s+/g, ' ');
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, {
        name: rawName,
        code: String(item?.partCode || '').trim(),
      });
    }
  });

  const sorted = Array.from(uniqueMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' })
  );

  return sorted.map((entry, idx) => ({
    id: `MDL-${String(idx + 1).padStart(2, '0')}`,
    name: entry.name,
    code: entry.code || undefined,
    status: 'Đang sản xuất',
    releaseYear: 2026,
  }));
}

