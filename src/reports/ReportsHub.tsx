import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Filter,
  Mail,
  MessageSquarePlus,
  Minus,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X
} from 'lucide-react';
import { QualityStaff, ReportNote } from '../types';
import type { DailyLogRecord } from '../dailyLogsData';
import type { QualityTask } from '../components/QualityPlanning';
import GmailManager from '../components/GmailManager';
import {
  buildReportSnapshot,
  formatDateShortVi,
  formatDateStrVi,
  getIsoWeekInfo,
  getIsoWeekRange,
  getIsoWeeksInYear,
  getPeriodDescriptor,
  getPlanningTaskStatusLabel,
  isCapaClosed,
  normalizePlanningTaskStatus,
  parseFlexibleDate,
  ReportDatasetInput,
  ReportPeriodType,
  stepPeriod
} from './reportEngine';
import { ParetoSvgChart, PChartSvg, QIndexGauge } from './reportCharts';
import { exportReportAndPlanningToExcel, exportReportToExcel } from './reportExportExcel';
import { buildSummaryCopyText, printReportA4 } from './reportExportPrint';

type ReportSubTab = 'overview' | 'production' | 'market' | 'capa_eco' | 'work' | 'qc_tools';
export type ReportHubMode = 'overview' | 'day' | 'week' | 'month';

