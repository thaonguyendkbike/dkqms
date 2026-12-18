import { showQmsToast } from '../utils/qmsToast';
import React, { useState, useMemo, useEffect } from 'react';
import XLSXStyle from 'xlsx-js-style';
import {
  PQCRecord,
  OQCRecord,
  PqcZoneName,
  PqcCheckType,
  PqcStationOption,
  PQC_DEFAULT_STATIONS,
  PQC_DEFAULT_SHARED_PERSONNEL
} from '../qualityTestData';
import { CAPA } from '../types';
import { safeStorage } from '../safeStorage';
import { trackDeletedId } from '../App';
import { getLocalYmd } from '../utils/dateUtils';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Download,
  Printer,
  Settings,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  X,
  Check,
  ShieldAlert
} from 'lucide-react';

interface PqcCustomConfig {
  personnel: string[];
  customStations: PqcStationOption[];
}

interface PqcProcessLogPanelProps {
  pqcRecords: PQCRecord[];
  savePqcRecords: (updated: PQCRecord[]) => void;
  oqcRecords: OQCRecord[];
  modelNames: string[];
  capas?: CAPA[];
  setCapas?: (updated: CAPA[]) => void;
  setViewDetailModal?: (modal: any) => void;
  uploadQmsImage: (file: File, folder: string, prefix: string) => Promise<string | null>;
  setLocalZoomImage: (url: string | null) => void;
  externalOpenAddTrigger?: number;
  externalExportTrigger?: number;
}

const ZONES: PqcZoneName[] = [
  'Tổ hợp Khung',
  'Tổ hợp Điện',
  'Tổ hợp Nhựa',
  'KCS & Hỗ trợ chuyền'
];

function getNowDateVi(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function getNowTimeHHmm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function getShortName(fullName?: string): string {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : '';
}

function parseMonthFromDateStr(dateStr?: string): number | null {
  const s = String(dateStr || '').trim();
  const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dm) return parseInt(dm[2], 10);
  const ym = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (ym) return parseInt(ym[2], 10);
  return null;
}

function parseDateToMs(dateStr?: string): number {
  const s = String(dateStr || '').trim();
  if (!s) return 0;
  const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dm) {
    return Date.UTC(parseInt(dm[3], 10), parseInt(dm[2], 10) - 1, parseInt(dm[1], 10));
  }
  const ym = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (ym) {
    return Date.UTC(parseInt(ym[1], 10), parseInt(ym[2], 10) - 1, parseInt(ym[3], 10));
  }
  const parsed = Date.parse(s);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function compareLsxDesc(a: string, b: string): number {
  const partsA = String(a || '').match(/\d+|[^\d]+/g) || [];
  const partsB = String(b || '').match(/\d+|[^\d]+/g) || [];
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i++) {
    const pa = partsA[i] || '';
    const pb = partsB[i] || '';
    const na = /^\d+$/.test(pa) ? parseInt(pa, 10) : null;
    const nb = /^\d+$/.test(pb) ? parseInt(pb, 10) : null;
    if (na !== null && nb !== null) {
      if (na !== nb) return nb - na;
    } else if (pa !== pb) {
      return pb.localeCompare(pa, 'vi');
    }
  }
  return 0;
}

const CUSTOM_STAGE_VALUE = '__CUSTOM__';
const LSX_PAGE_SIZE = 20;
const LOGS_PAGE_SIZE = 20;

function isPqcRecordNg(r: PQCRecord): boolean {
  if (r.result === 'Không đạt') return true;
  if (r.result === 'Đạt') return false;
  if ((r.failedQty || 0) > 0) return true;
  return r.status === 'Đang cải tiến';
}

function loadPqcConfig(): PqcCustomConfig {
  try {
    const raw = safeStorage.getItem('dk_custom_pqc_items');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.personnel)) {
        return {
          personnel: parsed.personnel.length > 0 ? parsed.personnel : [...PQC_DEFAULT_SHARED_PERSONNEL],
          customStations: Array.isArray(parsed.customStations) ? parsed.customStations : []
        };
      }
    }
  } catch (e) {}
  return {
    personnel: [...PQC_DEFAULT_SHARED_PERSONNEL],
    customStations: []
  };
}

