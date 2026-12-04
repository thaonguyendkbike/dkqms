import XLSXStyle from 'xlsx-js-style';
import { IQCLineItem, IQCRecord } from '../qualityTestData';
import { calculateAQLSample } from './aqlUtils';

// Tiêu chuẩn AQL mặc định của DKBike cho IQC
export const IQC_DEFAULT_AQL = 1.5 as const;
export const IQC_DEFAULT_LEVEL = 'II' as const;

// Giới hạn ảnh toàn phiếu để document Firestore < 1MB (mỗi ảnh nén ~30KB)
export const IQC_MAX_ITEM_IMAGES_PER_RECORD = 20;
export const IQC_MAX_IMAGES_PER_LINE = 2;

export const IQC_DEFECT_TYPES = [
  'Trầy xước',
  'Sai màu / lệch màu',
  'Nứt / vỡ',
  'Biến dạng / cong vênh',
  'Sai kích thước',
  'Bavia / ba via',
  'Lỗi sơn / bong tróc',
  'Rỉ sét / oxy hóa',
  'Thiếu chi tiết',
  'Sai mã / nhầm hàng',
  'Thiếu số lượng',
  'Lỗi chức năng',
  'Bẩn / dính tạp chất',
  'Lỗi đóng gói'
];

/** Lấy tên nhóm AQL: cùng tên khác màu gộp chung (bỏ phần sau dấu " - ") */
export const getAqlGroupName = (partName: string): string => {
  const name = (partName || '').trim();
  if (!name) return '';
  const idx = name.indexOf(' - ');
  return (idx > 0 ? name.slice(0, idx) : name).trim();
};

const parseNum = (raw: string | undefined): number => {
  if (!raw) return 0;
  let cleaned = String(raw).replace(/\s/g, '').trim();
  cleaned = cleaned.replace(/\.00$/, '');
  if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '');
  } else {
    cleaned = cleaned.replace(/,/g, '');
  }
  const n = parseFloat(cleaned);
  return isNaN(n) ? 0 : n;
};

/** Kiểm tra dòng chi phí khác trên phiếu Ecount (mã L777777777 / Chi phí khác) cần loại bỏ tự động */
export const isExcludedEcountExpenseLine = (code: string, name: string): boolean => {
  const c = (code || '').trim().toUpperCase();
  const n = (name || '').trim().toLowerCase();
  if (c === 'L777777777' || c.startsWith('L7777777')) return true;
  if (n.includes('l777777777')) return true;
  if (n.startsWith('chi phí khác')) return true;
  return false;
};

/**
 * Phân tích bảng chi tiết linh kiện trong phiếu copy/paste từ Ecount.
 * Thứ tự cột chuẩn:
 * STT | Mã hàng | Tên mặt hàng | Đơn vị | Số lượng | Gia mua | Thành tiền | Ghi chú | Q. lý
 * (Hỗ trợ cả trường hợp có hoặc không có cột STT / dòng tiêu đề, và tự động xóa mã L777777777 Chi phí khác).
 */
export const parseEcountVoucherDetail = (text: string): IQCLineItem[] => {
  if (!text || !text.trim()) return [];
  const lines = text.split(/\r?\n/);
  const items: IQCLineItem[] = [];

  let header: { code: number; name: number; unit: number; qty: number; spec: number } | null = null;

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    const rawCols = rawLine.includes('\t')
      ? rawLine.split('\t').map(c => c.replace(/\s+Fn$/i, '').trim())
      : rawLine.split(/\s{2,}/).map(c => c.replace(/\s+Fn$/i, '').trim());
    // Loại bỏ ô nút "Fn" độc lập của Ecount nếu có
    const cols = rawCols.filter(c => c.toLowerCase() !== 'fn');

    // Bỏ qua dòng lẻ nếu tiêu đề "Số\nthứ tự" bị ngắt dòng khi copy
    if (cols.length === 1 && /^(số|stt|số thứ tự|thứ tự)$/i.test(cols[0])) {
      continue;
    }

    const lower = cols.map(c => c.toLowerCase());
    if (lower.some(c => c.includes('mã hàng') || c.includes('mã mặt hàng') || c.includes('tên mặt hàng'))) {
      const find = (pred: (c: string) => boolean) => lower.findIndex(pred);
      header = {
        code: find(c => c === 'mã hàng' || c.includes('mã mặt hàng') || c.includes('mã hàng')),
        name: find(c => c.includes('tên mặt hàng') || c.includes('tên hàng')),
        unit: find(c => c.includes('đơn vị') || c === 'đvt'),
        qty: find(c => c.includes('số lượng') || c === 'sl'),
        spec: find(c => c.includes('ghi chú') || c.includes('thông số') || c.includes('quy cách'))
      };
      continue;
    }

    let code = '', name = '', spec = '', unit = '', qty = 0;
    if (header && (header.code >= 0 || header.name >= 0)) {
      code = header.code >= 0 ? cols[header.code] || '' : '';
      name = header.name >= 0 ? cols[header.name] || '' : '';
      unit = header.unit >= 0 ? cols[header.unit] || '' : '';
      qty = header.qty >= 0 ? parseNum(cols[header.qty]) : 0;
      spec = header.spec >= 0 ? cols[header.spec] || '' : '';
    } else {
      // Không có dòng tiêu đề: mặc định theo thứ tự chuẩn của anh Thao:
      // [0] STT | [1] Mã hàng | [2] Tên mặt hàng | [3] Đơn vị | [4] Số lượng | [5] Gia mua | [6] Thành tiền | [7] Ghi chú | [8] Q. lý
      let ci = 0;
      while (ci < cols.length && !cols[ci]) ci++;
      // Nếu cột đầu là STT (1, 2, 3, ..., 10, ...) và cột kế tiếp là Mã hàng
      if (/^\d+$/.test(cols[ci] || '') && cols.length >= ci + 4 && Boolean(cols[ci + 1])) {
        ci++;
      }
      if (ci >= cols.length) continue;

      code = cols[ci] || '';
      name = cols[ci + 1] || '';

      if (cols.length === ci + 3 && parseNum(cols[ci + 2]) > 0) {
        // Trường hợp chỉ dán: [STT] | Mã hàng | Tên mặt hàng | Số lượng
        unit = '';
        qty = parseNum(cols[ci + 2]);
      } else if (
        parseNum(cols[ci + 3]) === 0 &&
        Boolean(cols[ci + 3]) &&
        isNaN(Number(cols[ci + 3])) &&
        parseNum(cols[ci + 4]) > 0
      ) {
        // Trường hợp bảng có thêm cột Thông số trước Đơn vị: [STT] | Mã | Tên | Thông số | Đơn vị | Số lượng
        spec = cols[ci + 2] || '';
        unit = cols[ci + 3] || '';
        qty = parseNum(cols[ci + 4]);
      } else {
        // Thứ tự chuẩn: [STT] | Mã hàng (ci) | Tên mặt hàng (ci+1) | Đơn vị (ci+2) | Số lượng (ci+3) | Gia mua (ci+4) | Thành tiền (ci+5) | Ghi chú (ci+6) | Q. lý (ci+7)
        unit = cols[ci + 2] || '';
        qty = parseNum(cols[ci + 3]);
        spec = cols[ci + 6] || '';
      }
    }

    name = name.replace(/\s+Fn$/i, '').trim();
    code = code.replace(/\s+Fn$/i, '').trim();
    if (!code && !name) continue;
    if (/^(tổng|total|cộng)/i.test(code) || /^(tổng|total|cộng)/i.test(name)) continue;
    // Tự động xóa dòng mã L777777777 - Chi phí khác (thuế, thuê xe, bốc xếp ...)
    if (isExcludedEcountExpenseLine(code, name)) continue;
    if (qty <= 0 && !name) continue;

    items.push({
      lineNo: items.length + 1,
      partCode: code,
      partName: name,
      spec,
      unit,
      qty: Math.abs(qty),
      aqlGroup: getAqlGroupName(name || code),
      sampleQty: 0,
      failedQty: 0,
      defectType: '',
      defectDetail: '',
      result: 'Đạt',
      imageUrls: []
    });
  }
  return recalcIqcItemsAql(items);
};

