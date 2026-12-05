/**
 * Canonical Date & ISO 8601 Week Utilities for DK QMS (Local Timezone Safe — GMT+7)
 * Avoids UTC shifts from `toISOString().split('T')[0]` during 00:00–06:59 local time.
 */

export const WEEKDAY_LABELS_MON_FIRST = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export function getLocalYmd(d: Date = new Date()): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getLocalDmy(d: Date = new Date()): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateShortVi(d: Date): string {
  return getLocalDmy(d);
}

function makeSafeLocalDate(y: number, m: number, d: number): Date | null {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

function tryExcelSerialDate(num: number): Date | null {
  if (!Number.isFinite(num) || num <= 25000 || num >= 90000) return null;
  const utcMs = Math.round((num - 25569) * 86400 * 1000);
  const utcDate = new Date(utcMs);
  if (Number.isNaN(utcDate.getTime())) return null;
  return makeSafeLocalDate(utcDate.getUTCFullYear(), utcDate.getUTCMonth() + 1, utcDate.getUTCDate());
}

export function parseFlexibleDate(dateStr?: string | number | Date | null): Date | null {
  if (dateStr === null || dateStr === undefined) return null;

  if (dateStr instanceof Date) {
    if (Number.isNaN(dateStr.getTime())) return null;
    return makeSafeLocalDate(dateStr.getFullYear(), dateStr.getMonth() + 1, dateStr.getDate());
  }

  if (typeof dateStr === 'number') {
    return tryExcelSerialDate(dateStr);
  }

  if (typeof dateStr !== 'string') return null;
  const clean = dateStr.replace(/[\uFEFF\u00A0\u200B\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return null;

  // Excel serial date stored as string (e.g. "46024" or "46024.5")
  if (/^\d{5}(\.\d+)?$/.test(clean)) {
    const fromSerial = tryExcelSerialDate(Number(clean));
    if (fromSerial) return fromSerial;
  }

  // Compact YYYYMMDD (e.g. "20260102" or "20260102 -3")
  const compactYmd = clean.match(/(?:^|\D)(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?:\D|$)/);
  if (compactYmd) {
    const dt = makeSafeLocalDate(Number(compactYmd[1]), Number(compactYmd[2]), Number(compactYmd[3]));
    if (dt) return dt;
  }

  // Vietnamese textual date: "Ngày 02 tháng 01 năm 2026"
  const viText = clean.match(/ng[aà]y\s*(\d{1,2})\s*th[aá]ng\s*(\d{1,2})\s*n[aă]m\s*(\d{2,4})/i);
  if (viText) {
    const d = Number(viText[1]);
    const m = Number(viText[2]);
    const rawY = viText[3];
    const y = rawY.length === 2 ? 2000 + Number(rawY) : Number(rawY);
    const dt = makeSafeLocalDate(y, m, d);
    if (dt) return dt;
  }

  // YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD (optionally with time, prefix, or Ecount suffix like "-3")
  const ymd = clean.match(/(?:^|\D)(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:\D|$)/);
  if (ymd) {
    const dt = makeSafeLocalDate(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
    if (dt) return dt;
  }

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM/YY (including Ecount suffix "-3" and US MM/DD/YYYY auto-swap)
  const dmy = clean.match(/(?:^|\D)(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:\D|$)/);
  if (dmy) {
    let d = Number(dmy[1]);
    let m = Number(dmy[2]);
    const rawY = dmy[3];
    const y = rawY.length === 2 ? 2000 + Number(rawY) : Number(rawY);
    if (d <= 12 && m > 12 && m <= 31) {
      const tmp = d;
      d = m;
      m = tmp;
    }
    const dt = makeSafeLocalDate(y, m, d);
    if (dt) return dt;
  }

  // DD/MM or DD-MM (fallback to current year)
  const dm = clean.match(/^(\d{1,2})[-/.](\d{1,2})$/);
  if (dm) {
    const d = Number(dm[1]);
    const m = Number(dm[2]);
    const y = new Date().getFullYear();
    const dt = makeSafeLocalDate(y, m, d);
    if (dt) return dt;
  }

  const fallback = new Date(clean);
  if (!Number.isNaN(fallback.getTime())) {
    const dt = makeSafeLocalDate(fallback.getFullYear(), fallback.getMonth() + 1, fallback.getDate());
    if (dt) return dt;
  }
  return null;
}

export function formatDateStrVi(dateStr?: string | null): string {
  const d = parseFlexibleDate(dateStr);
  return d ? getLocalDmy(d) : (dateStr || '--');
}

export function getWeekdayIndexMonFirst(d: Date): number {
  const day = d.getDay(); // 0=Sun..6=Sat
  return day === 0 ? 6 : day - 1; // 0=T2..6=CN
}

export function getIsoWeekInfo(date: Date): { isoYear: number; isoWeek: number } {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7; // Mon=1..Sun=7
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum); // Thursday of current ISO week
  const isoYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const isoWeek = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return { isoYear, isoWeek };
}

export function getIsoWeeksInYear(isoYear: number): number {
  const dec28 = new Date(isoYear, 11, 28, 12, 0, 0);
  return getIsoWeekInfo(dec28).isoWeek;
}

export function getIsoWeekRange(isoYear: number, isoWeek: number): { start: Date; end: Date } {
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7; // Mon=1..Sun=7
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - jan4Day + 1);

  const targetMonday = new Date(week1Monday);
  targetMonday.setUTCDate(week1Monday.getUTCDate() + (isoWeek - 1) * 7);

  const start = new Date(
    targetMonday.getUTCFullYear(),
    targetMonday.getUTCMonth(),
    targetMonday.getUTCDate(),
    0, 0, 0, 0
  );
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/**
 * Canonical Month-Week utilities (Mon -> Sun clamped strictly inside calendar month).
 * Edge weeks at the start/end of a month with <= 2 days are merged into the adjacent week,
 * guaranteeing:
 *  - Every day of every week lies strictly inside [01/MM .. endOfMonth/MM] (zero cross-month overlap)
 *  - Every week spans 3 to 9 days
 *  - Every month has exactly 4 or 5 weeks (T1..T4 or T1..T5)
 */
export interface MonthWeekRange {
  weekNum: number;        // 1..5
  tKey: string;           // 'T1'..'T5'
  wKey: string;           // 'W1'..'W5'
  startDay: number;       // 1..31
  endDay: number;         // 1..31
  startDate: Date;        // 00:00:00.000 local
  endDate: Date;          // 23:59:59.999 local
  daysCount: number;      // 3..9
  rangeLabel: string;     // 'DD/MM - DD/MM'
  shortRangeLabel: string;// 'DD-DD/MM'
}

export interface MonthWeekDayColumn {
  date: Date;
  day: number;
  month: number;
  year: number;
  dow: number;            // 0=Sun, 1=Mon..6=Sat
  weekdayLabel: string;   // 'Thứ 2'..'Chủ nhật'
  columnKey: string;      // Unique column key (disambiguates merged days like 'CN (01/11)')
  dateLabel: string;      // 'DD/MM'
  ymd: string;            // 'YYYY-MM-DD'
}

const FULL_WEEKDAY_VI: Record<number, string> = {
  1: 'Thứ 2',
  2: 'Thứ 3',
  3: 'Thứ 4',
  4: 'Thứ 5',
  5: 'Thứ 6',
  6: 'Thứ 7',
  0: 'Chủ nhật',
};

const SHORT_WEEKDAY_VI: Record<number, string> = {
  1: 'Thứ 2',
  2: 'Thứ 3',
  3: 'Thứ 4',
  4: 'Thứ 5',
  5: 'Thứ 6',
  6: 'Thứ 7',
  0: 'CN',
};

const monthWeeksCache = new Map<string, MonthWeekRange[]>();

export function getMonthWeeks(year: number, month: number): MonthWeekRange[] {
  const safeYear = Number.isFinite(year) && year >= 2000 && year <= 2100 ? Math.trunc(year) : new Date().getFullYear();
  const safeMonth = Number.isFinite(month) && month >= 1 && month <= 12 ? Math.trunc(month) : new Date().getMonth() + 1;
  const cacheKey = `${safeYear}-${safeMonth}`;
  const cached = monthWeeksCache.get(cacheKey);
  if (cached) return cached;

  const daysInMonth = new Date(safeYear, safeMonth, 0).getDate();
  const segments: Array<{ startDay: number; endDay: number }> = [];

  let curStart = 1;
  while (curStart <= daysInMonth) {
    const d = new Date(safeYear, safeMonth - 1, curStart);
    const dow = d.getDay(); // 0=Sun, 1=Mon..6=Sat
    const daysToSunday = dow === 0 ? 0 : 7 - dow;
    const curEnd = Math.min(daysInMonth, curStart + daysToSunday);
    segments.push({ startDay: curStart, endDay: curEnd });
    curStart = curEnd + 1;
  }

  // Merge leading edge week if <= 2 days (starts on Sat or Sun)
  if (segments.length > 1 && (segments[0].endDay - segments[0].startDay + 1) <= 2) {
    segments[1].startDay = segments[0].startDay;
    segments.shift();
  }
  // Merge trailing edge week if <= 2 days (ends on Mon or Tue)
  if (segments.length > 1 && (segments[segments.length - 1].endDay - segments[segments.length - 1].startDay + 1) <= 2) {
    segments[segments.length - 2].endDay = segments[segments.length - 1].endDay;
    segments.pop();
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const mStr = pad(safeMonth);

  const result: MonthWeekRange[] = segments.map((seg, idx) => {
    const weekNum = idx + 1;
    const startDate = new Date(safeYear, safeMonth - 1, seg.startDay, 0, 0, 0, 0);
    const endDate = new Date(safeYear, safeMonth - 1, seg.endDay, 23, 59, 59, 999);
    const sStr = pad(seg.startDay);
    const eStr = pad(seg.endDay);
    return {
      weekNum,
      tKey: `T${weekNum}`,
      wKey: `W${weekNum}`,
      startDay: seg.startDay,
      endDay: seg.endDay,
      startDate,
      endDate,
      daysCount: seg.endDay - seg.startDay + 1,
      rangeLabel: `${sStr}/${mStr} - ${eStr}/${mStr}`,
      shortRangeLabel: `${sStr}-${eStr}/${mStr}`,
    };
  });

  if (monthWeeksCache.size > 500) monthWeeksCache.clear();
  monthWeeksCache.set(cacheKey, result);
  return result;
}

export function parseWeekNumber(weekKeyOrNum: string | number | undefined | null): number {
  if (typeof weekKeyOrNum === 'number') {
    return Number.isFinite(weekKeyOrNum) && weekKeyOrNum >= 1 ? Math.trunc(weekKeyOrNum) : 1;
  }
  const match = String(weekKeyOrNum || '1').match(/(\d+)/);
  return match ? Math.max(1, Number(match[1])) : 1;
}

export function getMonthWeekOrNull(year: number, month: number, weekKeyOrNum: string | number): MonthWeekRange | null {
  const weeks = getMonthWeeks(year, month);
  const wNum = parseWeekNumber(weekKeyOrNum);
  return weeks[wNum - 1] || null;
}

export function getMonthWeekByNumber(year: number, month: number, weekKeyOrNum: string | number): MonthWeekRange {
  const weeks = getMonthWeeks(year, month);
  const wNum = parseWeekNumber(weekKeyOrNum);
  const clamped = Math.max(1, Math.min(weeks.length, wNum));
  return weeks[clamped - 1];
}

export function getMonthWeekDatesLabel(year: number, month: number, weekKeyOrNum: string | number): string {
  const week = getMonthWeekOrNull(year, month, weekKeyOrNum);
  return week ? week.rangeLabel : '';
}

export function getMonthWeekShortRangeLabel(year: number, month: number, weekKeyOrNum: string | number): string {
  const week = getMonthWeekOrNull(year, month, weekKeyOrNum);
  return week ? week.shortRangeLabel : '';
}

export function getMonthWeekDayColumns(year: number, month: number, weekKeyOrNum: string | number): MonthWeekDayColumn[] {
  const week = getMonthWeekByNumber(year, month, weekKeyOrNum);
  const pad = (n: number) => String(n).padStart(2, '0');
  const mStr = pad(month);

  const rawDays: Array<{ date: Date; day: number; dow: number }> = [];
  for (let d = week.startDay; d <= week.endDay; d++) {
    const dt = new Date(year, month - 1, d, 12, 0, 0, 0);
    rawDays.push({ date: dt, day: d, dow: dt.getDay() });
  }

  // Detect duplicate weekdays in merged 8-9 day weeks:
  // - If first day is Sat (6) or Sun (0) and total days > 7, leading days before first Monday are merged head days.
  // - If total days > 7 and trailing days come after Sunday, trailing days after the last Sunday are merged tail days.
  const firstMonIdx = rawDays.findIndex((item) => item.dow === 1);
  const hasMergedHead = rawDays.length > 7 && firstMonIdx > 0 && firstMonIdx <= 2;
  const lastSunIdx = (() => {
    for (let i = rawDays.length - 1; i >= 0; i--) {
      if (rawDays[i].dow === 0) return i;
    }
    return -1;
  })();
  const hasMergedTail = rawDays.length > 7 && lastSunIdx >= 0 && lastSunIdx < rawDays.length - 1 && (rawDays.length - 1 - lastSunIdx) <= 2;

  return rawDays.map((item, idx) => {
    const dStr = pad(item.day);
    const dateLabel = `${dStr}/${mStr}`;
    const weekdayLabel = FULL_WEEKDAY_VI[item.dow] || 'Thứ 2';
    const isMergedExtra = (hasMergedHead && idx < firstMonIdx) || (hasMergedTail && idx > lastSunIdx);
    const columnKey = isMergedExtra
      ? `${SHORT_WEEKDAY_VI[item.dow]} (${dateLabel})`
      : weekdayLabel;

    return {
      date: item.date,
      day: item.day,
      month,
      year,
      dow: item.dow,
      weekdayLabel,
      columnKey,
      dateLabel,
      ymd: `${year}-${mStr}-${dStr}`,
    };
  });
}

const weekAndMonthCache = new Map<string, { week: string; month: number; year: number }>();

export function getWeekAndMonthFromDate(dateStr: string): { week: string; month: number; year: number } {
  const today = new Date();
  if (!dateStr || typeof dateStr !== 'string') {
    const weeks = getMonthWeeks(today.getFullYear(), today.getMonth() + 1);
    const d = today.getDate();
    const matched = weeks.find((w) => d >= w.startDay && d <= w.endDay) || weeks[0];
    return { week: matched.tKey, month: today.getMonth() + 1, year: today.getFullYear() };
  }
  const clean = dateStr.trim();
  const cached = weekAndMonthCache.get(clean);
  if (cached) return cached;

  const parsed = parseFlexibleDate(clean);
  const target = parsed || today;
  const month = target.getMonth() + 1;
  const year = target.getFullYear();
  const day = target.getDate();

  const weeks = getMonthWeeks(year, month);
  const matched = weeks.find((w) => day >= w.startDay && day <= w.endDay) || weeks[weeks.length - 1];
  const result = { week: matched.tKey, month, year };

  if (weekAndMonthCache.size > 3000) weekAndMonthCache.clear();
  weekAndMonthCache.set(clean, result);
  return result;
}

