import XLSXStyle from 'xlsx-js-style';
import * as XLSX from 'xlsx';
import {
  PtspSampleItemDeliveryStatus,
  PtspSampleItemResult,
  PtspSamplePartEvaluation,
  PtspSamplePartLineItem
} from '../types';

export const UNIT_CN_MAP: Record<string, string> = {
  'Cái': '个',
  'Bộ': '套',
  'Đôi': '副',
  'Sợi': '根',
  'Chiếc': '只',
  'Tấm': '张',
  'Cụm': '组',
  'Con': '颗',
  'Mét': '米'
};

export function formatDateVn(iso: string | undefined): string {
  if (!iso) return '—';
  const s = iso.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  return s;
}

export function formatDayMonthVn(iso: string | undefined): string {
  if (!iso) return '';
  const s = iso.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [, m, d] = s.slice(0, 10).split('-');
    return `${d}/${m}`;
  }
  return s;
}

/**
 * Chuẩn hóa tương thích ngược: nếu bản ghi cũ chỉ có 1 linh kiện ở root thì tự đưa vào items[0].
 */
export function normalizePtspSampleEvaluation(rec: PtspSamplePartEvaluation): PtspSamplePartEvaluation {
  if (Array.isArray(rec.items) && rec.items.length > 0) {
    return {
      ...rec,
      modelName: rec.modelName || rec.appliedModels || '',
      title: rec.title || `Đánh giá LK mẫu ${rec.modelName || rec.appliedModels || ''} - ${rec.supplierName || ''}`.trim(),
      overallConclusion: rec.overallConclusion || rec.conclusion || 'Đang thử nghiệm',
      items: rec.items.map((it, idx) => ({
        ...it,
        id: it.id || `item-${idx + 1}`,
        partName: it.partName || '',
        unit: it.unit || 'Cái',
        deliveryStatus: it.deliveryStatus || 'Đã nhận mẫu',
        result: it.result || 'Chưa đánh giá',
        evaluationContent: it.evaluationContent || '',
        imagesOld: Array.isArray(it.imagesOld) ? it.imagesOld : [],
        imagesNew: Array.isArray(it.imagesNew) ? it.imagesNew : []
      }))
    };
  }

  // Fallback chuyển đổi từ cấu trúc cũ (1 phiếu = 1 linh kiện)
  const legacyResult: PtspSampleItemResult =
    rec.conclusion === 'Đạt - Đề xuất chọn'
      ? 'Đạt'
      : rec.conclusion === 'Đạt có điều kiện / Cần cải tiến'
      ? 'Cần chỉnh sửa'
      : rec.conclusion === 'Không đạt - Loại'
      ? 'Không đạt'
      : 'Chưa đánh giá';

  const legacyEvalText = [
    rec.pros ? `Ưu điểm: ${rec.pros}` : '',
    rec.cons ? `Nhược điểm: ${rec.cons}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  const migratedItem: PtspSamplePartLineItem = {
    id: `item-legacy-${rec.id}`,
    partName: rec.partName || 'Linh kiện mẫu',
    partNameCn: '',
    unit: 'Cái',
    unitCn: '个',
    plannedQty: rec.sampleQty || 1,
    receivedQty: rec.sampleQty || 1,
    deliveryStatus: 'Đã nhận mẫu',
    result: legacyResult,
    evaluationContent: legacyEvalText || (legacyResult === 'Đạt' ? 'Đạt' : ''),
    qualityRequirement: rec.recommendation || '',
    note: rec.partCode ? `Mã NCC: ${rec.partCode}` : '',
    imagesOld: Array.isArray(rec.images) ? rec.images : [],
    imagesNew: []
  };

  return {
    ...rec,
    title: rec.title || `Đánh giá LK mẫu ${rec.partName || ''} - ${rec.supplierName || ''}`.trim(),
    modelName: rec.modelName || rec.appliedModels || '',
    overallConclusion: rec.overallConclusion || rec.conclusion || 'Đang thử nghiệm',
    items: rec.partName ? [migratedItem] : []
  };
}

/**
 * Lấy danh sách linh kiện cần đưa vào Sheet 2 (Biên bản xác nhận linh kiện / yêu cầu chất lượng)
 */
export function getActionableConfirmItems(items: PtspSamplePartLineItem[]): PtspSamplePartLineItem[] {
  return items.filter(
    (it) =>
      it.deliveryStatus === 'Đã nhận mẫu' &&
      (it.result === 'Cần chỉnh sửa' ||
        it.result === 'Không đạt' ||
        Boolean(it.qualityRequirement && it.qualityRequirement.trim()))
  );
}

const BORDER_THIN = {
  top: { style: 'thin', color: { rgb: '64748B' } },
  bottom: { style: 'thin', color: { rgb: '64748B' } },
  left: { style: 'thin', color: { rgb: '64748B' } },
  right: { style: 'thin', color: { rgb: '64748B' } }
};

const BORDER_MED_BLUE = {
  top: { style: 'medium', color: { rgb: '0213B0' } },
  bottom: { style: 'medium', color: { rgb: '0213B0' } },
  left: { style: 'thin', color: { rgb: '64748B' } },
  right: { style: 'thin', color: { rgb: '64748B' } }
};

function setCell(
  ws: any,
  r: number,
  c: number,
  v: string | number,
  style: any,
  hyperlink?: string
) {
  const addr = XLSXStyle.utils.encode_cell({ r, c });
  const cell: any = {
    v: v ?? '',
    t: typeof v === 'number' ? 'n' : 's',
    s: style
  };
  if (hyperlink && /^https?:\/\//i.test(hyperlink)) {
    cell.l = { Target: hyperlink, Tooltip: 'Bấm để mở ảnh gốc trên Firebase Storage' };
  }
  ws[addr] = cell;
}

function extractCloudImageUrls(urls: string[] | undefined): string[] {
  if (!Array.isArray(urls) || urls.length === 0) return [];
  return urls.filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim())).map((u) => u.trim());
}

/**
 * Xuất 1 Phiếu đánh giá đa linh kiện ra file Excel (.xlsx) 2 Sheet chuẩn theo mẫu anh Thao:
 *  - Sheet 1: Danh sách đánh giá LK mẫu (kèm khu vực Những LK chưa phát / Dùng chung)
 *  - Sheet 2: Chi tiết — BIÊN BẢN XÁC NHẬN LINH KIỆN song ngữ Việt - Trung
 */
export function exportPtspSampleSheetToExcel(rawRec: PtspSamplePartEvaluation): void {
  const rec = normalizePtspSampleEvaluation(rawRec);
  const receivedItems = rec.items.filter((i) => i.deliveryStatus === 'Đã nhận mẫu');
  const pendingItems = rec.items.filter((i) => i.deliveryStatus !== 'Đã nhận mẫu');
  const confirmItems = getActionableConfirmItems(rec.items);

  const wb = XLSXStyle.utils.book_new();

  // =========================================================================
  // SHEET 1: DANH SÁCH ĐÁNH GIÁ LINH KIỆN MẪU (Theo mẫu Sheet EZ5)
  // =========================================================================
  const ws1: any = {};
  const ws1Merges: any[] = [];
  const ws1Rows: any[] = [];

  const titleBanner =
    rec.title?.trim() ||
    `DK - Danh sách LK mẫu ${rec.modelName || ''} (${formatDayMonthVn(rec.evaluationDate)})`;

  // Row 0: Banner Công ty + Thương hiệu
  setCell(ws1, 0, 0, 'CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike (Xe cho cả gia đình) | Phòng Quản lý chất lượng (QLCL / DK QMS)', {
    font: { name: 'Arial', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
    fill: { fgColor: { rgb: '0213B0' } },
    alignment: { horizontal: 'left', vertical: 'center', wrapText: true }
  });
  for (let c = 1; c <= 12; c++) {
    setCell(ws1, 0, c, '', { fill: { fgColor: { rgb: '0213B0' } } });
  }
  ws1Merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: 12 } });
  ws1Rows[0] = { hpt: 24 };

  // Row 1: Tiêu đề đợt đánh giá (A2:G2) + DKBIKE & Mã biên bản (H2:M2)
  setCell(ws1, 1, 0, `${titleBanner}  |  NCC: ${rec.supplierName || '—'}  |  Model: ${rec.modelName || '—'}`, {
    font: { name: 'Arial', sz: 12, bold: true, color: { rgb: '0F172A' } },
    fill: { fgColor: { rgb: 'E0E7FF' } },
    alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
    border: BORDER_MED_BLUE
  });
  for (let c = 1; c <= 7; c++) {
    setCell(ws1, 1, c, '', { fill: { fgColor: { rgb: 'E0E7FF' } }, border: BORDER_MED_BLUE });
  }
  ws1Merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: 7 } });

  setCell(
    ws1,
    1,
    8,
    `DKBIKE — Mã phiếu: ${rec.id} | Ngày ĐG: ${formatDateVn(rec.evaluationDate)} | Kết luận: ${rec.overallConclusion}`,
    {
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '1E3A8A' } },
      fill: { fgColor: { rgb: 'EFF6FF' } },
      alignment: { horizontal: 'right', vertical: 'center', wrapText: true },
      border: BORDER_MED_BLUE
    }
  );
  for (let c = 9; c <= 12; c++) {
    setCell(ws1, 1, c, '', { fill: { fgColor: { rgb: 'EFF6FF' } }, border: BORDER_MED_BLUE });
  }
  ws1Merges.push({ s: { r: 1, c: 8 }, e: { r: 1, c: 12 } });
  ws1Rows[1] = { hpt: 26 };

  // Row 2: Header bảng
  const receivedLabel = rec.receivedDate
    ? `Thực nhận\n${formatDayMonthVn(rec.receivedDate)}`
    : 'Thực nhận';
  const headers1 = [
    'STT',
    '名称\n(Tên tiếng Trung)',
    'Tên LK\n(Tiếng Việt)',
    'Đơn vị',
    '单位',
    '总数 SL',
    receivedLabel,
    'Hình ảnh mẫu\n(Trạng thái cũ)',
    'Hình ảnh yêu cầu\n(Trạng thái mới)',
    'Kết quả',
    'Đánh giá / Nội dung\n(内容)',
    'Yêu cầu chất lượng\n(质量要求)',
    'Ghi chú\n(备注)'
  ];
  headers1.forEach((h, idx) => {
    setCell(ws1, 2, idx, h, {
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '1E293B' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: BORDER_THIN
    });
  });
  ws1Rows[2] = { hpt: 32 };

  // Rows dữ liệu: Linh kiện đã nhận mẫu
  let rowIdx = 3;
  receivedItems.forEach((it, idx) => {
    const fillRgb =
      it.result === 'Đạt'
        ? 'ECFDF5'
        : it.result === 'Cần chỉnh sửa'
        ? 'FFFBEB'
        : it.result === 'Không đạt'
        ? 'FFF1F2'
        : idx % 2 === 1
        ? 'F8FAFC'
        : 'FFFFFF';
    const resultColorRgb =
      it.result === 'Đạt'
        ? '047857'
        : it.result === 'Cần chỉnh sửa'
        ? 'B45309'
        : it.result === 'Không đạt'
        ? 'BE123C'
        : '475569';

    const baseStyle = {
      font: { name: 'Arial', sz: 10, color: { rgb: '0F172A' } },
      fill: { fgColor: { rgb: fillRgb } },
      alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
      border: BORDER_THIN
    };
    const centerStyle = {
      ...baseStyle,
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
    };
    const linkStyle = {
      ...centerStyle,
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '1D4ED8' }, underline: true }
    };

    const oldUrls = extractCloudImageUrls(it.imagesOld);
    const newUrls = extractCloudImageUrls(it.imagesNew);
    const rowSpan = Math.max(1, oldUrls.length, newUrls.length);
    const startRow = rowIdx;

    // Ghi dữ liệu các cột thông tin (sẽ merge dọc nếu linh kiện có >= 2 ảnh để mỗi ảnh là 1 ô link riêng gọn gàng)
    setCell(ws1, startRow, 0, idx + 1, centerStyle);
    setCell(ws1, startRow, 1, it.partNameCn || '', baseStyle);
    setCell(ws1, startRow, 2, it.partName || '', {
      ...baseStyle,
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '0F172A' } }
    });
    setCell(ws1, startRow, 3, it.unit || '', centerStyle);
    setCell(ws1, startRow, 4, it.unitCn || UNIT_CN_MAP[it.unit] || '', centerStyle);
    setCell(ws1, startRow, 5, it.plannedQty === '' || it.plannedQty === undefined ? '' : Number(it.plannedQty), centerStyle);
    setCell(ws1, startRow, 6, it.receivedQty === '' || it.receivedQty === undefined ? '' : Number(it.receivedQty), centerStyle);
    setCell(ws1, startRow, 9, it.result, {
      ...centerStyle,
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: resultColorRgb } }
    });
    setCell(ws1, startRow, 10, it.evaluationContent || (it.result === 'Đạt' ? 'Đạt' : ''), baseStyle);
    setCell(ws1, startRow, 11, it.qualityRequirement || '', baseStyle);
    setCell(ws1, startRow, 12, it.note || '', baseStyle);

    // Điền border cho các dòng merge con (cột không phải ảnh)
    const nonImageCols = [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 12];
    if (rowSpan > 1) {
      for (let k = 1; k < rowSpan; k++) {
        nonImageCols.forEach((col) => {
          setCell(ws1, startRow + k, col, '', baseStyle);
        });
      }
      nonImageCols.forEach((col) => {
        ws1Merges.push({ s: { r: startRow, c: col }, e: { r: startRow + rowSpan - 1, c: col } });
      });
    }

    // Cột 7: Hình ảnh mẫu (Cũ) — hiển thị ngắn gọn (ảnh 1), (ảnh 2)... mỗi ô bấm mở trực tiếp từng ảnh
    if (oldUrls.length === 0) {
      const offlineText = it.imagesOld && it.imagesOld.length > 0 ? `(${it.imagesOld.length} ảnh cục bộ)` : '';
      setCell(ws1, startRow, 7, offlineText, centerStyle);
      if (rowSpan > 1) {
        for (let k = 1; k < rowSpan; k++) setCell(ws1, startRow + k, 7, '', centerStyle);
        ws1Merges.push({ s: { r: startRow, c: 7 }, e: { r: startRow + rowSpan - 1, c: 7 } });
      }
    } else if (oldUrls.length === 1) {
      setCell(ws1, startRow, 7, '(ảnh 1)', linkStyle, oldUrls[0]);
      if (rowSpan > 1) {
        for (let k = 1; k < rowSpan; k++) setCell(ws1, startRow + k, 7, '', centerStyle);
        ws1Merges.push({ s: { r: startRow, c: 7 }, e: { r: startRow + rowSpan - 1, c: 7 } });
      }
    } else {
      for (let k = 0; k < rowSpan; k++) {
        if (k < oldUrls.length) {
          setCell(ws1, startRow + k, 7, `(ảnh ${k + 1})`, linkStyle, oldUrls[k]);
        } else {
          setCell(ws1, startRow + k, 7, '', centerStyle);
        }
      }
    }

    // Cột 8: Hình ảnh yêu cầu (Mới) — hiển thị ngắn gọn (ảnh 1), (ảnh 2)...
    if (newUrls.length === 0) {
      const offlineText = it.imagesNew && it.imagesNew.length > 0 ? `(${it.imagesNew.length} ảnh cục bộ)` : '';
      setCell(ws1, startRow, 8, offlineText, centerStyle);
      if (rowSpan > 1) {
        for (let k = 1; k < rowSpan; k++) setCell(ws1, startRow + k, 8, '', centerStyle);
        ws1Merges.push({ s: { r: startRow, c: 8 }, e: { r: startRow + rowSpan - 1, c: 8 } });
      }
    } else if (newUrls.length === 1) {
      setCell(ws1, startRow, 8, '(ảnh 1)', linkStyle, newUrls[0]);
      if (rowSpan > 1) {
        for (let k = 1; k < rowSpan; k++) setCell(ws1, startRow + k, 8, '', centerStyle);
        ws1Merges.push({ s: { r: startRow, c: 8 }, e: { r: startRow + rowSpan - 1, c: 8 } });
      }
    } else {
      for (let k = 0; k < rowSpan; k++) {
        if (k < newUrls.length) {
          setCell(ws1, startRow + k, 8, `(ảnh ${k + 1})`, linkStyle, newUrls[k]);
        } else {
          setCell(ws1, startRow + k, 8, '', centerStyle);
        }
      }
    }

    const lineCount = Math.max(
      1,
      String(it.evaluationContent || '').split('\n').length,
      String(it.qualityRequirement || '').split('\n').length,
      String(it.note || '').split('\n').length
    );
    const totalNeededHpt = Math.max(24, lineCount * 16 + 8);
    const perRowHpt = Math.max(20, Math.ceil(totalNeededHpt / rowSpan));
    for (let k = 0; k < rowSpan; k++) {
      ws1Rows[startRow + k] = { hpt: perRowHpt };
    }
    rowIdx += rowSpan;
  });

  // Khu vực "未发配件 / Những LK chưa phát & Dùng chung" (nếu có)
  if (pendingItems.length > 0) {
    rowIdx++; // 1 dòng trống phân cách
    setCell(ws1, rowIdx, 0, '', { fill: { fgColor: { rgb: 'FEF3C7' } }, border: BORDER_THIN });
    setCell(ws1, rowIdx, 1, '未发配件：', {
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '92400E' } },
      fill: { fgColor: { rgb: 'FEF3C7' } },
      alignment: { horizontal: 'left', vertical: 'center' },
      border: BORDER_THIN
    });
    setCell(ws1, rowIdx, 2, 'Những LK chưa phát / Dùng chung model khác', {
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '92400E' } },
      fill: { fgColor: { rgb: 'FEF3C7' } },
      alignment: { horizontal: 'left', vertical: 'center' },
      border: BORDER_THIN
    });
    for (let c = 3; c <= 12; c++) {
      setCell(ws1, rowIdx, c, '', { fill: { fgColor: { rgb: 'FEF3C7' } }, border: BORDER_THIN });
    }
    ws1Merges.push({ s: { r: rowIdx, c: 2 }, e: { r: rowIdx, c: 12 } });
    ws1Rows[rowIdx] = { hpt: 24 };
    rowIdx++;

    pendingItems.forEach((it, idx) => {
      const pStyle = {
        font: { name: 'Arial', sz: 10, color: { rgb: '334155' } },
        fill: { fgColor: { rgb: idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF' } },
        alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
        border: BORDER_THIN
      };
      const pCenter = { ...pStyle, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } };
      setCell(ws1, rowIdx, 0, idx + 1, pCenter);
      setCell(ws1, rowIdx, 1, it.partNameCn || '', pStyle);
      setCell(ws1, rowIdx, 2, it.partName || '', { ...pStyle, font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '1E293B' } } });
      setCell(ws1, rowIdx, 3, it.unit || '', pCenter);
      setCell(ws1, rowIdx, 4, it.unitCn || UNIT_CN_MAP[it.unit] || '', pCenter);
      setCell(ws1, rowIdx, 5, it.plannedQty === '' || it.plannedQty === undefined ? '' : Number(it.plannedQty), pCenter);
      setCell(ws1, rowIdx, 6, it.commonModelNote || it.deliveryStatus, pStyle);
      setCell(ws1, rowIdx, 7, '', pCenter);
      setCell(ws1, rowIdx, 8, '', pCenter);
      setCell(ws1, rowIdx, 9, it.deliveryStatus, pCenter);
      setCell(ws1, rowIdx, 10, it.evaluationContent || '', pStyle);
      setCell(ws1, rowIdx, 11, it.qualityRequirement || '', pStyle);
      setCell(ws1, rowIdx, 12, it.note || '', pStyle);
      ws1Rows[rowIdx] = { hpt: 22 };
      rowIdx++;
    });
  }

  ws1['!ref'] = XLSXStyle.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rowIdx, 3), c: 12 } });
  ws1['!merges'] = ws1Merges;
  ws1['!rows'] = ws1Rows;
  ws1['!cols'] = [
    { wch: 6 },  // STT
    { wch: 22 }, // 名称
    { wch: 26 }, // Tên LK
    { wch: 9 },  // Đơn vị
    { wch: 7 },  // 单位
    { wch: 9 },  // Tổng SL
    { wch: 15 }, // Thực nhận
    { wch: 15 }, // Hình ảnh cũ
    { wch: 15 }, // Hình ảnh mới
    { wch: 15 }, // Kết quả
    { wch: 36 }, // Đánh giá
    { wch: 34 }, // Yêu cầu CL
    { wch: 24 }  // Ghi chú
  ];

  const safeSheet1Name = (`${rec.modelName || 'DanhSachLK'}`)
    .replace(/[\\/?*[\]:]/g, '')
    .trim()
    .slice(0, 28) || 'DanhSachLK';
  XLSXStyle.utils.book_append_sheet(wb, ws1, safeSheet1Name);

  // =========================================================================
  // SHEET 2: CHI TIẾT — BIÊN BẢN XÁC NHẬN LINH KIỆN (SONG NGỮ VIỆT - TRUNG)
  // =========================================================================
  const ws2: any = {};
  const ws2Merges: any[] = [];
  const ws2Rows: any[] = [];

  // Khối tiêu đề song ngữ (Rows 0-2)
  setCell(ws2, 0, 0, 'CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT (DKBIKE)\nPhòng Quản lý chất lượng (QLCL / DK QMS)\nXe cho cả gia đình', {
    font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '0213B0' } },
    fill: { fgColor: { rgb: 'EFF6FF' } },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    border: BORDER_THIN
  });
  setCell(ws2, 0, 2, 'BIÊN BẢN XÁC NHẬN LINH KIỆN\nYêu cầu về chất lượng linh kiện', {
    font: { name: 'Arial', sz: 13, bold: true, color: { rgb: '0F172A' } },
    fill: { fgColor: { rgb: 'FFFFFF' } },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    border: BORDER_THIN
  });
  setCell(ws2, 0, 4, '零部件确认记录\n零部件质量要求', {
    font: { name: 'Arial', sz: 13, bold: true, color: { rgb: '0F172A' } },
    fill: { fgColor: { rgb: 'FFFFFF' } },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    border: BORDER_THIN
  });
  for (let r = 0; r <= 2; r++) {
    for (let c = 0; c <= 5; c++) {
      if (!ws2[XLSXStyle.utils.encode_cell({ r, c })]) {
        setCell(ws2, r, c, '', { border: BORDER_THIN });
      }
    }
  }
  ws2Merges.push(
    { s: { r: 0, c: 0 }, e: { r: 2, c: 1 } },
    { s: { r: 0, c: 2 }, e: { r: 2, c: 3 } },
    { s: { r: 0, c: 4 }, e: { r: 2, c: 5 } }
  );
  ws2Rows[0] = { hpt: 22 };
  ws2Rows[1] = { hpt: 22 };
  ws2Rows[2] = { hpt: 22 };

  // Row 3: Mô tả chức năng song ngữ
  const purposeVi =
    'Biên bản có chức năng xác nhận linh kiện, xác nhận hạng mục chỉnh sửa linh kiện.\nBiên bản được BP QLCL lập khi phát sinh đơn mua hàng mới từ BP cung ứng của DK.\nBiên bản BẮT BUỘC phải được ký kết giữa đại diện 2 bên trong quá trình đặt hàng hoặc trước khi phát hàng cho DK.';
  const purposeCn =
    '该记录具有确认零部件、确认零部件修改项目的功能。\n该记录由DK供应部门提出新采购订单时，由质量管理部编制。\n在下单过程中或发货前，该记录必须由双方代表签署确认。';

  setCell(ws2, 3, 0, purposeVi, {
    font: { name: 'Arial', sz: 9, italic: true, color: { rgb: '334155' } },
    fill: { fgColor: { rgb: 'F8FAFC' } },
    alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
    border: BORDER_THIN
  });
  setCell(ws2, 3, 3, purposeCn, {
    font: { name: 'Arial', sz: 9, italic: true, color: { rgb: '334155' } },
    fill: { fgColor: { rgb: 'F8FAFC' } },
    alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
    border: BORDER_THIN
  });
  for (let c = 0; c <= 5; c++) {
    if (!ws2[XLSXStyle.utils.encode_cell({ r: 3, c })]) {
      setCell(ws2, 3, c, '', { fill: { fgColor: { rgb: 'F8FAFC' } }, border: BORDER_THIN });
    }
  }
  ws2Merges.push(
    { s: { r: 3, c: 0 }, e: { r: 3, c: 2 } },
    { s: { r: 3, c: 3 }, e: { r: 3, c: 5 } }
  );
  ws2Rows[3] = { hpt: 48 };

  const secStyle = {
    font: { name: 'Arial', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
    fill: { fgColor: { rgb: '1E3A8A' } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN
  };
  const infoStyle = {
    font: { name: 'Arial', sz: 10, color: { rgb: '0F172A' } },
    alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
    border: BORDER_THIN
  };

  // Row 4: I. Thông tin chung
  setCell(ws2, 4, 0, 'I. THÔNG TIN CHUNG / 基本信息', secStyle);
  for (let c = 1; c <= 5; c++) setCell(ws2, 4, c, '', secStyle);
  ws2Merges.push({ s: { r: 4, c: 0 }, e: { r: 4, c: 5 } });
  ws2Rows[4] = { hpt: 22 };

  // Row 5-7: Thông tin biên bản
  setCell(ws2, 5, 0, `Mã biên bản: ${rec.id}`, { ...infoStyle, font: { name: 'Arial', sz: 10, bold: true } });
  setCell(ws2, 5, 3, `Ngày lập biên bản: ${formatDateVn(rec.evaluationDate)}`, infoStyle);
  for (let c = 0; c <= 5; c++) if (!ws2[XLSXStyle.utils.encode_cell({ r: 5, c })]) setCell(ws2, 5, c, '', infoStyle);
  ws2Merges.push({ s: { r: 5, c: 0 }, e: { r: 5, c: 2 } }, { s: { r: 5, c: 3 }, e: { r: 5, c: 5 } });
  ws2Rows[5] = { hpt: 21 };

  setCell(ws2, 6, 0, `Model / Cụm linh kiện: ${rec.modelName || rec.title}`, { ...infoStyle, font: { name: 'Arial', sz: 10, bold: true } });
  setCell(ws2, 6, 3, `Đơn đặt hàng: ${rec.orderCode || '—'}`, infoStyle);
  for (let c = 0; c <= 5; c++) if (!ws2[XLSXStyle.utils.encode_cell({ r: 6, c })]) setCell(ws2, 6, c, '', infoStyle);
  ws2Merges.push({ s: { r: 6, c: 0 }, e: { r: 6, c: 2 } }, { s: { r: 6, c: 3 }, e: { r: 6, c: 5 } });
  ws2Rows[6] = { hpt: 21 };

  // Row 7: II. Thông tin các bên
  setCell(ws2, 7, 0, 'II. THÔNG TIN CÁC BÊN / 双方信息', secStyle);
  for (let c = 1; c <= 5; c++) setCell(ws2, 7, c, '', secStyle);
  ws2Merges.push({ s: { r: 7, c: 0 }, e: { r: 7, c: 5 } });
  ws2Rows[7] = { hpt: 22 };

  // Row 8: Bên A
  setCell(ws2, 8, 0, 'Bên A (Bên Yêu cầu)', { ...infoStyle, font: { name: 'Arial', sz: 10, bold: true }, fill: { fgColor: { rgb: 'F1F5F9' } } });
  setCell(
    ws2,
    8,
    2,
    `Công ty TNHH Xe điện DK Việt Nhật (DKBike)\nĐại diện: ${rec.evaluator || 'Nguyễn Xuân Thao'} — Phòng: Quản lý chất lượng (QLCL)`,
    infoStyle
  );
  for (let c = 0; c <= 5; c++) if (!ws2[XLSXStyle.utils.encode_cell({ r: 8, c })]) setCell(ws2, 8, c, '', infoStyle);
  ws2Merges.push({ s: { r: 8, c: 0 }, e: { r: 8, c: 1 } }, { s: { r: 8, c: 2 }, e: { r: 8, c: 5 } });
  ws2Rows[8] = { hpt: 32 };

  // Row 9: Bên B
  setCell(ws2, 9, 0, 'Bên B (Bên Cung Cấp)', { ...infoStyle, font: { name: 'Arial', sz: 10, bold: true }, fill: { fgColor: { rgb: 'F1F5F9' } } });
  setCell(
    ws2,
    9,
    2,
    `Nhà cung cấp: ${rec.supplierName || '……………………………'}\nĐại diện / Bộ phận: ${rec.supplierRep || '……………………………'}  |  Liên hệ: ${rec.supplierContact || '……………………………'}`,
    infoStyle
  );
  for (let c = 0; c <= 5; c++) if (!ws2[XLSXStyle.utils.encode_cell({ r: 9, c })]) setCell(ws2, 9, c, '', infoStyle);
  ws2Merges.push({ s: { r: 9, c: 0 }, e: { r: 9, c: 1 } }, { s: { r: 9, c: 2 }, e: { r: 9, c: 5 } });
  ws2Rows[9] = { hpt: 32 };

  // Row 10: III. DANH MỤC LINH KIỆN XÁC NHẬN
  setCell(ws2, 10, 0, 'III. DANH MỤC LINH KIỆN XÁC NHẬN / 需进行质量确认的零部件清单', secStyle);
  for (let c = 1; c <= 5; c++) setCell(ws2, 10, c, '', secStyle);
  ws2Merges.push({ s: { r: 10, c: 0 }, e: { r: 10, c: 5 } });
  ws2Rows[10] = { hpt: 24 };

  // Row 11: Header bảng Sheet 2
  const headers2 = [
    'STT\n序号',
    'Tên linh kiện\n零部件名称',
    'Nội dung\n内容',
    'Hình ảnh minh họa / Trạng thái cũ\n示意图片 / 原始状态',
    'Yêu cầu chất lượng / Trạng thái mới\n质量要求 / 新状态',
    'Ghi chú\n备注'
  ];
  headers2.forEach((h, c) => {
    setCell(ws2, 11, c, h, {
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '1E293B' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: BORDER_THIN
    });
  });
  ws2Rows[11] = { hpt: 34 };

  let r2 = 12;
  const rowsForSheet2 = confirmItems.length > 0 ? confirmItems : [];
  if (rowsForSheet2.length === 0) {
    setCell(ws2, r2, 0, 'Tất cả linh kiện mẫu đã đánh giá đều ĐẠT, không phát sinh hạng mục yêu cầu chỉnh sửa.', {
      ...infoStyle,
      alignment: { horizontal: 'center', vertical: 'center' },
      font: { name: 'Arial', sz: 10, italic: true, color: { rgb: '047857' } }
    });
    for (let c = 1; c <= 5; c++) setCell(ws2, r2, c, '', infoStyle);
    ws2Merges.push({ s: { r: r2, c: 0 }, e: { r: r2, c: 5 } });
    ws2Rows[r2] = { hpt: 28 };
    r2++;
  } else {
    rowsForSheet2.forEach((it, idx) => {
      const cellCenter = { ...infoStyle, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } };
      const cellLinkCenter = {
        ...cellCenter,
        font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '1D4ED8' }, underline: true }
      };
      const oldUrls = extractCloudImageUrls(it.imagesOld);
      const newUrls = extractCloudImageUrls(it.imagesNew);
      const reqText = (it.qualityRequirement || '').trim();
      const col4RowsNeeded = (reqText ? 1 : 0) + newUrls.length;
      const rowSpan = Math.max(1, oldUrls.length, col4RowsNeeded);
      const startRow = r2;

      setCell(ws2, startRow, 0, idx + 1, cellCenter);
      setCell(ws2, startRow, 1, it.partNameCn ? `${it.partName}\n(${it.partNameCn})` : it.partName, {
        ...infoStyle,
        font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '0F172A' } }
      });
      setCell(ws2, startRow, 2, it.evaluationContent || it.result, infoStyle);
      setCell(ws2, startRow, 5, it.note || '', infoStyle);

      if (rowSpan > 1) {
        [0, 1, 2, 5].forEach((col) => {
          for (let k = 1; k < rowSpan; k++) setCell(ws2, startRow + k, col, '', infoStyle);
          ws2Merges.push({ s: { r: startRow, c: col }, e: { r: startRow + rowSpan - 1, c: col } });
        });
      }

      // Cột 3: Hình ảnh minh họa / Trạng thái cũ — (ảnh 1), (ảnh 2)...
      if (oldUrls.length === 0) {
        setCell(ws2, startRow, 3, '—', cellCenter);
        if (rowSpan > 1) {
          for (let k = 1; k < rowSpan; k++) setCell(ws2, startRow + k, 3, '', cellCenter);
          ws2Merges.push({ s: { r: startRow, c: 3 }, e: { r: startRow + rowSpan - 1, c: 3 } });
        }
      } else if (oldUrls.length === 1) {
        setCell(ws2, startRow, 3, '(ảnh 1)', cellLinkCenter, oldUrls[0]);
        if (rowSpan > 1) {
          for (let k = 1; k < rowSpan; k++) setCell(ws2, startRow + k, 3, '', cellCenter);
          ws2Merges.push({ s: { r: startRow, c: 3 }, e: { r: startRow + rowSpan - 1, c: 3 } });
        }
      } else {
        for (let k = 0; k < rowSpan; k++) {
          if (k < oldUrls.length) {
            setCell(ws2, startRow + k, 3, `(ảnh ${k + 1})`, cellLinkCenter, oldUrls[k]);
          } else {
            setCell(ws2, startRow + k, 3, '', cellCenter);
          }
        }
      }

      // Cột 4: Yêu cầu chất lượng / Trạng thái mới (+ (ảnh 1), (ảnh 2)... nếu có ảnh yêu cầu mới)
      if (newUrls.length === 0) {
        setCell(ws2, startRow, 4, reqText || '—', infoStyle);
        if (rowSpan > 1) {
          for (let k = 1; k < rowSpan; k++) setCell(ws2, startRow + k, 4, '', infoStyle);
          ws2Merges.push({ s: { r: startRow, c: 4 }, e: { r: startRow + rowSpan - 1, c: 4 } });
        }
      } else if (reqText) {
        setCell(ws2, startRow, 4, reqText, infoStyle);
        for (let k = 1; k < rowSpan; k++) {
          const imgIdx = k - 1;
          if (imgIdx < newUrls.length) {
            setCell(ws2, startRow + k, 4, `(ảnh ${imgIdx + 1})`, cellLinkCenter, newUrls[imgIdx]);
          } else {
            setCell(ws2, startRow + k, 4, '', infoStyle);
          }
        }
      } else {
        for (let k = 0; k < rowSpan; k++) {
          if (k < newUrls.length) {
            setCell(ws2, startRow + k, 4, `(ảnh ${k + 1})`, cellLinkCenter, newUrls[k]);
          } else {
            setCell(ws2, startRow + k, 4, '', cellCenter);
          }
        }
      }

      const lines = Math.max(
        2,
        String(it.evaluationContent || '').split('\n').length,
        String(reqText || '').split('\n').length
      );
      const totalNeededHpt = Math.max(36, lines * 16 + 10);
      const perRowHpt = Math.max(21, Math.ceil(totalNeededHpt / rowSpan));
      for (let k = 0; k < rowSpan; k++) {
        ws2Rows[startRow + k] = { hpt: perRowHpt };
      }
      r2 += rowSpan;
    });
  }

  // Lời nhắc ký xác nhận song ngữ Việt - Trung
  r2++;
  setCell(
    ws2,
    r2,
    0,
    'Đề nghị nhà cung cấp đọc rõ nội dung DK yêu cầu, xác nhận lại chất lượng linh kiện. In 1 bản đã có chữ ký của DK và ký 1 bản gửi lại cho DK.\n请供应商认真阅读DK的要求内容，并确认零部件的质量。请打印一份已有DK签字的文件，并签署后返还一份给DK。',
    {
      font: { name: 'Arial', sz: 9.5, italic: true, bold: true, color: { rgb: '1E293B' } },
      fill: { fgColor: { rgb: 'FEF9C3' } },
      alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
      border: BORDER_THIN
    }
  );
  for (let c = 1; c <= 5; c++) setCell(ws2, r2, c, '', { fill: { fgColor: { rgb: 'FEF9C3' } }, border: BORDER_THIN });
  ws2Merges.push({ s: { r: r2, c: 0 }, e: { r: r2, c: 5 } });
  ws2Rows[r2] = { hpt: 36 };
  r2 += 2;

  // Khung ký xác nhận 2 bên
  const signTitleStyle = {
    font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '0F172A' } },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
  };
  setCell(ws2, r2, 0, 'BÊN A / 甲方\nĐại diện Công ty TNHH Xe điện DK Việt Nhật (DKBike)', signTitleStyle);
  setCell(ws2, r2, 3, `BÊN B / 乙方\nĐại diện Nhà cung cấp: ${rec.supplierName || '…………………'}`, signTitleStyle);
  ws2Merges.push({ s: { r: r2, c: 0 }, e: { r: r2, c: 2 } }, { s: { r: r2, c: 3 }, e: { r: r2, c: 5 } });
  ws2Rows[r2] = { hpt: 32 };
  r2 += 4;

  setCell(ws2, r2, 0, `${rec.evaluator || 'Nguyễn Xuân Thao'}\nNgày: ${formatDateVn(rec.evaluationDate)}`, signTitleStyle);
  setCell(ws2, r2, 3, '(Ký, ghi rõ họ tên & đóng dấu)', { ...signTitleStyle, font: { name: 'Arial', sz: 9.5, italic: true, color: { rgb: '64748B' } } });
  ws2Merges.push({ s: { r: r2, c: 0 }, e: { r: r2, c: 2 } }, { s: { r: r2, c: 3 }, e: { r: r2, c: 5 } });
  ws2Rows[r2] = { hpt: 28 };

  ws2['!ref'] = XLSXStyle.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: r2, c: 5 } });
  ws2['!merges'] = ws2Merges;
  ws2['!rows'] = ws2Rows;
  ws2['!cols'] = [
    { wch: 10 }, // STT
    { wch: 24 }, // Tên linh kiện
    { wch: 30 }, // Nội dung
    { wch: 28 }, // Hình ảnh cũ
    { wch: 34 }, // Yêu cầu CL / Trạng thái mới
    { wch: 20 }  // Ghi chú
  ];

  XLSXStyle.utils.book_append_sheet(wb, ws2, 'Chi tiet - BBXN');

  const safeModelSlug = (rec.modelName || rec.id || 'MauLK').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28);
  const safeNccSlug = (rec.supplierName || 'NCC').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 20);
  const dateSlug = (rec.evaluationDate || '').slice(0, 10) || 'today';
  XLSXStyle.writeFile(wb, `DKBike_DanhGiaLK_${safeModelSlug}_${safeNccSlug}_${dateSlug}.xlsx`);
}

/**
 * Nhập nhanh danh sách linh kiện từ file Excel mẫu (VD: DKBike - Đánh giá LK xe EZ5 TV Hefa 09-05-2026.xlsx)
 */
export async function importPtspSampleItemsFromExcel(file: File): Promise<{
  title?: string;
  modelName?: string;
  supplierName?: string;
  items: PtspSamplePartLineItem[];
}> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  const ws1 = wb.Sheets[firstSheetName];
  const rows1 = XLSX.utils.sheet_to_json<any[]>(ws1, { header: 1, defval: '' });

  // Đọc thêm Sheet "Chi tiết" (nếu có) để map cột Yêu cầu chất lượng theo tên linh kiện
  const reqMap = new Map<string, string>();
  let detectedSupplier = '';
  let detectedModel = firstSheetName || '';
  const detailSheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('chi'));
  if (detailSheetName) {
    const wsDetail = wb.Sheets[detailSheetName];
    const detailRows = XLSX.utils.sheet_to_json<any[]>(wsDetail, { header: 1, defval: '' });
    detailRows.forEach((row) => {
      const joined = row.map((c) => String(c || '')).join(' ');
      const nccMatch = joined.match(/Nhà cung cấp\s*[:：]\s*([^\n\r]+)/i);
      if (nccMatch && nccMatch[1]?.trim()) detectedSupplier = nccMatch[1].trim();
      const modelMatch = joined.match(/Tên linh kiện\s*[:：]\s*([^\n\r]+)/i);
      if (modelMatch && modelMatch[1]?.trim() && !detectedModel) detectedModel = modelMatch[1].trim();

      const sttNum = Number(row[0]);
      const pName = String(row[1] || '').trim();
      const reqText = String(row[4] || '').trim();
      if (!isNaN(sttNum) && sttNum > 0 && pName && reqText) {
        reqMap.set(pName.toLowerCase(), reqText);
      }
    });
  }

  // Tìm dòng header trong Sheet 1
  let headerRowIdx = -1;
  let colNameCn = 0;
  let colNameVi = 1;
  let colUnit = 2;
  let colUnitCn = 3;
  let colPlanned = 4;
  let colReceived = 6;
  let colEval = 9;
  let colNote = 10;
  let colReq = -1;
  let colResult = -1;

  for (let i = 0; i < Math.min(rows1.length, 8); i++) {
    const rowLower = rows1[i].map((c) => String(c || '').toLowerCase().trim());
    if (rowLower.some((c) => c.includes('tên lk') || c.includes('tên linh kiện') || c.includes('名称'))) {
      headerRowIdx = i;
      rowLower.forEach((cell, idx) => {
        if (cell.includes('名称') || cell.includes('tiếng trung')) colNameCn = idx;
        else if (cell.includes('tên lk') || cell.includes('tên linh kiện')) colNameVi = idx;
        else if (cell === 'đơn vị' || cell.includes('đơn vị')) colUnit = idx;
        else if (cell === '单位' || cell.includes('单位')) colUnitCn = idx;
        else if (cell.includes('sl') || cell.includes('总数')) colPlanned = idx;
        else if (cell.includes('thực nhận')) colReceived = idx;
        else if (cell.includes('kết quả')) colResult = idx;
        else if (cell.includes('đánh giá')) colEval = idx;
        else if (cell.includes('yêu cầu')) colReq = idx;
        else if (cell.includes('ghi chú') || cell.includes('备注')) colNote = idx;
      });
      break;
    }
  }

  const startIdx = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;
  const titleHint = rows1[0]?.[0] ? String(rows1[0][0]).trim() : '';

  let inPendingSection = false;
  const items: PtspSamplePartLineItem[] = [];

  for (let i = startIdx; i < rows1.length; i++) {
    const row = rows1[i];
    if (!row || !row.some((c) => String(c || '').trim() !== '')) continue;

    const rowStr = row.map((c) => String(c || '').trim()).join(' ').toLowerCase();
    if (rowStr.includes('未发配件') || rowStr.includes('chưa phát')) {
      inPendingSection = true;
      continue;
    }

    const nameCn = String(row[colNameCn] ?? '').trim();
    const nameVi = String(row[colNameVi] ?? '').trim();
    if (!nameVi && !nameCn) continue;

    const unit = String(row[colUnit] ?? '').trim() || 'Cái';
    const unitCn = String(row[colUnitCn] ?? '').trim() || UNIT_CN_MAP[unit] || '';
    const rawPlanned = row[colPlanned];
    const rawReceived = row[colReceived];
    const evalText = String(row[colEval] ?? '').trim();
    const noteText = String(row[colNote] ?? '').trim();
    const reqText =
      (colReq >= 0 ? String(row[colReq] ?? '').trim() : '') ||
      reqMap.get(nameVi.toLowerCase()) ||
      '';

    let deliveryStatus: PtspSampleItemDeliveryStatus = 'Đã nhận mẫu';
    let commonModelNote = '';
    if (inPendingSection) {
      const statusHint = [row[5], row[6], evalText, noteText]
        .map((x) => String(x || '').trim())
        .filter(Boolean)
        .join(' / ');
      commonModelNote = statusHint;
      deliveryStatus = statusHint.toLowerCase().includes('dùng chung')
        ? 'Dùng chung model khác'
        : 'Chưa phát / Chưa có mẫu';
    }

    let result: PtspSampleItemResult = 'Chưa đánh giá';
    if (colResult >= 0 && String(row[colResult] || '').trim()) {
      const rTxt = String(row[colResult]).trim().toLowerCase();
      if (rTxt === 'đạt') result = 'Đạt';
      else if (rTxt.includes('không đạt')) result = 'Không đạt';
      else if (rTxt.includes('sửa') || rTxt.includes('cải tiến')) result = 'Cần chỉnh sửa';
    } else if (!inPendingSection) {
      const lowEval = evalText.toLowerCase();
      if (lowEval === 'đạt' || lowEval === 'ok') {
        result = 'Đạt';
      } else if (lowEval.includes('chưa đạt') || lowEval.includes('không đạt') || lowEval.includes('loại')) {
        result = 'Không đạt';
      } else if (lowEval.length > 0 || reqText.length > 0) {
        result = 'Cần chỉnh sửa';
      }
    }

    const plannedNum = rawPlanned !== '' && !isNaN(Number(rawPlanned)) ? Number(rawPlanned) : '';
    const receivedNum = !inPendingSection && rawReceived !== '' && !isNaN(Number(rawReceived)) ? Number(rawReceived) : '';

    items.push({
      id: `imp-${Date.now()}-${i}`,
      partNameCn: nameCn,
      partName: nameVi || nameCn,
      unit,
      unitCn,
      plannedQty: plannedNum,
      receivedQty: receivedNum,
      deliveryStatus,
      commonModelNote,
      result,
      evaluationContent: evalText,
      qualityRequirement: reqText,
      note: noteText,
      imagesOld: [],
      imagesNew: []
    });
  }

  return {
    title: titleHint || undefined,
    modelName: detectedModel || undefined,
    supplierName: detectedSupplier || undefined,
    items
  };
}