export interface IqcAqlGroupInfo {
  group: string;
  qty: number;
  sampleSize: number;
  codeLetter: string;
  ac: number;
  re: number;
  failedQty: number;
  lineCount: number;
  accepted: boolean;
}

export const getIqcAqlGroups = (items: IQCLineItem[]): IqcAqlGroupInfo[] => {
  const map = new Map<string, IQCLineItem[]>();
  items.forEach(it => {
    const g = (it.aqlGroup || getAqlGroupName(it.partName) || it.partCode || `Dòng ${it.lineNo}`).trim();
    if (!map.has(g)) map.set(g, []);
    map.get(g)!.push(it);
  });
  return Array.from(map.entries()).map(([group, list]) => {
    const qty = list.reduce((s, x) => s + (Number(x.qty) || 0), 0);
    const failedQty = list.reduce((s, x) => s + (Number(x.failedQty) || 0), 0);
    const aql = calculateAQLSample(qty, failedQty, IQC_DEFAULT_AQL, IQC_DEFAULT_LEVEL);
    return {
      group,
      qty,
      sampleSize: qty > 0 ? aql.sampleSize : 0,
      codeLetter: aql.codeLetter,
      ac: aql.ac,
      re: aql.re,
      failedQty,
      lineCount: list.length,
      accepted: failedQty <= aql.ac
    };
  });
};

/** Tính lại cỡ mẫu AQL theo nhóm (cùng tên khác màu gộp tổng SL), phân bổ mẫu về từng dòng theo tỉ lệ SL */
export const recalcIqcItemsAql = (items: IQCLineItem[]): IQCLineItem[] => {
  const cleanItems = items.filter(it => !isExcludedEcountExpenseLine(it.partCode, it.partName));
  const groups = getIqcAqlGroups(cleanItems);
  const result = cleanItems.map(it => ({ ...it }));

  groups.forEach(g => {
    const members = result.filter(it => (it.aqlGroup || getAqlGroupName(it.partName) || it.partCode || `Dòng ${it.lineNo}`).trim() === g.group);
    if (g.qty <= 0) {
      members.forEach(m => { m.sampleQty = 0; });
      return;
    }
    // Phân bổ theo phương pháp phần dư lớn nhất
    const raws = members.map(m => (g.sampleSize * (Number(m.qty) || 0)) / g.qty);
    const floors = raws.map(r => Math.floor(r));
    let remain = g.sampleSize - floors.reduce((s, x) => s + x, 0);
    const order = raws.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
    for (const o of order) {
      if (remain <= 0) break;
      floors[o.i] += 1;
      remain--;
    }
    members.forEach((m, i) => {
      const q = Number(m.qty) || 0;
      let s = floors[i];
      if (q > 0 && s < 1) s = 1; // mỗi màu kiểm tối thiểu 1 mẫu
      m.sampleQty = Math.min(q, s);
    });
  });
  return result.map((it, idx) => ({
    ...it,
    lineNo: idx + 1,
    result: (Number(it.failedQty) || 0) > 0 ? 'Lỗi' : 'Đạt'
  }));
};

export interface IqcItemsSummary {
  lineCount: number;
  failedLines: number;
  totalQty: number;
  checkedQty: number;
  failedQty: number;
  defectRate: number;
  result: 'Đạt' | 'Lỗi';
  defectDetail: string;
  itemSummary: string;
}

export const summarizeIqcItems = (items: IQCLineItem[]): IqcItemsSummary => {
  const totalQty = items.reduce((s, x) => s + (Number(x.qty) || 0), 0);
  const checkedQty = items.reduce((s, x) => s + (Number(x.sampleQty) || 0), 0);
  const failedQty = items.reduce((s, x) => s + (Number(x.failedQty) || 0), 0);
  const failedItems = items.filter(x => (Number(x.failedQty) || 0) > 0);
  const defectDetail = failedItems
    .map(x => {
      const extra = [x.defectType, x.defectDetail].filter(Boolean).join(' - ');
      return `${x.partName || x.partCode}: ${x.failedQty} lỗi${extra ? ` (${extra})` : ''}`;
    })
    .join('; ');
  const groupNames = Array.from(new Set(items.map(x => x.aqlGroup || getAqlGroupName(x.partName)).filter(Boolean)));
  const itemSummary = groupNames.slice(0, 4).join(', ') + (groupNames.length > 4 ? ` +${groupNames.length - 4} nhóm` : '');
  return {
    lineCount: items.length,
    failedLines: failedItems.length,
    totalQty,
    checkedQty,
    failedQty,
    defectRate: totalQty > 0 ? Number(((failedQty / totalQty) * 100).toFixed(2)) : 0,
    result: failedQty > 0 ? 'Lỗi' : 'Đạt',
    defectDetail,
    itemSummary
  };
};