export default function PqcProcessLogPanel({
  pqcRecords,
  savePqcRecords,
  oqcRecords,
  modelNames,
  capas = [],
  setCapas,
  uploadQmsImage,
  setLocalZoomImage,
  externalOpenAddTrigger = 0,
  externalExportTrigger = 0
}: PqcProcessLogPanelProps) {
  const [subView, setSubView] = useState<'logs' | 'lsx'>('logs');

  // Shared fixed personnel & custom stations config (synced to Cloud)
  const [pqcConfig, setPqcConfig] = useState<PqcCustomConfig>(() => loadPqcConfig());
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [newPersonInput, setNewPersonInput] = useState('');
  const [newStationZone, setNewStationZone] = useState<PqcZoneName>('Tổ hợp Khung');
  const [newStationName, setNewStationName] = useState('');

  const persistPqcConfig = (next: PqcCustomConfig) => {
    setPqcConfig(next);
    safeStorage.setItem('dk_custom_pqc_items', JSON.stringify(next));
    safeStorage.setItem('dk_custom_pqc_items_is_dirty', 'true');
    if (typeof (window as any).syncToServer === 'function') {
      (window as any).syncToServer('dk_custom_pqc_items', next);
    }
  };

  const allStations = useMemo<PqcStationOption[]>(() => {
    const map = new Map<string, PqcStationOption>();
    PQC_DEFAULT_STATIONS.forEach(s => map.set(s.fullLabel, s));
    (pqcConfig.customStations || []).forEach(s => map.set(s.fullLabel, s));
    return Array.from(map.values());
  }, [pqcConfig.customStations]);

  const sharedPersonnel = pqcConfig.personnel.length > 0 ? pqcConfig.personnel : PQC_DEFAULT_SHARED_PERSONNEL;

  // Compact single-row filters + pagination (20 items / page)
  const [searchText, setSearchText] = useState('');
  const [filterMonth, setFilterMonth] = useState('All');
  const [filterResult, setFilterResult] = useState<'All' | 'Đạt' | 'Không đạt' | 'Dừng trạm'>('All');
  const [lsxPage, setLsxPage] = useState(1);
  const [logsPage, setLogsPage] = useState(1);

  useEffect(() => {
    setLsxPage(1);
  }, [searchText, filterMonth]);

  useEffect(() => {
    setLogsPage(1);
  }, [searchText, filterMonth, filterResult]);

  // Single 1-screen unified modal (Create & Edit share 100% identical fields)
  const [showFormModal, setShowFormModal] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [fLsx, setFLsx] = useState('');
  const [fModel, setFModel] = useState('');
  const [fDate, setFDate] = useState(() => getNowDateVi());
  const [fCheckTime, setFCheckTime] = useState(() => getNowTimeHHmm());
  const [fIsFirst15h, setFIsFirst15h] = useState(true);
  const [fStage, setFStage] = useState<string>(PQC_DEFAULT_STATIONS[1].fullLabel);
  const [fCustomStage, setFCustomStage] = useState<string>('');
  const [fCheckedBy, setFCheckedBy] = useState<string>('Hoàng Văn Phấn');
  const [fSampleQty, setFSampleQty] = useState<number>(3);
  const [fResult, setFResult] = useState<'Đạt' | 'Không đạt'>('Đạt');
  const [fFindings, setFFindings] = useState('');
  const [fRootCause, setFRootCause] = useState('');
  const [fTreatment, setFTreatment] = useState('');
  const [fStationStopped, setFStationStopped] = useState(false);
  const [fResumedBy, setFResumedBy] = useState('');
  const [fResumeTime, setFResumeTime] = useState('');
  const [fStatus, setFStatus] = useState<PQCRecord['status']>('Đạt hoàn toàn');
  const [fImageUrls, setFImageUrls] = useState<string[]>([]);
  const [isUploadingImg, setIsUploadingImg] = useState(false);

  const resolvedStageText = fStage === CUSTOM_STAGE_VALUE ? fCustomStage.trim() : fStage.trim();

  // Known LSX suggestions from OQC & PQC
  const knownLsxOptions = useMemo(() => {
    const map = new Map<string, string>();
    pqcRecords.forEach(r => {
      const k = String(r.lsx || '').trim().toUpperCase();
      if (k && !map.has(k)) map.set(k, r.model || '');
    });
    oqcRecords.forEach(r => {
      const k = String(r.lsx || '').trim().toUpperCase();
      if (k && !map.has(k)) map.set(k, r.model || '');
    });
    return Array.from(map.entries()).map(([lsx, model]) => ({ lsx, model }));
  }, [pqcRecords, oqcRecords]);

  // Rule: 3-Repeat Stop Station auto counter on same LSX + Station
  const existingRepeatNgCount = useMemo(() => {
    const cleanLsx = fLsx.trim().toUpperCase();
    const cleanStage = resolvedStageText;
    if (!cleanLsx || !cleanStage) return 0;
    return pqcRecords.filter(r => {
      if (formMode === 'edit' && r.id === editingId) return false;
      return (
        String(r.lsx || '').trim().toUpperCase() === cleanLsx &&
        String(r.stage || '').trim() === cleanStage &&
        isPqcRecordNg(r)
      );
    }).length;
  }, [pqcRecords, fLsx, resolvedStageText, formMode, editingId]);

  const projectedRepeatCount = fResult === 'Không đạt' ? existingRepeatNgCount + 1 : 0;
  const mustTriggerStopStation = fResult === 'Không đạt' && projectedRepeatCount >= 3;

  useEffect(() => {
    if (mustTriggerStopStation && !fStationStopped) {
      setFStationStopped(true);
    }
  }, [mustTriggerStopStation]);

  const openCreateModal = (prefillLsx?: string, prefillModel?: string) => {
    setFormMode('create');
    setEditingId(null);
    setFLsx(prefillLsx || knownLsxOptions[0]?.lsx || '');
    setFModel(prefillModel || knownLsxOptions[0]?.model || modelNames[0] || '');
    setFDate(getNowDateVi());
    setFCheckTime(getNowTimeHHmm());
    setFIsFirst15h(false);
    setFStage(PQC_DEFAULT_STATIONS[1].fullLabel);
    setFCustomStage('');
    setFCheckedBy(sharedPersonnel.includes('Hoàng Văn Phấn') ? 'Hoàng Văn Phấn' : sharedPersonnel[0] || '');
    setFSampleQty(3);
    setFResult('Đạt');
    setFFindings('');
    setFRootCause('');
    setFTreatment('');
    setFStationStopped(false);
    setFResumedBy('');
    setFResumeTime('');
    setFStatus('Đạt hoàn toàn');
    setFImageUrls([]);
    setShowFormModal(true);
  };

  const openEditModal = (r: PQCRecord) => {
    const ng = isPqcRecordNg(r);
    setFormMode('edit');
    setEditingId(r.id);
    setFLsx(r.lsx || '');
    setFModel(r.model || '');
    setFDate(r.date || getNowDateVi());
    setFCheckTime(r.checkTime || '');
    setFIsFirst15h(r.checkType === 'Kiểm 1,5 giờ đầu lệnh');
    const savedStage = String(r.stage || '').trim();
    const isKnownStage = savedStage ? allStations.some(s => s.fullLabel === savedStage) : false;
    if (savedStage && !isKnownStage) {
      setFStage(CUSTOM_STAGE_VALUE);
      setFCustomStage(savedStage);
    } else {
      setFStage(savedStage || PQC_DEFAULT_STATIONS[1].fullLabel);
      setFCustomStage('');
    }
    setFCheckedBy(r.checkedBy || sharedPersonnel[0] || '');
    setFSampleQty(Number(r.sampleQty ?? 3));
    setFResult(r.result || (ng ? 'Không đạt' : 'Đạt'));
    setFFindings(r.findings || '');
    setFRootCause(r.rootCause || '');
    setFTreatment(r.treatment || '');
    setFStationStopped(Boolean(r.stationStopped));
    setFResumedBy(r.resumedBy || '');
    setFResumeTime(r.resumeTime || '');
    setFStatus(r.status || (ng ? 'Đang cải tiến' : 'Đạt hoàn toàn'));
    setFImageUrls(
      Array.isArray(r.imageUrls) && r.imageUrls.length > 0
        ? r.imageUrls
        : r.imageUrl
        ? [r.imageUrl]
        : []
    );
    setShowFormModal(true);
  };

  useEffect(() => {
    if (externalOpenAddTrigger > 0) openCreateModal();
  }, [externalOpenAddTrigger]);

  useEffect(() => {
    if (externalExportTrigger > 0) handleExportPqcExcel();
  }, [externalExportTrigger]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return pqcRecords.filter(r => {
      if (filterMonth !== 'All') {
        if (String(parseMonthFromDateStr(r.date)) !== filterMonth) return false;
      }
      if (filterResult === 'Đạt' && isPqcRecordNg(r)) return false;
      if (filterResult === 'Không đạt' && !isPqcRecordNg(r)) return false;
      if (filterResult === 'Dừng trạm' && !r.stationStopped) return false;
      if (q) {
        const hay = `${r.id} ${r.lsx} ${r.model} ${r.stage || ''} ${r.zone || ''} ${r.checkedBy} ${r.auditedPerson || ''} ${r.findings} ${r.rootCause || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pqcRecords, searchText, filterMonth, filterResult]);

  // LSX coverage summary for QC05 (sorted newest LSX -> oldest LSX)
  const lsxSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        lsx: string;
        model: string;
        latestDate: string;
        latestDateMs: number;
        oqcCount: number;
        totalLogs: number;
        hasFirst15h: boolean;
        passLogs: number;
        ngLogs: number;
        stopCount: number;
        inspectors: string[];
        isComplete: boolean;
      }
    >();

    oqcRecords.forEach(o => {
      const lsx = String(o.lsx || '').trim().toUpperCase();
      if (!lsx) return;
      if (filterMonth !== 'All' && String(o.month || parseMonthFromDateStr(o.date)) !== filterMonth) return;
      const dMs = parseDateToMs(o.date);
      const cur = map.get(lsx);
      if (!cur) {
        map.set(lsx, {
          lsx,
          model: o.model || '--',
          latestDate: o.date || '',
          latestDateMs: dMs,
          oqcCount: 1,
          totalLogs: 0,
          hasFirst15h: false,
          passLogs: 0,
          ngLogs: 0,
          stopCount: 0,
          inspectors: [],
          isComplete: false
        });
      } else {
        cur.oqcCount += 1;
        if (dMs > cur.latestDateMs) {
          cur.latestDateMs = dMs;
          cur.latestDate = o.date || cur.latestDate;
        }
      }
    });

    filteredRecords.forEach(p => {
      const lsx = String(p.lsx || '').trim().toUpperCase();
      if (!lsx) return;
      const dMs = parseDateToMs(p.date);
      let cur = map.get(lsx);
      if (!cur) {
        cur = {
          lsx,
          model: p.model || '--',
          latestDate: p.date || '',
          latestDateMs: dMs,
          oqcCount: 0,
          totalLogs: 0,
          hasFirst15h: false,
          passLogs: 0,
          ngLogs: 0,
          stopCount: 0,
          inspectors: [],
          isComplete: false
        };
        map.set(lsx, cur);
      } else if (dMs > cur.latestDateMs) {
        cur.latestDateMs = dMs;
        cur.latestDate = p.date || cur.latestDate;
      }
      cur.totalLogs += 1;
      if (p.checkType === 'Kiểm 1,5 giờ đầu lệnh') cur.hasFirst15h = true;
      if (isPqcRecordNg(p)) cur.ngLogs += 1;
      else cur.passLogs += 1;
      if (p.stationStopped) cur.stopCount += 1;
      if (p.checkedBy && !cur.inspectors.includes(p.checkedBy)) cur.inspectors.push(p.checkedBy);
      if (p.lsx && p.model && p.checkedBy) cur.isComplete = true;
    });

    const q = searchText.trim().toLowerCase();
    const list = Array.from(map.values()).filter(
      x => !q || x.lsx.toLowerCase().includes(q) || x.model.toLowerCase().includes(q)
    );
    return list.sort((a, b) => {
      if (b.latestDateMs !== a.latestDateMs) return b.latestDateMs - a.latestDateMs;
      return compareLsxDesc(a.lsx, b.lsx);
    });
  }, [oqcRecords, filteredRecords, filterMonth, searchText]);

  const totalLogsPages = Math.max(1, Math.ceil(filteredRecords.length / LOGS_PAGE_SIZE));
  const safeLogsPage = Math.min(logsPage, totalLogsPages);
  const paginatedLogs = useMemo(() => {
    const startIdx = (safeLogsPage - 1) * LOGS_PAGE_SIZE;
    return filteredRecords.slice(startIdx, startIdx + LOGS_PAGE_SIZE);
  }, [filteredRecords, safeLogsPage]);

  const totalLsxPages = Math.max(1, Math.ceil(lsxSummaries.length / LSX_PAGE_SIZE));
  const safeLsxPage = Math.min(lsxPage, totalLsxPages);
  const paginatedLsxSummaries = useMemo(() => {
    const startIdx = (safeLsxPage - 1) * LSX_PAGE_SIZE;
    return lsxSummaries.slice(startIdx, startIdx + LSX_PAGE_SIZE);
  }, [lsxSummaries, safeLsxPage]);

  const summary = useMemo(() => {
    const totalLsx = lsxSummaries.length;
    const coveredLsx = lsxSummaries.filter(x => x.isComplete).length;
    const qc05Rate = totalLsx > 0 ? Number(((coveredLsx / totalLsx) * 100).toFixed(1)) : 0;
    const passCount = filteredRecords.filter(r => !isPqcRecordNg(r)).length;
    const ngCount = filteredRecords.length - passCount;
    const stopCount = filteredRecords.filter(r => r.stationStopped).length;
    return { totalLsx, coveredLsx, qc05Rate, passCount, ngCount, stopCount };
  }, [lsxSummaries, filteredRecords]);

  // Save Single Form
  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fLsx.trim() || !fModel.trim()) {
      showQmsToast('Vui lòng nhập Mã LSX và Dòng xe (Model)!');
      return;
    }
    if (!resolvedStageText) {
      showQmsToast('Vui lòng chọn Trạm công đoạn hoặc nhập tên công đoạn ngoài lưu đồ!');
      return;
    }
    if (fResult === 'Không đạt' && !fFindings.trim()) {
      showQmsToast('Vui lòng mô tả ngắn gọn lỗi phát hiện!');
      return;
    }
    if (fResult === 'Không đạt' && !fRootCause.trim()) {
      showQmsToast('Vui lòng điền Nguyên nhân gốc (theo chuẩn QA03)!');
      return;
    }

    const matchedStation = allStations.find(s => s.fullLabel === resolvedStageText);
    const checkType: PqcCheckType = fIsFirst15h
      ? 'Kiểm 1,5 giờ đầu lệnh'
      : fResult === 'Không đạt'
      ? 'Ghi nhận sự cố'
      : 'Tuần tra công đoạn';

    const stopped = fResult === 'Không đạt' && (fStationStopped || mustTriggerStopStation);
    const recordData: PQCRecord = {
      id: formMode === 'edit' && editingId ? editingId : `PQC-${Date.now().toString().slice(-6)}`,
      lsx: fLsx.trim().toUpperCase(),
      model: fModel.trim(),
      date: fDate.trim() || getNowDateVi(),
      checkTime: fCheckTime.trim() || getNowTimeHHmm(),
      checkType,
      zone: matchedStation?.zone,
      stage: resolvedStageText,
      qty: 0,
      sampleQty: Number(fSampleQty) || 1,
      failedQty: fResult === 'Đạt' ? 0 : 1,
      checkedBy: fCheckedBy,
      result: fResult,
      findings: fFindings.trim() || (fResult === 'Đạt' ? `Kiểm tra ${resolvedStageText} đạt chuẩn.` : ''),
      rootCause: fResult === 'Không đạt' ? fRootCause.trim() : undefined,
      treatment: fTreatment.trim() || undefined,
      repeatCount: fResult === 'Không đạt' ? projectedRepeatCount : 0,
      stationStopped: stopped,
      stopTime: stopped ? fCheckTime || getNowTimeHHmm() : undefined,
      resumeTime: stopped && fResumeTime.trim() ? fResumeTime.trim() : undefined,
      resumedBy: stopped && fResumedBy.trim() ? fResumedBy.trim() : undefined,
      status: fResult === 'Đạt' ? 'Đạt hoàn toàn' : fStatus === 'Đạt hoàn toàn' ? 'Đang cải tiến' : fStatus,
      imageUrl: fImageUrls[0] || '',
      imageUrls: fImageUrls,
      updatedAt: new Date().toISOString()
    };

    if (formMode === 'edit' && editingId) {
      savePqcRecords(pqcRecords.map(r => (r.id === editingId ? recordData : r)));
    } else {
      savePqcRecords([recordData, ...pqcRecords]);
    }
    setShowFormModal(false);
  };

  const handleDelete = (id: string) => {
    if (!window.confirm('Xóa bản ghi kiểm tra PQC này?')) return;
    trackDeletedId('dk_pqc_records', id);
    savePqcRecords(pqcRecords.filter(r => r.id !== id));
  };

  const handleCreateCapa = (r: PQCRecord) => {
    if (!setCapas) return;
    const current = Array.isArray(capas) ? capas : [];
    const yr = new Date().getFullYear();
    const nextNum =
      current.reduce((mx, c) => {
        const m = String(c?.id || c?.CAPAID || '').match(/CAPA-\d{4}-(\d+)/);
        return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
      }, 0) + 1;
    const nextId = `CAPA-${yr}-${String(nextNum).padStart(3, '0')}`;
    const title = `[PQC${r.stationStopped ? ' - DỪNG TRẠM' : ''}] ${r.model} • LSX ${r.lsx} (${r.stage || 'Công đoạn'}): ${r.findings}`;
    const due = getLocalYmd(new Date(Date.now() + 7 * 86400000));
    const imgs = r.imageUrls && r.imageUrls.length > 0 ? r.imageUrls : r.imageUrl ? [r.imageUrl] : [];
    const newCapa: CAPA = {
      id: nextId,
      CAPAID: nextId,
      title,
      Issue: title,
      issue: title,
      source: 'PQC / Sản xuất',
      assignee: r.checkedBy || 'Hoàng Văn Phấn',
      Owner: r.checkedBy || 'Hoàng Văn Phấn',
      owner: r.checkedBy || 'Hoàng Văn Phấn',
      targetDate: due,
      DueDate: due,
      dueDate: due,
      status: 'Mở',
      Status: 'Mở',
      rootCause: r.rootCause || r.findings,
      RootCause: r.rootCause || r.findings,
      modelName: r.model || '',
      locationOfOrigin: r.stage || 'Xưởng lắp ráp',
      priority: r.stationStopped ? 'Khẩn cấp' : 'Cao',
      Effectiveness: 'Chưa đánh giá',
      effectiveness: 'Chưa đánh giá',
      images: imgs,
      imageUrl: imgs[0] || ''
    };
    const updated = [newCapa, ...current];
    setCapas(updated);
    safeStorage.setItem('dk_capas', JSON.stringify(updated));
    safeStorage.setItem('dk_capas_is_dirty', 'true');
    (window as any).syncToServer?.('dk_capas', updated);
    showQmsToast(`Đã tạo hồ sơ ${nextId} từ PQC ${r.id}!`);
  };

  // Export Excel (.xlsx 2 sheets)
  const handleExportPqcExcel = () => {
    const wb = XLSXStyle.utils.book_new();
    const headerStyle = {
      font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 10 },
      fill: { fgColor: { rgb: '1D4ED8' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
    };
    const logHeaders = [
      'Mã', 'Ngày', 'Giờ', 'LSX', 'Model', 'Loại kiểm', 'Trạm công đoạn',
      'Người KT', 'Người ĐKT', 'SL mẫu', 'Kết quả', 'Dừng trạm', 'Nội dung', 'Nguyên nhân gốc', 'Hướng xử lý'
    ];
    const ws1 = XLSXStyle.utils.aoa_to_sheet([
      ['CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike ("Xe cho cả gia đình") — PHÒNG QUẢN LÝ CHẤT LƯỢNG (QLCL / DK QMS)'],
      ['NHẬT KÝ KIỂM TRA CÔNG ĐOẠN LẮP RÁP (PQC — CHỈ TIÊU QC05)'],
      [],
      logHeaders,
      ...filteredRecords.map(r => [
        r.id, r.date, r.checkTime || '--', r.lsx, r.model, r.checkType || 'Tuần tra công đoạn',
        r.stage || '--', r.checkedBy, r.auditedPerson || '--', r.sampleQty ?? '--',
        isPqcRecordNg(r) ? 'Không đạt' : 'Đạt',
        r.stationStopped ? `DỪNG TRẠM${r.resumeTime ? ` (Mở ${r.resumeTime})` : ''}` : '',
        r.findings || '', r.rootCause || '', r.treatment || ''
      ])
    ]);
    logHeaders.forEach((_, c) => {
      const ref = XLSXStyle.utils.encode_cell({ r: 3, c });
      if (ws1[ref]) ws1[ref].s = headerStyle;
    });
    ws1['!cols'] = [12, 12, 8, 12, 18, 20, 34, 16, 16, 8, 12, 18, 34, 26, 26].map(wch => ({ wch }));
    XLSXStyle.utils.book_append_sheet(wb, ws1, '1_Nhat_Ky_PQC');

    const lsxHeaders = ['STT', 'Mã LSX', 'Model', 'Xe OQC', 'Lượt PQC', '1,5h đầu', 'Đạt', 'Không đạt', 'Dừng trạm', 'Đánh giá QC05'];
    const ws2 = XLSXStyle.utils.aoa_to_sheet([
      ['CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike — TỔNG HỢP ĐỘ PHỦ NHẬT KÝ PQC (QC05)'],
      [],
      lsxHeaders,
      ...lsxSummaries.map((s, idx) => [
        idx + 1, s.lsx, s.model, s.oqcCount, s.totalLogs,
        s.hasFirst15h ? 'Đã kiểm' : 'Chưa có', s.passLogs, s.ngLogs, s.stopCount,
        s.isComplete ? 'Đủ nhật ký' : 'Thiếu PQC'
      ])
    ]);
    lsxHeaders.forEach((_, c) => {
      const ref = XLSXStyle.utils.encode_cell({ r: 2, c });
      if (ws2[ref]) ws2[ref].s = headerStyle;
    });
    ws2['!cols'] = [6, 14, 20, 10, 12, 14, 10, 12, 12, 18].map(wch => ({ wch }));
    XLSXStyle.utils.book_append_sheet(wb, ws2, '2_Doi_Chieu_LSX_QC05');

    XLSXStyle.writeFile(wb, `DKBike_Nhat_Ky_PQC_${getLocalYmd(new Date())}.xlsx`);
  };

  // Print 1 single PQC slip (with Firebase Storage images & DKBike standard branding)
  const handlePrintSinglePqc = (r: PQCRecord) => {
    const isNg = isPqcRecordNg(r);
    const imgs = r.imageUrls && r.imageUrls.length > 0 ? r.imageUrls : r.imageUrl ? [r.imageUrl] : [];
    const imgHtml = imgs.length
      ? `<div class="section">
          <div class="sec-title">Ảnh minh chứng hiện trường</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;">
            ${imgs
              .map(
                (u, i) =>
                  `<div style="text-align:center;"><img src="${u}" style="width:210px;height:155px;object-fit:cover;border:1px solid #94a3b8;border-radius:6px;" /><div style="font-size:11px;color:#475569;margin-top:3px;">Ảnh ${i + 1}</div></div>`
              )
              .join('')}
          </div>
        </div>`
      : '';

    const w = window.open('', '_blank', 'width=900,height=780');
    if (!w) return;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>Phiếu PQC ${r.id} — DKBike</title>
      <style>
        body{font-family:Arial,sans-serif;font-size:13px;color:#0f172a;margin:24px;line-height:1.5;}
        .hdr{border-bottom:2px solid #1d4ed8;padding-bottom:10px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-end;}
        .brand{font-size:14px;font-weight:800;color:#1d4ed8;}
        .sub{font-size:11px;color:#475569;margin-top:2px;}
        h1{font-size:18px;text-align:center;margin:10px 0 4px;text-transform:uppercase;}
        .code{text-align:center;font-size:12px;color:#334155;margin-bottom:16px;}
        table{width:100%;border-collapse:collapse;margin-bottom:14px;}
        th,td{border:1px solid #94a3b8;padding:8px 10px;vertical-align:top;}
        th{background:#f1f5f9;text-align:left;width:170px;font-weight:700;color:#334155;}
        .badge-ok{display:inline-block;padding:3px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-weight:800;border:1px solid #86efac;}
        .badge-ng{display:inline-block;padding:3px 10px;border-radius:999px;background:#fee2e2;color:#991b1b;font-weight:800;border:1px solid #fca5a5;}
        .badge-stop{display:inline-block;padding:3px 10px;border-radius:999px;background:#dc2626;color:#fff;font-weight:800;margin-left:8px;}
        .section{margin-top:14px;}
        .sec-title{font-weight:800;text-transform:uppercase;font-size:12px;color:#1e293b;border-bottom:1px solid #cbd5e1;padding-bottom:4px;}
        .sign{display:flex;justify-content:space-around;margin-top:36px;text-align:center;}
      </style></head><body>
      <div class="hdr">
        <div>
          <div class="brand">CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike ("Xe cho cả gia đình")</div>
          <div class="sub">Phòng Quản lý chất lượng (QLCL / DK QMS) — Biểu mẫu Kiểm tra Công đoạn PQC (QC05)</div>
        </div>
        <div style="font-size:11px;text-align:right;">Ngày in: ${new Date().toLocaleString('vi-VN')}</div>
      </div>
      <h1>PHIẾU KIỂM TRA CÔNG ĐOẠN LẮP RÁP (PQC)</h1>
      <div class="code">Mã phiếu: <strong>${r.id}</strong> • Ngày kiểm: <strong>${r.date}</strong>${r.checkTime ? ` lúc <strong>${r.checkTime}</strong>` : ''}</div>
      <table>
        <tr><th>Mã lệnh SX (LSX)</th><td><strong>${r.lsx}</strong></td><th>Dòng xe (Model)</th><td><strong>${r.model}</strong></td></tr>
        <tr><th>Loại kiểm tra</th><td>${r.checkType || 'Tuần tra công đoạn'}</td><th>Số lượng kiểm mẫu</th><td>${r.sampleQty ?? '--'} xe</td></tr>
        <tr><th>Trạm công đoạn</th><td colspan="3"><strong>${r.stage || '--'}</strong>${r.zone ? ` <span style="color:#475569;">(${r.zone})</span>` : ' <span style="color:#475569;">(Ngoài lưu đồ)</span>'}</td></tr>
        <tr><th>Người kiểm tra</th><td><strong>${r.checkedBy}</strong></td><th>Trạng thái xử lý</th><td>${r.status}</td></tr>
        <tr><th>Kết luận kiểm tra</th><td colspan="3">
          <span class="${isNg ? 'badge-ng' : 'badge-ok'}">${isNg ? 'KHÔNG ĐẠT (NG)' : 'ĐẠT CHUẨN (OK)'}</span>
          ${r.stationStopped ? `<span class="badge-stop">DỪNG TRẠM${r.resumeTime ? ` — Mở lại ${r.resumeTime} (${r.resumedBy || ''})` : ''}</span>` : ''}
        </td></tr>
        <tr><th>Nội dung ghi nhận</th><td colspan="3">${r.findings || '--'}</td></tr>
        ${r.rootCause ? `<tr><th>Nguyên nhân gốc</th><td colspan="3">${r.rootCause}</td></tr>` : ''}
        ${r.treatment ? `<tr><th>Hướng xử lý</th><td colspan="3">${r.treatment}</td></tr>` : ''}
      </table>
      ${imgHtml}
      <div class="sign">
        <div><strong>Người kiểm tra PQC</strong><br/><span style="font-size:11px;color:#64748b;">${r.checkedBy}</span></div>
        <div><strong>Quản lý dây chuyền</strong><br/><span style="font-size:11px;color:#64748b;">(Ký, ghi rõ họ tên)</span></div>
        <div><strong>Trưởng phòng QLCL</strong><br/><span style="font-size:11px;color:#64748b;">Nguyễn Xuân Thao</span></div>
      </div>
      <script>window.onload=function(){setTimeout(function(){window.print();},300);};</script>
      </body></html>`);
    w.document.close();
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm p-3 sm:p-4 space-y-3 sm:space-y-4">
      {/* MOBILE-FIRST TOP BAR: PROMINENT 1-THUMB CTA + TABS + COMPACT SUMMARY */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 border-b border-slate-200 pb-3">
        {/* Primary mobile CTA at very top for one-handed field entry */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 lg:order-2">
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="w-full sm:w-auto px-4 py-3 sm:py-2 rounded-xl sm:rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm sm:text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            Ghi nhận PQC
          </button>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowConfigModal(true)}
              className="px-3 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              title="Quản lý danh sách nhân sự cố định & trạm"
            >
              <Settings className="w-3.5 h-3.5" />
              Nhân sự
            </button>
            <button
              type="button"
              onClick={handleExportPqcExcel}
              className="px-3 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Xuất Excel
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 lg:order-1">
          <div className="grid grid-cols-2 sm:inline-flex bg-slate-100 p-1 rounded-xl border border-slate-300">
            <button
              type="button"
              onClick={() => setSubView('logs')}
              className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer text-center ${
                subView === 'logs' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-700 hover:bg-white'
              }`}
            >
              Nhật ký PQC ({filteredRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('lsx')}
              className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer text-center ${
                subView === 'lsx' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-700 hover:bg-white'
              }`}
            >
              Đối chiếu LSX ({summary.coveredLsx}/{summary.totalLsx})
            </button>
          </div>

          <div className="text-xs font-bold text-slate-600 px-3 py-1.5 sm:py-1 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-center sm:justify-start gap-x-1.5 gap-y-0.5">
            <span>
              QC05: <strong className={summary.qc05Rate >= 100 ? 'text-emerald-700' : 'text-blue-700'}>{summary.qc05Rate}%</strong>
            </span>
            <span>•</span>
            <span className="text-emerald-700">{summary.passCount} Đạt</span>
            <span>/</span>
            <span className={summary.ngCount > 0 ? 'text-rose-600' : 'text-slate-500'}>{summary.ngCount} Lỗi</span>
            {summary.stopCount > 0 && (
              <span className="text-rose-700 font-black">• {summary.stopCount} Dừng trạm</span>
            )}
          </div>
        </div>
      </div>

      {/* MOBILE-FRIENDLY FILTER BAR (16px TEXT ON MOBILE TO PREVENT AUTO-ZOOM) */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            placeholder="Tìm LSX, Model, Trạm, Người KT, Lỗi..."
            className="w-full pl-9 pr-3 py-2.5 sm:py-2 bg-slate-50 border border-slate-300 rounded-xl text-base sm:text-sm font-medium focus:bg-white focus:outline-none focus:border-blue-600"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          <select
            value={filterResult}
            onChange={e => setFilterResult(e.target.value as any)}
            className="px-3 py-2.5 sm:py-2 bg-slate-50 border border-slate-300 rounded-xl text-base sm:text-sm font-bold text-slate-700"
          >
            <option value="All">Tất cả kết quả</option>
            <option value="Đạt">Đạt (OK)</option>
            <option value="Không đạt">Không đạt (NG)</option>
            <option value="Dừng trạm">Dừng trạm (3 lỗi)</option>
          </select>
          <select
            value={filterMonth}
            onChange={e => setFilterMonth(e.target.value)}
            className="px-3 py-2.5 sm:py-2 bg-slate-50 border border-slate-300 rounded-xl text-base sm:text-sm font-bold text-slate-700"
          >
            <option value="All">Tất cả tháng</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
              <option key={m} value={String(m)}>Tháng {m}</option>
            ))}
          </select>
        </div>
      </div>

      {/* VIEW 1: PQC LOGS — MOBILE CARDS (md:hidden) + DESKTOP 6-COL TABLE (hidden md:block) */}
      {subView === 'logs' && (
        <>
          {/* Mobile Card List (Zero horizontal scrolling, touch-friendly) */}
          <div className="md:hidden space-y-3">
            {filteredRecords.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                Chưa có lượt kiểm tra PQC nào. Bấm <strong>+ Ghi nhận PQC</strong> để lưu vết ngay.
              </div>
            ) : (
              paginatedLogs.map(r => {
                const isNg = isPqcRecordNg(r);
                const imgs = r.imageUrls && r.imageUrls.length > 0 ? r.imageUrls : r.imageUrl ? [r.imageUrl] : [];
                return (
                  <div
                    key={r.id}
                    className={`rounded-2xl border-2 p-3.5 space-y-2.5 shadow-2xs ${
                      r.stationStopped && !r.resumeTime
                        ? 'border-rose-400 bg-rose-50/40'
                        : isNg
                        ? 'border-rose-200 bg-white'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-black text-blue-700 text-base">{r.lsx}</span>
                          <span className="font-bold text-slate-900 text-sm truncate">{r.model}</span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">
                          {r.date} {r.checkTime ? `• ${r.checkTime}` : ''} • KT: <strong className="text-slate-800">{getShortName(r.checkedBy)}</strong>
                          {r.sampleQty ? ` • Mẫu ${r.sampleQty} xe` : ''}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {isNg ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-xs font-black">
                            <XCircle className="w-3.5 h-3.5" /> Không đạt
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-black">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Đạt
                          </span>
                        )}
                        {r.stationStopped && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                            DỪNG TRẠM{r.resumeTime ? ` (Mở ${r.resumeTime})` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900 text-xs leading-snug">
                          {r.stage || 'Chưa phân trạm (Phiếu cũ)'}
                        </span>
                        {r.checkType === 'Kiểm 1,5 giờ đầu lệnh' && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-extrabold">
                            1,5h đầu
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-700 leading-relaxed">{r.findings}</div>
                      {r.rootCause && (
                        <div className="text-xs text-slate-700 pt-1 border-t border-slate-200">
                          <strong>NN gốc:</strong> {r.rootCause}
                          {r.treatment ? <span> • <strong>Xử lý:</strong> {r.treatment}</span> : null}
                        </div>
                      )}
                    </div>

                    {imgs.length > 0 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                        {imgs.map((u, idx) => (
                          <img
                            key={idx}
                            src={u}
                            alt="PQC"
                            onClick={() => setLocalZoomImage(u)}
                            className="w-16 h-16 object-cover rounded-lg border border-slate-300 shrink-0 cursor-zoom-in"
                          />
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePrintSinglePqc(r)}
                          className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> In phiếu
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          className="min-h-[40px] px-3 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Sửa
                        </button>
                        {(isNg || r.stationStopped) && setCapas && (
                          <button
                            type="button"
                            onClick={() => handleCreateCapa(r)}
                            className="min-h-[40px] px-2.5 py-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-black cursor-pointer"
                          >
                            +CAPA
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(r.id)}
                        className="min-w-[40px] min-h-[40px] p-2 rounded-lg text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                        title="Xóa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop 6-Column Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm min-w-[880px]">
            <thead>
              <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 font-black text-xs uppercase">
                <th className="py-3 px-3 w-28">Ngày / Giờ</th>
                <th className="py-3 px-3 w-36">LSX & Model</th>
                <th className="py-3 px-3 w-64">Trạm công đoạn</th>
                <th className="py-3 px-3 w-36">Người kiểm tra</th>
                <th className="py-3 px-3">Kết quả & Nội dung</th>
                <th className="py-3 px-3 text-right w-36">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    Chưa có lượt kiểm tra PQC nào. Bấm <strong>+ Ghi nhận PQC</strong> để lưu vết ngay.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map(r => {
                  const isNg = isPqcRecordNg(r);
                  const imgs = r.imageUrls && r.imageUrls.length > 0 ? r.imageUrls : r.imageUrl ? [r.imageUrl] : [];
                  return (
                    <tr key={r.id} className={`hover:bg-slate-50 transition ${r.stationStopped && !r.resumeTime ? 'bg-rose-50/40' : ''}`}>
                      <td className="py-3 px-3 align-top font-mono text-xs">
                        <div className="font-bold text-slate-900">{r.date}</div>
                        <div className="text-slate-500 mt-0.5">{r.checkTime || '--:--'}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-mono font-black text-blue-700">{r.lsx}</div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5">{r.model}</div>
                        {r.checkType === 'Kiểm 1,5 giờ đầu lệnh' && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-extrabold">
                            1,5h đầu lệnh
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-semibold text-slate-900 text-xs leading-snug">
                          {r.stage || 'Chưa phân trạm (Phiếu cũ)'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{r.zone || (r.stage ? 'Ngoài lưu đồ' : '')}</div>
                      </td>
                      <td className="py-3 px-3 align-top text-xs">
                        <div className="font-bold text-slate-900">{getShortName(r.checkedBy)}</div>
                        {r.sampleQty ? (
                          <div className="text-[11px] text-slate-500 mt-0.5">Mẫu: {r.sampleQty} xe</div>
                        ) : null}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          {isNg ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-xs font-black">
                              <XCircle className="w-3.5 h-3.5" /> Không đạt
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-black">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Đạt
                            </span>
                          )}
                          {r.stationStopped && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black">
                              DỪNG TRẠM{r.resumeTime ? ` (Mở ${r.resumeTime})` : ''}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-800 leading-relaxed">{r.findings}</div>
                        {r.rootCause && (
                          <div className="text-xs text-slate-600 mt-0.5">
                            <strong>NN gốc:</strong> {r.rootCause}
                            {r.treatment ? ` • Xử lý: ${r.treatment}` : ''}
                          </div>
                        )}
                        {imgs.length > 0 && (
                          <div className="flex items-center gap-1.5 mt-1.5">
                            {imgs.map((u, idx) => (
                              <img
                                key={idx}
                                src={u}
                                alt="PQC"
                                onClick={() => setLocalZoomImage(u)}
                                className="w-10 h-10 object-cover rounded border border-slate-300 cursor-zoom-in"
                              />
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handlePrintSinglePqc(r)}
                            className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
                            title="In 1 phiếu PQC này"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(r)}
                            className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                            title="Sửa"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {(isNg || r.stationStopped) && setCapas && (
                            <button
                              type="button"
                              onClick={() => handleCreateCapa(r)}
                              className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-black cursor-pointer"
                              title="Tạo hồ sơ CAPA"
                            >
                              +CAPA
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(r.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>

          {filteredRecords.length > LOGS_PAGE_SIZE && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
              <span className="font-semibold text-slate-600 text-center sm:text-left">
                Hiển thị {(safeLogsPage - 1) * LOGS_PAGE_SIZE + 1}–{Math.min(safeLogsPage * LOGS_PAGE_SIZE, filteredRecords.length)} / {filteredRecords.length} lượt kiểm PQC
              </span>
              <div className="grid grid-cols-3 sm:flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeLogsPage <= 1}
                  onClick={() => setLogsPage(p => Math.max(1, p - 1))}
                  className="min-h-[40px] sm:min-h-0 px-3 py-2.5 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  ← Trước
                </button>
                <span className="px-2 py-2.5 sm:py-1.5 font-mono font-black text-slate-800 text-center">
                  {safeLogsPage} / {totalLogsPages}
                </span>
                <button
                  type="button"
                  disabled={safeLogsPage >= totalLogsPages}
                  onClick={() => setLogsPage(p => Math.min(totalLogsPages, p + 1))}
                  className="min-h-[40px] sm:min-h-0 px-3 py-2.5 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Sau →
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* VIEW 2: LSX QC05 COVERAGE — MOBILE CARDS (md:hidden) + DESKTOP TABLE (hidden md:block) */}
      {subView === 'lsx' && (
        <div className="space-y-3">
          {/* Mobile LSX Card List */}
          <div className="md:hidden space-y-2.5">
            {paginatedLsxSummaries.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                Không tìm thấy LSX nào phù hợp.
              </div>
            ) : (
              paginatedLsxSummaries.map(row => (
                <div key={row.lsx} className="rounded-2xl border-2 border-slate-200 bg-white p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-blue-700 text-base">{row.lsx}</span>
                        {row.latestDate && <span className="text-xs font-mono text-slate-500">{row.latestDate}</span>}
                      </div>
                      <div className="font-bold text-slate-900 text-sm mt-0.5">
                        {row.model}
                        {row.oqcCount > 0 && <span className="text-xs font-normal text-slate-500 ml-1.5">({row.oqcCount} xe OQC)</span>}
                      </div>
                    </div>
                    {row.isComplete ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black shrink-0">Đủ nhật ký</span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 text-xs font-black shrink-0">Thiếu PQC</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-800">{row.totalLogs} lượt PQC</span>
                      <span className={`px-2 py-0.5 rounded font-bold ${row.hasFirst15h ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
                        {row.hasFirst15h ? 'Có 1,5h đầu' : 'Chưa 1,5h'}
                      </span>
                      <span className="font-mono font-bold text-slate-700">
                        <span className="text-emerald-700">{row.passLogs}</span>/<span className={row.ngLogs > 0 ? 'text-rose-600' : 'text-slate-400'}>{row.ngLogs}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreateModal(row.lsx, row.model !== '--' ? row.model : '')}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      + Kiểm
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop LSX Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm min-w-[760px]">
              <thead>
                <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 font-black text-xs uppercase">
                  <th className="py-3 px-3 w-32">Mã LSX</th>
                  <th className="py-3 px-3">Model</th>
                  <th className="py-3 px-3 text-center w-24">Lượt PQC</th>
                  <th className="py-3 px-3 text-center w-32">1,5h đầu lệnh</th>
                  <th className="py-3 px-3 text-center w-28">Đạt / Lỗi</th>
                  <th className="py-3 px-3 text-center w-32">Đánh giá QC05</th>
                  <th className="py-3 px-3 text-right w-28">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {paginatedLsxSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-500">
                      Không tìm thấy LSX nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  paginatedLsxSummaries.map(row => (
                    <tr key={row.lsx} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-3">
                        <div className="font-mono font-black text-blue-700">{row.lsx}</div>
                        {row.latestDate && <div className="text-[11px] font-mono text-slate-500">{row.latestDate}</div>}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900">
                        {row.model}
                        {row.oqcCount > 0 && <span className="text-xs font-normal text-slate-500 ml-2">({row.oqcCount} xe OQC)</span>}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold">{row.totalLogs}</td>
                      <td className="py-3 px-3 text-center">
                        {row.hasFirst15h ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">Đã kiểm</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">Chưa có</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-xs font-bold">
                        <span className="text-emerald-700">{row.passLogs}</span> / <span className={row.ngLogs > 0 ? 'text-rose-600' : 'text-slate-400'}>{row.ngLogs}</span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {row.isComplete ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black">Đủ nhật ký</span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 text-xs font-black">Thiếu PQC</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => openCreateModal(row.lsx, row.model !== '--' ? row.model : '')}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer"
                        >
                          + Kiểm
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {lsxSummaries.length > LSX_PAGE_SIZE && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
              <span className="font-semibold text-slate-600 text-center sm:text-left">
                Hiển thị {(safeLsxPage - 1) * LSX_PAGE_SIZE + 1}–{Math.min(safeLsxPage * LSX_PAGE_SIZE, lsxSummaries.length)} / {lsxSummaries.length} LSX (Mới nhất → Cũ nhất)
              </span>
              <div className="grid grid-cols-3 sm:flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeLsxPage <= 1}
                  onClick={() => setLsxPage(p => Math.max(1, p - 1))}
                  className="px-3 py-2.5 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  ← Trước
                </button>
                <span className="px-2 py-2.5 sm:py-1.5 font-mono font-black text-slate-800 text-center">
                  {safeLsxPage} / {totalLsxPages}
                </span>
                <button
                  type="button"
                  disabled={safeLsxPage >= totalLsxPages}
                  onClick={() => setLsxPage(p => Math.min(totalLsxPages, p + 1))}
                  className="px-3 py-2.5 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Sau →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          MOBILE BOTTOM-SHEET / 1-SCREEN UNIFIED FORM MODAL (CREATE & EDIT IDENTICAL)
      ========================================================================= */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-3">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl border-t-2 sm:border-2 border-slate-300 shadow-2xl max-w-xl w-full max-h-[95dvh] sm:max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200 bg-slate-50 shrink-0">
              <h3 className="text-sm font-black text-slate-900 uppercase">
                {formMode === 'edit' ? `Sửa Nhật ký PQC (${editingId})` : 'Ghi nhận Kiểm tra PQC'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-2 -mr-1 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1 text-sm sm:text-xs">
              {/* Row 1: LSX, Model, Date + Time */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">Mã LSX *</label>
                  <input
                    type="text"
                    value={fLsx}
                    onChange={e => {
                      const v = e.target.value;
                      setFLsx(v);
                      const m = knownLsxOptions.find(o => o.lsx === v.trim().toUpperCase());
                      if (m?.model && (formMode === 'create' || !fModel)) setFModel(m.model);
                    }}
                    list="pqc-simple-lsx"
                    placeholder="VD: 26-90"
                    className="w-full px-3 py-2.5 sm:px-2.5 sm:py-2 border border-slate-300 rounded-xl sm:rounded-lg font-mono font-bold text-base sm:text-xs"
                    required
                  />
                  <datalist id="pqc-simple-lsx">
                    {knownLsxOptions.map(o => (
                      <option key={o.lsx} value={o.lsx}>{o.model}</option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">Model xe *</label>
                  <input
                    type="text"
                    value={fModel}
                    onChange={e => setFModel(e.target.value)}
                    list="pqc-simple-models"
                    placeholder="Model..."
                    className="w-full px-3 py-2.5 sm:px-2.5 sm:py-2 border border-slate-300 rounded-xl sm:rounded-lg font-bold text-base sm:text-xs"
                    required
                  />
                  <datalist id="pqc-simple-models">
                    {modelNames.map(m => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">Ngày KT *</label>
                  <input
                    type="text"
                    value={fDate}
                    onChange={e => setFDate(e.target.value)}
                    className="w-full px-3 py-2.5 sm:px-2.5 sm:py-2 border border-slate-300 rounded-xl sm:rounded-lg font-mono font-bold text-base sm:text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">Giờ KT</label>
                  <input
                    type="time"
                    value={fCheckTime}
                    onChange={e => setFCheckTime(e.target.value)}
                    className="w-full px-3 py-2.5 sm:px-2.5 sm:py-2 border border-slate-300 rounded-xl sm:rounded-lg font-mono font-bold text-base sm:text-xs"
                  />
                </div>
              </div>

              {/* Row 2: Single grouped Station select + Custom stage input + 1.5h checkbox */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-bold text-slate-700 text-xs">Trạm công đoạn *</label>
                  <label className="inline-flex items-center gap-2 font-extrabold text-blue-700 cursor-pointer text-xs py-1">
                    <input
                      type="checkbox"
                      checked={fIsFirst15h}
                      onChange={e => setFIsFirst15h(e.target.checked)}
                      className="w-4.5 h-4.5 sm:w-4 sm:h-4 accent-blue-600"
                    />
                    Kiểm 1,5 giờ đầu lệnh
                  </label>
                </div>
                <select
                  value={fStage}
                  onChange={e => setFStage(e.target.value)}
                  className="w-full px-3 py-2.5 sm:py-2 border border-slate-300 rounded-xl sm:rounded-lg font-bold text-slate-900 text-base sm:text-xs"
                >
                  <option value={CUSTOM_STAGE_VALUE}>-- Khác (Tự ghi công đoạn ngoài lưu đồ) --</option>
                  {ZONES.map(zone => (
                    <optgroup key={zone} label={zone}>
                      {allStations
                        .filter(s => s.zone === zone)
                        .map(st => (
                          <option key={st.fullLabel} value={st.fullLabel}>{st.fullLabel}</option>
                        ))}
                    </optgroup>
                  ))}
                </select>
                {fStage === CUSTOM_STAGE_VALUE && (
                  <input
                    type="text"
                    value={fCustomStage}
                    onChange={e => setFCustomStage(e.target.value)}
                    placeholder="Nhập tên công đoạn ngoài lưu đồ..."
                    className="w-full px-3 py-2.5 sm:py-2 border-2 border-blue-400 bg-blue-50/40 rounded-xl sm:rounded-lg font-semibold text-slate-900 text-base sm:text-xs"
                    required
                  />
                )}
              </div>

              {/* Row 3: Checker + Sample Qty */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">Người kiểm tra</label>
                  <select
                    value={fCheckedBy}
                    onChange={e => setFCheckedBy(e.target.value)}
                    className="w-full px-3 py-2.5 sm:px-2.5 sm:py-2 border border-slate-300 rounded-xl sm:rounded-lg font-bold text-base sm:text-xs"
                  >
                    {sharedPersonnel.map(p => (
                      <option key={p} value={p}>{getShortName(p)} — {p}</option>
                    ))}
                    {fCheckedBy && !sharedPersonnel.includes(fCheckedBy) && (
                      <option value={fCheckedBy}>{fCheckedBy}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">SL kiểm mẫu (xe)</label>
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={fSampleQty}
                    onChange={e => setFSampleQty(Number(e.target.value))}
                    className="w-full px-3 py-2.5 sm:px-2.5 sm:py-2 border border-slate-300 rounded-xl sm:rounded-lg font-mono font-bold text-base sm:text-xs"
                  />
                </div>
              </div>

              {/* Row 4: Big Thumb-Friendly Pass / Fail Toggle */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFResult('Đạt');
                    setFStationStopped(false);
                    setFStatus('Đạt hoàn toàn');
                  }}
                  className={`py-3.5 sm:py-2.5 rounded-xl border-2 font-black text-base sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-[0.98] ${
                    fResult === 'Đạt'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-emerald-50'
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5 sm:w-4 sm:h-4" /> ĐẠT (OK)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFResult('Không đạt');
                    setFStatus('Đang cải tiến');
                  }}
                  className={`py-3.5 sm:py-2.5 rounded-xl border-2 font-black text-base sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-[0.98] ${
                    fResult === 'Không đạt'
                      ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-rose-50'
                  }`}
                >
                  <XCircle className="w-5 h-5 sm:w-4 sm:h-4" /> KHÔNG ĐẠT
                </button>
              </div>

              {/* If Đạt: just 1 optional note */}
              {fResult === 'Đạt' ? (
                <div>
                  <input
                    type="text"
                    value={fFindings}
                    onChange={e => setFFindings(e.target.value)}
                    placeholder="Ghi chú nhanh (không bắt buộc)..."
                    className="w-full px-3 py-2.5 sm:py-2 border border-slate-300 rounded-xl sm:rounded-lg text-base sm:text-xs"
                  />
                </div>
              ) : (
                /* If Không đạt: compact NG details + auto 3-repeat stop station + image upload */
                <div className="space-y-3 p-3 rounded-xl bg-rose-50/50 border border-rose-200">
                  {(mustTriggerStopStation || projectedRepeatCount === 2 || fStationStopped) && (
                    <div className={`p-2.5 rounded-lg text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 ${
                      mustTriggerStopStation || fStationStopped ? 'bg-rose-100 text-rose-900 border border-rose-300' : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}>
                      <span className="flex items-center gap-1.5">
                        {mustTriggerStopStation || fStationStopped ? (
                          <><ShieldAlert className="w-4 h-4 shrink-0" /> Lỗi lần {projectedRepeatCount} — BẮT BUỘC DỪNG TRẠM!</>
                        ) : (
                          <><AlertTriangle className="w-4 h-4 shrink-0" /> Cảnh báo: Lỗi lần 2 tại trạm này (lần 3 dừng trạm)</>
                        )}
                      </span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer py-1">
                        <input
                          type="checkbox"
                          checked={fStationStopped}
                          onChange={e => setFStationStopped(e.target.checked)}
                          className="w-4.5 h-4.5 sm:w-4 sm:h-4 accent-rose-600"
                        />
                        Dừng trạm
                      </label>
                    </div>
                  )}

                  {!mustTriggerStopStation && projectedRepeatCount < 2 && (
                    <label className="inline-flex items-center gap-2 font-bold text-rose-800 cursor-pointer text-xs py-1">
                      <input
                        type="checkbox"
                        checked={fStationStopped}
                        onChange={e => setFStationStopped(e.target.checked)}
                        className="w-4.5 h-4.5 sm:w-3.5 sm:h-3.5 accent-rose-600"
                      />
                      Kích hoạt Dừng trạm thủ công
                    </label>
                  )}

                  {fStationStopped && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="time"
                        value={fResumeTime}
                        onChange={e => setFResumeTime(e.target.value)}
                        title="Giờ cho chạy lại trạm"
                        className="px-2.5 py-2 sm:py-1.5 bg-white border border-rose-300 rounded-xl sm:rounded-lg font-mono font-bold text-base sm:text-xs"
                      />
                      <select
                        value={fResumedBy}
                        onChange={e => setFResumedBy(e.target.value)}
                        className="px-2.5 py-2 sm:py-1.5 bg-white border border-rose-300 rounded-xl sm:rounded-lg font-bold text-base sm:text-sm"
                      >
                        <option value="">Người mở trạm (chưa mở)</option>
                        {sharedPersonnel.map(p => (
                          <option key={p} value={p}>Mở: {getShortName(p)}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-slate-800 mb-1 text-xs">Mô tả lỗi phát hiện *</label>
                    <input
                      type="text"
                      value={fFindings}
                      onChange={e => setFFindings(e.target.value)}
                      placeholder="VD: Lỏng ốc càng sau / Xước sườn nhựa..."
                      className="w-full px-3 py-2.5 sm:py-2 bg-white border border-rose-300 rounded-xl sm:rounded-lg font-semibold text-base sm:text-xs"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-rose-800 mb-1 text-xs">Nguyên nhân gốc (QA03) *</label>
                      <input
                        type="text"
                        value={fRootCause}
                        onChange={e => setFRootCause(e.target.value)}
                        placeholder="VD: Thiếu lực siết / Lỗi LK NCC..."
                        className="w-full px-3 py-2.5 sm:py-2 bg-white border border-rose-300 rounded-xl sm:rounded-lg font-semibold text-base sm:text-xs"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 text-xs">Hướng xử lý tức thời</label>
                      <input
                        type="text"
                        value={fTreatment}
                        onChange={e => setFTreatment(e.target.value)}
                        placeholder="VD: Siết lại lực chuẩn, nhắc CN..."
                        className="w-full px-3 py-2.5 sm:py-2 bg-white border border-slate-300 rounded-xl sm:rounded-lg text-base sm:text-xs"
                      />
                    </div>
                  </div>

                  {/* Mobile-Friendly Camera / Photo Upload (Firebase Storage) */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {fImageUrls.map((url, idx) => (
                      <div key={idx} className="relative w-16 h-16 sm:w-14 sm:h-14 rounded-lg overflow-hidden border border-slate-300 shrink-0">
                        <img src={url} alt="PQC" onClick={() => setLocalZoomImage(url)} className="w-full h-full object-cover cursor-zoom-in" />
                        <button
                          type="button"
                          onClick={() => setFImageUrls(prev => prev.filter((_, i) => i !== idx))}
                          className="absolute top-0.5 right-0.5 bg-rose-600 text-white rounded-full w-5 h-5 sm:w-4 sm:h-4 text-[10px] font-black cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    {fImageUrls.length < 3 && (
                      <label className="px-4 py-3 sm:px-3 sm:py-2 rounded-xl sm:rounded-lg border-2 sm:border border-dashed border-slate-400 bg-white hover:border-blue-600 text-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1.5">
                        <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        {isUploadingImg ? 'Đang tải...' : `Chụp / Chọn ảnh (${fImageUrls.length}/3)`}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={isUploadingImg}
                          onChange={async e => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setIsUploadingImg(true);
                            try {
                              const url = await uploadQmsImage(file, 'pqc', 'pqc');
                              if (url) setFImageUrls(prev => [...prev, url]);
                            } finally {
                              setIsUploadingImg(false);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                    )}
                    {formMode === 'edit' && (
                      <select
                        value={fStatus}
                        onChange={e => setFStatus(e.target.value as PQCRecord['status'])}
                        className="w-full sm:w-auto sm:ml-auto px-3 py-2.5 sm:px-2.5 sm:py-2 bg-white border border-slate-300 rounded-xl sm:rounded-lg font-bold text-base sm:text-sm"
                      >
                        <option value="Đang cải tiến">Đang cải tiến</option>
                        <option value="Đã cải tiến">Đã cải tiến</option>
                        <option value="Đạt hoàn toàn">Đạt hoàn toàn</option>
                      </select>
                    )}
                  </div>
                </div>
              )}
              </div>

              {/* STICKY BOTTOM ACTION BAR (ALWAYS REACHABLE WITH 1 THUMB ON MOBILE) */}
              <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-3 sm:py-2 rounded-xl sm:rounded-lg bg-slate-200 sm:bg-slate-100 hover:bg-slate-300 sm:hover:bg-slate-200 text-slate-800 text-sm sm:text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-3 sm:py-2 rounded-xl sm:rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm sm:text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {formMode === 'edit' ? 'Lưu thay đổi' : 'Lưu PQC'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          SIMPLE CONFIG MODAL: SHARED PERSONNEL & CUSTOM STATION (BOTTOM-SHEET ON MOBILE)
      ========================================================================= */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl border-t-2 sm:border-2 border-slate-300 shadow-2xl max-w-lg w-full max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200 bg-slate-50 shrink-0">
              <h3 className="text-sm font-black text-slate-900 uppercase">Danh sách Nhân sự cố định &amp; Trạm PQC</h3>
              <button type="button" onClick={() => setShowConfigModal(false)} className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:bg-slate-200 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-700">Danh sách nhân sự kiểm tra PQC cố định:</div>
                <div className="flex flex-wrap gap-1.5">
                  {sharedPersonnel.map(p => (
                    <span key={p} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold">
                      {p}
                      {sharedPersonnel.length > 1 && (
                        <button
                          type="button"
                          onClick={() => persistPqcConfig({ ...pqcConfig, personnel: sharedPersonnel.filter(x => x !== p) })}
                          className="text-rose-600 font-black cursor-pointer px-1"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <input
                    type="text"
                    value={newPersonInput}
                    onChange={e => setNewPersonInput(e.target.value)}
                    placeholder="Nhập tên nhân sự mới..."
                    className="flex-1 min-w-[180px] px-3 py-2 border border-slate-300 rounded-xl sm:rounded-lg text-base sm:text-sm font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newPersonInput.trim();
                      if (clean && !sharedPersonnel.includes(clean)) {
                        persistPqcConfig({ ...pqcConfig, personnel: [...sharedPersonnel, clean] });
                      }
                      setNewPersonInput('');
                    }}
                    className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl sm:rounded-lg bg-blue-600 text-white text-sm sm:text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    + Thêm
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-200">
                <div className="text-xs font-extrabold text-slate-700">Thêm trạm công đoạn mới (nếu phát sinh):</div>
                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                  <select
                    value={newStationZone}
                    onChange={e => setNewStationZone(e.target.value as PqcZoneName)}
                    className="w-full sm:w-auto px-3 py-2 border border-slate-300 rounded-xl sm:rounded-lg text-base sm:text-sm font-bold"
                  >
                    {ZONES.map(z => <option key={z} value={z}>{z}</option>)}
                  </select>
                  <div className="flex gap-2 flex-1">
                    <input
                      type="text"
                      value={newStationName}
                      onChange={e => setNewStationName(e.target.value)}
                      placeholder="Tên trạm mới..."
                      className="flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-xl sm:rounded-lg text-base sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const n = newStationName.trim();
                        if (!n) return;
                        persistPqcConfig({
                          ...pqcConfig,
                          customStations: [...(pqcConfig.customStations || []), { code: 'TC', zone: newStationZone, name: n, fullLabel: n }]
                        });
                        setNewStationName('');
                      }}
                      className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl sm:rounded-lg bg-slate-800 text-white text-sm sm:text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      + Thêm
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-white flex justify-end shrink-0">
              <button type="button" onClick={() => setShowConfigModal(false)} className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-5 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-blue-600 text-white text-sm sm:text-xs font-extrabold cursor-pointer">
                Xong
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