export interface ReportsHubProps {
  initialPeriodType: ReportHubMode;
  dataset: ReportDatasetInput;
  authorName: string;
  overviewContent?: React.ReactNode;
  staff?: QualityStaff[];
  oqcRecords?: any[];
  oqcColorChanges?: any[];
  senderName?: string;
  senderEmail?: string;
  onSaveNote: (note: ReportNote) => boolean;
  onDeleteNote: (id: string) => void;
  onUpdateDailyLog?: (updatedLog: DailyLogRecord) => void;
  onUpdatePlanningTask?: (updatedTask: QualityTask) => void;
  onOpenAddWeekTask: () => void;
  onNavigateTab: (tab: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const DeltaBadge: React.FC<{
  delta: number;
  unit?: string;
  inverseGood?: boolean;
}> = ({ delta, unit = '%', inverseGood = false }) => {
  if (Math.abs(delta) < 0.05) {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-500">
        <Minus className="w-3.5 h-3.5" /> 0{unit} so kỳ trước
      </span>
    );
  }
  const isPositive = delta > 0;
  const isGood = inverseGood ? !isPositive : isPositive;
  const color = isGood ? 'text-emerald-700' : 'text-rose-700';
  const Icon = isPositive ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-bold ${color}`}>
      <Icon className="w-3.5 h-3.5" />
      {isPositive ? '+' : ''}
      {unit === 'đ' ? Math.round(delta).toLocaleString('vi-VN') : delta.toFixed(1)}
      {unit} so kỳ trước
    </span>
  );
};

const ReportsHubInner: React.FC<ReportsHubProps> = ({
  initialPeriodType,
  dataset,
  authorName,
  overviewContent,
  staff = [],
  oqcRecords = [],
  oqcColorChanges = [],
  senderName = 'Nguyễn Xuân Thao',
  senderEmail = 'thaonguyendkbike@gmail.com',
  onSaveNote,
  onDeleteNote,
  onUpdateDailyLog,
  onUpdatePlanningTask,
  onOpenAddWeekTask,
  onNavigateTab,
  onToast
}) => {
  const now = useMemo(() => new Date(), []);
  const currentIso = useMemo(() => getIsoWeekInfo(now), [now]);

  const [periodType, setPeriodType] = useState<ReportHubMode>(initialPeriodType);
  const enginePeriodType: ReportPeriodType = periodType === 'week' ? 'week' : 'month';
  const [gmailModalPreset, setGmailModalPreset] = useState<{
    subject: string;
    bodyHtml: string;
    triggerKey: number;
  } | null>(null);
  const [year, setYear] = useState<number>(
    initialPeriodType === 'week' ? currentIso.isoYear : now.getFullYear()
  );
  const [periodValue, setPeriodValue] = useState<number>(
    initialPeriodType === 'week' ? currentIso.isoWeek : now.getMonth() + 1
  );
  const [subTab, setSubTab] = useState<ReportSubTab>('overview');
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const [editingDailyLog, setEditingDailyLog] = useState<DailyLogRecord | null>(null);
  const [editingPlanningTask, setEditingPlanningTask] = useState<QualityTask | null>(null);
  const [showMissingDateModal, setShowMissingDateModal] = useState(false);
  const [missingDateSourceFilter, setMissingDateSourceFilter] = useState<string>('ALL');

  const jumpToInvalidIqcRecords = () => {
    setShowMissingDateModal(false);
    try {
      sessionStorage.setItem('dk_iqc_open_invalid_dates', '1');
    } catch { }
    onNavigateTab('quality_inspection_records');
    setTimeout(() => {
      try {
        window.dispatchEvent(new CustomEvent('dk_iqc_open_invalid_dates'));
      } catch { }
    }, 80);
  };

  useEffect(() => {
    if (!showExportMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showExportMenu]);

  // Sync mode when user clicks sidebar
  useEffect(() => {
    setPeriodType(initialPeriodType);
    if (initialPeriodType === 'week') {
      setYear(currentIso.isoYear);
      setPeriodValue(currentIso.isoWeek);
    } else if (initialPeriodType === 'month') {
      setYear(now.getFullYear());
      setPeriodValue(now.getMonth() + 1);
    }
  }, [initialPeriodType, currentIso.isoYear, currentIso.isoWeek, now]);

  // Dynamic year options based on actual data + current year window
  const yearOptions = useMemo(() => {
    const years = new Set<number>([now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]);
    const scan = (dates: (string | undefined)[]) => {
      for (const s of dates) {
        const d = parseFlexibleDate(s);
        if (d) years.add(d.getFullYear());
      }
    };
    scan(dataset.oqcRecords.map((r) => r.date));
    scan(dataset.iqcRecords.map((r) => r.date));
    scan(dataset.defects.map((r) => r.defectDate));
    scan(dataset.partEvaluations.map((r) => r.receivedDate));
    scan(dataset.dailyLogs.map((r) => r.date));
    return Array.from(years).sort((a, b) => b - a);
  }, [dataset, now]);

  const weeksInYear = useMemo(() => {
    const count = getIsoWeeksInYear(year);
    return Array.from({ length: count }, (_, idx) => {
      const week = idx + 1;
      const { start, end } = getIsoWeekRange(year, week);
      return {
        week,
        label: `Tuần ${String(week).padStart(2, '0')} (${formatDateShortVi(start).slice(0, 5)} – ${formatDateShortVi(end).slice(0, 5)})`
      };
    });
  }, [year]);

  const period = useMemo(
    () => getPeriodDescriptor(enginePeriodType, year, periodValue),
    [enginePeriodType, year, periodValue]
  );

  const snapshot = useMemo(() => buildReportSnapshot(dataset, period), [dataset, period]);

  // Note Modal state
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteSummary, setNoteSummary] = useState('');
  const [noteHighlights, setNoteHighlights] = useState('');
  const [noteNextActions, setNoteNextActions] = useState('');

  const openNoteModal = () => {
    setNoteSummary(snapshot.note?.summary || '');
    setNoteHighlights(snapshot.note?.highlights || '');
    setNoteNextActions(snapshot.note?.nextActions || '');
    setShowNoteModal(true);
  };

  const handleSaveNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteSummary.trim()) {
      onToast('Vui lòng nhập nội dung nhận xét chung của QLCL.', 'error');
      return;
    }
    const existing = snapshot.note;
    const payload: ReportNote = {
      id: existing?.id || period.id,
      periodType: period.type,
      year: period.year,
      isoWeek: period.type === 'week' ? period.value : undefined,
      month: period.type === 'month' ? period.value : undefined,
      summary: noteSummary.trim(),
      highlights: noteHighlights.trim(),
      nextActions: noteNextActions.trim(),
      author: authorName || 'QLCL',
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const ok = onSaveNote(payload);
    if (ok) {
      setShowNoteModal(false);
      onToast(`Đã lưu nhận xét QLCL cho ${period.label}`, 'success');
    }
  };

  const handleDeleteCurrentNote = () => {
    if (!snapshot.note) return;
    onDeleteNote(snapshot.note.id);
    setShowNoteModal(false);
    onToast(`Đã xóa nhận xét cho ${period.label}`, 'info');
  };

  const handleModeChange = (nextType: ReportHubMode) => {
    setPeriodType(nextType);
    if (nextType === 'week') {
      setYear(currentIso.isoYear);
      setPeriodValue(currentIso.isoWeek);
    } else if (nextType === 'month') {
      setYear(now.getFullYear());
      setPeriodValue(now.getMonth() + 1);
    }
  };

  const handleStep = (delta: -1 | 1) => {
    const next = stepPeriod(enginePeriodType, year, periodValue, delta);
    setYear(next.year);
    setPeriodValue(next.value);
  };

  const handleOpenPeriodGmail = () => {
    const text = buildSummaryCopyText(snapshot);
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const bodyHtml = `<div style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6; max-width: 720px;">
      <div style="background: #1e3a8a; color: #ffffff; padding: 12px 16px; border-radius: 8px 8px 0 0;">
        <div style="font-size: 14px; font-weight: 800;">CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — PHÒNG QLCL (DK QMS)</div>
        <div style="font-size: 12px; opacity: 0.9;">Báo cáo Chất lượng ${period.label} (${period.rangeLabel})</div>
      </div>
      <div style="border: 1px solid #cbd5e1; border-top: 0; padding: 14px 16px; border-radius: 0 0 8px 8px; background: #ffffff;">
        <pre style="font-family: Arial, sans-serif; white-space: pre-wrap; margin: 0; font-size: 13px; color: #0f172a;">${escaped}</pre>
      </div>
    </div>`;
    setGmailModalPreset({
      subject: `[DKBike QMS] Báo cáo chất lượng ${period.label} (${period.rangeLabel})`,
      bodyHtml,
      triggerKey: Date.now()
    });
  };

  const handleResetCurrent = () => {
    if (periodType === 'week') {
      setYear(currentIso.isoYear);
      setPeriodValue(currentIso.isoWeek);
    } else {
      setYear(now.getFullYear());
      setPeriodValue(now.getMonth() + 1);
    }
  };

  const handleCopySummary = async () => {
    const text = buildSummaryCopyText(snapshot);
    try {
      await navigator.clipboard.writeText(text);
      onToast('Đã copy tóm tắt báo cáo (sẵn sàng dán vào Zalo).', 'success');
    } catch {
      onToast('Không thể truy cập clipboard trên trình duyệt này.', 'error');
    }
  };

  const qFilter = searchQuery.trim().toLowerCase();
  const { qIndex, kpis, production, market, capaEco, work, qcTools } = snapshot;

  const tabs: { id: ReportSubTab; label: string }[] = [
    { id: 'overview', label: 'Tổng quan' },
    { id: 'production', label: 'SX & Chất lượng' },
    { id: 'market', label: 'Thị trường & LK' },
    { id: 'capa_eco', label: 'CAPA & ECO' },
    { id: 'work', label: 'Công việc' },
    { id: 'qc_tools', label: 'Công cụ QC (4)' }
  ];

  const renderQlclNoteCard = (extraClass = '') => (
    <div
      className={`bg-white rounded-2xl border-2 border-blue-300 p-5 shadow-sm flex flex-col justify-between ${extraClass}`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <span className="text-base font-extrabold text-slate-900">
              Nhận xét & Kết luận QLCL
            </span>
          </div>
          <button
            type="button"
            onClick={openNoteModal}
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
          >
            {snapshot.note ? 'Sửa nhận xét' : 'Viết nhận xét'}
          </button>
        </div>

        {snapshot.note ? (
          <div className="space-y-2 text-sm text-slate-800">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 font-medium">
              {snapshot.note.summary}
            </div>
            {snapshot.note.highlights && (
              <div className="text-xs text-slate-700">
                <span className="font-bold text-emerald-700">Điểm nhấn: </span>
                {snapshot.note.highlights}
              </div>
            )}
            {snapshot.note.nextActions && (
              <div className="text-xs text-slate-700">
                <span className="font-bold text-blue-700">Kế hoạch kỳ tới: </span>
                {snapshot.note.nextActions}
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500 text-center">
            Chưa có nhận xét QLCL cho {period.label}. Bấm <strong>Viết nhận xét</strong> để bổ sung kết luận trước khi xuất báo cáo.
          </div>
        )}
      </div>

      {snapshot.note && (
        <div className="pt-3 mt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Người lập: {snapshot.note.author}</span>
          <span>Cập nhật: {new Date(snapshot.note.updatedAt).toLocaleString('vi-VN')}</span>
        </div>
      )}
    </div>
  );

  const isPeriodReport = periodType === 'week' || periodType === 'month';

  return (
    <div
      id={
        periodType === 'overview'
          ? 'view_dashboard_content'
          : periodType === 'day'
            ? 'view_daily_gmail_reports_content'
            : periodType === 'week'
              ? 'view_weekly_reports_content'
              : 'view_monthly_reports_content'
      }
      className="space-y-4 pb-10"
    >
      {/* Top Control & Action Bar */}
      <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Mode (Tổng quan / Theo ngày / Theo Tuần / Theo Tháng) & Period Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-xl border-2 border-slate-300 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => handleModeChange('overview')}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-bold transition cursor-pointer ${
                  periodType === 'overview'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                Tổng quan
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('day')}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-bold transition cursor-pointer ${
                  periodType === 'day'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                Theo ngày
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('week')}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-bold transition cursor-pointer ${
                  periodType === 'week'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                Theo Tuần
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('month')}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-bold transition cursor-pointer ${
                  periodType === 'month'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                Theo Tháng
              </button>
            </div>

            {isPeriodReport && (
              <>
                <select
                  value={year}
                  onChange={(e) => {
                    const nextY = Number(e.target.value);
                    setYear(nextY);
                    if (periodType === 'week') {
                      const maxW = getIsoWeeksInYear(nextY);
                      if (periodValue > maxW) setPeriodValue(maxW);
                    }
                  }}
                  aria-label="Chọn năm báo cáo"
                  className="px-3 py-2 min-h-[42px] sm:min-h-0 rounded-xl border-2 border-slate-300 bg-white text-base sm:text-sm font-bold text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      Năm {y}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center gap-1 max-w-full">
                  <button
                    type="button"
                    onClick={() => handleStep(-1)}
                    title="Kỳ trước"
                    className="min-h-[42px] min-w-[40px] sm:min-h-0 sm:min-w-0 p-2 rounded-xl border-2 border-slate-300 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-center shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {periodType === 'week' ? (
                    <select
                      value={period.value}
                      onChange={(e) => setPeriodValue(Number(e.target.value))}
                      aria-label="Chọn tuần ISO"
                      className="px-3 py-2 min-h-[42px] sm:min-h-0 rounded-xl border-2 border-slate-300 bg-white text-base sm:text-sm font-bold text-slate-800 focus:border-blue-600 focus:outline-none min-w-0 max-w-[230px] sm:max-w-[250px]"
                    >
                      {weeksInYear.map((w) => (
                        <option key={w.week} value={w.week}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={period.value}
                      onChange={(e) => setPeriodValue(Number(e.target.value))}
                      aria-label="Chọn tháng"
                      className="px-3 py-2 min-h-[42px] sm:min-h-0 rounded-xl border-2 border-slate-300 bg-white text-base sm:text-sm font-bold text-slate-800 focus:border-blue-600 focus:outline-none"
                    >
                      {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                        <option key={m} value={m}>
                          Tháng {String(m).padStart(2, '0')}/{year}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => handleStep(1)}
                    title="Kỳ sau"
                    className="min-h-[42px] min-w-[40px] sm:min-h-0 sm:min-w-0 p-2 rounded-xl border-2 border-slate-300 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-center shrink-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleResetCurrent}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] sm:min-h-0 rounded-xl border-2 border-slate-300 bg-slate-50 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Calendar className="w-3.5 h-3.5" /> Kỳ hiện tại
                </button>
              </>
            )}
          </div>

          {/* Right: Unified Export Dropdown for Week/Month */}
          {isPeriodReport && (
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setShowExportMenu((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-blue-600 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-xs transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Xuất</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
              </button>

              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl border-2 border-slate-200 shadow-lg py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportReportToExcel(snapshot, onToast);
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm font-bold text-slate-800 hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Xuất Excel (Báo cáo)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportReportAndPlanningToExcel(snapshot, dataset, onToast);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-blue-50 flex items-start gap-2 cursor-pointer border-y border-slate-100"
                  >
                    <FileText className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-extrabold text-blue-800">Excel Báo cáo + Kế hoạch</div>
                      <div className="text-[11px] font-medium text-slate-500">
                        4 sheet BC + 3 sheet KH {periodType === 'week' ? 'tuần tới' : 'tháng tới'}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      printReportA4(snapshot, onToast);
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm font-bold text-slate-800 hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>In / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      handleCopySummary();
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm font-bold text-slate-800 hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-slate-600 shrink-0" />
                    <span>Copy</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Period Banner & Sub-Tabs (chỉ hiện ở Theo Tuần / Theo Tháng) */}
        {isPeriodReport && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-extrabold text-slate-900 text-sm">{period.label}</span>
              <span>({period.rangeLabel} — Chuẩn ISO 8601)</span>
            </div>

            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto whitespace-nowrap w-full sm:w-auto pb-1 sm:pb-0">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`shrink-0 min-h-[40px] sm:min-h-0 px-3.5 py-1.5 rounded-xl text-sm font-bold border-2 transition cursor-pointer ${
                    subTab === t.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {periodType === 'overview' ? (
        <div className="space-y-4">{overviewContent}</div>
      ) : periodType === 'day' ? (
        <GmailManager
          embeddedMode
          dailyLogs={dataset.dailyLogs}
          staff={staff}
          capas={dataset.capas}
          oqcRecords={oqcRecords}
          oqcColorChanges={oqcColorChanges}
          initialSenderName={senderName}
          initialSenderEmail={senderEmail}
        />
      ) : (
        <>

      {/* ==================== TAB 1: TỔNG QUAN ==================== */}
      {subTab === 'overview' && (
        <div className="space-y-4">
          {/* Q-Index + Note Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Q-Index Card */}
            <div className="lg:col-span-7 bg-white rounded-2xl border-2 border-slate-300 p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <QIndexGauge score={qIndex.score} grade={qIndex.grade} />
                <div className="flex-1 w-full space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-base font-extrabold text-slate-900">
                      Chỉ số chất lượng tổng hợp (Q-Index)
                    </div>
                    <span className="text-xs font-bold text-slate-500">
                      Trọng số hiệu lực: {qIndex.activeWeightSum}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{qIndex.formulaText}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {qIndex.components.map((c) => (
                      <div
                        key={c.key}
                        className="flex items-center justify-between px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-800">{c.label}</span>
                          <span className="text-slate-500 ml-1">({c.weight}%)</span>
                          <div className="text-[11px] text-slate-500">{c.detail}</div>
                        </div>
                        <span
                          className={`text-sm font-extrabold ${
                            c.score === null
                              ? 'text-slate-400'
                              : c.score >= 85
                                ? 'text-emerald-700'
                                : c.score >= 70
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                          }`}
                        >
                          {c.score === null ? '--' : `${c.score.toFixed(0)}đ`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* QLCL Note Card */}
            {renderQlclNoteCard('lg:col-span-5')}
          </div>

          {/* Missing Date Warning */}
          {snapshot.missingDateCount > 0 && (() => {
            const invalidIqcCount = snapshot.missingDateRecords.filter((m) => m.source === 'IQC').length;
            return (
              <div className="bg-amber-50 border-2 border-amber-200 rounded-xl px-4 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-extrabold">Lưu ý dữ liệu:</span> Có{' '}
                  <strong>{snapshot.missingDateCount}</strong> bản ghi thiếu hoặc sai định dạng ngày nên không thể xếp vào kỳ báo cáo này (
                  {snapshot.missingDateRecords
                    .slice(0, 4)
                    .map((m) => `${m.source}: ${m.code}`)
                    .join(', ')}
                  {snapshot.missingDateCount > 4 ? `, ...` : ''}).
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMissingDateSourceFilter('ALL');
                      setShowMissingDateModal(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px] cursor-pointer transition"
                  >
                    Xem chi tiết ({snapshot.missingDateCount})
                  </button>
                  {invalidIqcCount > 0 && (
                    <button
                      type="button"
                      onClick={jumpToInvalidIqcRecords}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer transition"
                      title="Mở phân hệ IQC và lọc sẵn các phiếu bị thiếu/sai định dạng ngày để xử lý"
                    >
                      Mở IQC lỗi ngày ({invalidIqcCount}) ↗
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 8 Large-Number KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-slate-500">Tỷ lệ đạt OQC</div>
              <div className="mt-1 text-3xl font-extrabold text-slate-900">
                {kpis.oqcYield.total > 0 ? `${kpis.oqcYield.current.toFixed(1)}%` : '--'}
              </div>
              <div className="text-xs text-slate-600 mt-1">
                Đạt {kpis.oqcYield.passed}/{kpis.oqcYield.total} xe | Lỗi: {kpis.oqcYield.failed}
              </div>
              <div className="mt-2">
                <DeltaBadge delta={kpis.oqcYield.delta} />
              </div>
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-slate-500">Tỷ lệ đạt lô IQC</div>
              <div className="mt-1 text-3xl font-extrabold text-slate-900">
                {kpis.iqcPassRate.total > 0 ? `${kpis.iqcPassRate.current.toFixed(1)}%` : '--'}
              </div>
              <div className="text-xs text-slate-600 mt-1">
                Đạt {kpis.iqcPassRate.passed}/{kpis.iqcPassRate.total} lô | Lỗi: {kpis.iqcPassRate.failed}
              </div>
              <div className="mt-2">
                <DeltaBadge delta={kpis.iqcPassRate.delta} />
              </div>
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-slate-500">Xử lý PQC</div>
              <div className="mt-1 text-3xl font-extrabold text-slate-900">
                {kpis.pqcResolveRate.total > 0 ? `${kpis.pqcResolveRate.current.toFixed(1)}%` : '--'}
              </div>
              <div className="text-xs text-slate-600 mt-1">
                Đã xử lý {kpis.pqcResolveRate.resolved}/{kpis.pqcResolveRate.total} điểm
              </div>
              <div className="mt-2">
                <DeltaBadge delta={kpis.pqcResolveRate.delta} />
              </div>
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-slate-500">Xử lý Thị trường</div>
              <div className="mt-1 text-3xl font-extrabold text-slate-900">
                {kpis.marketResolveRate.total > 0
                  ? `${kpis.marketResolveRate.current.toFixed(1)}%`
                  : '--'}
              </div>
              <div className="text-xs text-slate-600 mt-1">
                Đóng {kpis.marketResolveRate.resolved}/{kpis.marketResolveRate.total} | Lỗi A:{' '}
                <span className={kpis.marketResolveRate.sevA > 0 ? 'font-bold text-rose-700' : ''}>
                  {kpis.marketResolveRate.sevA}
                </span>
              </div>
              <div className="mt-2">
                <DeltaBadge delta={kpis.marketResolveRate.delta} />
              </div>
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-slate-500">LK lỗi thẩm định</div>
              <div className="mt-1 text-3xl font-extrabold text-slate-900">
                {kpis.partEvalQty.current}
                <span className="text-base font-bold text-slate-500 ml-1">chiếc</span>
              </div>
              <div className="text-xs text-slate-600 mt-1">
                {kpis.partEvalQty.records} biên bản | NCC {kpis.partEvalQty.nccPct.toFixed(0)}%
              </div>
              <div className="mt-2">
                <DeltaBadge delta={kpis.partEvalQty.delta} unit=" chiếc" inverseGood />
              </div>
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-slate-500">CAPA mở / Quá hạn</div>
              <div className="mt-1 text-3xl font-extrabold text-slate-900">
                {kpis.capaOpen.total}
                <span className="text-lg font-extrabold text-rose-600 ml-2">
                  ({kpis.capaOpen.overdue} trễ)
                </span>
              </div>
              <div className="text-xs text-slate-600 mt-1">
                Đóng kỳ này: {kpis.capaOpen.closedInPeriod} | Hiệu quả: {kpis.capaOpen.effectiveCount}
              </div>
              <div className="mt-2 text-xs font-semibold text-slate-500">
                Theo dõi khắc phục phòng ngừa
              </div>
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-slate-500">Tuân thủ Báo ngày</div>
              <div className="mt-1 text-3xl font-extrabold text-slate-900">
                {kpis.dailyCompliance.total > 0
                  ? `${kpis.dailyCompliance.current.toFixed(1)}%`
                  : '--'}
              </div>
              <div className="text-xs text-slate-600 mt-1">
                Xong {kpis.dailyCompliance.completed}/{kpis.dailyCompliance.total} việc | Tồn kỳ trước:{' '}
                {kpis.dailyCompliance.pendingCount}
              </div>
              <div className="mt-2">
                <DeltaBadge delta={kpis.dailyCompliance.delta} />
              </div>
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-slate-500">Chi phí COPQ</div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">
                {kpis.copqAmount.current.toLocaleString('vi-VN')} đ
              </div>
              <div className="text-xs text-slate-600 mt-1">
                {periodType === 'week'
                  ? `Tổng tháng T${period.start.getMonth() + 1}/${period.start.getFullYear()} (nhập theo tháng)`
                  : `Kỳ trước: ${kpis.copqAmount.previous.toLocaleString('vi-VN')} đ`}
              </div>
              <div className="mt-2">
                {periodType === 'week' ? (
                  <span className="text-xs font-semibold text-slate-500">
                    Dữ liệu COPQ thống kê theo tháng
                  </span>
                ) : (
                  <DeltaBadge delta={kpis.copqAmount.delta} unit="đ" inverseGood />
                )}
              </div>
            </div>
          </div>

          {/* Điểm sáng - Cảnh báo - Việc cần làm */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border-2 border-emerald-300 p-4 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-800 mb-3">
                <CheckCircle2 className="w-4 h-4" /> Điểm sáng trong kỳ ({snapshot.highlights.length})
              </div>
              <div className="space-y-2">
                {snapshot.highlights.length > 0 ? (
                  snapshot.highlights.map((h) => (
                    <div key={h.id} className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-xs font-bold text-emerald-900">{h.title}</div>
                      <div className="text-xs text-emerald-700 mt-0.5">{h.detail}</div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">Chưa có điểm sáng nổi bật trong kỳ này.</p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border-2 border-rose-300 p-4 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-extrabold text-rose-800 mb-3">
                <AlertTriangle className="w-4 h-4" /> Cảnh báo chất lượng ({snapshot.warnings.length})
              </div>
              <div className="space-y-2">
                {snapshot.warnings.length > 0 ? (
                  snapshot.warnings.map((w) => (
                    <div key={w.id} className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-rose-900">{w.title}</span>
                        {w.targetTab && (
                          <button
                            type="button"
                            onClick={() => onNavigateTab(w.targetTab!)}
                            className="text-[11px] font-bold text-blue-700 hover:underline inline-flex items-center gap-0.5 shrink-0"
                          >
                            Mở <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="text-xs text-rose-700 mt-0.5">{w.detail}</div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">Không có cảnh báo bất thường trong kỳ.</p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border-2 border-amber-300 p-4 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-extrabold text-amber-800 mb-3">
                <ArrowRight className="w-4 h-4" /> Việc cần làm ngay ({snapshot.recommendedActions.length})
              </div>
              <div className="space-y-2">
                {snapshot.recommendedActions.length > 0 ? (
                  snapshot.recommendedActions.map((a) => (
                    <div key={a.id} className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-900">{a.title}</span>
                        {a.targetTab && (
                          <button
                            type="button"
                            onClick={() => onNavigateTab(a.targetTab!)}
                            className="text-[11px] font-bold text-blue-700 hover:underline inline-flex items-center gap-0.5 shrink-0"
                          >
                            Xử lý <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="text-xs text-amber-800 mt-0.5">{a.detail}</div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">Không có tồn đọng khẩn cấp trong kỳ.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: SX & CHẤT LƯỢNG ==================== */}
      {subTab === 'production' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* OQC by Model */}
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-3">
                OQC theo Dòng xe (Tỷ lệ đạt)
              </div>
              {production.oqcByModel.length === 0 ? (
                <p className="text-xs text-slate-500">Không phát sinh dữ liệu OQC trong kỳ.</p>
              ) : (
                <div className="space-y-2">
                  {production.oqcByModel.slice(0, 8).map((m) => (
                    <div
                      key={m.name}
                      className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{m.name}</div>
                        <div className="text-slate-500">
                          Kiểm: {m.count} xe | Lỗi: {m.failed || 0}
                        </div>
                      </div>
                      <span
                        className={`text-sm font-extrabold ${
                          m.rate >= 95
                            ? 'text-emerald-700'
                            : m.rate >= 88
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {m.rate.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* OQC Root Causes */}
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-3">
                OQC Lỗi theo Nguồn gốc
              </div>
              {production.oqcByRootCause.length === 0 ? (
                <p className="text-xs text-slate-500">Không phát sinh xe lỗi OQC trong kỳ.</p>
              ) : (
                <div className="space-y-2">
                  {production.oqcByRootCause.map((r) => (
                    <div
                      key={r.name}
                      className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <span className="font-bold text-slate-800">{r.name}</span>
                      <span className="font-extrabold text-rose-700">
                        {r.count} xe ({r.pct.toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* IQC by Supplier */}
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-3">
                IQC theo Nhà cung cấp
              </div>
              {production.iqcBySupplier.length === 0 ? (
                <p className="text-xs text-slate-500">Không phát sinh phiếu IQC trong kỳ.</p>
              ) : (
                <div className="space-y-2">
                  {production.iqcBySupplier.slice(0, 8).map((s) => (
                    <div
                      key={s.name}
                      className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{s.name}</div>
                        <div className="text-slate-500">
                          {s.count} lô | Lỗi: {s.failed || 0}
                        </div>
                      </div>
                      <span
                        className={`text-sm font-extrabold ${
                          s.rate >= 95 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {s.rate.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Search Toggle + Failed OQC Table */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-slate-900">
                Danh sách xe lỗi OQC trong kỳ ({production.oqcFailedRecords.length})
              </div>
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Filter className="w-3.5 h-3.5" /> {showFilters ? 'Ẩn lọc' : 'Hiện bộ lọc'}
              </button>
            </div>
            {showFilters && (
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo dòng xe, LSX, số khung, lỗi..."
                className="w-full sm:w-80 px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm focus:border-blue-600 focus:outline-none"
              />
            )}
            {/* Mobile Card View (<768px) */}
            <div className="md:hidden space-y-2.5">
              {(() => {
                const filteredFailed = production.oqcFailedRecords
                  .filter(
                    (r) =>
                      !qFilter ||
                      `${r.model} ${r.lsx} ${r.serialNo} ${r.chassisNo} ${r.defectDetail}`
                        .toLowerCase()
                        .includes(qFilter)
                  )
                  .slice(0, 40);
                if (filteredFailed.length === 0) {
                  return (
                    <div className="p-4 text-center text-sm text-slate-500 border border-slate-200 rounded-xl">
                      Không phát sinh xe lỗi OQC trong kỳ.
                    </div>
                  );
                }
                return filteredFailed.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900">{r.model}</span>
                      <span className="text-xs font-mono text-slate-500">{formatDateStrVi(r.date)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold text-slate-700">LSX: {r.lsx || '--'}</span>
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-slate-700">{r.serialNo || r.chassisNo || '--'}</span>
                      {r.rootCause && (
                        <span className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 font-bold text-rose-700">{r.rootCause}</span>
                      )}
                    </div>
                    <div className="text-slate-800">{r.defectDetail || r.defectCauseDetail || '--'}</div>
                    {r.treatment && (
                      <div className="text-xs text-slate-600">
                        <strong className="text-slate-800">Xử lý:</strong> {r.treatment}
                      </div>
                    )}
                  </div>
                ));
              })()}
            </div>

            {/* Desktop Table View (>=768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="p-2 font-bold">Ngày</th>
                    <th className="p-2 font-bold">LSX</th>
                    <th className="p-2 font-bold">Dòng xe</th>
                    <th className="p-2 font-bold">Số khung/Serial</th>
                    <th className="p-2 font-bold">Nguồn gốc</th>
                    <th className="p-2 font-bold">Chi tiết lỗi</th>
                    <th className="p-2 font-bold">Xử lý</th>
                  </tr>
                </thead>
                <tbody>
                  {production.oqcFailedRecords
                    .filter(
                      (r) =>
                        !qFilter ||
                        `${r.model} ${r.lsx} ${r.serialNo} ${r.chassisNo} ${r.defectDetail}`
                          .toLowerCase()
                          .includes(qFilter)
                    )
                    .slice(0, 40)
                    .map((r) => (
                      <tr key={r.id} className="border-b border-slate-200 hover:bg-slate-50">
                        <td className="p-2 whitespace-nowrap">{formatDateStrVi(r.date)}</td>
                        <td className="p-2 font-semibold">{r.lsx || '--'}</td>
                        <td className="p-2 font-bold text-slate-900">{r.model}</td>
                        <td className="p-2 font-mono">{r.serialNo || r.chassisNo || '--'}</td>
                        <td className="p-2">{r.rootCause || '--'}</td>
                        <td className="p-2">{r.defectDetail || r.defectCauseDetail || '--'}</td>
                        <td className="p-2">{r.treatment || '--'}</td>
                      </tr>
                    ))}
                  {production.oqcFailedRecords.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-4 text-center text-slate-500">
                        Không phát sinh xe lỗi OQC trong kỳ.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: THỊ TRƯỜNG & LINH KIỆN LỖI ==================== */}
      {subTab === 'market' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Market by Model */}
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-3">
                Phản ánh thị trường theo Dòng xe
              </div>
              {market.defectsByModel.length === 0 ? (
                <p className="text-xs text-slate-500">Không phát sinh phản ánh trong kỳ.</p>
              ) : (
                <div className="space-y-2">
                  {market.defectsByModel.slice(0, 8).map((m) => (
                    <div
                      key={m.name}
                      className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <span className="font-bold text-slate-900">{m.name}</span>
                      <span className="font-extrabold text-slate-900">
                        {m.count} ({m.pct.toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top Failing Parts (BM-KTTD-01) */}
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-3">
                Top linh kiện lỗi (BM-KTTD-01)
              </div>
              {market.topFailingParts.length === 0 ? (
                <p className="text-xs text-slate-500">Không phát sinh biên bản thẩm định trong kỳ.</p>
              ) : (
                <div className="space-y-2">
                  {market.topFailingParts.slice(0, 8).map((p) => (
                    <div
                      key={p.name}
                      className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <span className="font-bold text-slate-900">{p.name}</span>
                      <span className="font-extrabold text-blue-700">
                        {p.count} chiếc ({p.pct.toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Part Root Cause Breakdown */}
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-3">
                Phân loại nguyên nhân gốc & Xử lý
              </div>
              <div className="space-y-2">
                {market.partsByCause.map((c) => (
                  <div
                    key={c.cause}
                    className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                  >
                    <span className="font-bold text-slate-800">{c.cause}</span>
                    <span className="font-extrabold text-slate-900">
                      {c.qty} chiếc ({c.pct.toFixed(1)}%)
                    </span>
                  </div>
                ))}
                {market.partsByCause.length === 0 && (
                  <p className="text-xs text-slate-500">Chưa có dữ liệu thẩm định linh kiện.</p>
                )}
              </div>
            </div>
          </div>

          {/* Part Evaluations Detail Table */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
            <div className="text-sm font-extrabold text-slate-900 mb-3">
              Chi tiết thẩm định linh kiện lỗi trong kỳ ({market.partEvalsInPeriod.length} biên bản)
            </div>
            {/* Mobile Card View (<768px) */}
            <div className="md:hidden space-y-2.5">
              {market.partEvalsInPeriod.length === 0 ? (
                <div className="p-4 text-center text-sm text-slate-500 border border-slate-200 rounded-xl">
                  Không phát sinh biên bản thẩm định linh kiện trong kỳ.
                </div>
              ) : (
                market.partEvalsInPeriod.slice(0, 40).map((p) => (
                  <div key={p.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-slate-900">{p.partName}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {p.id} • {formatDateStrVi(p.receivedDate)}
                        </div>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-mono text-xs font-extrabold text-blue-800">
                        SL: {p.quantity || 1}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      {[p.model, p.dealer, p.supplierName].filter(Boolean).join(' • ') || '--'}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800">{p.rootCauseCategory}</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">{p.resolution}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table View (>=768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="p-2 font-bold">Ngày</th>
                    <th className="p-2 font-bold">Mã BB</th>
                    <th className="p-2 font-bold">Linh kiện</th>
                    <th className="p-2 font-bold text-right">SL</th>
                    <th className="p-2 font-bold">Dòng xe / Đại lý / NCC</th>
                    <th className="p-2 font-bold">Nguyên nhân</th>
                    <th className="p-2 font-bold">Phương án XL</th>
                  </tr>
                </thead>
                <tbody>
                  {market.partEvalsInPeriod.slice(0, 40).map((p) => (
                    <tr key={p.id} className="border-b border-slate-200 hover:bg-slate-50">
                      <td className="p-2 whitespace-nowrap">{formatDateStrVi(p.receivedDate)}</td>
                      <td className="p-2 font-mono font-bold">{p.id}</td>
                      <td className="p-2 font-bold text-slate-900">{p.partName}</td>
                      <td className="p-2 text-right font-extrabold">{p.quantity || 1}</td>
                      <td className="p-2">
                        {[p.model, p.dealer, p.supplierName].filter(Boolean).join(' • ') || '--'}
                      </td>
                      <td className="p-2">{p.rootCauseCategory}</td>
                      <td className="p-2">{p.resolution}</td>
                    </tr>
                  ))}
                  {market.partEvalsInPeriod.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-4 text-center text-slate-500">
                        Không phát sinh biên bản thẩm định linh kiện trong kỳ.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: CAPA & ECO ==================== */}
      {subTab === 'capa_eco' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-extrabold text-slate-900">
                CAPA quá hạn & Đang mở ({capaEco.overdueCapas.length} quá hạn)
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('tasks')}
                className="text-xs font-bold text-blue-700 hover:underline"
              >
                Mở phân hệ CAPA →
              </button>
            </div>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {(() => {
                const seen = new Set<string>();
                const mergedCapas = [...capaEco.capasInPeriod, ...capaEco.openCapas].filter((c, i) => {
                  const k = String(c.CAPAID || c.id || `capa-${i}`);
                  if (seen.has(k)) return false;
                  seen.add(k);
                  return true;
                });
                if (mergedCapas.length === 0) {
                  return <p className="text-xs text-slate-500">Không phát sinh hồ sơ CAPA mở hoặc đến hạn trong kỳ.</p>;
                }
                return mergedCapas.map((c) => {
                  const isOverdue = capaEco.overdueCapas.some((o) => (o.CAPAID || o.id) === (c.CAPAID || c.id));
                  return (
                    <div
                      key={c.CAPAID || c.id}
                      className={`p-3 rounded-xl border text-xs ${
                        isOverdue ? 'border-rose-300 bg-rose-50' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-900">
                          {c.CAPAID || c.id} — {c.title || c.Issue || c.issue || '--'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold ${
                            isOverdue ? 'bg-rose-200 text-rose-900' : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {isOverdue ? 'Quá hạn' : c.status || c.Status || '--'}
                        </span>
                      </div>
                      <div className="text-slate-600 mt-1">
                        Phụ trách: {c.owner || c.Owner || c.assignee || '--'} | Hạn: {formatDateStrVi(c.dueDate || c.DueDate || c.targetDate)}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-extrabold text-slate-900">
                Thay đổi kỹ thuật (ECO) trong kỳ ({capaEco.ecosInPeriod.length})
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('ecos')}
                className="text-xs font-bold text-blue-700 hover:underline"
              >
                Mở phân hệ ECO →
              </button>
            </div>
            <div className="space-y-2">
              {capaEco.ecosInPeriod.map((e) => (
                <div key={e.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900">
                      {e.ecrId || e.id} — {e.content || e.component}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-bold">
                      {e.status}
                    </span>
                  </div>
                  <div className="text-slate-600 mt-1">
                    Nhóm: {e.category || '--'} | Áp dụng: {formatDateStrVi(e.applyDate)}
                  </div>
                </div>
              ))}
              {capaEco.ecosInPeriod.length === 0 && (
                <p className="text-xs text-slate-500">Không phát sinh ECO mới trong kỳ.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 5: CÔNG VIỆC ==================== */}
      {subTab === 'work' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Card 1: Công việc tồn đọng từ kỳ liền trước (cho phép Sửa & Đánh giá trực tiếp) */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-extrabold text-slate-900">
                Công việc tồn đọng từ {periodType === 'week' ? 'tuần trước' : 'tháng trước'} ({work.pendingDailyLogs.length})
              </div>
              <span className="text-[11px] font-semibold text-slate-500">
                {period.prev.label}
              </span>
            </div>
            {work.pendingByAssignee.length === 0 ? (
              <p className="text-xs text-slate-500">
                Không có công việc tồn đọng từ {periodType === 'week' ? 'tuần trước' : 'tháng trước'}.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {work.pendingByAssignee.map((a) => (
                  <div key={a.assignee} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-2">
                    <div className="flex items-center justify-between font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                      <span>{a.assignee}</span>
                      <span className="text-rose-700">{a.count} việc tồn</span>
                    </div>
                    <div className="space-y-1.5">
                      {a.items.map((item, idx) => (
                        <div
                          key={item.id || `${item.stt}-${idx}`}
                          className="bg-white border border-slate-200 rounded-lg p-2 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-slate-800 font-semibold">
                              <span className="text-slate-500 font-mono text-[11px]">[{formatDateStrVi(item.date)}]</span>{' '}
                              {item.content}
                            </div>
                            <div className="text-[11px] text-slate-500 flex flex-wrap gap-2">
                              <span>Tiến độ: <strong className="text-amber-700">{item.statusPercent || '0%'}</strong></span>
                              {item.note && <span>• Ghi chú: {item.note}</span>}
                            </div>
                            {item.evaluation && (
                              <div className="text-[11px] text-blue-800 bg-blue-50 border border-blue-100 rounded px-2 py-0.5 mt-1">
                                <strong>Đánh giá:</strong> {item.evaluation}
                              </div>
                            )}
                          </div>
                          {onUpdateDailyLog && (
                            <button
                              type="button"
                              onClick={() => setEditingDailyLog({ ...item })}
                              className="shrink-0 min-h-[40px] sm:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 sm:px-2 sm:py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer"
                              title="Sửa tiến độ & nhập Đánh giá"
                            >
                              <Pencil className="w-3.5 h-3.5 sm:w-3 sm:h-3" /> Sửa
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 2: Vấn đề PTSP phát sinh trong kỳ (từ dữ liệu thật dk_ptsp_models, không dữ liệu mẫu) */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-extrabold text-slate-900">
                Vấn đề PTSP phát sinh trong kỳ ({work.ptspIssuesInPeriod.length})
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('ptsp')}
                className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
              >
                Mở PTSP →
              </button>
            </div>
            {work.ptspIssuesInPeriod.length === 0 ? (
              <p className="text-xs text-slate-500">
                Không có vấn đề model nào phát sinh trong kỳ này từ phân hệ Phát triển sản phẩm.
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {work.ptspIssuesInPeriod.map((issue) => (
                  <div
                    key={issue.id}
                    className={`p-3 rounded-xl border text-xs ${
                      issue.status === 'Đã chốt'
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : issue.severity === 'A'
                          ? 'border-rose-200 bg-rose-50/60'
                          : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900">
                        {issue.modelName} {issue.partOrArea ? `— ${issue.partOrArea}` : ''}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                            issue.severity === 'A'
                              ? 'bg-rose-600 text-white'
                              : issue.severity === 'B'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          Mức {issue.severity}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            issue.status === 'Đã chốt'
                              ? 'bg-emerald-100 text-emerald-800'
                              : issue.status === 'Đang xử lý'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {issue.status}
                        </span>
                      </div>
                    </div>
                    <div className="text-slate-800 mt-1">{issue.description}</div>
                    <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-2">
                      <span>Bộ phận: <strong>{issue.ownerDept || '--'}</strong></span>
                      <span>• Phát sinh: {formatDateStrVi(issue.createdAt)}</span>
                      {issue.dueDate && <span>• Hạn: {formatDateStrVi(issue.dueDate)}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 3: Tác vụ từ Lập kế hoạch Chất lượng (cho phép Sửa & Đánh giá trực tiếp) */}
          <div className="lg:col-span-2 bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold text-slate-900">
                  Tác vụ từ Lập kế hoạch Chất lượng ({work.planningTasksInPeriod.length} việc trong kỳ • {work.planningTasksCompleted} hoàn thành
                  {work.planningTasksOverdue.length > 0
                    ? ` • ${work.planningTasksOverdue.length} tồn ${periodType === 'week' ? 'tuần trước' : 'tháng trước'}`
                    : ''})
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Đồng bộ 2 chiều với phân hệ Lập kế hoạch chất lượng — có thể sửa trực tiếp &amp; nhập Đánh giá ngay tại đây.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('quality_planning')}
                className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
              >
                Mở Lập kế hoạch chất lượng →
              </button>
            </div>

            {work.planningTasksInPeriod.length === 0 && work.planningTasksOverdue.length === 0 ? (
              <p className="text-xs text-slate-500">
                Chưa có tác vụ kế hoạch nào được lập cho kỳ báo cáo này.
              </p>
            ) : (
              <>
              {/* Mobile Card View (<768px) */}
              <div className="md:hidden space-y-2.5">
                {[
                  ...work.planningTasksInPeriod.map((t) => ({ task: t, isOverduePrev: false })),
                  ...work.planningTasksOverdue
                    .filter((o) => !work.planningTasksInPeriod.some((p) => p.id === o.id))
                    .map((t) => ({ task: t, isOverduePrev: true }))
                ].map(({ task, isOverduePrev }) => {
                  const sectionLabel: Record<string, string> = {
                    backlog: 'Tồn đọng',
                    capa: 'CAPA',
                    ptsp: 'PTSP',
                    coordination: 'Phối hợp',
                    eco: 'ECO'
                  };
                  const normStatus = normalizePlanningTaskStatus(task.status);
                  const statusLabel = getPlanningTaskStatusLabel(normStatus);
                  const statusCls =
                    normStatus === 'Completed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : isOverduePrev
                        ? 'bg-rose-100 text-rose-800'
                        : normStatus === 'In_Progress'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700';
                  const shortAssignee = task.assignee
                    ? task.assignee
                        .split(/[,;/|+&]+/)
                        .map((s: string) => {
                          const t = s.trim();
                          const lower = t.toLowerCase();
                          if (!t || lower.startsWith('phòng ') || lower.startsWith('ban ') || lower.startsWith('tổ ')) return t;
                          const parts = t.split(/\s+/);
                          return parts.length >= 2 ? parts[parts.length - 1] : t;
                        })
                        .filter(Boolean)
                        .join(', ')
                    : '--';
                  return (
                    <div key={task.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-300 text-xs font-extrabold text-slate-800">
                            {sectionLabel[task.section] || task.section}
                          </span>
                          {isOverduePrev && (
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-xs font-bold">
                              Tồn {periodType === 'week' ? 'tuần trước' : 'tháng trước'}
                            </span>
                          )}
                        </div>
                        <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-bold ${statusCls}`}>
                          {statusLabel}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-slate-900">{task.title}</div>
                      {(task as any).target && (
                        <div className="text-xs font-semibold text-blue-700">
                          Mục tiêu: {(task as any).target}
                        </div>
                      )}
                      {(task.modelOrSupplier || task.notes) && (
                        <div className="text-xs text-slate-600">
                          {[task.modelOrSupplier, task.notes].filter(Boolean).join(' • ')}
                        </div>
                      )}
                      {task.evaluation && (
                        <div className="text-xs text-blue-800 bg-blue-50 border border-blue-100 rounded-lg px-2.5 py-1.5">
                          <strong>Đánh giá:</strong> {task.evaluation}
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
                        <div className="text-slate-600">
                          <strong>{shortAssignee}</strong> • Hạn: {task.deadline ? formatDateStrVi(task.deadline) : task.week || '--'}
                        </div>
                        {onUpdatePlanningTask && (
                          <button
                            type="button"
                            onClick={() => setEditingPlanningTask({ ...task })}
                            className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Sửa
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View (>=768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 border-b border-slate-300">
                      <th className="p-2 text-left font-bold">Nhóm</th>
                      <th className="p-2 text-left font-bold">Nội dung tác vụ</th>
                      <th className="p-2 text-left font-bold">Phụ trách</th>
                      <th className="p-2 text-center font-bold">Hạn</th>
                      <th className="p-2 text-center font-bold">Trạng thái</th>
                      <th className="p-2 text-left font-bold">Đánh giá</th>
                      {onUpdatePlanningTask && <th className="p-2 text-center font-bold">Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ...work.planningTasksInPeriod.map((t) => ({ task: t, isOverduePrev: false })),
                      ...work.planningTasksOverdue
                        .filter((o) => !work.planningTasksInPeriod.some((p) => p.id === o.id))
                        .map((t) => ({ task: t, isOverduePrev: true }))
                    ].map(({ task, isOverduePrev }) => {
                      const sectionLabel: Record<string, string> = {
                        backlog: 'Tồn đọng',
                        capa: 'CAPA',
                        ptsp: 'PTSP',
                        coordination: 'Phối hợp',
                        eco: 'ECO'
                      };
                      const normStatus = normalizePlanningTaskStatus(task.status);
                      const statusLabel = getPlanningTaskStatusLabel(normStatus);
                      const statusCls =
                        normStatus === 'Completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : isOverduePrev
                            ? 'bg-rose-100 text-rose-800'
                            : normStatus === 'In_Progress'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700';
                      return (
                        <tr key={task.id} className="border-b border-slate-200 hover:bg-slate-50">
                          <td className="p-2 font-bold text-slate-800 whitespace-nowrap">
                            {sectionLabel[task.section] || task.section}
                            {isOverduePrev && (
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                                Tồn {periodType === 'week' ? 'tuần trước' : 'tháng trước'}
                              </span>
                            )}
                          </td>
                          <td className="p-2 text-slate-900">
                            <div className="font-semibold">{task.title}</div>
                            {(task as any).target && (
                              <div className="text-[11px] font-semibold text-blue-700 mt-0.5">
                                Mục tiêu: {(task as any).target}
                              </div>
                            )}
                            {(task.modelOrSupplier || task.notes) && (
                              <div className="text-[11px] text-slate-500">
                                {[task.modelOrSupplier, task.notes].filter(Boolean).join(' • ')}
                              </div>
                            )}
                          </td>
                          <td className="p-2 text-slate-700 whitespace-nowrap font-semibold" title={task.assignee || ''}>
                            {task.assignee
                              ? task.assignee
                                  .split(/[,;/|+&]+/)
                                  .map((s: string) => {
                                    const t = s.trim();
                                    const lower = t.toLowerCase();
                                    if (!t || lower.startsWith('phòng ') || lower.startsWith('ban ') || lower.startsWith('tổ ')) return t;
                                    const parts = t.split(/\s+/);
                                    return parts.length >= 2 ? parts[parts.length - 1] : t;
                                  })
                                  .filter(Boolean)
                                  .join(', ')
                              : '--'}
                          </td>
                          <td className="p-2 text-center text-slate-700 whitespace-nowrap">
                            {task.deadline ? formatDateStrVi(task.deadline) : task.week || '--'}
                          </td>
                          <td className="p-2 text-center whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${statusCls}`}>
                              {statusLabel}
                            </span>
                          </td>
                          <td className="p-2 text-slate-700 max-w-[220px]">
                            {task.evaluation ? (
                              <span className="text-blue-800 font-medium">{task.evaluation}</span>
                            ) : (
                              <span className="text-slate-400 italic">Chưa đánh giá</span>
                            )}
                          </td>
                          {onUpdatePlanningTask && (
                            <td className="p-2 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setEditingPlanningTask({ ...task })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" /> Sửa
                              </button>
                            </td>
                          )}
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
      )}

      {/* ==================== TAB 6: 4 CÔNG CỤ QC ==================== */}
      {subTab === 'qc_tools' && (
        <div className="space-y-4">
          {/* Tool 1: Phiếu kiểm tra (Check Sheet) */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
            <div className="text-sm font-extrabold text-slate-900 mb-2">
              1. Phiếu kiểm tra (Check Sheet) — Tần suất lỗi theo {periodType === 'week' ? 'Thứ' : 'Tuần'}
            </div>
            {/* Mobile Card View (<768px) */}
            <div className="md:hidden space-y-2.5">
              {qcTools.checkSheet.rows.length === 0 ? (
                <div className="p-4 text-center text-sm text-slate-500 border border-slate-200 rounded-xl">
                  Không phát sinh dữ liệu trong kỳ.
                </div>
              ) : (
                qcTools.checkSheet.rows.map((r) => (
                  <div key={r.label} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-slate-900">{r.label}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-mono text-xs font-extrabold">
                        Tổng: {r.total}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {qcTools.checkSheet.columns.map((col, i) => (
                        <span
                          key={col}
                          className={`px-2 py-0.5 rounded-md border text-xs font-mono ${
                            r.counts[i] > 0
                              ? 'bg-blue-50 border-blue-200 text-blue-800 font-bold'
                              : 'bg-white border-slate-200 text-slate-400'
                          }`}
                        >
                          {col}: {r.counts[i] || '-'}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table View (>=768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 border-b border-slate-300">
                    <th className="p-2 text-left font-bold">Nhóm lỗi</th>
                    {qcTools.checkSheet.columns.map((col) => (
                      <th key={col} className="p-2 text-right font-bold">
                        {col}
                      </th>
                    ))}
                    <th className="p-2 text-right font-extrabold">Tổng</th>
                  </tr>
                </thead>
                <tbody>
                  {qcTools.checkSheet.rows.map((r) => (
                    <tr key={r.label} className="border-b border-slate-200">
                      <td className="p-2 font-bold text-slate-900">{r.label}</td>
                      {r.counts.map((c, i) => (
                        <td
                          key={i}
                          className={`p-2 text-right ${c > 0 ? 'font-bold text-blue-700' : 'text-slate-400'}`}
                        >
                          {c || '-'}
                        </td>
                      ))}
                      <td className="p-2 text-right font-extrabold text-slate-900">{r.total}</td>
                    </tr>
                  ))}
                  {qcTools.checkSheet.rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={qcTools.checkSheet.columns.length + 2}
                        className="p-4 text-center text-slate-500"
                      >
                        Không phát sinh dữ liệu trong kỳ.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tool 2: Biểu đồ Pareto */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-2">
                2A. Pareto — Nhóm lỗi phát sinh (80/20)
              </div>
              <ParetoSvgChart items={qcTools.paretoDefects} />
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-2">
                2B. Pareto — Linh kiện lỗi thẩm định (BM-KTTD-01)
              </div>
              <ParetoSvgChart items={qcTools.paretoParts} />
            </div>
          </div>

          {/* Tool 3: Phân tầng (Stratification) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-3">
                3A. Phân tầng theo Dòng xe (OQC + Thị trường + LK)
              </div>
              {qcTools.stratificationByModel.length === 0 ? (
                <p className="text-xs text-slate-500">Không phát sinh dữ liệu phân tầng.</p>
              ) : (
                <div className="space-y-1.5">
                  {qcTools.stratificationByModel.slice(0, 8).map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <span className="font-bold text-slate-900">{item.name}</span>
                      <span className="font-extrabold text-slate-900">
                        {item.count} lỗi ({item.pct.toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-3">
                3B. Phân tầng theo Nhà cung cấp (IQC + LK lỗi)
              </div>
              {qcTools.stratificationBySupplier.length === 0 ? (
                <p className="text-xs text-slate-500">Không phát sinh dữ liệu phân tầng.</p>
              ) : (
                <div className="space-y-1.5">
                  {qcTools.stratificationBySupplier.slice(0, 8).map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <span className="font-bold text-slate-900">{item.name}</span>
                      <span className="font-extrabold text-slate-900">
                        {item.count} ({item.pct.toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Tool 4: Biểu đồ kiểm soát (p-chart) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-2">
                4A. {qcTools.oqcControlChart.title}
              </div>
              <PChartSvg series={qcTools.oqcControlChart} />
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
              <div className="text-sm font-extrabold text-slate-900 mb-2">
                4B. {qcTools.iqcControlChart.title}
              </div>
              <PChartSvg series={qcTools.iqcControlChart} />
            </div>
          </div>
        </div>
      )}

      {/* Thẻ Nhận xét & Kết luận QLCL hiển thị trên mọi tab còn lại */}
      {subTab !== 'overview' && renderQlclNoteCard()}
        </>
      )}

      {/* ==================== MODAL: GỬI BÁO CÁO TUẦN / THÁNG QUA GMAIL ==================== */}
      {gmailModalPreset && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-6xl max-h-[92dvh] bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-900 text-white">
              <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider flex items-center gap-2">
                <Mail className="w-4 h-4 text-indigo-300" /> Gửi {period.label} qua Gmail
              </span>
              <button
                type="button"
                onClick={() => setGmailModalPreset(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              <GmailManager
                embeddedMode
                externalPreset={gmailModalPreset}
                dailyLogs={dataset.dailyLogs}
                staff={staff}
                capas={dataset.capas}
                oqcRecords={oqcRecords}
                oqcColorChanges={oqcColorChanges}
                initialSenderName={senderName}
                initialSenderEmail={senderEmail}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: NHẬN XÉT QLCL ==================== */}
      {showNoteModal && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveNoteSubmit}
            className="bg-white rounded-t-2xl sm:rounded-2xl border-2 border-slate-300 w-full sm:max-w-2xl max-h-[92dvh] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="shrink-0 bg-slate-900 px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-white">
                Nhận xét &amp; Kết luận QLCL — {period.label}
              </h2>
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              <div>
                <label className="block text-xs font-extrabold uppercase text-slate-700 mb-1">
                  Nhận định chung về chất lượng trong kỳ *
                </label>
                <textarea
                  rows={3}
                  value={noteSummary}
                  onChange={(e) => setNoteSummary(e.target.value)}
                  placeholder="VD: Chất lượng OQC ổn định đạt 97.2%, cần tập trung xử lý lỗi IC điều tốc của NCC X..."
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase text-slate-700 mb-1">
                  Điểm nhấn / Kết quả đạt được
                </label>
                <textarea
                  rows={2}
                  value={noteHighlights}
                  onChange={(e) => setNoteHighlights(e.target.value)}
                  placeholder="VD: Đã đóng 3 CAPA trọng điểm, tỷ lệ đạt IQC tăng 2.1%..."
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase text-slate-700 mb-1">
                  Đề xuất / Trọng tâm kỳ tới
                </label>
                <textarea
                  rows={2}
                  value={noteNextActions}
                  onChange={(e) => setNoteNextActions(e.target.value)}
                  placeholder="VD: Audit đột xuất dây chuyền lắp ráp, siết kiểm IQC lô bộ sạc..."
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="shrink-0 border-t border-slate-200 bg-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                {snapshot.note && (
                  <button
                    type="button"
                    onClick={handleDeleteCurrentNote}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Xóa nhận xét
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setShowNoteModal(false)}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl border-2 border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] sm:min-h-0 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm cursor-pointer"
                >
                  Lưu nhận xét
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {/* Modal Sửa & Đánh giá Công việc tồn đọng (DailyLogRecord) */}
      {editingDailyLog && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (onUpdateDailyLog) {
                onUpdateDailyLog(editingDailyLog);
                onToast('Đã lưu cập nhật & đánh giá công việc lên Cloud.', 'success');
              }
              setEditingDailyLog(null);
            }}
            className="bg-white rounded-t-2xl sm:rounded-2xl border-2 border-slate-300 w-full sm:max-w-xl max-h-[92dvh] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="shrink-0 bg-slate-900 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white">
                Sửa &amp; Đánh giá Công việc tồn đọng
              </h3>
              <button
                type="button"
                onClick={() => setEditingDailyLog(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1">Nội dung công việc</label>
                <textarea
                  rows={2}
                  value={editingDailyLog.content}
                  onChange={(e) => setEditingDailyLog({ ...editingDailyLog, content: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Phụ trách</label>
                  <input
                    type="text"
                    value={editingDailyLog.assignee || ''}
                    onChange={(e) => setEditingDailyLog({ ...editingDailyLog, assignee: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Tiến độ hoàn thành</label>
                  <select
                    value={editingDailyLog.statusPercent || '0%'}
                    onChange={(e) => setEditingDailyLog({ ...editingDailyLog, statusPercent: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none bg-white"
                  >
                    {['0%', '20%', '40%', '50%', '60%', '80%', '90%', '100%'].map((pct) => (
                      <option key={pct} value={pct}>{pct}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1">Ghi chú / Kết quả</label>
                <textarea
                  rows={2}
                  value={editingDailyLog.note || ''}
                  onChange={(e) => setEditingDailyLog({ ...editingDailyLog, note: e.target.value })}
                  placeholder="Nhập ghi chú xử lý..."
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-blue-700 uppercase mb-1">Đánh giá của QLCL</label>
                <textarea
                  rows={2}
                  value={editingDailyLog.evaluation || ''}
                  onChange={(e) => setEditingDailyLog({ ...editingDailyLog, evaluation: e.target.value })}
                  placeholder="Nhập nhận xét / đánh giá kết quả thực hiện..."
                  className="w-full px-3 py-2 rounded-xl border-2 border-blue-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="shrink-0 border-t border-slate-200 bg-white px-4 sm:px-5 py-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingDailyLog(null)}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl border-2 border-slate-300 text-slate-700 text-sm font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="min-h-[44px] sm:min-h-0 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
              >
                Lưu &amp; Đồng bộ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Sửa & Đánh giá Tác vụ từ Lập kế hoạch Chất lượng (QualityTask) */}
      {editingPlanningTask && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (onUpdatePlanningTask) {
                onUpdatePlanningTask(editingPlanningTask);
                onToast('Đã lưu cập nhật & đánh giá tác vụ lên Cloud.', 'success');
              }
              setEditingPlanningTask(null);
            }}
            className="bg-white rounded-t-2xl sm:rounded-2xl border-2 border-slate-300 w-full sm:max-w-xl max-h-[92dvh] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="shrink-0 bg-slate-900 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white">
                Sửa &amp; Đánh giá Tác vụ Lập kế hoạch Chất lượng
              </h3>
              <button
                type="button"
                onClick={() => setEditingPlanningTask(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1">Nội dung tác vụ</label>
                <input
                  type="text"
                  value={editingPlanningTask.title}
                  onChange={(e) => setEditingPlanningTask({ ...editingPlanningTask, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Phụ trách</label>
                  <input
                    type="text"
                    value={editingPlanningTask.assignee || ''}
                    onChange={(e) => setEditingPlanningTask({ ...editingPlanningTask, assignee: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Hạn hoàn thành</label>
                  <input
                    type="text"
                    value={editingPlanningTask.deadline || ''}
                    onChange={(e) => setEditingPlanningTask({ ...editingPlanningTask, deadline: e.target.value })}
                    placeholder="DD/MM/YYYY"
                    className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Trạng thái</label>
                  <select
                    value={normalizePlanningTaskStatus(editingPlanningTask.status)}
                    onChange={(e) => setEditingPlanningTask({ ...editingPlanningTask, status: e.target.value as QualityTask['status'] })}
                    className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none bg-white"
                  >
                    <option value="Pending">Chưa làm</option>
                    <option value="In_Progress">Đang làm</option>
                    <option value="Completed">Đã xong</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1">Ghi chú</label>
                <textarea
                  rows={2}
                  value={editingPlanningTask.notes || ''}
                  onChange={(e) => setEditingPlanningTask({ ...editingPlanningTask, notes: e.target.value })}
                  placeholder="Nhập ghi chú..."
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-blue-700 uppercase mb-1">Đánh giá của QLCL</label>
                <textarea
                  rows={2}
                  value={editingPlanningTask.evaluation || ''}
                  onChange={(e) => setEditingPlanningTask({ ...editingPlanningTask, evaluation: e.target.value })}
                  placeholder="Nhập nhận xét / đánh giá kết quả thực hiện..."
                  className="w-full px-3 py-2 rounded-xl border-2 border-blue-300 text-base sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="shrink-0 border-t border-slate-200 bg-white px-4 sm:px-5 py-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPlanningTask(null)}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl border-2 border-slate-300 text-slate-700 text-sm font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="min-h-[44px] sm:min-h-0 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
              >
                Lưu &amp; Đồng bộ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Missing / Invalid Date Records Inspector */}
      {showMissingDateModal && (() => {
        const sourceCounts = snapshot.missingDateRecords.reduce<Record<string, number>>((acc, rec) => {
          acc[rec.source] = (acc[rec.source] || 0) + 1;
          return acc;
        }, {});
        const sources = Object.keys(sourceCounts);
        const filteredMissing =
          missingDateSourceFilter === 'ALL'
            ? snapshot.missingDateRecords
            : snapshot.missingDateRecords.filter((r) => r.source === missingDateSourceFilter);
        const invalidIqcCount = sourceCounts['IQC'] || 0;

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowMissingDateModal(false);
            }}
          >
            <div className="bg-white rounded-t-2xl sm:rounded-2xl border-2 border-slate-300 shadow-2xl w-full sm:max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden">
              <div className="bg-amber-950 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    DKBike QLCL • Rà soát dữ liệu báo cáo
                  </div>
                  <h3 className="text-sm font-extrabold">
                    Danh sách {snapshot.missingDateCount} bản ghi thiếu hoặc sai định dạng ngày
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMissingDateModal(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-amber-900 hover:bg-amber-800 text-amber-200 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-4 sm:px-5 py-3 bg-amber-50/70 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMissingDateSourceFilter('ALL')}
                    className={`px-2.5 py-1.5 sm:py-1 rounded-lg text-xs font-bold border cursor-pointer transition ${
                      missingDateSourceFilter === 'ALL'
                        ? 'bg-amber-700 text-white border-amber-800'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Tất cả ({snapshot.missingDateCount})
                  </button>
                  {sources.map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setMissingDateSourceFilter(src)}
                      className={`px-2.5 py-1.5 sm:py-1 rounded-lg text-xs font-bold border cursor-pointer transition ${
                        missingDateSourceFilter === src
                          ? 'bg-amber-700 text-white border-amber-800'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {src} ({sourceCounts[src]})
                    </button>
                  ))}
                </div>
                {invalidIqcCount > 0 && (
                  <button
                    type="button"
                    onClick={jumpToInvalidIqcRecords}
                    className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition shadow-xs"
                  >
                    Mở Hồ sơ IQC lọc sẵn {invalidIqcCount} phiếu để sửa / xóa ↗
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto">
                {/* Mobile Card View (<768px) */}
                <div className="md:hidden divide-y divide-slate-200 p-3 space-y-2">
                  {filteredMissing.map((item, idx) => (
                    <div key={`${item.source}-${item.code}-${idx}`} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-indigo-700">{item.code}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 text-xs font-bold">{item.source}</span>
                      </div>
                      <div className="text-xs">
                        <span className="text-slate-500 mr-1.5">Giá trị ngày:</span>
                        <span className="inline-block px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-mono font-bold">
                          {item.rawDate || '(Trống)'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-700">{item.summary}</div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View (>=768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-xs font-extrabold uppercase text-slate-600">
                      <tr>
                        <th className="py-2 px-3 w-12 text-center">STT</th>
                        <th className="py-2 px-3 w-28">Phân hệ</th>
                        <th className="py-2 px-3 w-40">Mã bản ghi</th>
                        <th className="py-2 px-3 w-40">Giá trị ngày đang lưu</th>
                        <th className="py-2 px-3">Nội dung tóm tắt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMissing.map((item, idx) => (
                        <tr key={`${item.source}-${item.code}-${idx}`} className="hover:bg-amber-50/40">
                          <td className="py-2 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-2 px-3 font-bold text-slate-700 whitespace-nowrap">{item.source}</td>
                          <td className="py-2 px-3 font-mono font-bold text-indigo-700 whitespace-nowrap">{item.code}</td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="inline-block px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-mono font-bold text-xs">
                              {item.rawDate || '(Trống)'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-700">{item.summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="px-4 sm:px-5 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0">
                <span className="hidden sm:inline flex-1">
                  Gợi ý: Các phiếu IQC có ngày trống hoặc chữ lạ thường phát sinh từ dòng ngắt/trống khi dán bảng Ecount. Anh có thể mở tab IQC để tự động khôi phục ngày theo mã PNK, gán ngày hàng loạt hoặc xóa dòng rác.
                </span>
                <button
                  type="button"
                  onClick={() => setShowMissingDateModal(false)}
                  className="ml-auto min-h-[44px] sm:min-h-0 px-5 py-2 sm:py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold cursor-pointer shrink-0"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export const ReportsHub = React.memo(ReportsHubInner);