/** Áp tổng hợp từ các dòng linh kiện lên phiếu cha (giữ nguyên các trường khác) */
export const applyIqcItemsToRecord = (record: IQCRecord, items: IQCLineItem[]): IQCRecord => {
  if (!items || items.length === 0) {
    const { items: _omit, ...rest } = record;
    void _omit;
    return rest as IQCRecord;
  }
  const normalized = items.map((it, idx) => ({
    ...it,
    lineNo: idx + 1,
    qty: Number(it.qty) || 0,
    sampleQty: Number(it.sampleQty) || 0,
    failedQty: Number(it.failedQty) || 0,
    result: ((Number(it.failedQty) || 0) > 0 ? 'Lỗi' : 'Đạt') as 'Đạt' | 'Lỗi'
  }));
  const sum = summarizeIqcItems(normalized);
  return {
    ...record,
    items: normalized,
    totalQty: sum.totalQty,
    checkedQty: sum.checkedQty,
    failedQty: sum.failedQty,
    defectRate: sum.defectRate,
    result: sum.result,
    defectDetail: sum.defectDetail,
    itemSummary: record.itemSummary && record.itemSummary !== record.content ? record.itemSummary : (sum.itemSummary || record.itemSummary)
  };
};

/** Đơn vị đếm KPI theo dòng linh kiện: phiếu có chi tiết -> mỗi dòng 1 đơn vị; phiếu cũ -> 1 đơn vị */
export const getIqcLineUnits = (r: IQCRecord): { total: number; failed: number } => {
  if (r.items && r.items.length > 0) {
    return { total: r.items.length, failed: r.items.filter(it => (Number(it.failedQty) || 0) > 0).length };
  }
  const isFailed = r.result === 'Lỗi' || (r.failedQty !== undefined && r.failedQty > 0);
  return { total: 1, failed: isFailed ? 1 : 0 };
};

/** Tách và chuẩn hóa số phiếu Ecount "PNK 11005" từ nội dung (hỗ trợ PNK01001, PNK 01001, PNK-01001) */
export const extractEcountVoucherNo = (content: string): string => {
  const m = (content || '').match(/PNK[\s\-_:.]*(\d+)/i);
  return m ? `PNK ${m[1]}` : '';
};

// ======================= NẠP HÀNG LOẠT CHI TIẾT TỪ EXCEL ECOUNT (TÌNH HÌNH MUA HÀNG) =======================

export interface EcountBulkVoucherGroup {
  voucherKey: string;       // e.g. "02/01/2026 -3"
  date: string;             // "DD/MM/YYYY"
  supplierName: string;
  content: string;
  ecountVoucherNo: string;  // e.g. "PNK 01001"
  notePic: string;          // Cột Ghi chú cuối cùng (vd: "Lỷ")
  items: IQCLineItem[];
  totalQty: number;
  checkedQty: number;
}

export interface EcountBulkParseResult {
  vouchers: EcountBulkVoucherGroup[];
  totalInputRows: number;
  totalValidLines: number;
  excludedExpenseLines: number;
  skippedRows: number;
}

export interface EcountBulkMatchedEntry {
  voucher: EcountBulkVoucherGroup;
  matchedRecordId: string | null;
  matchedRecord: IQCRecord | null;
  matchReason: 'exact_date_content' | 'pnk_match' | 'date_supplier_qty' | 'new';
  alreadyHasItems: boolean;
}

