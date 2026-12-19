import XLSXStyle from 'xlsx-js-style';
import { safeStorage } from '../safeStorage';
import type { OQCRecord } from '../qualityTestData';
import type { QualityTask } from '../components/QualityPlanning';
import {
  getLocalYmd,
  getMonthWeekDayColumns,
  getMonthWeeks,
  getWeekAndMonthFromDate
} from '../utils/dateUtils';
import {
  getPlanningTaskStatusLabel,
  normalizePlanningTaskStatus
} from './reportEngine';

function getExactDateForWeekDay(
  year: number,
  month: number,
  weekKey: string,
  dayIndex: number,
  timeLabel?: string
): string {
  const cols = getMonthWeekDayColumns(year, month, weekKey);
  if (timeLabel) {
    const exactMatch = cols.find((c) => c.columnKey === timeLabel);
    if (exactMatch) return exactMatch.dateLabel;
    const embeddedDate = timeLabel.match(/(\d{1,2}\/\d{1,2})/);
    if (embeddedDate) return embeddedDate[1];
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

function getWeekFromDateString(dateStr: string | undefined): string {
  if (!dateStr || typeof dateStr !== 'string') return 'W1';
  const info = getWeekAndMonthFromDate(dateStr);
  return info.week.replace(/^T/i, 'W');
}

export interface PlanningSheetsExportOptions {
  mode: 'weekly' | 'monthly';
  year: number;
  month: number;
  week?: string; // 'W1'..'W5' when mode === 'weekly'
  oqcRecords?: OQCRecord[];
  planningTasks?: QualityTask[];
  capas?: any[];
  dailyLogs?: any[];
  ecos?: any[];
}

const LEGACY_WEEKLY_TIMELINE = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
const LEGACY_MONTHLY_TIMELINE = ['Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4', 'Tuần 5'];

const MOCK_MONTHLY_SUPPLIERS = new Set([
  'Nhà cung cấp Việt Nhật',
  'Nhà cung cấp Shin-Etsu',
  'Phụ tùng điện MOTO-DK',
  'Nhựa đúc Á Châu',
  'Ắc quy Chilwee Việt Nam'
]);

function cleanMonthlySampleData<T>(allKey: string, data: T): T {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return data;
  const obj = data as Record<string, any>;
  if (allKey === 'dk_monthly_assemblies_all') {
    const keys = Object.keys(obj);
    const isExactLegacySample =
      keys.length > 0 &&
      keys.every((k) => ['DK Roma SX V2', 'DK Gogo Smart', 'DK Nova', 'DK V2'].includes(k)) &&
      obj['DK Roma SX V2']?.['Tuần 1'] === 180 &&
      obj['DK Gogo Smart']?.['Tuần 1'] === 220;
    if (isExactLegacySample) return {} as T;
  }
  if (allKey === 'dk_monthly_supplies_all') {
    const cleaned: Record<string, any> = {};
    Object.keys(obj).forEach((k) => {
      if (!MOCK_MONTHLY_SUPPLIERS.has(k)) {
        cleaned[k] = obj[k];
      }
    });
    return cleaned as T;
  }
  return data;
}

function loadPlanningPeriodData<T>(
  allKey: string,
  suffixKey: string,
  suffix: string,
  fallback: () => T
): T {
  try {
    const savedAll = safeStorage.getItem(allKey);
    if (savedAll) {
      const parsedAll = JSON.parse(savedAll);
      if (parsedAll && typeof parsedAll === 'object' && parsedAll[suffix] !== undefined) {
        return cleanMonthlySampleData(allKey, parsedAll[suffix]);
      }
    }
    const saved = safeStorage.getItem(suffixKey);
    if (saved) return cleanMonthlySampleData(allKey, JSON.parse(saved));
  } catch {
    // ignore storage parse error
  }
  return fallback();
}

function loadJsonFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = safeStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return fallback;
}

function parseDateYearMonth(
  dateStr: string | undefined,
  defaultMonth: number,
  defaultYear: number
): { month: number; year: number } {
  if (!dateStr || typeof dateStr !== 'string') return { month: defaultMonth, year: defaultYear };
  const clean = dateStr.trim();
  const matchesYMD = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  const matchesDMY = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (matchesYMD) {
    return { month: Number(matchesYMD[2]), year: Number(matchesYMD[1]) };
  }
  if (matchesDMY) {
    return { month: Number(matchesDMY[2]), year: Number(matchesDMY[3]) };
  }
  const parts = clean.split(/[-/. ]+/);
  if (parts.length >= 3) {
    if (parts[0].length === 4) {
      return { month: Number(parts[1]) || defaultMonth, year: Number(parts[0]) || defaultYear };
    }
    return { month: Number(parts[1]) || defaultMonth, year: Number(parts[2]) || defaultYear };
  }
  return { month: defaultMonth, year: defaultYear };
}

function getSupplierSpecialists(supplierName: string): { sqc: string; iqc: string } {
  if (!supplierName) return { sqc: 'Nguyễn Văn Diệm', iqc: 'Đoàn Anh Hùng' };
  const nameL = supplierName.toLowerCase();
  if (nameL.includes('tianping') || nameL.includes('thiên bình')) return { sqc: 'Thao', iqc: 'Thao, Việt, Phấn' };
  if (nameL.includes('zhuahai') || nameL.includes('giang nam')) return { sqc: 'Thao', iqc: 'Thao, Việt, Phấn' };
  if (nameL.includes('heli') || nameL.includes('bằng tường')) return { sqc: 'Thao', iqc: 'Thao, Việt, Phấn' };
  if (nameL.includes('lương huy')) return { sqc: 'Thao', iqc: 'Phấn, Kiêm, Nhâm' };
  if (nameL.includes('lichuang')) return { sqc: 'Thao', iqc: 'Kiêm, Nhâm' };
  if (nameL.includes('united motor') || nameL.includes('umv')) return { sqc: 'Thao', iqc: 'Thao, Việt, Phấn, Sự' };
  if (nameL.includes('lucky bike') || nameL.includes('luckybike')) return { sqc: 'Xuyên', iqc: 'Long' };
  if (nameL.includes('hảo vương') || nameL.includes('hao vuong')) return { sqc: 'Thao', iqc: 'Việt, Phấn, Sự' };
  if (nameL.includes('nci')) return { sqc: 'Xuyên', iqc: 'Mến' };
  if (nameL.includes('nhu bình') || nameL.includes('nhu binh')) return { sqc: 'Xuyên', iqc: 'Mến' };
  if (nameL.includes('thanh hà') || nameL.includes('thanh ha')) return { sqc: 'Xuyên', iqc: 'Mến' };
  if (nameL.includes('tinh nhuệ') || nameL.includes('hưng yên') || nameL.includes('tinh nhue') || nameL.includes('hung yen')) {
    return { sqc: 'Thao', iqc: 'Việt, Phấn, Sự, Tân' };
  }
  if (nameL.includes('hồng nhung') || nameL.includes('hong nhung')) return { sqc: 'Thao', iqc: 'Việt, Mến' };
  if (nameL.includes('hoa thái') || nameL.includes('hoa thai') || nameL.includes('tem')) return { sqc: 'Xuyên', iqc: 'Mến' };
  if (nameL.includes('liên hà') || nameL.includes('lien ha')) return { sqc: 'Thao', iqc: 'Lỷ' };
  if (nameL.includes('kenda')) return { sqc: 'Thao', iqc: 'Sự' };
  if (nameL.includes('toàn lực') || nameL.includes('toan luc')) return { sqc: 'Thao', iqc: 'Phấn, Lỷ' };
  if (nameL.includes('đúc cnc') || nameL.includes('duc cnc')) return { sqc: 'Thao', iqc: 'Phấn, Lỷ' };
  if (nameL.includes('thiên hoá') || nameL.includes('thiên hóa') || nameL.includes('thien hoa')) return { sqc: 'Thao', iqc: 'Lâm' };
  if (nameL.includes('việt nhật') || nameL.includes('viet nhat')) return { sqc: 'Nguyễn Văn Diệm', iqc: 'Đoàn Anh Hùng' };
  if (nameL.includes('shin-etsu')) return { sqc: 'Nguyễn Xuân Thao', iqc: 'Nguyễn Văn Diệm' };
  if (nameL.includes('moto-dk')) return { sqc: 'Nguyễn Văn Diệm', iqc: 'Nguyễn Văn Diệm' };
  if (nameL.includes('á châu') || nameL.includes('a chau')) return { sqc: 'Đoàn Anh Hùng', iqc: 'Đoàn Anh Hùng' };
  return { sqc: 'Đoàn Anh Hùng', iqc: 'Kiểm định viên' };
}

function getDynamicControlItems(model: string, matchingDefects: OQCRecord[]) {
  const items: Array<{ id: string; type: 'incoming' | 'process'; name: string; frequencyDesc: string; explanation: string }> = [];
  if (matchingDefects.length > 0) {
    const sortedDefects = [...matchingDefects].sort((a, b) => {
      const countA = typeof a.failedCount === 'number' ? a.failedCount : 0;
      const countB = typeof b.failedCount === 'number' ? b.failedCount : 0;
      return countB - countA;
    });
    sortedDefects.slice(0, 3).forEach((rec, index) => {
      const defectLower = (rec.defectDetail || '').toLowerCase();
      const isIncoming =
        defectLower.includes('linh kiện') ||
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
        explanation: `Biện pháp phòng ngừa triệt để lỗi xuất xưởng: "${rec.defectDetail}". Nguyên nhân gốc: ${rec.rootCause || 'Được báo cáo thực tế từ xưởng kiểm định'}. ${rec.treatment ? `Phương án xử lý: ${rec.treatment}` : 'Yêu cầu kiểm tra kỹ càng trước khi xuất xưởng và tuân chuẩn lắp ráp.'}`
      });
    });
  } else {
    items.push({
      id: `PQC-STD-IN-${model.replace(/\s+/g, '')}`,
      type: 'incoming',
      name: `Kiểm soát linh kiện kim loại & cụm mạch kho của dòng xe ${model}`,
      frequencyDesc: '2 lượt / ca',
      explanation: 'Hạng mục chuẩn phòng ngừa (Hệ thống không ghi nhận lỗi OQC cũ). Kiểm tra ngoại quan bavia kim loại mộc trước khi phân bổ vào chuyền.'
    });
    items.push({
      id: `PQC-STD-PR-${model.replace(/\s+/g, '')}`,
      type: 'process',
      name: `Rà soát lực vặn mô-men siết ren sườn của dòng xe ${model}`,
      frequencyDesc: '3 lượt / ca',
      explanation: 'Hạng mục chuẩn phòng ngừa (Hệ thống không ghi nhận lỗi OQC cũ). Rà siết lực mô-men theo SOP.'
    });
  }
  return items;
}