const normalizeCompareStr = (s: string | undefined | null): string =>
  String(s || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();

const normalizeCompactStr = (s: string | undefined | null): string =>
  normalizeCompareStr(s).replace(/[\s,.\-_()\[\]/\\]+/g, '');

const formatExcelDateToDmy = (val: any): { rawKey: string; dateDmy: string } => {
  if (val === null || val === undefined) return { rawKey: '', dateDmy: '' };

  // 1. JS Date object (khi Excel/XLSX đọc ô định dạng ngày)
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const dd = String(val.getDate()).padStart(2, '0');
    const mm = String(val.getMonth() + 1).padStart(2, '0');
    const yyyy = val.getFullYear();
    const dmy = `${dd}/${mm}/${yyyy}`;
    return { rawKey: dmy, dateDmy: dmy };
  }

  // 2. Excel serial date number (e.g. 46024 -> 02/01/2026)
  const tryExcelSerial = (num: number): { rawKey: string; dateDmy: string } | null => {
    if (!Number.isFinite(num) || num <= 25000 || num >= 90000) return null;
    const utcMs = Math.round((num - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    if (Number.isNaN(d.getTime())) return null;
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const yyyy = d.getUTCFullYear();
    const dmy = `${dd}/${mm}/${yyyy}`;
    return { rawKey: dmy, dateDmy: dmy };
  };

  if (typeof val === 'number') {
    const fromNum = tryExcelSerial(val);
    if (fromNum) return fromNum;
  }

  const str = String(val)
    .replace(/[\uFEFF\u00A0\u200B\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!str) return { rawKey: '', dateDmy: '' };

  // Numeric string representing Excel serial date (e.g. "46024" or "46024.5")
  if (/^\d{5}(\.\d+)?$/.test(str)) {
    const fromSerialStr = tryExcelSerial(Number(str));
    if (fromSerialStr) return fromSerialStr;
  }

  // 3. YYYY/MM/DD, YYYY-MM-DD, YYYY.MM.DD (kể cả có hậu tố Ecount như "2026/01/02 -3")
  const ymdMatch = str.match(/(?:^|\D)(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:\D|$)/);
  if (ymdMatch) {
    const y = Number(ymdMatch[1]);
    const m = Number(ymdMatch[2]);
    const d = Number(ymdMatch[3]);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return {
        rawKey: str,
        dateDmy: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`,
      };
    }
  }

  // 4. DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (kể cả "02/01/2026 -3" hoặc US "12/23/2026" tự hoán đổi)
  const dmyMatch = str.match(/(?:^|\D)(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:\D|$)/);
  if (dmyMatch) {
    let d = Number(dmyMatch[1]);
    let m = Number(dmyMatch[2]);
    const rawY = dmyMatch[3];
    const y = rawY.length === 2 ? 2000 + Number(rawY) : Number(rawY);
    if (d <= 12 && m > 12 && m <= 31) {
      // Tự nhận diện định dạng Mỹ MM/DD/YYYY từ Excel
      const tmp = d;
      d = m;
      m = tmp;
    }
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return {
        rawKey: str,
        dateDmy: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`,
      };
    }
  }

  return { rawKey: str, dateDmy: '' };
};

export const normalizeRecordDateDmy = (dateStr: string | undefined): string => {
  return formatExcelDateToDmy(dateStr || '').dateDmy;
};

/**
 * Phân tích bảng Excel / TSV chi tiết mua hàng xuất từ Ecount ("Tình hình mua hàng").
 * Định dạng chuẩn:
 * Ngày | Mã mặt hàng | Tên mặt hàng | Thông số | Đơn vị | Số lượng | Đơn giá | Số tiền trước thuế |
 * Ghi chú | Ghi chú 1 | Ghi chú 2 | Tiếng TQ | Tên khách hàng/nhà cung cấp | Nội dung | Ghi chú
 */
export const parseEcountBulkDetailRows = (rawRows: any[][]): EcountBulkParseResult => {
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return { vouchers: [], totalInputRows: 0, totalValidLines: 0, excludedExpenseLines: 0, skippedRows: 0 };
  }

  // Mặc định theo đúng thứ tự 15 cột file Excel Ecount của anh Thao
  let colMap = {
    date: 0,
    partCode: 1,
    partName: 2,
    spec: 3,
    unit: 4,
    qty: 5,
    lineNote: 8,
    supplierName: 12,
    content: 13,
    tailNote: 14,
  };

  let dataStartRow = 0;

  // Dò dòng tiêu đề tự động (hỗ trợ cả file có 1-5 dòng tiêu đề công ty ở trên)
  for (let r = 0; r < Math.min(rawRows.length, 15); r++) {
    const row = rawRows[r] || [];
    const lowers = row.map((c) => normalizeCompareStr(c));
    const hasCode = lowers.some((c) => c.includes('mã mặt hàng') || c === 'mã hàng' || c.includes('mã hàng'));
    const hasName = lowers.some((c) => c.includes('tên mặt hàng') || c.includes('tên hàng'));
    if (hasCode && hasName) {
      const findFirst = (pred: (s: string) => boolean, fallback: number) => {
        const idx = lowers.findIndex(pred);
        return idx >= 0 ? idx : fallback;
      };
      // Ưu tiên khớp chính xác cột Ngày/Ngày-Số/Date trước khi tìm cột chứa chữ 'ngày' bất kỳ
      const exactDateIdx = lowers.findIndex(
        (c) =>
          c === 'ngày' ||
          c === 'ngày-số' ||
          c === 'ngày/số' ||
          c === 'ngày - số' ||
          c === 'ngày / số' ||
          c === 'ngày ct' ||
          c === 'ngày chứng từ' ||
          c === 'ngày nhập' ||
          c === 'date' ||
          c === 'slip date' ||
          c === 'voucher date'
      );
      const dateIdx =
        exactDateIdx >= 0
          ? exactDateIdx
          : findFirst((c) => c.includes('ngày') || c.includes('date'), 0);
      const codeIdx = findFirst((c) => c.includes('mã mặt hàng') || c === 'mã hàng' || c.includes('mã hàng'), 1);
      const nameIdx = findFirst((c) => c.includes('tên mặt hàng') || c.includes('tên hàng'), 2);
      const specIdx = findFirst((c) => c.includes('thông số') || c.includes('quy cách'), -1);
      const unitIdx = findFirst((c) => c === 'đơn vị' || c.includes('đơn vị') || c === 'đvt', -1);
      const qtyIdx = findFirst((c) => c === 'số lượng' || c.includes('số lượng') || c === 'sl', 5);
      const supIdx = findFirst(
        (c) => c.includes('nhà cung cấp') || c.includes('khách hàng') || c === 'ncc',
        -1
      );
      const contentIdx = findFirst((c) => c === 'nội dung' || c.includes('nội dung'), -1);

      // Có thể có 2 cột "Ghi chú": cột trước Nội dung (ghi chú dòng) và cột sau Nội dung (người lập / ghi chú phiếu)
      let lineNoteIdx = -1;
      let tailNoteIdx = -1;
      lowers.forEach((c, idx) => {
        if (c === 'ghi chú' || c === 'note') {
          if (contentIdx >= 0 && idx > contentIdx) tailNoteIdx = idx;
          else if (lineNoteIdx < 0) lineNoteIdx = idx;
        }
      });

      colMap = {
        date: dateIdx,
        partCode: codeIdx,
        partName: nameIdx,
        spec: specIdx,
        unit: unitIdx,
        qty: qtyIdx,
        lineNote: lineNoteIdx,
        supplierName: supIdx,
        content: contentIdx,
        tailNote: tailNoteIdx,
      };
      dataStartRow = r + 1;
      break;
    }
  }

  // Tự kiểm tra cột Ngày trên 25 dòng dữ liệu đầu: nếu colMap.date không đọc được ngày nào,
  // tự động quét toàn bộ các cột để tìm đúng cột thực sự chứa dữ liệu Ngày (tránh lệch cột khi file Excel có cột STT/trống ở đầu)
  const probeLimit = Math.min(rawRows.length, dataStartRow + 25);
  const countValidDatesInCol = (colIdx: number): number => {
    if (colIdx < 0) return 0;
    let hits = 0;
    for (let r = dataStartRow; r < probeLimit; r++) {
      const cell = rawRows[r]?.[colIdx];
      if (formatExcelDateToDmy(cell).dateDmy) hits++;
    }
    return hits;
  };
  if (countValidDatesInCol(colMap.date) === 0) {
    let bestCol = colMap.date;
    let bestHits = 0;
    const maxCols = Math.max(
      15,
      ...rawRows.slice(dataStartRow, probeLimit).map((r) => (Array.isArray(r) ? r.length : 0))
    );
    for (let c = 0; c < maxCols; c++) {
      if (c === colMap.qty || c === colMap.partCode || c === colMap.partName) continue;
      const hits = countValidDatesInCol(c);
      if (hits > bestHits) {
        bestHits = hits;
        bestCol = c;
      }
    }
    if (bestHits > 0) {
      colMap.date = bestCol;
    }
  }

  const groupOrder: string[] = [];
  const groupMap = new Map<string, {
    voucherKey: string;
    date: string;
    supplierName: string;
    content: string;
    ecountVoucherNo: string;
    notePic: string;
    items: IQCLineItem[];
  }>();

  let prevRawDate = '';
  let prevDateDmy = '';
  let prevSupplier = '';
  let prevContent = '';
  let prevTailNote = '';

  let totalInputRows = 0;
  let totalValidLines = 0;
  let excludedExpenseLines = 0;
  let skippedRows = 0;

  for (let r = dataStartRow; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!Array.isArray(row) || row.every((c) => c === null || c === undefined || String(c).trim() === '')) {
      continue;
    }
    totalInputRows++;

    const rawDateCell = colMap.date >= 0 ? row[colMap.date] : '';
    const parsedDate = formatExcelDateToDmy(rawDateCell);
    const partCode = String(colMap.partCode >= 0 ? (row[colMap.partCode] ?? '') : '').replace(/\s+Fn$/i, '').trim();
    const partName = String(colMap.partName >= 0 ? (row[colMap.partName] ?? '') : '').replace(/\s+Fn$/i, '').trim();
    const specRaw = String(colMap.spec >= 0 ? (row[colMap.spec] ?? '') : '').trim();
    const lineNoteRaw = String(colMap.lineNote >= 0 ? (row[colMap.lineNote] ?? '') : '').trim();
    const unit = String(colMap.unit >= 0 ? (row[colMap.unit] ?? '') : '').trim();
    const qtyRaw = colMap.qty >= 0 ? row[colMap.qty] : 0;
    const qty = typeof qtyRaw === 'number' ? qtyRaw : parseNum(String(qtyRaw ?? ''));
    const supRaw = String(colMap.supplierName >= 0 ? (row[colMap.supplierName] ?? '') : '').trim();
    const contentRaw = String(colMap.content >= 0 ? (row[colMap.content] ?? '') : '').trim();
    const tailNoteRaw = String(colMap.tailNote >= 0 ? (row[colMap.tailNote] ?? '') : '').trim();

    // Bỏ qua dòng tổng cộng / tiểu tổng của Ecount
    const firstCellLower = normalizeCompareStr(rawDateCell);
    const codeLower = normalizeCompareStr(partCode);
    const nameLower = normalizeCompareStr(partName);
    if (
      /^(tổng|total|cộng|tiểu tổng|subtotal)/i.test(firstCellLower) ||
      /^(tổng|total|cộng|tiểu tổng|subtotal)/i.test(codeLower) ||
      /^(tổng|total|cộng|tiểu tổng|subtotal)/i.test(nameLower)
    ) {
      skippedRows++;
      continue;
    }

    if (!partCode && !partName) {
      skippedRows++;
      continue;
    }

    // Tự động loại bỏ mã L777777777 / Chi phí khác (thuế, thuê xe, bốc xếp...)
    if (isExcludedEcountExpenseLine(partCode, partName)) {
      excludedExpenseLines++;
      continue;
    }

    // Hỗ trợ dòng gộp ô (merged cell): nếu ô Ngày/NCC/Nội dung trống trên dòng tiếp theo của cùng phiếu thì kế thừa dòng trước
    const rawDateKey = parsedDate.rawKey || prevRawDate;
    const dateDmy = parsedDate.dateDmy || prevDateDmy;
    const supplierName = supRaw || (!parsedDate.rawKey ? prevSupplier : '');
    const content = contentRaw || (!parsedDate.rawKey ? prevContent : '');
    const notePic = tailNoteRaw || (!parsedDate.rawKey ? prevTailNote : '');

    if (parsedDate.rawKey) {
      prevRawDate = parsedDate.rawKey;
      prevDateDmy = parsedDate.dateDmy;
      prevSupplier = supplierName;
      prevContent = content;
      prevTailNote = notePic;
    }

    const voucherKey = rawDateKey || `${dateDmy}|${normalizeCompareStr(supplierName)}|${normalizeCompareStr(content)}`;
    const groupId = `${normalizeCompareStr(voucherKey)}||${normalizeCompactStr(supplierName)}||${normalizeCompareStr(content)}`;

    let grp = groupMap.get(groupId);
    if (!grp) {
      grp = {
        voucherKey,
        date: dateDmy,
        supplierName,
        content,
        ecountVoucherNo: extractEcountVoucherNo(content),
        notePic,
        items: [],
      };
      groupMap.set(groupId, grp);
      groupOrder.push(groupId);
    } else {
      if (!grp.supplierName && supplierName) grp.supplierName = supplierName;
      if (!grp.content && content) {
        grp.content = content;
        grp.ecountVoucherNo = extractEcountVoucherNo(content);
      }
      if (!grp.notePic && notePic) grp.notePic = notePic;
    }

    const spec = [specRaw, lineNoteRaw].filter(Boolean).join(' · ');
    grp.items.push({
      lineNo: grp.items.length + 1,
      partCode,
      partName,
      spec,
      unit,
      qty: Math.abs(qty),
      aqlGroup: getAqlGroupName(partName || partCode),
      sampleQty: 0,
      failedQty: 0,
      defectType: '',
      defectDetail: '',
      result: 'Đạt',
      imageUrls: [],
    });
    totalValidLines++;
  }

  const vouchers: EcountBulkVoucherGroup[] = groupOrder
    .map((gid) => {
      const g = groupMap.get(gid)!;
      const calcItems = recalcIqcItemsAql(g.items);
      const sum = summarizeIqcItems(calcItems);
      return {
        voucherKey: g.voucherKey,
        date: g.date,
        supplierName: g.supplierName,
        content: g.content,
        ecountVoucherNo: g.ecountVoucherNo,
        notePic: g.notePic,
        items: calcItems,
        totalQty: sum.totalQty,
        checkedQty: sum.checkedQty,
      };
    })
    .filter((v) => v.items.length > 0);

  return {
    vouchers,
    totalInputRows,
    totalValidLines,
    excludedExpenseLines,
    skippedRows,
  };
};

/** Đọc file Excel (.xlsx/.xls/.csv) thành mảng 2 chiều rồi phân tích thành danh sách phiếu Ecount */
export const parseEcountBulkDetailWorkbook = (arrayBuffer: ArrayBuffer): EcountBulkParseResult => {
  const wb = XLSXStyle.read(arrayBuffer, { type: 'array', cellDates: false });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return { vouchers: [], totalInputRows: 0, totalValidLines: 0, excludedExpenseLines: 0, skippedRows: 0 };
  }
  const ws = wb.Sheets[firstSheetName];
  const rawRows = XLSXStyle.utils.sheet_to_json<any[]>(ws, { header: 1, raw: true, defval: '' });
  const fmtRows = XLSXStyle.utils.sheet_to_json<any[]>(ws, { header: 1, raw: false, defval: '' });

  // Hợp nhất ưu điểm của cả 2 chế độ: giữ số lượng chính xác từ raw:true, nhưng với ô ngày bị format đặc biệt hoặc rỗng ở raw thì lấy chuỗi hiển thị từ raw:false
  const mergedRows = rawRows.map((row, rIdx) => {
    const fRow = fmtRows[rIdx] || [];
    const maxLen = Math.max(row.length, fRow.length);
    const out: any[] = new Array(maxLen);
    for (let c = 0; c < maxLen; c++) {
      const rv = row[c];
      const fv = fRow[c];
      if (rv === '' || rv === null || rv === undefined) {
        out[c] = fv ?? '';
      } else if (typeof rv === 'number' && typeof fv === 'string' && formatExcelDateToDmy(fv).dateDmy) {
        // Ô Excel định dạng Date (số serial ở raw, chuỗi DD/MM/YYYY ở formatted) -> ưu tiên chuỗi hiển thị để giữ đúng ngày người dùng thấy trong Excel
        out[c] = fv;
      } else {
        out[c] = rv;
      }
    }
    return out;
  });

  return parseEcountBulkDetailRows(mergedRows);
};