function formatShortAssignees(assigneeStr?: string): string {
  if (!assigneeStr) return '';
  return assigneeStr
    .split(/[,;/|+&]+/)
    .map((s) => {
      const t = s.trim();
      const lower = t.toLowerCase();
      if (!t || lower.startsWith('phòng ') || lower.startsWith('ban ') || lower.startsWith('tổ ')) return t;
      const parts = t.split(/\s+/);
      return parts.length >= 2 ? parts[parts.length - 1] : t;
    })
    .filter(Boolean)
    .join(', ');
}

export function appendPlanningSheetsToWorkbook(
  wb: XLSXStyle.WorkBook,
  opts: PlanningSheetsExportOptions
): void {
  const planningMode = opts.mode;
  const selectedYear = opts.year;
  const selectedMonth = opts.month;
  const selectedWeek = opts.week || 'W1';

  const weekSuffix = `${selectedYear}_M${selectedMonth}_${selectedWeek}`;
  const monthSuffix = `${selectedYear}_M${selectedMonth}`;

  // 1. Load timelines, assemblies, supplies for target period
  const canonicalWeeklyTimeline = getMonthWeekDayColumns(selectedYear, selectedMonth, selectedWeek).map(
    (col) => col.columnKey
  );
  const canonicalMonthlyTimeline = getMonthWeeks(selectedYear, selectedMonth).map((w) => `Tuần ${w.weekNum}`);

  const loadedWeeklyTimeline = loadPlanningPeriodData<string[]>(
    'dk_weekly_timelines_all',
    `dk_weekly_timeline_${weekSuffix}`,
    weekSuffix,
    () => canonicalWeeklyTimeline
  );
  const weeklyTimeline =
    !Array.isArray(loadedWeeklyTimeline) ||
    loadedWeeklyTimeline.length === 0 ||
    (loadedWeeklyTimeline.length === LEGACY_WEEKLY_TIMELINE.length &&
      loadedWeeklyTimeline.every((v, idx) => v === LEGACY_WEEKLY_TIMELINE[idx]))
      ? canonicalWeeklyTimeline
      : loadedWeeklyTimeline;

  const loadedMonthlyTimeline = loadPlanningPeriodData<string[]>(
    'dk_monthly_timelines_all',
    `dk_monthly_timeline_${monthSuffix}`,
    monthSuffix,
    () => canonicalMonthlyTimeline
  );
  const monthlyTimeline =
    !Array.isArray(loadedMonthlyTimeline) ||
    loadedMonthlyTimeline.length === 0 ||
    (loadedMonthlyTimeline.length === LEGACY_MONTHLY_TIMELINE.length &&
      loadedMonthlyTimeline.every((v, idx) => v === LEGACY_MONTHLY_TIMELINE[idx]))
      ? canonicalMonthlyTimeline
      : loadedMonthlyTimeline;

  const timelineKeys = planningMode === 'weekly' ? weeklyTimeline : monthlyTimeline;

  const weeklyAssembly = loadPlanningPeriodData<{ [model: string]: { [day: string]: number } }>(
    'dk_weekly_assemblies_all',
    `dk_weekly_assembly_${weekSuffix}`,
    weekSuffix,
    () => ({})
  );
  const monthlyAssembly = loadPlanningPeriodData<{ [model: string]: { [week: string]: number } }>(
    'dk_monthly_assemblies_all',
    `dk_monthly_assembly_${monthSuffix}`,
    monthSuffix,
    () => ({})
  );
  const weeklySupply = loadPlanningPeriodData<{ [supplier: string]: { [day: string]: string } }>(
    'dk_weekly_supplies_all',
    `dk_weekly_supply_${weekSuffix}`,
    weekSuffix,
    () => ({})
  );
  const monthlySupply = loadPlanningPeriodData<{ [supplier: string]: { [week: string]: string } }>(
    'dk_monthly_supplies_all',
    `dk_monthly_supply_${monthSuffix}`,
    monthSuffix,
    () => ({})
  );

  const customPqcItems = loadJsonFromStorage<Record<string, any[]>>('dk_custom_pqc_items', {});
  const customFpyTargets = loadJsonFromStorage<Record<string, number>>('dk_custom_fpy_targets', {});
  const customSqcItems = loadJsonFromStorage<Record<string, { taskDescription?: string; targetSpecs?: string }>>('dk_custom_sqc_items', {});
  const customIqcNotes = loadJsonFromStorage<Record<string, string>>('dk_custom_iqc_notes', {});

  const oqcRecords: OQCRecord[] =
    Array.isArray(opts.oqcRecords) && opts.oqcRecords.length > 0
      ? opts.oqcRecords
      : loadJsonFromStorage<OQCRecord[]>('dk_oqc_records', []);
  const allTasks: QualityTask[] =
    Array.isArray(opts.planningTasks) && opts.planningTasks.length > 0
      ? opts.planningTasks
      : loadJsonFromStorage<QualityTask[]>('dk_qms_quality_planning_tasks', []);
  const allCapas: any[] =
    Array.isArray(opts.capas) ? opts.capas : loadJsonFromStorage<any[]>('dk_capas', []);
  const allDailyLogs: any[] =
    Array.isArray(opts.dailyLogs) ? opts.dailyLogs : loadJsonFromStorage<any[]>('dk_daily_logs', []);
  const allEcos: any[] =
    Array.isArray(opts.ecos) ? opts.ecos : loadJsonFromStorage<any[]>('dk_ecos', []);

  // 2. Derived totals & auto QMS plans
  const assemblyDataset = (planningMode === 'weekly' ? weeklyAssembly : monthlyAssembly) || {};
  const supplyDataset = (planningMode === 'weekly' ? weeklySupply : monthlySupply) || {};

  const modelProductionTotals: Record<string, number> = {};
  Object.keys(assemblyDataset).forEach((model) => {
    let sum = 0;
    timelineKeys.forEach((t) => {
      sum += Number(assemblyDataset[model]?.[t]) || 0;
    });
    modelProductionTotals[model] = sum;
  });
  const grandTotalProduction = Object.values(modelProductionTotals).reduce((a, b) => a + b, 0);

  let totalIncomingDeliveries = 0;
  Object.keys(supplyDataset).forEach((sup) => {
    timelineKeys.forEach((t) => {
      const val = supplyDataset[sup]?.[t];
      if (val && val !== '-' && String(val) !== '0' && String(val).trim() !== '') {
        totalIncomingDeliveries++;
      }
    });
  });

  const fpyTarget = 98.5;
  const generatedPqcPlan = Object.keys(modelProductionTotals).map((model) => {
    const prodQty = modelProductionTotals[model] || 0;
    const modelDefects = oqcRecords.filter((rec) => {
      if (!rec.model || !model) return false;
      const rModel = rec.model.trim().toLowerCase();
      const mModel = model.trim().toLowerCase();
      return rec.status === 'Lỗi' && (rModel === mModel || rModel.includes(mModel) || mModel.includes(rModel));
    });
    const sortedDefects = [...modelDefects].sort((a, b) => {
      const countA = typeof a.failedCount === 'number' ? a.failedCount : 0;
      const countB = typeof b.failedCount === 'number' ? b.failedCount : 0;
      return countB - countA;
    });
    const top3Defects = sortedDefects.slice(0, 3);
    const defectAlert =
      modelDefects.length > 0
        ? `Phát hiện ${modelDefects.length} lỗi thực tế ở khâu OQC (Top 3 lỗi nhiều nhất): ` +
          top3Defects.map((d) => `${d.defectDetail} (${d.failedCount} lượt)`).filter(Boolean).join('; ')
        : null;
    const finalItems =
      customPqcItems[model] !== undefined
        ? customPqcItems[model]
        : getDynamicControlItems(model, modelDefects);

    return {
      model,
      prodQty,
      assignee: 'Hoàng Văn Phấn',
      defectAlert,
      controlItems: finalItems
    };
  });

  const generatedOqcPlan = Object.keys(modelProductionTotals).map((model) => {
    const prodQty = modelProductionTotals[model] || 0;
    let inspector = 'Liễu Tùng Lâm';
    if (model && (model.includes('Roma') || model.includes('EZ3'))) inspector = 'Lành Xuân Hải';
    else if (model && (model.includes('Volt') || model.includes('V2') || model.includes('V1'))) inspector = 'Hà Khắc Việt';
    const specificFpy = customFpyTargets[model] !== undefined ? customFpyTargets[model] : fpyTarget;
    return {
      model,
      prodQty,
      oqcTestQty: prodQty,
      fpyTarget: `${specificFpy}%`,
      assignee: inspector,
      auditCriteria:
        model && (model.includes('Gogo') || model.includes('Volt') || model.includes('V2') || model.includes('V1'))
          ? 'Kiểm tra tỳ lực BMS & đoản mạch nguồn tích hợp sạc nhanh'
          : 'Thử phuốc giảm chấn cổ & sát hạch phanh thủy lực dốc cao'
    };
  });

  const generatedIqcSupplyPlan: Array<{
    id: string;
    supplier: string;
    material: string;
    qty: number;
    timeline: string;
    assignee: string;
  }> = [];
  let iqcIdx = 1;
  Object.keys(supplyDataset).forEach((supplier) => {
    timelineKeys.forEach((t) => {
      const rawText = supplyDataset[supplier]?.[t];
      const text = typeof rawText === 'string' ? rawText : rawText != null ? String(rawText) : '';
      if (text.trim() !== '' && text.trim() !== '-') {
        const parts = text.split('/');
        const matName = parts[0] ? parts[0].trim() : 'Linh kiện gốc';
        const qtyVal = parts[1] ? parseInt(parts[1].replace(/[^0-9]/g, ''), 10) || 100 : 100;
        const specs = getSupplierSpecialists(supplier);
        generatedIqcSupplyPlan.push({
          id: `IQC-GEN-${String(iqcIdx).padStart(3, '0')}`,
          supplier: supplier || 'Nhà cung cấp gốc',
          material: matName,
          qty: qtyVal,
          timeline: t,
          assignee: specs.iqc
        });
        iqcIdx++;
      }
    });
  });

  const uniqueSuppliersWithDeliveries = Array.from(new Set(generatedIqcSupplyPlan.map((x) => x.supplier)));
  const generatedSqcPlan = uniqueSuppliersWithDeliveries.map((sup, idx) => {
    const specs = getSupplierSpecialists(sup);
    return {
      id: `SQC-GEN-${String(idx + 1).padStart(3, '0')}`,
      supplier: sup,
      taskDescription:
        customSqcItems[sup]?.taskDescription ||
        'Chưa thiết lập nội dung giám sát SQC. Vui lòng bấm sửa để ghi nhận.',
      targetSpecs:
        customSqcItems[sup]?.targetSpecs ||
        'Chưa thiết lập tiêu chuẩn kiểm soát dứt điểm.',
      assignee: specs.sqc
    };
  });

  // 3. Gather tasks for target period (matching QualityPlanning.tsx currentMonthTasks + linkedTasks)
  const prevMonth = selectedMonth === 1 ? 12 : selectedMonth - 1;
  const prevYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear;

  const linkedTasks: QualityTask[] = [];
  // 3a. Linked CAPAs
  allCapas.forEach((c: any, index: number) => {
    const capId = c.CAPAID || c.id || `CAPA-LK-${index}`;
    const due = c.DueDate || c.targetDate;
    const { month: mValue, year: yValue } = parseDateYearMonth(due, selectedMonth, selectedYear);
    const capaWeek = getWeekFromDateString(due);
    let isMatch = mValue === selectedMonth && yValue === selectedYear;
    if (planningMode === 'weekly') isMatch = isMatch && capaWeek === selectedWeek;
    if (isMatch) {
      const statusStr = String(c.Status || c.status || '').toLowerCase();
      const isCompleted = statusStr.includes('closed') || statusStr.includes('đóng') || statusStr.includes('xong');
      const isProgress = statusStr.includes('tiến_hành') || statusStr.includes('mở') || statusStr.includes('process') || statusStr.includes('đang');
      linkedTasks.push({
        id: `LINK-CAPA-${capId}`,
        section: 'capa',
        title: `${c.Issue || c.title || 'Biên bản cải tiến'} (${capId})`,
        assignee: c.Owner || c.assignee || 'Hoàng Văn Phấn',
        deadline: due || `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-28`,
        status: isCompleted ? 'Completed' : isProgress ? 'In_Progress' : 'Pending',
        priority: c.isRepeated ? 'High' : 'Medium',
        modelOrSupplier: c.modelName || c.supplierName || '',
        month: mValue,
        year: yValue,
        week: capaWeek
      });
    }
  });

  // 3b. Linked uncompleted Daily Logs from previous period
  allDailyLogs.forEach((item: any, index: number) => {
    if (item.statusPercent === '100%') return;
    const logDate = item.deadline || item.date;
    const { month: logMonth, year: logYear } = parseDateYearMonth(logDate, selectedMonth, selectedYear);
    const logWeek = logDate ? getWeekFromDateString(logDate) : String(item.week || 'W1').replace(/^T/i, 'W');

    let isMatch = false;
    if (planningMode === 'monthly') {
      isMatch = logMonth === prevMonth && logYear === prevYear;
    } else {
      const selWNum = parseInt((selectedWeek || 'W1').replace(/\D/g, ''), 10) || 1;
      let prevW = 'W1';
      let prevWM = selectedMonth;
      let prevWY = selectedYear;
      if (selWNum > 1) {
        prevW = `W${selWNum - 1}`;
      } else {
        prevWM = selectedMonth === 1 ? 12 : selectedMonth - 1;
        prevWY = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
        const prevMW = getMonthWeeks(prevWY, prevWM);
        prevW = `W${prevMW.length}`;
      }
      isMatch = logMonth === prevWM && logYear === prevWY && logWeek === prevW;
    }

    if (isMatch) {
      linkedTasks.push({
        id: `LINK-DAILYLOG-${index}-${String(item.date || '').replace(/\//g, '-')}`,
        section: 'backlog',
        title: item.content || '',
        assignee: item.assignee || 'Đoàn Anh Hùng',
        deadline: logDate || `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-28`,
        status: item.statusPercent === '100%' ? 'Completed' : item.statusPercent === '0%' ? 'Pending' : 'In_Progress',
        priority: item.statusPercent === '0%' ? 'High' : 'Medium',
        modelOrSupplier: item.category || 'Hành động QLCL',
        month: logMonth,
        year: logYear,
        week: logWeek
      });
    }
  });

  // 3c. Linked ECOs
  allEcos.forEach((eco: any) => {
    const applyD = eco.applyDate || eco.ImplementationDate;
    const { month: ecoMonth, year: ecoYear } = parseDateYearMonth(applyD, selectedMonth, selectedYear);
    const ecoWeek = getWeekFromDateString(applyD);
    let isMatch = ecoMonth === selectedMonth && ecoYear === selectedYear;
    if (planningMode === 'weekly') isMatch = isMatch && ecoWeek === selectedWeek;
    if (isMatch) {
      const mappedStatus =
        eco.status === 'Đã áp dụng'
          ? 'Completed'
          : eco.status === 'Đang thử nghiệm'
            ? 'In_Progress'
            : 'Pending';
      linkedTasks.push({
        id: `LINK-ECO-${eco.id}`,
        section: 'eco',
        title: `[Thay đổi ECO - ${eco.category || 'KT'}] ${eco.ecrId || eco.id}: ${eco.content} (Model: ${eco.model || 'Chung'}) - Trạng thái: ${eco.status || 'Chờ áp dụng'}`,
        assignee: eco.proposer || 'Nguyễn Xuân Thao',
        deadline: applyD || `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-28`,
        status: mappedStatus,
        priority: eco.category === 'Thiết kế' || eco.category === 'Vật liệu' ? 'High' : 'Medium',
        modelOrSupplier: eco.model || '',
        month: ecoMonth,
        year: ecoYear,
        week: ecoWeek
      });
    }
  });

  const filteredTasks = allTasks.filter((t) => {
    let taskMonth = t.month;
    let taskYear = t.year;
    let taskWeek = t.week;
    if (t.deadline && typeof t.deadline === 'string') {
      if (!taskMonth || !taskYear) {
        const parsed = parseDateYearMonth(t.deadline, selectedMonth, selectedYear);
        taskYear = taskYear || parsed.year;
        taskMonth = taskMonth || parsed.month;
      }
      if (!taskWeek) taskWeek = getWeekFromDateString(t.deadline);
    }
    if (taskMonth !== selectedMonth || taskYear !== selectedYear) return false;
    if (planningMode === 'weekly') {
      const normTaskWeek = taskWeek ? `W${String(taskWeek).replace(/\D/g, '') || '1'}` : '';
      if (normTaskWeek !== selectedWeek) return false;
    }
    return true;
  });

  const existingIds = new Set(filteredTasks.map((t) => t.id));
  const currentPeriodTasks = [
    ...filteredTasks,
    ...linkedTasks.filter((t) => !existingIds.has(t.id))
  ].map((t) => ({ ...t, status: normalizePlanningTaskStatus(t.status) }));

  const todayYmd = getLocalYmd(new Date());
  const isTaskOverdue = (t: QualityTask): boolean => {
    if (normalizePlanningTaskStatus(t.status) === 'Completed' || !t.deadline) return false;
    const raw = String(t.deadline).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw < todayYmd;
    const m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
      const ymd = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      return ymd < todayYmd;
    }
    return false;
  };

  const periodTaskStats = {
    total: currentPeriodTasks.length,
    completed: currentPeriodTasks.filter((t) => t.status === 'Completed').length,
    inProgress: currentPeriodTasks.filter((t) => t.status === 'In_Progress').length,
    pending: currentPeriodTasks.filter((t) => t.status === 'Pending').length,
    overdue: currentPeriodTasks.filter((t) => isTaskOverdue(t)).length,
    pct:
      currentPeriodTasks.length > 0
        ? Math.round(
            (currentPeriodTasks.filter((t) => t.status === 'Completed').length /
              currentPeriodTasks.length) *
              100
          )
        : 0
  };

  const backlogTasks = currentPeriodTasks.filter((t) => t.section === 'backlog' && !t.title.includes('[Tự động OQC]'));
  const openCapaTasks = currentPeriodTasks.filter(
    (t) => t.section === 'capa' && t.status !== 'Completed' && !t.title.includes('[Tự động PQC]')
  );
  const ptspTasksForExport = currentPeriodTasks.filter((t) => t.section === 'ptsp');
  const coordinationTasksForExport = currentPeriodTasks.filter((t) => t.section === 'coordination');
  const ecoTasksForExport = currentPeriodTasks.filter((t) => t.section === 'eco');

  // 4. Shared Excel styling helpers (matching QualityPlanning.tsx & dkqms-print-excel-standard)
  const COLOR_ACCENT = '1E3A8A';
  const COLOR_BG_LIGHT = 'F8FAFC';
  const COLOR_BORDER = 'CBD5E1';
  const cellBordersNormal = {
    top: { style: 'thin', color: { rgb: COLOR_BORDER } },
    bottom: { style: 'thin', color: { rgb: COLOR_BORDER } },
    left: { style: 'thin', color: { rgb: COLOR_BORDER } },
    right: { style: 'thin', color: { rgb: COLOR_BORDER } }
  };

  const styleSheet = (ws: any, rowTracker: any[], columnsCount: number, rightHeaderStartCol = 4) => {
    const ref = ws['!ref'] || 'A1:A1';
    const decodedRange = XLSXStyle.utils.decode_range(ref);
    let dataStripeIdx = 0;

    for (let r = decodedRange.s.r; r <= decodedRange.e.r; r++) {
      const rowInfo = rowTracker[r];
      const type = rowInfo?.type || 'normal';
      const isDataRow = type.startsWith('table-data-');
      const isZebra = isDataRow && dataStripeIdx % 2 === 1;
      if (isDataRow) dataStripeIdx++;
      else if (type === 'table-header' || type === 'section-heading') dataStripeIdx = 0;

      for (let c = decodedRange.s.c; c < columnsCount; c++) {
        const cellRef = XLSXStyle.utils.encode_cell({ r, c });
        let cell = ws[cellRef];
        if (!cell) {
          cell = { t: 's', v: '' };
          ws[cellRef] = cell;
        }
        cell.s = {
          font: { name: 'Arial', sz: 9.5, color: { rgb: '334155' } },
          alignment: { horizontal: 'left', vertical: 'center' }
        };

        if (type === 'header-company') {
          cell.s = {
            fill: { fgColor: { rgb: COLOR_ACCENT } },
            font: { name: 'Arial', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
            alignment: { horizontal: c >= rightHeaderStartCol ? 'right' : 'left', vertical: 'center', wrapText: true }
          };
        } else if (type === 'header-slogan') {
          cell.s = {
            fill: { fgColor: { rgb: 'EFF6FF' } },
            font: { name: 'Arial', sz: 9.5, italic: true, bold: true, color: { rgb: COLOR_ACCENT } },
            border: { bottom: { style: 'thin', color: { rgb: '93C5FD' } } },
            alignment: { horizontal: c >= rightHeaderStartCol ? 'right' : 'left', vertical: 'center', wrapText: true }
          };
        } else if (type === 'header-meta') {
          cell.s = {
            font: { name: 'Arial', sz: 8.5, italic: true, color: { rgb: '64748B' } },
            border: { bottom: { style: 'thin', color: { rgb: COLOR_BORDER } } },
            alignment: { horizontal: c >= rightHeaderStartCol ? 'right' : 'left', vertical: 'center', wrapText: true }
          };
        } else if (type === 'main-title') {
          cell.s = {
            font: { name: 'Arial', sz: 14, bold: true, color: { rgb: COLOR_ACCENT } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
          };
        } else if (type === 'main-subtitle') {
          cell.s = {
            font: { name: 'Arial', sz: 9.5, bold: true, italic: true, color: { rgb: '334155' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
          };
        } else if (type === 'section-heading') {
          cell.s = {
            fill: { fgColor: { rgb: 'E0E7FF' } },
            font: { name: 'Arial', sz: 10.5, bold: true, color: { rgb: COLOR_ACCENT } },
            alignment: { horizontal: 'left', vertical: 'center', indent: 1, wrapText: true },
            border: {
              top: { style: 'thin', color: { rgb: '93C5FD' } },
              bottom: { style: 'thin', color: { rgb: '93C5FD' } },
              left: { style: c === 0 ? 'medium' : 'thin', color: { rgb: c === 0 ? '1D4ED8' : '93C5FD' } },
              right: { style: 'thin', color: { rgb: '93C5FD' } }
            }
          };
        } else if (type === 'table-header') {
          cell.s = {
            fill: { fgColor: { rgb: '1E40AF' } },
            font: { name: 'Arial', sz: 9.5, bold: true, color: { rgb: 'FFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border: cellBordersNormal
          };
        } else if (type === 'total-row') {
          cell.s = {
            fill: { fgColor: { rgb: 'E2E8F0' } },
            font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '0F172A' } },
            alignment: { horizontal: c === 0 || c === columnsCount - 1 ? 'center' : 'right', vertical: 'center', wrapText: true },
            border: {
              top: { style: 'medium', color: { rgb: '64748B' } },
              bottom: { style: 'medium', color: { rgb: '64748B' } },
              left: { style: 'thin', color: { rgb: COLOR_BORDER } },
              right: { style: 'thin', color: { rgb: COLOR_BORDER } }
            }
          };
        } else if (type === 'table-header-group') {
          cell.s = {
            fill: { fgColor: { rgb: 'EFF6FF' } },
            font: { name: 'Arial', sz: 9.5, bold: true, color: { rgb: '1E3A8A' } },
            alignment: { horizontal: 'left', vertical: 'center', indent: 1, wrapText: true },
            border: cellBordersNormal
          };
        } else if (type === 'table-data-model-plan') {
          cell.s = {
            fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
            font: { name: 'Arial', sz: 9.5, bold: c === 1, color: { rgb: '0F172A' } },
            alignment: { horizontal: c === 0 || c >= 2 ? 'center' : 'left', vertical: 'center', wrapText: true },
            border: cellBordersNormal
          };
        } else if (type === 'table-data-supplier-plan') {
          cell.s = {
            fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
            font: { name: 'Arial', sz: 9.5, bold: c === 1, color: { rgb: '0F172A' } },
            alignment: {
              horizontal: c === 0 || c === columnsCount - 1 ? 'center' : 'left',
              vertical: 'center',
              wrapText: true
            },
            border: cellBordersNormal
          };
        } else if (type === 'table-data-pqc') {
          const isCenter = c === 1 || c === 5;
          cell.s = {
            fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
            font: { name: 'Arial', sz: 9.5, bold: c === 0, color: { rgb: '0F172A' } },
            alignment: { horizontal: isCenter ? 'center' : 'left', vertical: 'center', wrapText: true },
            border: cellBordersNormal
          };
        } else if (type === 'table-data-oqc') {
          const isCenter = c === 0 || c === 3 || c === 5 || c === 6;
          cell.s = {
            fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
            font: { name: 'Arial', sz: 9.5, bold: c === 1, color: { rgb: '0F172A' } },
            alignment: { horizontal: isCenter ? 'center' : 'left', vertical: 'center', wrapText: true },
            border: cellBordersNormal
          };
        } else if (type === 'table-data-iqc') {
          const isCenter = c === 0 || c === 3 || c === 5 || c === 6;
          cell.s = {
            fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
            font: { name: 'Arial', sz: 9.5, bold: c === 1, color: { rgb: '0F172A' } },
            alignment: { horizontal: isCenter ? 'center' : 'left', vertical: 'center', wrapText: true },
            border: cellBordersNormal
          };
        } else if (type === 'table-data-sqc') {
          const isCenter = c === 0 || c === 2 || c === 5 || c === 6;
          cell.s = {
            fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
            font: { name: 'Arial', sz: 9.5, bold: c === 1, color: { rgb: '0F172A' } },
            alignment: { horizontal: isCenter ? 'center' : 'left', vertical: 'center', wrapText: true },
            border: cellBordersNormal
          };
        } else if (type === 'table-data-plan-target') {
          cell.s = {
            fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
            font: { name: 'Arial', sz: 9.5, color: { rgb: '0F172A' } },
            alignment: {
              horizontal: c === 0 ? 'center' : 'left',
              vertical: 'center',
              wrapText: true
            },
            border: cellBordersNormal
          };
        } else if (type === 'summary-strip') {
          cell.s = {
            fill: { fgColor: { rgb: 'EFF6FF' } },
            font: { name: 'Arial', sz: 9.5, bold: true, color: { rgb: '1E3A8A' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border: {
              top: { style: 'thin', color: { rgb: '93C5FD' } },
              bottom: { style: 'thin', color: { rgb: '93C5FD' } },
              left: { style: 'thin', color: { rgb: '93C5FD' } },
              right: { style: 'thin', color: { rgb: '93C5FD' } }
            }
          };
        } else if (type === 'table-data-task-v2') {
          const isCenterCol = c === 0 || c === 1 || c === 4 || c === 5 || c === 6 || c === 7;
          cell.s = {
            fill: isZebra ? { fgColor: { rgb: COLOR_BG_LIGHT } } : undefined,
            font: { name: 'Arial', sz: 9.5, bold: c === 2, color: { rgb: c === 3 ? '1E40AF' : '0F172A' } },
            alignment: { horizontal: isCenterCol ? 'center' : 'left', vertical: 'center', wrapText: true },
            border: cellBordersNormal
          };
          if (c === 7) {
            const isOv = Boolean(rowInfo?.isOverdue);
            const val = rowInfo?.pctVal || 0;
            if (isOv) {
              cell.s.fill = { fgColor: { rgb: 'FEE2E2' } };
              cell.s.font = { name: 'Arial', sz: 9.2, bold: true, color: { rgb: 'B91C1C' } };
            } else if (val === 100) {
              cell.s.fill = { fgColor: { rgb: 'D1FAE5' } };
              cell.s.font = { name: 'Arial', sz: 9.2, bold: true, color: { rgb: '065F46' } };
            } else if (val >= 50) {
              cell.s.fill = { fgColor: { rgb: 'FFFBEB' } };
              cell.s.font = { name: 'Arial', sz: 9.2, bold: true, color: { rgb: '92400E' } };
            } else {
              cell.s.fill = { fgColor: { rgb: 'F1F5F9' } };
              cell.s.font = { name: 'Arial', sz: 9.2, bold: true, color: { rgb: '475569' } };
            }
          }
        } else if (type === 'signature-label') {
          cell.s = {
            font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '0F172A' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
          };
        } else if (type === 'signature-sub') {
          cell.s = {
            font: { name: 'Arial', sz: 8.5, italic: true, color: { rgb: '64748B' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
          };
        } else if (type === 'signature-name') {
          cell.s = {
            font: { name: 'Arial', sz: 10.5, bold: true, color: { rgb: '0F172A' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
          };
        } else if (type === 'table-data-empty') {
          cell.s = {
            font: { name: 'Arial', sz: 9.5, italic: true, color: { rgb: '64748B' } },
            alignment: { horizontal: c === 0 ? 'center' : 'left', vertical: 'center', wrapText: true },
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
      else if (rType === 'summary-strip') heights.push({ hpt: 26 });
      else if (rType === 'table-header') {
        let headerMaxLines = 1;
        const rowData = aoaData[r] || [];
        rowData.forEach((val, cIdx) => {
          if (val !== undefined && val !== null) {
            const cWidth = Math.max(8, (colWidths[cIdx]?.wch || 16) - 3);
            const lines = Math.max(1, Math.ceil(String(val).length / cWidth));
            if (lines > headerMaxLines) headerMaxLines = lines;
          }
        });
        heights.push({ hpt: Math.min(54, Math.max(28, headerMaxLines * 15 + 8)) });
      }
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
            const cWidth = Math.max(8, (colWidths[cIdx]?.wch || 20) - 3);
            let lineCount = 0;
            str.split('\n').forEach((l) => {
              lineCount += Math.max(1, Math.ceil(l.length / cWidth));
            });
            if (lineCount > maxLines) maxLines = lineCount;
          }
        });
        heights.push({ hpt: Math.min(180, Math.max(24, maxLines * 16 + 7)) });
      }
    }
    ws['!rows'] = heights;
  };

  const today = new Date();
  const dateStrLoc = `Lạng Sơn, ngày ${String(today.getDate()).padStart(2, '0')} tháng ${String(today.getMonth() + 1).padStart(2, '0')} năm ${today.getFullYear()}`;
  const curPeriodLabel =
    planningMode === 'weekly'
      ? `TUẦN ${selectedWeek.replace(/^W/i, '')} - THÁNG ${selectedMonth}/${selectedYear}`
      : `THÁNG ${selectedMonth}/${selectedYear}`;

  // =========================================================================
  // PLANNING SHEET 1: LẮP RÁP & CUNG ỨNG
  // =========================================================================
  const aoaData1: any[][] = [];
  const rowTracker1: any[] = [];
  const merges1: any[] = [];
  const totalCols1 = timelineKeys.length + 3;
  const addMerge1 = (sr: number, sc: number, er: number, ec: number) =>
    merges1.push({ s: { r: sr, c: sc }, e: { r: er, c: ec } });

  // Đặt nội dung góc phải vào ĐÚNG ô bắt đầu vùng merge phải (tránh bị Excel ẩn mất text!)
  const rightStartCol1 = Math.max(2, totalCols1 - 3);
  const leftEndCol1 = rightStartCol1 - 1;
  const makeHeaderRow1 = (leftText: string, rightText: string) => {
    const row = new Array(totalCols1).fill('');
    row[0] = leftText;
    row[rightStartCol1] = rightText;
    return row;
  };

  aoaData1.push(makeHeaderRow1('CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT', 'HỆ THỐNG QUẢN TRỊ CHẤT LƯỢNG QMS'));
  rowTracker1.push({ type: 'header-company' });
  addMerge1(0, 0, 0, leftEndCol1);
  addMerge1(0, rightStartCol1, 0, totalCols1 - 1);

  aoaData1.push(makeHeaderRow1('DKBike — Xe cho cả gia đình | Phòng Quản lý chất lượng (QLCL / DK QMS)', 'Tiêu chuẩn ISO 9001:2015'));
  rowTracker1.push({ type: 'header-slogan' });
  addMerge1(1, 0, 1, leftEndCol1);
  addMerge1(1, rightStartCol1, 1, totalCols1 - 1);

  const codeForm1 = `Mã kế hoạch: BM-DKB-QLCL-PLAN-${planningMode === 'weekly' ? 'W' : 'M'}-${String(selectedMonth).padStart(2, '0')}`;
  aoaData1.push(makeHeaderRow1(codeForm1, dateStrLoc));
  rowTracker1.push({ type: 'header-meta' });
  addMerge1(2, 0, 2, leftEndCol1);
  addMerge1(2, rightStartCol1, 2, totalCols1 - 1);

  aoaData1.push(new Array(totalCols1).fill(''));
  rowTracker1.push({ type: 'spacer' });

  aoaData1.push(['BẢN KẾ HOẠCH LẮP RÁP VÀ CUNG ỨNG VẬT TƯ CHẤT LƯỢNG', ...new Array(totalCols1 - 1).fill('')]);
  rowTracker1.push({ type: 'main-title' });
  addMerge1(4, 0, 4, totalCols1 - 1);

  aoaData1.push([`Chu kỳ triển khai: ${curPeriodLabel} | QMS Auto-Sync`, ...new Array(totalCols1 - 1).fill('')]);
  rowTracker1.push({ type: 'main-subtitle' });
  addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, totalCols1 - 1);

  aoaData1.push([
    `CHU KỲ TRIỂN KHAI: [Tổng xe cần lắp ráp: ${grandTotalProduction} xe]  ||  [Tổng số lượt hàng về: ${totalIncomingDeliveries} lượt]`,
    ...new Array(totalCols1 - 1).fill('')
  ]);
  rowTracker1.push({ type: 'main-subtitle' });
  addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, totalCols1 - 1);

  aoaData1.push(new Array(totalCols1).fill(''));
  rowTracker1.push({ type: 'spacer' });

  aoaData1.push(['I. KẾ HOẠCH LẮP RÁP XE THÀNH PHẨM (PRODUCTION PLAN - UNITS)', ...new Array(totalCols1 - 1).fill('')]);
  rowTracker1.push({ type: 'section-heading' });
  addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, totalCols1 - 1);

  const excelTimelineHeaders = timelineKeys.map((t, idx) => {
    if (planningMode === 'weekly') {
      const dStr = getExactDateForWeekDay(selectedYear, selectedMonth, selectedWeek, idx, t);
      if (dStr && !t.includes(dStr)) return `${t} (${dStr})`;
      return t;
    }
    return t;
  });

  aoaData1.push(['STT', 'Dòng Model sản phẩm', ...excelTimelineHeaders, 'Tổng Sản Lượng']);
  rowTracker1.push({ type: 'table-header' });

  const assemblyModels = Object.keys(assemblyDataset);
  if (assemblyModels.length === 0) {
    aoaData1.push(['-', 'Chưa điền danh sách model và số lượng lắp ráp cho kỳ này.', ...new Array(totalCols1 - 2).fill('')]);
    rowTracker1.push({ type: 'table-data-empty' });
    addMerge1(aoaData1.length - 1, 1, aoaData1.length - 1, totalCols1 - 1);
  } else {
    assemblyModels.forEach((model, idx) => {
      let rowSum = 0;
      const rowTimeValues = timelineKeys.map((t) => {
        const val = Number(assemblyDataset[model]?.[t]) || 0;
        rowSum += val;
        return val;
      });
      aoaData1.push([idx + 1, model, ...rowTimeValues, rowSum]);
      rowTracker1.push({ type: 'table-data-model-plan' });
    });
  }

  aoaData1.push(['', 'TỔNG SẢN LƯỢNG LẮP RÁP TOÀN BAN', ...new Array(timelineKeys.length).fill(''), grandTotalProduction]);
  rowTracker1.push({ type: 'total-row' });
  addMerge1(aoaData1.length - 1, 1, aoaData1.length - 1, timelineKeys.length + 1);

  aoaData1.push(new Array(totalCols1).fill(''));
  rowTracker1.push({ type: 'spacer' });

  aoaData1.push(['II. KẾ HOẠCH NHẬP HÀNG - CUNG ỨNG VẬT TƯ NCC (MATERIAL INCOMING PLAN)', ...new Array(totalCols1 - 1).fill('')]);
  rowTracker1.push({ type: 'section-heading' });
  addMerge1(aoaData1.length - 1, 0, aoaData1.length - 1, totalCols1 - 1);

  aoaData1.push(['STT', 'Nhà cung cấp đối tác', ...excelTimelineHeaders, 'Yêu cầu quy chuẩn']);
  rowTracker1.push({ type: 'table-header' });

  const supplySuppliers = Object.keys(supplyDataset);
  if (supplySuppliers.length === 0) {
    aoaData1.push(['-', 'Chưa lập danh sách nhập linh kiện nhà cung cấp nào cho kỳ này.', ...new Array(totalCols1 - 2).fill('')]);
    rowTracker1.push({ type: 'table-data-empty' });
    addMerge1(aoaData1.length - 1, 1, aoaData1.length - 1, totalCols1 - 1);
  } else {
    supplySuppliers.forEach((sup, idx) => {
      const rowTimeValues = timelineKeys.map((t) => supplyDataset[sup]?.[t] || '-');
      aoaData1.push([idx + 1, sup, ...rowTimeValues, 'Đo kiểm QMS chuẩn']);
      rowTracker1.push({ type: 'table-data-supplier-plan' });
    });
  }

  aoaData1.push(new Array(totalCols1).fill(''));
  rowTracker1.push({ type: 'spacer' });

  const sigSplit1 = Math.max(1, Math.floor(totalCols1 / 3));
  const sigSplit2 = Math.max(sigSplit1 + 1, Math.floor((totalCols1 * 2) / 3));
  const buildSigRow1 = (a: string, b: string, c: string) => {
    const row = new Array(totalCols1).fill('');
    row[0] = a;
    row[sigSplit1] = b;
    row[sigSplit2] = c;
    return row;
  };
  const addSigMerges1 = (rIdx: number) => {
    addMerge1(rIdx, 0, rIdx, sigSplit1 - 1);
    addMerge1(rIdx, sigSplit1, rIdx, sigSplit2 - 1);
    addMerge1(rIdx, sigSplit2, rIdx, totalCols1 - 1);
  };

  aoaData1.push(buildSigRow1('Người lập kế hoạch', 'Trưởng phòng QLCL', 'Ban Giám đốc phê duyệt'));
  rowTracker1.push({ type: 'signature-label' });
  addSigMerges1(aoaData1.length - 1);

  aoaData1.push(buildSigRow1('(Ký và ghi rõ họ tên)', '(Ký và ghi rõ họ tên)', '(Phê duyệt / Chỉ đạo)'));
  rowTracker1.push({ type: 'signature-sub' });
  addSigMerges1(aoaData1.length - 1);

  aoaData1.push(new Array(totalCols1).fill(''));
  rowTracker1.push({ type: 'spacer-sig' });
  addSigMerges1(aoaData1.length - 1);

  aoaData1.push(buildSigRow1('Phòng QLCL (DK QMS)', 'NGUYỄN XUÂN THAO', 'BAN GIÁM ĐỐC DKBIKE'));
  rowTracker1.push({ type: 'signature-name' });
  addSigMerges1(aoaData1.length - 1);

  const colWidths1 = [
    { wch: 7 },
    { wch: 30 },
    ...new Array(timelineKeys.length).fill({ wch: 16 }),
    { wch: 24 }
  ];
  const ws1 = XLSXStyle.utils.aoa_to_sheet(aoaData1);
  styleSheet(ws1, rowTracker1, totalCols1, rightStartCol1);
  ws1['!merges'] = merges1;
  ws1['!cols'] = colWidths1;
  ws1['!views'] = [{ state: 'frozen', ySplit: 4 }];
  setRowHeights(ws1, rowTracker1, aoaData1, colWidths1);

  // =========================================================================
  // PLANNING SHEET 2: KẾ HOẠCH QMS AUTO
  // =========================================================================
  const aoaData2: any[][] = [];
  const rowTracker2: any[] = [];
  const merges2: any[] = [];
  const addMerge2 = (sr: number, sc: number, er: number, ec: number) =>
    merges2.push({ s: { r: sr, c: sc }, e: { r: er, c: ec } });

  aoaData2.push(['CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT', '', '', '', 'HỆ THỐNG QUẢN TRỊ CHẤT LƯỢNG QMS', '', '']);
  rowTracker2.push({ type: 'header-company' });
  addMerge2(0, 0, 0, 3);
  addMerge2(0, 4, 0, 6);

  aoaData2.push(['DKBike — Xe cho cả gia đình | Phòng Quản lý chất lượng (QLCL / DK QMS)', '', '', '', 'Hệ thống liên thông dữ liệu tự động sinh', '', '']);
  rowTracker2.push({ type: 'header-slogan' });
  addMerge2(1, 0, 1, 3);
  addMerge2(1, 4, 1, 6);

  const codeForm2 = `Mã kiểm soát: BM-DKB-AUTO-QMS-${planningMode === 'weekly' ? 'W' : 'M'}-${String(selectedMonth).padStart(2, '0')}`;
  aoaData2.push([codeForm2, '', '', '', dateStrLoc, '', '']);
  rowTracker2.push({ type: 'header-meta' });
  addMerge2(2, 0, 2, 3);
  addMerge2(2, 4, 2, 6);

  aoaData2.push(['', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'spacer' });

  aoaData2.push(['KẾ HOẠCH KIỂM SOÁT CHẤT LƯỢNG TỰ ĐỘNG SINH (AUTO-GENERATED QMS)', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'main-title' });
  addMerge2(4, 0, 4, 6);

  aoaData2.push([`Áp dụng chu kỳ: ${curPeriodLabel} | Đồng bộ kiểm soát PQC / OQC / IQC / SQC`, '', '', '', '', '', '']);
  rowTracker2.push({ type: 'main-subtitle' });
  addMerge2(5, 0, 5, 6);

  aoaData2.push(['', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'spacer' });

  // Part A: PQC
  aoaData2.push(['I. KẾ HOẠCH KIỂM SOÁT PQC TRONG DÂY CHUYỀN (PQC IN-LINE AUDIT PLAN)', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'section-heading' });
  addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 6);

  aoaData2.push(['Model xe', 'Sản lượng', 'Thao tác công đoạn / Cán bộ phụ trách', 'Cảnh báo chất lượng / Tần suất', 'Biện pháp kiểm soát chi tiết', 'Sản lượng xe kiểm', 'Đối sách phòng ngừa']);
  rowTracker2.push({ type: 'table-header' });

  if (generatedPqcPlan.length === 0) {
    aoaData2.push(['-', 'Chưa có dự kiến dòng sản xuất để trích lục kế hoạch PQC tự động.', '', '', '', '', '']);
    rowTracker2.push({ type: 'table-data-empty' });
    addMerge2(aoaData2.length - 1, 1, aoaData2.length - 1, 6);
  } else {
    generatedPqcPlan.forEach((plan) => {
      const firstCtrl = plan.controlItems[0];
      const nextCtrls = plan.controlItems.slice(1);
      aoaData2.push([
        plan.model,
        plan.prodQty,
        `${firstCtrl?.name || 'Chốt chặn kiểm soát'} (${plan.assignee})`,
        firstCtrl?.frequencyDesc || '100% kiểm soát',
        firstCtrl?.explanation || 'Chi tiết mô tả khuyến cáo kỹ thuật, SOP áp dụng hoặc đối sách lỗi',
        plan.prodQty,
        plan.defectAlert || 'Không phát hiện tích lũy lỗi OQC kỳ trước.'
      ]);
      rowTracker2.push({ type: 'table-data-pqc' });
      nextCtrls.forEach((ctrl) => {
        aoaData2.push(['', '', ctrl.name, ctrl.frequencyDesc, ctrl.explanation || '', '', '']);
        rowTracker2.push({ type: 'table-data-pqc' });
      });
    });
  }

  aoaData2.push(['', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'spacer' });

  // Part B: OQC
  aoaData2.push(['II. KIỂM THỬ VẬN HÀNH & SÁT HẠCH XE THÀNH PHẨM XUẤT XƯỞNG (OQC OPERATIONAL TEST PLAN)', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'section-heading' });
  addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 6);

  aoaData2.push(['STT', 'Dòng Model xe', 'Sát hạch viên OQC', 'Sản lượng dự kiến', 'Tiêu chuẩn kiểm nghiệm', 'FPY mục tiêu (%)', 'Số lượng xe kiểm (OQC)']);
  rowTracker2.push({ type: 'table-header' });

  if (generatedOqcPlan.length === 0) {
    aoaData2.push(['-', 'Chưa có dòng model xe sản xuất để sinh kế hoạch OQC thành phẩm.', '', '', '', '', '']);
    rowTracker2.push({ type: 'table-data-empty' });
    addMerge2(aoaData2.length - 1, 1, aoaData2.length - 1, 6);
  } else {
    generatedOqcPlan.forEach((plan, idx) => {
      aoaData2.push([idx + 1, plan.model, plan.assignee, plan.prodQty, plan.auditCriteria, plan.fpyTarget, plan.oqcTestQty]);
      rowTracker2.push({ type: 'table-data-oqc' });
    });
  }

  aoaData2.push(['', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'spacer' });

  // Part C: IQC
  aoaData2.push(['III. KẾ HOẠCH KIỂM NGHIỆM VẬT TƯ ĐẦU VÀO (IQC INCOMING MATERIALS PLAN)', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'section-heading' });
  addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 6);

  aoaData2.push(['Mã QC sinh', 'Nhà cung cấp đối tác', 'Tên linh kiện bàn giao', 'Khối lượng bàn giao bộ', 'Ghi chú đo kiểm mẫu', 'Kỹ sư IQC phụ trách', 'Mốc giao nhận']);
  rowTracker2.push({ type: 'table-header' });

  if (generatedIqcSupplyPlan.length === 0) {
    aoaData2.push(['-', 'Thông tin vật tư nhà cung cấp trống. Vui lòng lập Kế hoạch cung ứng trước.', '', '', '', '', '']);
    rowTracker2.push({ type: 'table-data-empty' });
    addMerge2(aoaData2.length - 1, 1, aoaData2.length - 1, 6);
  } else {
    generatedIqcSupplyPlan.forEach((iqc) => {
      const compositeKey = `${iqc.supplier}||${iqc.material}`;
      const noteVal = customIqcNotes[compositeKey] || 'Đo kiểm QMS dung sai mẫu / Bavia rỉ sét';
      aoaData2.push([iqc.id, iqc.supplier, iqc.material, iqc.qty, noteVal, iqc.assignee, iqc.timeline]);
      rowTracker2.push({ type: 'table-data-iqc' });
    });
  }

  aoaData2.push(['', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'spacer' });

  // Part D: SQC
  aoaData2.push(['IV. KẾ HOẠCH TUẦN TRA NHÀ CUNG CẤP (SQC SUPPLIER SITE INSPECTION PLAN)', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'section-heading' });
  addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 6);

  aoaData2.push(['Mã SQC sinh', 'Nhà cung cấp vệ tinh', 'Kỹ sư SQC phụ trách', 'Mục tiêu tuần tra tại nhà máy NCC', 'Tiêu chuẩn nghiệm thu tại nguồn', 'Cơ cấu đo kiểm dung sai', 'Tần suất tuần tra']);
  rowTracker2.push({ type: 'table-header' });

  if (generatedSqcPlan.length === 0) {
    aoaData2.push(['-', 'Không có đầu việc SQC đối tác nhà cung cấp nào phát sinh trong chu kỳ này.', '', '', '', '', '']);
    rowTracker2.push({ type: 'table-data-empty' });
    addMerge2(aoaData2.length - 1, 1, aoaData2.length - 1, 6);
  } else {
    generatedSqcPlan.forEach((sqc) => {
      aoaData2.push([
        sqc.id,
        sqc.supplier,
        sqc.assignee,
        sqc.taskDescription.includes('Chưa thiết lập')
          ? `Tuần tra kiểm soát chất lượng tại nguồn của ${sqc.supplier}`
          : sqc.taskDescription,
        sqc.targetSpecs.includes('Chưa thiết lập')
          ? 'Sát hạch dung sai và ngoại quan linh kiện tại nguồn'
          : sqc.targetSpecs,
        'Dung sai đúc khuôn ±0.05mm',
        'Tuần tra hiện trường định kỳ hằng tuần'
      ]);
      rowTracker2.push({ type: 'table-data-sqc' });
    });
  }

  aoaData2.push(['', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'spacer' });

  aoaData2.push(['Người lập kế hoạch', '', 'Trưởng phòng QLCL', '', 'Ban Giám đốc phê duyệt', '', '']);
  rowTracker2.push({ type: 'signature-label' });
  addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 1);
  addMerge2(aoaData2.length - 1, 2, aoaData2.length - 1, 3);
  addMerge2(aoaData2.length - 1, 4, aoaData2.length - 1, 6);

  aoaData2.push(['(Ký và ghi rõ họ tên)', '', '(Ký và ghi rõ họ tên)', '', '(Phê duyệt / Chỉ đạo)', '', '']);
  rowTracker2.push({ type: 'signature-sub' });
  addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 1);
  addMerge2(aoaData2.length - 1, 2, aoaData2.length - 1, 3);
  addMerge2(aoaData2.length - 1, 4, aoaData2.length - 1, 6);

  aoaData2.push(['', '', '', '', '', '', '']);
  rowTracker2.push({ type: 'spacer-sig' });
  addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 1);
  addMerge2(aoaData2.length - 1, 2, aoaData2.length - 1, 3);
  addMerge2(aoaData2.length - 1, 4, aoaData2.length - 1, 6);

  aoaData2.push(['Phòng QLCL (DK QMS)', '', 'NGUYỄN XUÂN THAO', '', 'BAN GIÁM ĐỐC DKBIKE', '', '']);
  rowTracker2.push({ type: 'signature-name' });
  addMerge2(aoaData2.length - 1, 0, aoaData2.length - 1, 1);
  addMerge2(aoaData2.length - 1, 2, aoaData2.length - 1, 3);
  addMerge2(aoaData2.length - 1, 4, aoaData2.length - 1, 6);

  const colWidths2 = [
    { wch: 15 },
    { wch: 28 },
    { wch: 35 },
    { wch: 25 },
    { wch: 52 },
    { wch: 18 },
    { wch: 34 }
  ];
  const ws2 = XLSXStyle.utils.aoa_to_sheet(aoaData2);
  styleSheet(ws2, rowTracker2, 7);
  ws2['!merges'] = merges2;
  ws2['!cols'] = colWidths2;
  ws2['!views'] = [{ state: 'frozen', ySplit: 4 }];
  setRowHeights(ws2, rowTracker2, aoaData2, colWidths2);

  // =========================================================================
  // PLANNING SHEET 3: CÁC CÔNG VIỆC TRONG TUẦN / THÁNG
  // =========================================================================
  const COLS3 = 9;
  const aoaData3: any[][] = [];
  const rowTracker3: any[] = [];
  const merges3: any[] = [];
  const addMerge3 = (sr: number, sc: number, er: number, ec: number) =>
    merges3.push({ s: { r: sr, c: sc }, e: { r: er, c: ec } });

  const formatPriorityVi = (p?: string) => (p === 'High' ? 'A' : p === 'Low' ? 'C' : 'B');
  const formatTaskStatusForExcel = (t: QualityTask) => {
    const norm = normalizePlanningTaskStatus(t.status);
    const ov = isTaskOverdue(t);
    const prio = formatPriorityVi(t.priority);
    const stLabel = getPlanningTaskStatusLabel(norm);
    const pctVal = norm === 'Completed' ? 100 : norm === 'In_Progress' ? 50 : 0;
    return {
      text: ov ? `${prio} | ${stLabel} (QUÁ HẠN)` : `${prio} | ${stLabel}`,
      pctVal,
      isOverdue: ov
    };
  };

  const taskTableHeaderRow3 = [
    'STT',
    'Mã tác vụ',
    'Nội dung công việc',
    'Mục tiêu / Kết quả cần đạt',
    'Dòng xe / Nhà cung cấp',
    'Cán bộ phụ trách',
    'Hạn hoàn thành',
    'Ưu tiên & Trạng thái',
    'Ghi chú tiến độ / Vướng mắc'
  ];

  aoaData3.push(['CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike', '', '', '', 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', '', '', '', '']);
  rowTracker3.push({ type: 'header-company' });
  addMerge3(0, 0, 0, 3);
  addMerge3(0, 4, 0, 8);

  aoaData3.push(['Phòng Quản lý chất lượng (QLCL / DK QMS) • Xe cho cả gia đình', '', '', '', 'Độc lập - Tự do - Hạnh phúc', '', '', '', '']);
  rowTracker3.push({ type: 'header-slogan' });
  addMerge3(1, 0, 1, 3);
  addMerge3(1, 4, 1, 8);

  const codeForm3 = `Mã biểu mẫu: BM-DKB-TASK-BOARDS-${selectedMonth}/${selectedYear}`;
  aoaData3.push([codeForm3, '', '', '', dateStrLoc, '', '', '', '']);
  rowTracker3.push({ type: 'header-meta' });
  addMerge3(2, 0, 2, 3);
  addMerge3(2, 4, 2, 8);

  aoaData3.push(new Array(COLS3).fill(''));
  rowTracker3.push({ type: 'spacer' });

  aoaData3.push([
    planningMode === 'weekly' ? 'CÁC CÔNG VIỆC TRONG TUẦN' : 'CÁC CÔNG VIỆC TRONG THÁNG',
    '', '', '', '', '', '', '', ''
  ]);
  rowTracker3.push({ type: 'main-title' });
  addMerge3(4, 0, 4, 8);

  aoaData3.push([
    `Chu kỳ thực hiện: ${curPeriodLabel} | Công việc tồn đọng • Biên bản CAPA mở • Phát triển xe mới (PTSP) • Phối hợp liên ban • Cải tiến kỹ thuật (ECO)`,
    '', '', '', '', '', '', '', ''
  ]);
  rowTracker3.push({ type: 'main-subtitle' });
  addMerge3(5, 0, 5, 8);

  aoaData3.push([
    `TỔNG HỢP TIẾN ĐỘ KỲ:  Tổng ${periodTaskStats.total} tác vụ  •  Đã xong: ${periodTaskStats.completed} (${periodTaskStats.pct}%)  •  Đang làm: ${periodTaskStats.inProgress}  •  Chưa làm: ${periodTaskStats.pending}  •  Quá hạn: ${periodTaskStats.overdue}`,
    '', '', '', '', '', '', '', ''
  ]);
  rowTracker3.push({ type: 'summary-strip' });
  addMerge3(6, 0, 6, 8);

  aoaData3.push(new Array(COLS3).fill(''));
  rowTracker3.push({ type: 'spacer' });

  // Section I: Backlog
  aoaData3.push(['I. CÔNG VIỆC TỒN ĐỌNG QMS (BACKLOGS)', '', '', '', '', '', '', '', '']);
  rowTracker3.push({ type: 'section-heading' });
  addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);
  aoaData3.push(taskTableHeaderRow3);
  rowTracker3.push({ type: 'table-header' });

  if (backlogTasks.length === 0) {
    aoaData3.push(['-', 'Không có công việc tồn đọng nào trong kỳ này.', '', '', '', '', '', '', '']);
    rowTracker3.push({ type: 'table-data-empty' });
    addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
  } else {
    backlogTasks.forEach((item, idx) => {
      const st = formatTaskStatusForExcel(item);
      aoaData3.push([
        idx + 1,
        item.id,
        item.title,
        item.target || 'Hoàn thành dứt điểm đúng hạn',
        item.modelOrSupplier || '—',
        formatShortAssignees(item.assignee) || 'Phòng QLCL',
        item.deadline || 'Trong kỳ',
        st.text,
        item.notes || ''
      ]);
      rowTracker3.push({ type: 'table-data-task-v2', pctVal: st.pctVal, isOverdue: st.isOverdue });
    });
  }
  aoaData3.push(new Array(COLS3).fill(''));
  rowTracker3.push({ type: 'spacer' });

  // Section II: Open CAPA
  aoaData3.push(['II. BIÊN BẢN KHẮC PHỤC & PHÒNG NGỪA CAPA ĐANG MỞ (ISO 9001:2015)', '', '', '', '', '', '', '', '']);
  rowTracker3.push({ type: 'section-heading' });
  addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);
  aoaData3.push(taskTableHeaderRow3);
  rowTracker3.push({ type: 'table-header' });

  const capaExportRows: Array<{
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
  }> = [];
  const seenCapaKeys = new Set<string>();
  openCapaTasks.forEach((item) => {
    seenCapaKeys.add((item.title || '').trim().toLowerCase());
    const st = formatTaskStatusForExcel(item);
    capaExportRows.push({
      id: item.id,
      title: item.title,
      target: item.target || 'Khắc phục triệt để và đóng biên bản CAPA',
      ref: item.modelOrSupplier || '—',
      assignee: formatShortAssignees(item.assignee) || 'Phòng QLCL',
      deadline: item.deadline || 'Trong kỳ',
      statusText: st.text,
      pctVal: st.pctVal,
      isOverdue: st.isOverdue,
      notes: item.notes || ''
    });
  });
  allCapas.forEach((c: any) => {
    const statusStr = String(c.Status || c.status || '').toLowerCase();
    const isOpen = !statusStr.includes('đóng') && !statusStr.includes('closed') && !statusStr.includes('đã đạt');
    if (!isOpen) return;
    const due = c.DueDate || c.targetDate || '';
    const { month: mVal, year: yVal } = parseDateYearMonth(due, selectedMonth, selectedYear);
    if (mVal !== selectedMonth || yVal !== selectedYear) return;
    const titleStr = c.Issue || c.title || 'Xử lý biên bản CAPA';
    if (seenCapaKeys.has(titleStr.trim().toLowerCase())) return;
    seenCapaKeys.add(titleStr.trim().toLowerCase());
    const isOv = Boolean(due && /^\d{4}-\d{2}-\d{2}$/.test(due) && due < todayYmd);
    capaExportRows.push({
      id: String(c.CAPAID || c.id || 'CAPA'),
      title: titleStr,
      target: c.Correction || c.actions || c.CorrectiveAction || 'Khắc phục triệt để và đóng CAPA',
      ref: [c.modelName || c.model, c.supplierName || c.supplier].filter(Boolean).join(' | ') || '—',
      assignee: formatShortAssignees(c.Owner || c.assignee) || 'Phòng QLCL',
      deadline: due || 'Trong kỳ',
      statusText: isOv
        ? `A | ${c.Status || c.status || 'Mở'} (QUÁ HẠN)`
        : `A | ${c.Status || c.status || 'Mở'}`,
      pctVal: statusStr.includes('đang') ? 50 : 0,
      isOverdue: isOv,
      notes: c.RootCause || c.rootCause ? `Nguyên nhân: ${c.RootCause || c.rootCause}` : ''
    });
  });

  if (capaExportRows.length === 0) {
    aoaData3.push(['-', 'Không có biên bản CAPA mở nào trong kỳ này.', '', '', '', '', '', '', '']);
    rowTracker3.push({ type: 'table-data-empty' });
    addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
  } else {
    capaExportRows.forEach((row, idx) => {
      aoaData3.push([idx + 1, row.id, row.title, row.target, row.ref, row.assignee, row.deadline, row.statusText, row.notes]);
      rowTracker3.push({ type: 'table-data-task-v2', pctVal: row.pctVal, isOverdue: row.isOverdue });
    });
  }
  aoaData3.push(new Array(COLS3).fill(''));
  rowTracker3.push({ type: 'spacer' });

  // Section III: PTSP
  aoaData3.push(['III. PHÁT TRIỂN SẢN PHẨM MỚI & ĐÁNH GIÁ MẪU (PTSP)', '', '', '', '', '', '', '', '']);
  rowTracker3.push({ type: 'section-heading' });
  addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);
  aoaData3.push(taskTableHeaderRow3);
  rowTracker3.push({ type: 'table-header' });

  if (ptspTasksForExport.length === 0) {
    aoaData3.push(['-', 'Chưa phát sinh tác vụ Phát triển sản phẩm (PTSP) nào trong kỳ này.', '', '', '', '', '', '', '']);
    rowTracker3.push({ type: 'table-data-empty' });
    addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
  } else {
    const ptspGroups: Record<string, QualityTask[]> = {};
    ptspTasksForExport.forEach((task) => {
      let model = (task.modelOrSupplier || '').trim();
      if (model.includes('|')) model = model.split('|')[0].trim();
      const groupName = model ? `Dòng xe: ${model}` : 'Chung / Các mẫu xe thử nghiệm khác';
      if (!ptspGroups[groupName]) ptspGroups[groupName] = [];
      ptspGroups[groupName].push(task);
    });
    const orderedPtspKeys = Object.keys(ptspGroups).sort((a, b) => {
      if (a.startsWith('Chung')) return 1;
      if (b.startsWith('Chung')) return -1;
      return a.localeCompare(b, 'vi');
    });
    let sttPtsp = 1;
    orderedPtspKeys.forEach((groupKey) => {
      const sortedGroupTasks = [...ptspGroups[groupKey]].sort((a, b) =>
        (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31')
      );
      aoaData3.push([groupKey.toUpperCase(), '', '', '', '', '', '', '', '']);
      rowTracker3.push({ type: 'table-header-group' });
      addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);
      sortedGroupTasks.forEach((item) => {
        const st = formatTaskStatusForExcel(item);
        aoaData3.push([
          sttPtsp++,
          item.id,
          item.title,
          item.target || 'Đạt chuẩn mẫu & tiến độ PTSP',
          item.modelOrSupplier || 'Mẫu xe mới',
          formatShortAssignees(item.assignee) || 'Thao',
          item.deadline || 'Trong kỳ',
          st.text,
          item.notes || ''
        ]);
        rowTracker3.push({ type: 'table-data-task-v2', pctVal: st.pctVal, isOverdue: st.isOverdue });
      });
    });
  }
  aoaData3.push(new Array(COLS3).fill(''));
  rowTracker3.push({ type: 'spacer' });

  // Section IV: Coordination
  aoaData3.push(['IV. KẾ HOẠCH PHỐI HỢP LIÊN PHÒNG BAN / LIÊN XƯỞNG (COORDINATIONS)', '', '', '', '', '', '', '', '']);
  rowTracker3.push({ type: 'section-heading' });
  addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);
  aoaData3.push(taskTableHeaderRow3);
  rowTracker3.push({ type: 'table-header' });

  if (coordinationTasksForExport.length === 0) {
    aoaData3.push(['-', 'Không phát sinh tác vụ phối hợp liên phòng ban nào trong kỳ này.', '', '', '', '', '', '', '']);
    rowTracker3.push({ type: 'table-data-empty' });
    addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
  } else {
    coordinationTasksForExport.forEach((item, idx) => {
      const st = formatTaskStatusForExcel(item);
      aoaData3.push([
        idx + 1,
        item.id,
        item.title,
        item.target || 'Hoàn thành phối hợp đúng tiến độ',
        item.modelOrSupplier || 'Liên phòng ban',
        formatShortAssignees(item.assignee) || 'Thao',
        item.deadline || 'Trong kỳ',
        st.text,
        item.notes || ''
      ]);
      rowTracker3.push({ type: 'table-data-task-v2', pctVal: st.pctVal, isOverdue: st.isOverdue });
    });
  }
  aoaData3.push(new Array(COLS3).fill(''));
  rowTracker3.push({ type: 'spacer' });

  // Section V: ECO
  aoaData3.push(['V. CẢI TIẾN KỸ THUẬT & THAY ĐỔI VẬT LIỆU (ECO)', '', '', '', '', '', '', '', '']);
  rowTracker3.push({ type: 'section-heading' });
  addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);
  aoaData3.push(taskTableHeaderRow3);
  rowTracker3.push({ type: 'table-header' });

  if (ecoTasksForExport.length === 0) {
    aoaData3.push(['-', 'Không có tác vụ cải tiến kỹ thuật (ECO) nào phát sinh trong kỳ này.', '', '', '', '', '', '', '']);
    rowTracker3.push({ type: 'table-data-empty' });
    addMerge3(aoaData3.length - 1, 1, aoaData3.length - 1, 8);
  } else {
    const resolvedList = ecoTasksForExport.map((task) => {
      let ecrId = task.id;
      let content = task.title;
      let target = task.target || 'Hoàn thành cải tiến & xác nhận hiệu lực ECO';
      const rawModel = task.modelOrSupplier || 'Toàn bộ';
      let model = rawModel.includes('|') ? rawModel.split('|')[0].trim() : rawModel;
      let proposer = task.assignee || 'Nguyễn Xuân Thao';
      let applyDate = task.deadline || 'Trong kỳ';
      const st = formatTaskStatusForExcel(task);
      let statusText = st.text;
      let pctVal = st.pctVal;
      const isOverdue = st.isOverdue;
      const notes = task.notes || '';

      if (task.id.startsWith('LINK-ECO-')) {
        const realId = task.id.replace('LINK-ECO-', '');
        const originalEco = allEcos.find((e) => String(e.id) === realId);
        if (originalEco) {
          ecrId = originalEco.ecrId || originalEco.id || ecrId;
          content = originalEco.content || content;
          target = task.target || originalEco.rootCause || target;
          model = originalEco.model || model;
          proposer = originalEco.proposer || proposer;
          applyDate = originalEco.applyDate || originalEco.ImplementationDate || applyDate;
          if (originalEco.status) {
            const applied = String(originalEco.status).toLowerCase().includes('đã áp dụng');
            pctVal = applied ? 100 : 50;
            statusText = `${formatPriorityVi(task.priority)} | ${originalEco.status}`;
          }
        }
      }
      return { ecrId, content, target, ref: rawModel, model: (model || '').trim(), proposer, applyDate, statusText, pctVal, isOverdue, notes };
    });

    const ecoGroups: Record<string, typeof resolvedList> = {};
    resolvedList.forEach((item) => {
      const groupName = item.model && item.model !== 'Toàn bộ' ? `Dòng xe: ${item.model}` : 'Chung / Áp dụng toàn bộ';
      if (!ecoGroups[groupName]) ecoGroups[groupName] = [];
      ecoGroups[groupName].push(item);
    });
    const orderedEcoKeys = Object.keys(ecoGroups).sort((a, b) => {
      if (a.startsWith('Chung')) return 1;
      if (b.startsWith('Chung')) return -1;
      return a.localeCompare(b, 'vi');
    });
    let sttEco = 1;
    orderedEcoKeys.forEach((groupKey) => {
      const sortedGroupTasks = [...ecoGroups[groupKey]].sort((a, b) =>
        (a.applyDate || '').localeCompare(b.applyDate || '')
      );
      aoaData3.push([groupKey.toUpperCase(), '', '', '', '', '', '', '', '']);
      rowTracker3.push({ type: 'table-header-group' });
      addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 8);
      sortedGroupTasks.forEach((item) => {
        aoaData3.push([
          sttEco++,
          item.ecrId,
          item.content,
          item.target,
          item.ref || 'Toàn bộ',
          formatShortAssignees(item.proposer) || 'Thao',
          item.applyDate,
          item.statusText,
          item.notes
        ]);
        rowTracker3.push({ type: 'table-data-task-v2', pctVal: item.pctVal, isOverdue: item.isOverdue });
      });
    });
  }

  aoaData3.push(new Array(COLS3).fill(''));
  rowTracker3.push({ type: 'spacer' });

  aoaData3.push(['Người lập kế hoạch', '', '', 'Trưởng phòng Quản lý chất lượng', '', '', 'Ban Giám đốc phê duyệt', '', '']);
  rowTracker3.push({ type: 'signature-label' });
  addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 2);
  addMerge3(aoaData3.length - 1, 3, aoaData3.length - 1, 5);
  addMerge3(aoaData3.length - 1, 6, aoaData3.length - 1, 8);

  aoaData3.push(['(Ký và ghi rõ họ tên)', '', '', '(Ký và ghi rõ họ tên)', '', '', '(Phê duyệt / Chỉ đạo)', '', '']);
  rowTracker3.push({ type: 'signature-sub' });
  addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 2);
  addMerge3(aoaData3.length - 1, 3, aoaData3.length - 1, 5);
  addMerge3(aoaData3.length - 1, 6, aoaData3.length - 1, 8);

  aoaData3.push(new Array(COLS3).fill(''));
  rowTracker3.push({ type: 'spacer-sig' });
  addMerge3(aoaData3.length - 1, 0, aoaData3.length - 1, 2);
  addMerge3(aoaData3.length - 1, 3, aoaData3.length - 1, 5);
  addMerge3(aoaData3.length - 1, 6, aoaData3.length - 1, 8);

  aoaData3.push(['Phòng QLCL (DK QMS)', '', '', 'NGUYỄN XUÂN THAO', '', '', 'BAN GIÁM ĐỐC DKBIKE', '', '']);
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
  ws3['!views'] = [{ state: 'frozen', ySplit: 4 }];
  setRowHeights(ws3, rowTracker3, aoaData3, colWidths3);

  XLSXStyle.utils.book_append_sheet(wb, ws1, 'KH - Lắp ráp & Cung ứng');
  XLSXStyle.utils.book_append_sheet(wb, ws2, 'KH - Kế hoạch QMS Auto');
  XLSXStyle.utils.book_append_sheet(
    wb,
    ws3,
    planningMode === 'weekly' ? 'KH - Công việc trong tuần' : 'KH - Công việc trong tháng'
  );
}