/** Phân tích dữ liệu TSV dán trực tiếp từ Excel (Ctrl+C -> Ctrl+V) */
export const parseEcountBulkDetailTsv = (text: string): EcountBulkParseResult => {
  if (!text || !text.trim()) {
    return { vouchers: [], totalInputRows: 0, totalValidLines: 0, excludedExpenseLines: 0, skippedRows: 0 };
  }
  const rows = text
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0)
    .map((l) => (l.includes('\t') ? l.split('\t') : l.split(',')));
  return parseEcountBulkDetailRows(rows);
};

const suppliersLooselyMatch = (a: string, b: string): boolean => {
  const na = normalizeCompactStr(a);
  const nb = normalizeCompactStr(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 5 && nb.length >= 5 && (na.includes(nb) || nb.includes(na))) return true;
  // Trích tên trong ngoặc đơn (vd "(CTy Thiên Bình)" hoặc "(UMV)")
  const extractParen = (s: string) => {
    const m = String(s || '').match(/\(([^)]+)\)/);
    return m ? normalizeCompactStr(m[1]) : '';
  };
  const pa = extractParen(a);
  const pb = extractParen(b);
  if (pa.length >= 3 && (nb.includes(pa) || (pb && (pa.includes(pb) || pb.includes(pa))))) return true;
  if (pb.length >= 3 && na.includes(pb)) return true;
  return false;
};

/**
 * Khớp danh sách phiếu chi tiết tách từ Excel Ecount với các phiếu IQC hiện có trong hệ thống (1-1, không trùng ghép).
 */
export const matchBulkEcountVouchersToIqc = (
  vouchers: EcountBulkVoucherGroup[],
  existingRecords: IQCRecord[]
): EcountBulkMatchedEntry[] => {
  const usedIds = new Set<string>();

  const indexedExisting = existingRecords.map((rec) => ({
    rec,
    dateDmy: normalizeRecordDateDmy(rec.date),
    contentNorm: normalizeCompareStr(rec.content),
    pnk: (rec.ecountVoucherNo || extractEcountVoucherNo(rec.content) || '').toUpperCase().trim(),
  }));

  return vouchers.map((v) => {
    const vContentNorm = normalizeCompareStr(v.content);
    const vPnk = (v.ecountVoucherNo || '').toUpperCase().trim();
    const vDate = v.date;

    const pickUnused = (
      pred: (e: typeof indexedExisting[number]) => boolean
    ): IQCRecord | null => {
      // Ưu tiên phiếu chưa có items trước nếu trùng nhiều ứng viên
      const candidates = indexedExisting.filter((e) => !usedIds.has(e.rec.id) && pred(e));
      if (candidates.length === 0) return null;
      const withoutItems = candidates.find((c) => !c.rec.items || c.rec.items.length === 0);
      return (withoutItems || candidates[0]).rec;
    };

    // Priority 1: Khớp chính xác Ngày + Nội dung (hoặc chính xác Nội dung khi phiếu cũ bị thiếu/trống ngày)
    let matched: IQCRecord | null = null;
    let reason: EcountBulkMatchedEntry['matchReason'] = 'new';

    if (vDate && vContentNorm) {
      matched = pickUnused((e) => e.dateDmy === vDate && e.contentNorm === vContentNorm);
      if (matched) reason = 'exact_date_content';
    }
    if (!matched && vContentNorm && vContentNorm.length >= 10) {
      matched = pickUnused((e) => !e.dateDmy && e.contentNorm === vContentNorm);
      if (matched) reason = 'exact_date_content';
    }

    // Priority 2: Khớp mã phiếu PNK + (cùng ngày HOẶC cùng NCC HOẶC phiếu cũ thiếu ngày)
    if (!matched && vPnk) {
      matched = pickUnused(
        (e) =>
          e.pnk === vPnk &&
          (!e.dateDmy || (Boolean(vDate) && e.dateDmy === vDate) || suppliersLooselyMatch(e.rec.supplierName, v.supplierName))
      );
      if (matched) reason = 'pnk_match';
    }

    // Priority 3: Khớp Ngày + NCC + (Tổng SL khớp hoặc nội dung chứa nhau)
    if (!matched && vDate && v.supplierName) {
      matched = pickUnused(
        (e) =>
          e.dateDmy === vDate &&
          suppliersLooselyMatch(e.rec.supplierName, v.supplierName) &&
          (Math.abs((Number(e.rec.totalQty) || 0) - v.totalQty) <= 1 ||
            (Boolean(vContentNorm) &&
              Boolean(e.contentNorm) &&
              (e.contentNorm.includes(vContentNorm) || vContentNorm.includes(e.contentNorm))))
      );
      if (matched) reason = 'date_supplier_qty';
    }

    if (matched) {
      usedIds.add(matched.id);
      return {
        voucher: v,
        matchedRecordId: matched.id,
        matchedRecord: matched,
        matchReason: reason,
        alreadyHasItems: Boolean(matched.items && matched.items.length > 0),
      };
    }

    return {
      voucher: v,
      matchedRecordId: null,
      matchedRecord: null,
      matchReason: 'new',
      alreadyHasItems: false,
    };
  });
};

// ======================= XUẤT EXCEL TỪNG PHIẾU (IN BIÊN BẢN) =======================
export const exportIqcRecordToExcel = (record: IQCRecord) => {
  const items: IQCLineItem[] = record.items && record.items.length > 0
    ? record.items
    : [{
        lineNo: 1,
        partCode: '',
        partName: record.itemSummary || record.content,
        spec: '',
        unit: '',
        qty: record.totalQty || 0,
        aqlGroup: record.itemSummary || record.content,
        sampleQty: record.checkedQty || 0,
        failedQty: record.failedQty || 0,
        defectType: '',
        defectDetail: record.defectDetail || '',
        result: record.result
      }];
  const groups = getIqcAqlGroups(items);
  const groupMap = new Map(groups.map(g => [g.group, g]));
  const sum = summarizeIqcItems(items);
  const NCOL = 13;
  const blank = () => Array(NCOL).fill('');

  const aoa: any[][] = [];
  const merges: any[] = [];
  const mergeRow = (r: number, c1: number, c2: number) => merges.push({ s: { r, c: c1 }, e: { r, c: c2 } });

  // Header thương hiệu
  let row = blank(); row[0] = 'CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT'; row[9] = 'DKBike'; aoa.push(row); mergeRow(0, 0, 8); mergeRow(0, 9, 12);
  row = blank(); row[0] = 'Phòng Quản lý chất lượng (QLCL - DK QMS)'; row[9] = 'Xe cho cả gia đình'; aoa.push(row); mergeRow(1, 0, 8); mergeRow(1, 9, 12);
  aoa.push(blank());
  row = blank(); row[0] = 'BIÊN BẢN KIỂM TRA CHẤT LƯỢNG HÀNG NHẬP (IQC)'; aoa.push(row); mergeRow(3, 0, 12);
  row = blank(); row[0] = `Tiêu chuẩn lấy mẫu: ISO 2859-1 - AQL ${IQC_DEFAULT_AQL} - Mức kiểm tra ${IQC_DEFAULT_LEVEL} (gộp mẫu theo nhóm cùng tên khác màu)`; aoa.push(row); mergeRow(4, 0, 12);
  aoa.push(blank());

  const infoStart = aoa.length;
  const infoPairs: [string, string, string, string][] = [
    ['Mã phiếu IQC:', record.id, 'Ngày kiểm:', ''],
    ['Số phiếu Ecount:', record.ecountVoucherNo || extractEcountVoucherNo(record.content) || '-', 'Người kiểm:', ''],
    ['Nhà cung cấp:', `${record.supplierName || ''} (${record.supplierId || ''})`, 'Kết quả phiếu:', ''],
    ['Nội dung:', record.content || '', '', '']
  ];
  infoPairs.forEach((p, i) => {
    const r = blank(); r[0] = p[0]; r[2] = p[1]; r[8] = p[2]; r[10] = p[3]; aoa.push(r);
    const ri = infoStart + i;
    mergeRow(ri, 0, 1);
    if (i === 3) { mergeRow(ri, 2, 12); } else { mergeRow(ri, 2, 7); mergeRow(ri, 8, 9); mergeRow(ri, 10, 12); }
  });
  aoa.push(blank());

  const tableHeaderRow = aoa.length;
  aoa.push(['STT', 'Mã mặt hàng', 'Tên mặt hàng', 'Thông số', 'ĐVT', 'SL nhập', 'Nhóm AQL', 'SL nhóm / Mã', 'Số mẫu', 'Ac / Re', 'SL lỗi', 'Loại lỗi / Mô tả', 'Kết quả']);
  const firstDataRow = aoa.length;
  items.forEach((it, idx) => {
    const gName = (it.aqlGroup || getAqlGroupName(it.partName) || it.partCode || `Dòng ${it.lineNo}`).trim();
    const g = groupMap.get(gName);
    aoa.push([
      idx + 1,
      it.partCode || '',
      it.partName || '',
      it.spec || '',
      it.unit || '',
      Number(it.qty) || 0,
      gName,
      g ? `${g.qty} / ${g.codeLetter}` : '',
      Number(it.sampleQty) || 0,
      g ? `${g.ac} / ${g.re}` : '',
      Number(it.failedQty) || 0,
      [it.defectType, it.defectDetail].filter(Boolean).join(' - '),
      (Number(it.failedQty) || 0) > 0 ? 'LỖI' : 'ĐẠT'
    ]);
  });
  const totalRow = aoa.length;
  const tr = blank(); tr[0] = 'TỔNG CỘNG'; tr[5] = sum.totalQty; tr[8] = sum.checkedQty; tr[10] = sum.failedQty;
  tr[11] = `${sum.failedLines}/${sum.lineCount} dòng lỗi`; tr[12] = sum.result === 'Đạt' ? 'ĐẠT' : 'LỖI';
  aoa.push(tr); mergeRow(totalRow, 0, 4);

  aoa.push(blank());
  const conclRow = aoa.length;
  const cr = blank();
  cr[0] = 'KẾT LUẬN:';
  aoa.push(cr); mergeRow(conclRow, 0, 12);
  const noteRow = aoa.length;
  const nr = blank(); nr[0] = 'Ghi chú: ............................................................................................................................................................';
  aoa.push(nr); mergeRow(noteRow, 0, 12);
  aoa.push(blank());

  const signRow = aoa.length;
  const sr = blank(); sr[0] = 'NGƯỜI KIỂM TRA'; sr[4] = 'TRƯỞNG PHÒNG QLCL'; sr[8] = 'KHO / MUA HÀNG'; sr[11] = 'NHÀ CUNG CẤP';
  aoa.push(sr); mergeRow(signRow, 0, 3); mergeRow(signRow, 4, 7); mergeRow(signRow, 8, 10); mergeRow(signRow, 11, 12);
  const signSub = aoa.length;
  const ss = blank(); ss[0] = '(Ký, ghi rõ họ tên)'; ss[4] = '(Ký, ghi rõ họ tên)'; ss[8] = '(Ký, ghi rõ họ tên)'; ss[11] = '(Ký, ghi rõ họ tên)';
  aoa.push(ss); mergeRow(signSub, 0, 3); mergeRow(signSub, 4, 7); mergeRow(signSub, 8, 10); mergeRow(signSub, 11, 12);
  aoa.push(blank()); aoa.push(blank()); aoa.push(blank());
  const nameRow = aoa.length;
  const nm = blank(); nm[0] = '';
  aoa.push(nm); mergeRow(nameRow, 0, 3);

  const ws = XLSXStyle.utils.aoa_to_sheet(aoa);
  ws['!merges'] = merges;
  ws['!cols'] = [
    { wch: 5 }, { wch: 18 }, { wch: 34 }, { wch: 12 }, { wch: 6 }, { wch: 9 },
    { wch: 22 }, { wch: 12 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 30 }, { wch: 9 }
  ];
  (ws as any)['!margins'] = { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 };

  const border = {
    top: { style: 'thin', color: { rgb: '94A3B8' } },
    bottom: { style: 'thin', color: { rgb: '94A3B8' } },
    left: { style: 'thin', color: { rgb: '94A3B8' } },
    right: { style: 'thin', color: { rgb: '94A3B8' } }
  };
  const font = (extra: any = {}) => ({ name: 'Times New Roman', sz: 11, ...extra });
  const range = XLSXStyle.utils.decode_range(ws['!ref'] || 'A1:A1');
  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const ref = XLSXStyle.utils.encode_cell({ r, c });
      if (!ws[ref]) ws[ref] = { t: 's', v: '' };
      const cell = ws[ref];
      let s: any = { font: font(), alignment: { vertical: 'center', wrapText: true } };
      if (r === 0) s = { font: font({ bold: true, sz: 13, color: { rgb: '1E3A8A' } }), alignment: { horizontal: c >= 9 ? 'right' : 'left', vertical: 'center' } };
      else if (r === 1) s = { font: font({ italic: true, sz: 11, color: { rgb: c >= 9 ? 'DC2626' : '334155' } }), alignment: { horizontal: c >= 9 ? 'right' : 'left', vertical: 'center' } };
      else if (r === 3) s = { font: font({ bold: true, sz: 16, color: { rgb: '0F172A' } }), alignment: { horizontal: 'center', vertical: 'center' } };
      else if (r === 4) s = { font: font({ italic: true, sz: 10, color: { rgb: '475569' } }), alignment: { horizontal: 'center', vertical: 'center' } };
      else if (r >= infoStart && r < infoStart + infoPairs.length) {
        const isLabel = c === 0 || c === 8;
        s = { font: font({ bold: isLabel }), alignment: { vertical: 'center', wrapText: true } };
      } else if (r === tableHeaderRow) {
        s = { font: font({ bold: true, color: { rgb: 'FFFFFF' }, sz: 10 }), fill: { fgColor: { rgb: '1E40AF' } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border };
      } else if (r >= firstDataRow && r < totalRow) {
        const isFail = (Number(aoa[r][10]) || 0) > 0;
        s = {
          font: font({ sz: 10, bold: c === 12, color: c === 12 || c === 10 ? { rgb: isFail ? 'DC2626' : '047857' } : undefined }),
          fill: isFail ? { fgColor: { rgb: 'FEF2F2' } } : undefined,
          alignment: { horizontal: [0, 4, 5, 7, 8, 9, 10, 12].includes(c) ? 'center' : 'left', vertical: 'center', wrapText: true },
          border
        };
      } else if (r === totalRow) {
        s = { font: font({ bold: true, sz: 10 }), fill: { fgColor: { rgb: 'E2E8F0' } }, alignment: { horizontal: c === 11 ? 'left' : 'center', vertical: 'center' }, border };
      } else if (r === conclRow) {
        s = { font: font({ bold: true, sz: 12, color: { rgb: sum.result === 'Đạt' ? '047857' : 'DC2626' } }), alignment: { vertical: 'center', wrapText: true } };
      } else if (r === signRow) {
        s = { font: font({ bold: true }), alignment: { horizontal: 'center', vertical: 'center' } };
      } else if (r === signSub) {
        s = { font: font({ italic: true, sz: 10, color: { rgb: '64748B' } }), alignment: { horizontal: 'center', vertical: 'center' } };
      } else if (r === nameRow) {
        s = { font: font({ bold: true }), alignment: { horizontal: 'center', vertical: 'center' } };
      }
      cell.s = s;
    }
  }
  ws['!rows'] = aoa.map((_, r) => (r === 3 ? { hpt: 26 } : r === tableHeaderRow ? { hpt: 30 } : { hpt: 18 }));

  const wb = XLSXStyle.utils.book_new();
  XLSXStyle.utils.book_append_sheet(wb, ws, 'Bien_ban_IQC');
  const safe = (s: string) => (s || '').replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_');
  const voucher = record.ecountVoucherNo || extractEcountVoucherNo(record.content);
  XLSXStyle.writeFile(wb, `DKBike_IQC_${safe(record.id)}${voucher ? '_' + safe(voucher) : ''}_${safe(record.date)}.xlsx`);
};
