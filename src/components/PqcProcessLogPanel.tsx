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
  Eye,
  Pencil,
  Trash2,
  Download,
  Printer,
  Settings,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Layers,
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

const CHECK_TYPES: PqcCheckType[] = [
  'Kiểm 1,5 giờ đầu lệnh',
  'Tuần tra công đoạn',
  'Tái kiểm sau dừng trạm',
  'Ghi nhận sự cố'
];

function getNowDateVi(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getNowTimeHHmm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function getShortPersonName(fullName: string): string {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || '';
  return parts[parts.length - 1];
}

function parseMonthFromDateStr(dateStr?: string): number | null {
  const s = String(dateStr || '').trim();
  if (!s) return null;
  const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dm) return parseInt(dm[2], 10);
  const ym = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (ym) return parseInt(ym[2], 10);
  return null;
}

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
  setViewDetailModal,
  uploadQmsImage,
  setLocalZoomImage,
  externalOpenAddTrigger = 0,
  externalExportTrigger = 0
}: PqcProcessLogPanelProps) {
  const [subView, setSubView] = useState<'lsx_summary' | 'all_logs' | 'issues_stops'>('lsx_summary');

  // Shared personnel & custom stations config (synced via dk_custom_pqc_items)
  const [pqcConfig, setPqcConfig] = useState<PqcCustomConfig>(() => loadPqcConfig());
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [newPersonInput, setNewPersonInput] = useState('');
  const [newStationZone, setNewStationZone] = useState<PqcZoneName>('Tổ hợp Khung');
  const [newStationCode, setNewStationCode] = useState('');
  const [newStationName, setNewStationName] = useState('');

  const persistPqcConfig = (next: PqcCustomConfig) => {
    setPqcConfig(next);
    const serialized = JSON.stringify(next);
    safeStorage.setItem('dk_custom_pqc_items', serialized);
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

  // Filters
  const [searchText, setSearchText] = useState('');
  const [filterMonth, setFilterMonth] = useState('All');
  const [filterModel, setFilterModel] = useState('All');
  const [filterZone, setFilterZone] = useState<string>('All');
  const [filterCheckType, setFilterCheckType] = useState<string>('All');
  const [filterResult, setFilterResult] = useState<string>('All');
  const [filterPerson, setFilterPerson] = useState<string>('All');

  // Unified Create / Edit Modal state
  const [showFormModal, setShowFormModal] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [createTab, setCreateTab] = useState<'single' | 'batch_15h'>('single');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Unified form fields (identical for Create & Edit)
  const [fLsx, setFLsx] = useState('');
  const [fModel, setFModel] = useState('');
  const [fQty, setFQty] = useState<number>(100);
  const [fDate, setFDate] = useState<string>(() => getNowDateVi());
  const [fCheckTime, setFCheckTime] = useState<string>(() => getNowTimeHHmm());
  const [fCheckType, setFCheckType] = useState<PqcCheckType>('Kiểm 1,5 giờ đầu lệnh');
  const [fZone, setFZone] = useState<PqcZoneName>('Tổ hợp Khung');
  const [fStage, setFStage] = useState<string>(PQC_DEFAULT_STATIONS[1].fullLabel);
  const [fCheckedBy, setFCheckedBy] = useState<string>('Hoàng Văn Phấn');
  const [fAuditedPerson, setFAuditedPerson] = useState<string>('Tân');
  const [fSampleQty, setFSampleQty] = useState<number>(3);
  const [fFailedQty, setFFailedQty] = useState<number>(0);
  const [fResult, setFResult] = useState<'Đạt' | 'Không đạt'>('Đạt');
  const [fFindings, setFFindings] = useState<string>('');
  const [fRootCause, setFRootCause] = useState<string>('');
  const [fTreatment, setFTreatment] = useState<string>('');
  const [fStationStopped, setFStationStopped] = useState<boolean>(false);
  const [fStopTime, setFStopTime] = useState<string>('');
  const [fResumeTime, setFResumeTime] = useState<string>('');
  const [fResumedBy, setFResumedBy] = useState<string>('');
  const [fStatus, setFStatus] = useState<PQCRecord['status']>('Đạt hoàn toàn');
  const [fImageUrls, setFImageUrls] = useState<string[]>([]);
  const [isUploadingImg, setIsUploadingImg] = useState(false);

  // Batch multi-station 1.5h check state
  type BatchStationEntry = { state: 'skip' | 'ok' | 'ng'; note: string; auditedPerson: string };
  const [batchStationResults, setBatchStationResults] = useState<
    Record<string, BatchStationEntry>
  >({});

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

  // Unique models in PQC
  const uniquePqcModels = useMemo(() => {
    return Array.from(new Set(pqcRecords.map(r => r.model).filter(Boolean))).sort();
  }, [pqcRecords]);

  // Helper: count existing NG occurrences on same LSX + Station (Rule: 3-Repeat Stop Station)
  const existingRepeatNgCount = useMemo(() => {
    const cleanLsx = fLsx.trim().toUpperCase();
    const cleanStage = fStage.trim();
    if (!cleanLsx || !cleanStage) return 0;
    return pqcRecords.filter(r => {
      if (formMode === 'edit' && r.id === editingId) return false;
      const sameLsx = String(r.lsx || '').trim().toUpperCase() === cleanLsx;
      const sameStage = String(r.stage || '').trim() === cleanStage;
      return sameLsx && sameStage && isPqcRecordNg(r);
    }).length;
  }, [pqcRecords, fLsx, fStage, formMode, editingId]);

  const projectedRepeatCount = fResult === 'Không đạt' ? existingRepeatNgCount + 1 : 0;
  const mustTriggerStopStation = fResult === 'Không đạt' && projectedRepeatCount >= 3;

  useEffect(() => {
    if (mustTriggerStopStation && !fStationStopped) {
      setFStationStopped(true);
      if (!fStopTime) setFStopTime(getNowTimeHHmm());
    }
  }, [mustTriggerStopStation]);

  // Open create modal helper (optionally prefilled with LSX & Model)
  const openCreateModal = (prefillLsx?: string, prefillModel?: string, initialTab: 'single' | 'batch_15h' = 'single') => {
    setFormMode('create');
    setCreateTab(initialTab);
    setEditingId(null);
    setFLsx(prefillLsx || knownLsxOptions[0]?.lsx || '');
    setFModel(prefillModel || knownLsxOptions[0]?.model || modelNames[0] || '');
    setFQty(100);
    setFDate(getNowDateVi());
    setFCheckTime(getNowTimeHHmm());
    setFCheckType('Kiểm 1,5 giờ đầu lệnh');
    setFZone('Tổ hợp Khung');
    const firstZoneStation = allStations.find(s => s.zone === 'Tổ hợp Khung') || allStations[0];
    setFStage(firstZoneStation?.fullLabel || '');
    setFCheckedBy(sharedPersonnel.includes('Hoàng Văn Phấn') ? 'Hoàng Văn Phấn' : sharedPersonnel[0] || '');
    setFAuditedPerson(sharedPersonnel.includes('Tân') ? 'Tân' : sharedPersonnel[0] || '');
    setFSampleQty(3);
    setFFailedQty(0);
    setFResult('Đạt');
    setFFindings('');
    setFRootCause('');
    setFTreatment('');
    setFStationStopped(false);
    setFStopTime('');
    setFResumeTime('');
    setFResumedBy('');
    setFStatus('Đạt hoàn toàn');
    setFImageUrls([]);
    setBatchStationResults({});
    setShowFormModal(true);
  };

  const openEditModal = (r: PQCRecord) => {
    setFormMode('edit');
    setCreateTab('single');
    setEditingId(r.id);
    setFLsx(r.lsx || '');
    setFModel(r.model || '');
    setFQty(Number(r.qty || 100));
    setFDate(r.date || getNowDateVi());
    setFCheckTime(r.checkTime || '');
    setFCheckType(r.checkType || 'Ghi nhận sự cố');
    const matchedStation = allStations.find(s => s.fullLabel === r.stage);
    setFZone(r.zone || matchedStation?.zone || 'Tổ hợp Khung');
    setFStage(r.stage || matchedStation?.fullLabel || '');
    setFCheckedBy(r.checkedBy || sharedPersonnel[0] || '');
    setFAuditedPerson(r.auditedPerson || '');
    setFSampleQty(Number(r.sampleQty ?? 3));
    const ng = isPqcRecordNg(r);
    setFResult(r.result || (ng ? 'Không đạt' : 'Đạt'));
    setFFailedQty(Number(r.failedQty ?? (ng ? 1 : 0)));
    setFFindings(r.findings || '');
    setFRootCause(r.rootCause || '');
    setFTreatment(r.treatment || '');
    setFStationStopped(Boolean(r.stationStopped));
    setFStopTime(r.stopTime || '');
    setFResumeTime(r.resumeTime || '');
    setFResumedBy(r.resumedBy || '');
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

  // External triggers from parent header buttons
  useEffect(() => {
    if (externalOpenAddTrigger > 0) {
      openCreateModal();
    }
  }, [externalOpenAddTrigger]);

  useEffect(() => {
    if (externalExportTrigger > 0) {
      handleExportPqcExcel();
    }
  }, [externalExportTrigger]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return pqcRecords.filter(r => {
      if (filterMonth !== 'All') {
        const m = parseMonthFromDateStr(r.date);
        if (String(m) !== filterMonth) return false;
      }
      if (filterModel !== 'All' && r.model !== filterModel) return false;
      if (filterZone !== 'All' && (r.zone || '') !== filterZone) return false;
      if (filterCheckType !== 'All' && (r.checkType || 'Ghi nhận sự cố') !== filterCheckType) return false;
      if (filterResult === 'Đạt' && isPqcRecordNg(r)) return false;
      if (filterResult === 'Không đạt' && !isPqcRecordNg(r)) return false;
      if (filterResult === 'Dừng trạm' && !r.stationStopped) return false;
      if (
        filterPerson !== 'All' &&
        r.checkedBy !== filterPerson &&
        r.auditedPerson !== filterPerson
      ) {
        return false;
      }
      if (q) {
        const hay = `${r.id} ${r.lsx} ${r.model} ${r.stage || ''} ${r.zone || ''} ${r.checkedBy} ${r.auditedPerson || ''} ${r.findings} ${r.rootCause || ''} ${r.treatment || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pqcRecords, searchText, filterMonth, filterModel, filterZone, filterCheckType, filterResult, filterPerson]);

  // LSX Coverage Summary (QC05 — 100% LSX must have complete PQC log + 1.5h first check)
  const lsxSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        lsx: string;
        model: string;
        latestDate: string;
        oqcCount: number;
        pqcLogs: PQCRecord[];
        hasFirst15h: boolean;
        passLogs: number;
        ngLogs: number;
        stopCount: number;
        unresolvedStops: number;
        inspectors: string[];
        isQc05Complete: boolean;
      }
    >();

    // Seed from OQC (matching month/model filter if set)
    oqcRecords.forEach(o => {
      const lsx = String(o.lsx || '').trim().toUpperCase();
      if (!lsx) return;
      if (filterMonth !== 'All') {
        const m = o.month || parseMonthFromDateStr(o.date);
        if (String(m) !== filterMonth) return;
      }
      if (filterModel !== 'All' && o.model !== filterModel) return;
      const existing = map.get(lsx);
      if (!existing) {
        map.set(lsx, {
          lsx,
          model: o.model || '--',
          latestDate: o.date || '',
          oqcCount: 1,
          pqcLogs: [],
          hasFirst15h: false,
          passLogs: 0,
          ngLogs: 0,
          stopCount: 0,
          unresolvedStops: 0,
          inspectors: [],
          isQc05Complete: false
        });
      } else {
        existing.oqcCount += 1;
        if (!existing.model || existing.model === '--') existing.model = o.model || '--';
      }
    });

    // Merge PQC records
    filteredRecords.forEach(p => {
      const lsx = String(p.lsx || '').trim().toUpperCase();
      if (!lsx) return;
      let row = map.get(lsx);
      if (!row) {
        row = {
          lsx,
          model: p.model || '--',
          latestDate: p.date || '',
          oqcCount: 0,
          pqcLogs: [],
          hasFirst15h: false,
          passLogs: 0,
          ngLogs: 0,
          stopCount: 0,
          unresolvedStops: 0,
          inspectors: [],
          isQc05Complete: false
        };
        map.set(lsx, row);
      }
      row.pqcLogs.push(p);
      if (p.checkType === 'Kiểm 1,5 giờ đầu lệnh') row.hasFirst15h = true;
      if (isPqcRecordNg(p)) row.ngLogs += 1;
      else row.passLogs += 1;
      if (p.stationStopped) {
        row.stopCount += 1;
        if (!p.resumeTime) row.unresolvedStops += 1;
      }
      if (p.checkedBy && !row.inspectors.includes(p.checkedBy)) {
        row.inspectors.push(p.checkedBy);
      }
      if (p.date && !row.latestDate) row.latestDate = p.date;
    });

    const list = Array.from(map.values()).map(item => {
      const hasAnyLog = item.pqcLogs.length > 0;
      const hasRequiredFields = item.pqcLogs.some(
        l => Boolean(l.lsx && l.model && l.checkedBy && (l.result || l.status))
      );
      return {
        ...item,
        isQc05Complete: hasAnyLog && hasRequiredFields
      };
    });

    // Apply search filter on LSX summary too
    const q = searchText.trim().toLowerCase();
    const filteredList = q
      ? list.filter(
          x =>
            x.lsx.toLowerCase().includes(q) ||
            x.model.toLowerCase().includes(q) ||
            x.inspectors.some(n => n.toLowerCase().includes(q))
        )
      : list;

    return filteredList.sort((a, b) => {
      // Missing logs or active stops float up for visibility, then by LSX desc
      if (a.unresolvedStops !== b.unresolvedStops) return b.unresolvedStops - a.unresolvedStops;
      if (a.isQc05Complete !== b.isQc05Complete) return a.isQc05Complete ? 1 : -1;
      return b.lsx.localeCompare(a.lsx);
    });
  }, [oqcRecords, filteredRecords, filterMonth, filterModel, searchText]);

  // Top KPI summary metrics
  const kpiStats = useMemo(() => {
    const totalLsx = lsxSummaries.length;
    const coveredLsx = lsxSummaries.filter(x => x.isQc05Complete).length;
    const first15hLsx = lsxSummaries.filter(x => x.hasFirst15h).length;
    const qc05Rate = totalLsx > 0 ? Number(((coveredLsx / totalLsx) * 100).toFixed(1)) : 0;
    const passCount = filteredRecords.filter(r => !isPqcRecordNg(r)).length;
    const ngCount = filteredRecords.filter(isPqcRecordNg).length;
    const stopCount = filteredRecords.filter(r => r.stationStopped).length;
    const openStopCount = filteredRecords.filter(r => r.stationStopped && !r.resumeTime).length;
    const inProgressIssues = filteredRecords.filter(r => r.status === 'Đang cải tiến').length;
    return {
      totalLsx,
      coveredLsx,
      missingLsx: Math.max(0, totalLsx - coveredLsx),
      first15hLsx,
      qc05Rate,
      passCount,
      ngCount,
      stopCount,
      openStopCount,
      inProgressIssues
    };
  }, [lsxSummaries, filteredRecords]);

  // Submit unified Single Create/Edit
  const handleSubmitSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fLsx.trim() || !fModel.trim()) {
      alert('Vui lòng nhập đầy đủ Mã lệnh sản xuất (LSX) và Dòng xe (Model)!');
      return;
    }
    if (fResult === 'Không đạt' && !fFindings.trim()) {
      alert('Khi kết quả là Không đạt (NG), vui lòng mô tả chi tiết lỗi phát hiện!');
      return;
    }
    if (fResult === 'Không đạt' && !fRootCause.trim()) {
      alert('Theo quy định QA03 năm 2027, vui lòng điền Nguyên nhân gốc trước khi lưu bản ghi lỗi!');
      return;
    }

    const finalFindings =
      fFindings.trim() ||
      (fResult === 'Đạt' ? `Kiểm tra trạm ${fStage || fZone} đạt tiêu chuẩn kỹ thuật.` : '');

    const finalStatus: PQCRecord['status'] =
      fResult === 'Đạt'
        ? 'Đạt hoàn toàn'
        : fStatus === 'Đạt hoàn toàn'
        ? 'Đang cải tiến'
        : fStatus;

    const recordData: PQCRecord = {
      id: formMode === 'edit' && editingId ? editingId : `PQC-${Date.now().toString().slice(-6)}`,
      lsx: fLsx.trim().toUpperCase(),
      model: fModel.trim(),
      date: fDate.trim() || getNowDateVi(),
      checkTime: fCheckTime.trim() || getNowTimeHHmm(),
      checkType: fCheckType,
      zone: fZone,
      stage: fStage,
      qty: Number(fQty) || 0,
      sampleQty: Number(fSampleQty) || 1,
      failedQty: fResult === 'Đạt' ? 0 : Math.max(1, Number(fFailedQty) || 1),
      checkedBy: fCheckedBy,
      auditedPerson: fAuditedPerson,
      result: fResult,
      findings: finalFindings,
      rootCause: fResult === 'Không đạt' ? fRootCause.trim() : fRootCause.trim() || undefined,
      treatment: fTreatment.trim() || undefined,
      repeatCount: fResult === 'Không đạt' ? projectedRepeatCount : 0,
      stationStopped: fResult === 'Không đạt' ? fStationStopped || mustTriggerStopStation : false,
      stopTime: fStationStopped || mustTriggerStopStation ? fStopTime || getNowTimeHHmm() : undefined,
      resumeTime: fStationStopped ? fResumeTime.trim() || undefined : undefined,
      resumedBy: fStationStopped ? fResumedBy.trim() || undefined : undefined,
      status: finalStatus,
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

  // Submit Batch Multi-Station 1.5h check
  const handleSubmitBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fLsx.trim() || !fModel.trim()) {
      alert('Vui lòng nhập Mã lệnh sản xuất (LSX) và Dòng xe (Model)!');
      return;
    }
    const entries = (Object.entries(batchStationResults) as Array<[string, BatchStationEntry]>).filter(
      ([, v]) => v.state === 'ok' || v.state === 'ng'
    );
    if (entries.length === 0) {
      alert('Vui lòng tích chọn ít nhất 1 trạm công đoạn (Đạt hoặc Không đạt)!');
      return;
    }
    const nowTs = Date.now();
    const newRecords: PQCRecord[] = entries.map(([stationLabel, val], idx) => {
      const stObj = allStations.find(s => s.fullLabel === stationLabel);
      const isNg = val.state === 'ng';
      return {
        id: `PQC-${String(nowTs + idx).slice(-6)}`,
        lsx: fLsx.trim().toUpperCase(),
        model: fModel.trim(),
        date: fDate.trim() || getNowDateVi(),
        checkTime: fCheckTime.trim() || getNowTimeHHmm(),
        checkType: fCheckType,
        zone: stObj?.zone || 'Tổ hợp Khung',
        stage: stationLabel,
        qty: Number(fQty) || 0,
        sampleQty: Number(fSampleQty) || 3,
        failedQty: isNg ? 1 : 0,
        checkedBy: fCheckedBy,
        auditedPerson: val.auditedPerson || fAuditedPerson,
        result: isNg ? 'Không đạt' : 'Đạt',
        findings:
          val.note.trim() ||
          (isNg ? `Phát hiện sai lỗi tại ${stationLabel} trong lượt ${fCheckType}.` : `Kiểm tra ${stationLabel} đạt chuẩn (${fCheckType}).`),
        rootCause: isNg ? val.note.trim() || 'Đang xác minh nguyên nhân gốc tại trạm' : undefined,
        repeatCount: isNg ? 1 : 0,
        stationStopped: false,
        status: isNg ? 'Đang cải tiến' : 'Đạt hoàn toàn',
        imageUrl: '',
        imageUrls: [],
        updatedAt: new Date().toISOString()
      };
    });

    savePqcRecords([...newRecords, ...pqcRecords]);
    setShowFormModal(false);
    alert(`Đã lưu thành công ${newRecords.length} lượt kiểm tra công đoạn cho LSX ${fLsx.trim().toUpperCase()}!`);
  };

  // Mark all stations of a zone OK in batch mode
  const markZoneBatchOk = (zone: PqcZoneName) => {
    const zoneStations = allStations.filter(s => s.zone === zone);
    setBatchStationResults(prev => {
      const next = { ...prev };
      zoneStations.forEach(st => {
        next[st.fullLabel] = {
          state: 'ok',
          note: prev[st.fullLabel]?.note || '',
          auditedPerson: prev[st.fullLabel]?.auditedPerson || fAuditedPerson
        };
      });
      return next;
    });
  };

  // Delete record
  const handleDeleteRecord = (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa bản ghi nhật ký PQC này không?')) return;
    trackDeletedId('dk_pqc_records', id);
    savePqcRecords(pqcRecords.filter(r => r.id !== id));
  };

  // Create CAPA directly from PQC NG / Stopped Station
  const handleCreateCapaFromPqc = (r: PQCRecord) => {
    if (!setCapas) return;
    const current = Array.isArray(capas) ? capas : [];
    const yr = new Date().getFullYear();
    const nextNum =
      current.reduce((mx, c) => {
        const m = String(c?.id || c?.CAPAID || '').match(/CAPA-\d{4}-(\d+)/);
        return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
      }, 0) + 1;
    const nextId = `CAPA-${yr}-${String(nextNum).padStart(3, '0')}`;
    const title = `[PQC${r.stationStopped ? ' - DỪNG TRẠM' : ''}] ${r.model} • LSX ${r.lsx} (${r.stage || r.zone || 'Công đoạn'}): ${r.findings}`;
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
      rootCause: r.rootCause || r.findings || 'Phát hiện lỗi công đoạn PQC',
      RootCause: r.rootCause || r.findings || 'Phát hiện lỗi công đoạn PQC',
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
    alert(`Đã tạo hồ sơ ${nextId} từ phiếu PQC ${r.id} và đồng bộ Cloud!`);
  };

  // Export Excel (.xlsx 2 sheets)
  const handleExportPqcExcel = () => {
    const wb = XLSXStyle.utils.book_new();

    const headerStyle = {
      font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 10 },
      fill: { fgColor: { rgb: '1D4ED8' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
    };
    const titleStyle = {
      font: { bold: true, color: { rgb: '0F172A' }, sz: 13 },
      alignment: { horizontal: 'left', vertical: 'center' }
    };

    // Sheet 1: Nhật ký kiểm tra công đoạn PQC
    const logHeaders = [
      'Mã phiếu',
      'Ngày kiểm',
      'Giờ kiểm',
      'Mã LSX',
      'Model xe',
      'Loại kiểm tra',
      'Tổ hợp',
      'Trạm công đoạn',
      'Người kiểm tra',
      'Người được kiểm',
      'SLLR',
      'SL mẫu',
      'SL lỗi',
      'Kết quả',
      'Lỗi lặp / Dừng trạm',
      'Nội dung ghi nhận',
      'Nguyên nhân gốc (QA03)',
      'Hướng xử lý',
      'Trạng thái'
    ];
    const logRows = filteredRecords.map(r => [
      r.id,
      r.date,
      r.checkTime || '--',
      r.lsx,
      r.model,
      r.checkType || 'Ghi nhận sự cố',
      r.zone || '--',
      r.stage || '--',
      r.checkedBy,
      r.auditedPerson || '--',
      r.qty || 0,
      r.sampleQty ?? '--',
      r.failedQty ?? (isPqcRecordNg(r) ? 1 : 0),
      isPqcRecordNg(r) ? 'Không đạt' : 'Đạt',
      r.stationStopped
        ? `DỪNG TRẠM (${r.stopTime || ''}${r.resumeTime ? ` → Mở ${r.resumeTime} bởi ${r.resumedBy || ''}` : ' - Chưa mở'})`
        : r.repeatCount && r.repeatCount > 0
        ? `Lỗi lặp lần ${r.repeatCount}`
        : 'Bình thường',
      r.findings || '',
      r.rootCause || '',
      r.treatment || '',
      r.status
    ]);

    const ws1Data = [
      ['CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — THƯƠNG HIỆU: DKBike ("Xe cho cả gia đình") — PHÒNG QUẢN LÝ CHẤT LƯỢNG (QLCL / DK QMS)'],
      ['NHẬT KÝ KIỂM TRA CÔNG ĐOẠN LẮP RÁP (PQC — CHỈ TIÊU QC05)'],
      [`Ngày xuất: ${new Date().toLocaleString('vi-VN')} | Tổng lượt kiểm: ${filteredRecords.length} | Đạt: ${kpiStats.passCount} | Không đạt: ${kpiStats.ngCount} | Dừng trạm: ${kpiStats.stopCount}`],
      [],
      logHeaders,
      ...logRows
    ];
    const ws1 = XLSXStyle.utils.aoa_to_sheet(ws1Data);
    ws1['A1'].s = titleStyle;
    ws1['A2'].s = titleStyle;
    logHeaders.forEach((_, idx) => {
      const ref = XLSXStyle.utils.encode_cell({ r: 4, c: idx });
      if (ws1[ref]) ws1[ref].s = headerStyle;
    });
    ws1['!cols'] = [14, 12, 10, 12, 18, 22, 16, 36, 18, 16, 8, 8, 8, 12, 24, 38, 28, 28, 16].map(wch => ({ wch }));
    XLSXStyle.utils.book_append_sheet(wb, ws1, '1_Nhat_Ky_PQC');

    // Sheet 2: Tổng hợp độ phủ theo LSX (QC05)
    const lsxHeaders = [
      'STT',
      'Mã LSX',
      'Dòng xe (Model)',
      'SL xe OQC',
      'Tổng lượt PQC',
      'Kiểm 1,5h đầu lệnh',
      'Lượt Đạt',
      'Lượt Không đạt',
      'Lần dừng trạm',
      'Người kiểm tra',
      'Đánh giá QC05'
    ];
    const lsxRows = lsxSummaries.map((s, idx) => [
      idx + 1,
      s.lsx,
      s.model,
      s.oqcCount,
      s.pqcLogs.length,
      s.hasFirst15h ? 'Đã kiểm 1,5h đầu' : 'Chưa kiểm 1,5h đầu',
      s.passLogs,
      s.ngLogs,
      s.stopCount,
      s.inspectors.join(', ') || '--',
      s.isQc05Complete ? 'Đủ nhật ký' : 'Thiếu nhật ký PQC'
    ]);
    const ws2Data = [
      ['CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike — PHÒNG QUẢN LÝ CHẤT LƯỢNG (QLCL / DK QMS)'],
      [`TỔNG HỢP ĐỘ PHỦ NHẬT KÝ PQC THEO LỆNH SẢN XUẤT (CHỈ TIÊU QC05: ${kpiStats.qc05Rate}% — ${kpiStats.coveredLsx}/${kpiStats.totalLsx} LSX)`],
      [],
      lsxHeaders,
      ...lsxRows
    ];
    const ws2 = XLSXStyle.utils.aoa_to_sheet(ws2Data);
    ws2['A1'].s = titleStyle;
    ws2['A2'].s = titleStyle;
    lsxHeaders.forEach((_, idx) => {
      const ref = XLSXStyle.utils.encode_cell({ r: 3, c: idx });
      if (ws2[ref]) ws2[ref].s = headerStyle;
    });
    ws2['!cols'] = [6, 14, 22, 12, 14, 20, 12, 14, 14, 28, 20].map(wch => ({ wch }));
    XLSXStyle.utils.book_append_sheet(wb, ws2, '2_Tong_Hop_LSX_QC05');

    XLSXStyle.writeFile(wb, `DKBike_Nhat_Ky_PQC_QC05_${getLocalYmd(new Date())}.xlsx`);
  };

  // Print PQC Sheet (with Firebase Storage images & DKBike standard branding)
  const handlePrintPqcSheet = (targetLsx?: string) => {
    const rows = targetLsx
      ? pqcRecords.filter(r => String(r.lsx || '').trim().toUpperCase() === targetLsx.toUpperCase())
      : filteredRecords;

    const titleSuffix = targetLsx ? `LỆNH SẢN XUẤT: ${targetLsx}` : 'TỔNG HỢP THEO BỘ LỌC HIỆN TẠI';
    const htmlRows = rows
      .map((r, idx) => {
        const imgs = r.imageUrls && r.imageUrls.length > 0 ? r.imageUrls : r.imageUrl ? [r.imageUrl] : [];
        const imgHtml =
          imgs.length > 0
            ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">${imgs
                .map(
                  u =>
                    `<img src="${u}" style="width:92px;height:68px;object-fit:cover;border:1px solid #cbd5e1;border-radius:4px;" />`
                )
                .join('')}</div>`
            : '';
        return `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td><strong>${r.date}</strong><br/>${r.checkTime || '--'}</td>
            <td><strong>${r.lsx}</strong><br/>${r.model}</td>
            <td>${r.checkType || 'Ghi nhận sự cố'}<br/><span style="color:#475569;font-size:11px;">${r.zone || ''}</span></td>
            <td>${r.stage || '--'}</td>
            <td>KT: <strong>${r.checkedBy}</strong>${r.auditedPerson ? `<br/>ĐKT: ${r.auditedPerson}` : ''}</td>
            <td style="text-align:center;">${r.sampleQty ?? '--'} / <strong style="color:${isPqcRecordNg(r) ? '#dc2626' : '#059669'}">${r.failedQty ?? (isPqcRecordNg(r) ? 1 : 0)}</strong></td>
            <td style="text-align:center;font-weight:700;color:${isPqcRecordNg(r) ? '#dc2626' : '#059669'};">
              ${isPqcRecordNg(r) ? 'KHÔNG ĐẠT' : 'ĐẠT'}
              ${r.stationStopped ? '<div style="color:#b91c1c;font-size:10px;margin-top:2px;">DỪNG TRẠM</div>' : ''}
            </td>
            <td>
              <div>${r.findings || ''}</div>
              ${r.rootCause ? `<div style="font-size:11px;color:#334155;margin-top:2px;"><b>NN gốc:</b> ${r.rootCause}</div>` : ''}
              ${r.treatment ? `<div style="font-size:11px;color:#1d4ed8;margin-top:2px;"><b>Xử lý:</b> ${r.treatment}</div>` : ''}
              ${imgHtml}
            </td>
          </tr>
        `;
      })
      .join('');

    const w = window.open('', '_blank', 'width=1100,height=800');
    if (!w) return;
    w.document.write(`
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Nhật ký kiểm tra công đoạn PQC — DKBike</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; margin: 18px; font-size: 12px; }
          .hdr { border-bottom: 2px solid #1d4ed8; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
          .brand { font-size: 13px; font-weight: 800; color: #1d4ed8; }
          .sub { font-size: 11px; color: #475569; margin-top: 2px; }
          h1 { font-size: 16px; text-align: center; margin: 10px 0 4px; text-transform: uppercase; }
          .meta { text-align: center; font-size: 12px; color: #334155; margin-bottom: 14px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #94a3b8; padding: 6px 7px; vertical-align: top; }
          th { background: #eff6ff; font-weight: 700; font-size: 11px; text-transform: uppercase; }
          .sign { display: flex; justify-content: space-around; margin-top: 28px; text-align: center; }
          @media print { .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="hdr">
          <div>
            <div class="brand">CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — THƯƠNG HIỆU: DKBike ("Xe cho cả gia đình")</div>
            <div class="sub">Phòng Quản lý chất lượng (QLCL / DK QMS) — Biểu mẫu Nhật ký kiểm tra công đoạn PQC (QC05)</div>
          </div>
          <div style="font-size:11px;text-align:right;">Ngày in: ${new Date().toLocaleString('vi-VN')}</div>
        </div>
        <h1>NHẬT KÝ KIỂM TRA CÔNG ĐOẠN LẮP RÁP (PQC)</h1>
        <div class="meta"><strong>${titleSuffix}</strong> • Tổng số lượt kiểm: <strong>${rows.length}</strong></div>
        <table>
          <thead>
            <tr>
              <th style="width:32px;">STT</th>
              <th style="width:76px;">Ngày / Giờ</th>
              <th style="width:105px;">LSX / Model</th>
              <th style="width:115px;">Loại kiểm / Tổ hợp</th>
              <th style="width:145px;">Trạm công đoạn</th>
              <th style="width:115px;">Người KT / ĐKT</th>
              <th style="width:58px;">Mẫu / Lỗi</th>
              <th style="width:72px;">Kết quả</th>
              <th>Nội dung, Nguyên nhân gốc, Xử lý & Ảnh minh chứng</th>
            </tr>
          </thead>
          <tbody>
            ${htmlRows || '<tr><td colspan="9" style="text-align:center;padding:16px;">Chưa có dữ liệu kiểm tra PQC.</td></tr>'}
          </tbody>
        </table>
        <div class="sign">
          <div><strong>Nhân viên kiểm tra PQC</strong><br/><span style="font-size:11px;color:#64748b;">(Ký, ghi rõ họ tên)</span></div>
          <div><strong>Quản lý dây chuyền</strong><br/><span style="font-size:11px;color:#64748b;">(Ký xác nhận)</span></div>
          <div><strong>Trưởng phòng QLCL</strong><br/><span style="font-size:11px;color:#64748b;">Nguyễn Xuân Thao</span></div>
        </div>
        <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 350); };</script>
      </body>
      </html>
    `);
    w.document.close();
  };

  const displayedLogs = useMemo(() => {
    if (subView === 'issues_stops') {
      return filteredRecords.filter(r => isPqcRecordNg(r) || r.stationStopped || r.status === 'Đang cải tiến');
    }
    return filteredRecords;
  }, [filteredRecords, subView]);

  const stationsInSelectedZone = useMemo(
    () => allStations.filter(s => s.zone === fZone),
    [allStations, fZone]
  );

  return (
    <div className="space-y-4">
      {/* 4 KPI SUMMARY CARDS (MATCHING REPORTS HUB & MARKET DEFECTS STYLE) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500">Độ phủ Nhật ký PQC (QC05)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`text-3xl font-extrabold font-mono ${kpiStats.qc05Rate >= 100 ? 'text-emerald-600' : 'text-blue-700'}`}>
              {kpiStats.totalLsx > 0 ? `${kpiStats.qc05Rate}%` : '--'}
            </span>
            <span className="text-xs font-bold text-slate-500">Mục tiêu: 100%</span>
          </div>
          <div className="text-xs text-slate-600 mt-1 font-medium">
            Đã lưu <strong>{kpiStats.coveredLsx}/{kpiStats.totalLsx}</strong> LSX
            {kpiStats.missingLsx > 0 && (
              <span className="text-rose-600 font-bold"> • Thiếu {kpiStats.missingLsx} LSX</span>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500">Kiểm tra 1,5 giờ đầu & Lượt kiểm</div>
          <div className="mt-1 text-3xl font-extrabold text-slate-900 font-mono">
            {filteredRecords.length} <span className="text-sm font-bold text-slate-500">lượt</span>
          </div>
          <div className="text-xs text-slate-600 mt-1 font-medium">
            <span className="text-emerald-700 font-bold">{kpiStats.passCount} Đạt</span> •{' '}
            <span className="text-rose-600 font-bold">{kpiStats.ngCount} Không đạt</span> •{' '}
            <span>{kpiStats.first15hLsx} LSX có kiểm 1,5h đầu</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500">Quy tắc 3 lỗi lặp dừng trạm</div>
          <div className={`mt-1 text-3xl font-extrabold font-mono ${kpiStats.openStopCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
            {kpiStats.stopCount} <span className="text-sm font-bold text-slate-500">lần dừng</span>
          </div>
          <div className="text-xs text-slate-600 mt-1 font-medium">
            {kpiStats.openStopCount > 0 ? (
              <span className="text-rose-700 font-extrabold">Đang dừng {kpiStats.openStopCount} trạm chờ xác nhận mở lại</span>
            ) : (
              'Tất cả trạm đang vận hành ổn định'
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500">Sự cố công đoạn đang theo dõi</div>
          <div className="mt-1 text-3xl font-extrabold text-amber-600 font-mono">{kpiStats.inProgressIssues}</div>
          <div className="text-xs text-slate-600 mt-1 font-medium">
            Phụ trách chính QC05: <strong className="text-slate-800">Hoàng Văn Phấn</strong>
          </div>
        </div>
      </div>

      {/* ACTION BAR & 3 SUB-VIEWS */}
      <div className="bg-white rounded-2xl border-2 border-slate-300 p-4 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-200 pb-3">
          {/* 3 Sub-view Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-300">
            <button
              type="button"
              onClick={() => setSubView('lsx_summary')}
              className={`px-3 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                subView === 'lsx_summary'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              1. Tổng hợp theo LSX — QC05 ({lsxSummaries.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('all_logs')}
              className={`px-3 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                subView === 'all_logs'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              2. Nhật ký kiểm tra công đoạn ({filteredRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('issues_stops')}
              className={`px-3 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                subView === 'issues_stops'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              3. Theo dõi Lỗi & Dừng trạm ({kpiStats.ngCount})
            </button>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateModal(undefined, undefined, 'single')}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              Ghi nhận kiểm tra PQC
            </button>
            <button
              type="button"
              onClick={() => openCreateModal(undefined, undefined, 'batch_15h')}
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer transition"
              title="Chọn sẵn LSX + Model 1 lần và tích nhanh Đạt/Lỗi nhiều trạm theo Lưu đồ lắp ráp"
            >
              <Layers className="w-4 h-4" />
              Kiểm nhanh 1,5h đầu
            </button>
            <button
              type="button"
              onClick={() => setShowConfigModal(true)}
              className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
              title="Quản lý danh sách nhân sự cố định dùng chung & danh mục trạm"
            >
              <Settings className="w-3.5 h-3.5" />
              Nhân sự & Trạm
            </button>
            <button
              type="button"
              onClick={handleExportPqcExcel}
              className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" />
              Xuất Excel
            </button>
            <button
              type="button"
              onClick={() => handlePrintPqcSheet()}
              className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Printer className="w-3.5 h-3.5" />
              In phiếu
            </button>
          </div>
        </div>

        {/* FILTER BAR */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <div className="col-span-2 sm:col-span-1 lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="Tìm LSX, Model, Trạm, Người KT/ĐKT, Lỗi..."
              className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-600"
            />
          </div>

          <select
            value={filterMonth}
            onChange={e => setFilterMonth(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-700"
          >
            <option value="All">Tất cả tháng</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
              <option key={m} value={String(m)}>Tháng {m}</option>
            ))}
          </select>

          <select
            value={filterModel}
            onChange={e => setFilterModel(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-700"
          >
            <option value="All">Tất cả Model</option>
            {uniquePqcModels.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <select
            value={filterZone}
            onChange={e => setFilterZone(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-700"
          >
            <option value="All">Tất cả Tổ hợp</option>
            {ZONES.map(z => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>

          <select
            value={filterResult}
            onChange={e => setFilterResult(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-700"
          >
            <option value="All">Tất cả kết quả</option>
            <option value="Đạt">Đạt (OK)</option>
            <option value="Không đạt">Không đạt (NG)</option>
            <option value="Dừng trạm">Dừng trạm (3 lỗi)</option>
          </select>

          <select
            value={filterPerson}
            onChange={e => setFilterPerson(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-700"
          >
            <option value="All">Tất cả nhân sự</option>
            {sharedPersonnel.map(p => (
              <option key={p} value={p}>{getShortPersonName(p)} ({p})</option>
            ))}
          </select>
        </div>

        {/* SUB-VIEW 1: LSX SUMMARY TABLE (QC05 COVERAGE) */}
        {subView === 'lsx_summary' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs md:text-sm min-w-[920px]">
              <thead>
                <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 font-black text-xs uppercase">
                  <th className="py-3 px-3 w-28">Mã LSX</th>
                  <th className="py-3 px-3">Dòng xe (Model)</th>
                  <th className="py-3 px-3 text-center w-24">Xe OQC</th>
                  <th className="py-3 px-3 text-center w-28">Lượt PQC</th>
                  <th className="py-3 px-3 text-center w-36">Kiểm 1,5h đầu lệnh</th>
                  <th className="py-3 px-3 text-center w-32">Đạt / Không đạt</th>
                  <th className="py-3 px-3 text-center w-28">Dừng trạm</th>
                  <th className="py-3 px-3">Người kiểm tra</th>
                  <th className="py-3 px-3 text-center w-32">Đánh giá QC05</th>
                  <th className="py-3 px-3 text-right w-40">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                {lsxSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-500 italic">
                      Chưa có lệnh sản xuất nào trong bộ lọc hiện tại. Bấm "Ghi nhận kiểm tra PQC" hoặc "Kiểm nhanh 1,5h đầu" để bắt đầu lưu vết.
                    </td>
                  </tr>
                ) : (
                  lsxSummaries.map(row => (
                    <tr key={row.lsx} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-3 font-mono font-black text-blue-700">{row.lsx}</td>
                      <td className="py-3 px-3 font-bold text-slate-900">{row.model}</td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">
                        {row.oqcCount > 0 ? row.oqcCount.toLocaleString('vi-VN') : '--'}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-black text-slate-900">
                        {row.pqcLogs.length} lượt
                      </td>
                      <td className="py-3 px-3 text-center">
                        {row.hasFirst15h ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-black">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Đã kiểm 1,5h
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-black">
                            Chưa có 1,5h đầu
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold">
                        <span className="text-emerald-700">{row.passLogs} Đạt</span>
                        {' / '}
                        <span className={row.ngLogs > 0 ? 'text-rose-600' : 'text-slate-400'}>{row.ngLogs} Lỗi</span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {row.stopCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-xs font-black">
                            {row.stopCount} lần{row.unresolvedStops > 0 ? ` (${row.unresolvedStops} mở)` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">0</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold text-slate-700">
                        {row.inspectors.length > 0 ? row.inspectors.map(getShortPersonName).join(', ') : <span className="text-rose-600 italic">Chưa kiểm</span>}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {row.isQc05Complete ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-black">
                            Đủ nhật ký
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 border border-rose-300 text-xs font-black">
                            Thiếu PQC
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCreateModal(row.lsx, row.model !== '--' ? row.model : '', row.hasFirst15h ? 'single' : 'batch_15h')}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer transition"
                            title="Ghi nhận lượt kiểm tra mới cho LSX này"
                          >
                            + Kiểm
                          </button>
                          {row.pqcLogs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handlePrintPqcSheet(row.lsx)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 border border-slate-300 cursor-pointer"
                              title={`In phiếu nhật ký PQC cho LSX ${row.lsx}`}
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* SUB-VIEW 2 & 3: FULL PQC LOGS / ISSUES & STOPS */}
        {(subView === 'all_logs' || subView === 'issues_stops') && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs md:text-sm min-w-[1120px]">
              <thead>
                <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 font-black text-xs uppercase">
                  <th className="py-3 px-2.5 w-24">Ngày / Giờ</th>
                  <th className="py-3 px-2.5 w-32">LSX / Model</th>
                  <th className="py-3 px-2.5 w-36">Loại kiểm</th>
                  <th className="py-3 px-2.5 w-52">Tổ hợp & Trạm công đoạn</th>
                  <th className="py-3 px-2.5 w-32">KT / Được KT</th>
                  <th className="py-3 px-2.5 text-center w-20">Mẫu/Lỗi</th>
                  <th className="py-3 px-2.5 text-center w-28">Kết quả</th>
                  <th className="py-3 px-2.5">Nội dung ghi nhận, Nguyên nhân gốc & Xử lý</th>
                  <th className="py-3 px-2.5 text-center w-28">Trạng thái</th>
                  <th className="py-3 px-2.5 text-right w-28">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {displayedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-500 italic">
                      Chưa có bản ghi kiểm tra công đoạn PQC nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  displayedLogs.map(r => {
                    const isNg = isPqcRecordNg(r);
                    const imgs = r.imageUrls && r.imageUrls.length > 0 ? r.imageUrls : r.imageUrl ? [r.imageUrl] : [];
                    return (
                      <tr key={r.id} className={`hover:bg-slate-50 transition ${r.stationStopped && !r.resumeTime ? 'bg-rose-50/40' : ''}`}>
                        <td className="py-3 px-2.5 align-top font-mono text-xs">
                          <div className="font-bold text-slate-900">{r.date}</div>
                          <div className="text-slate-500">{r.checkTime || '--:--'}</div>
                        </td>
                        <td className="py-3 px-2.5 align-top">
                          <div className="font-mono font-black text-blue-700 text-xs">{r.lsx}</div>
                          <div className="font-bold text-slate-900 text-xs mt-0.5">{r.model}</div>
                        </td>
                        <td className="py-3 px-2.5 align-top">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                              r.checkType === 'Kiểm 1,5 giờ đầu lệnh'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : r.checkType === 'Tái kiểm sau dừng trạm'
                                ? 'bg-amber-50 text-amber-900 border-amber-300'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {r.checkType || 'Ghi nhận sự cố'}
                          </span>
                        </td>
                        <td className="py-3 px-2.5 align-top">
                          {r.zone && <div className="text-[11px] font-extrabold text-blue-700">{r.zone}</div>}
                          <div className="text-xs font-semibold text-slate-800 leading-snug">
                            {r.stage || 'Chưa phân trạm (Phiếu cũ)'}
                          </div>
                        </td>
                        <td className="py-3 px-2.5 align-top text-xs">
                          <div>
                            <span className="text-slate-500">KT:</span>{' '}
                            <strong className="text-slate-900">{getShortPersonName(r.checkedBy)}</strong>
                          </div>
                          {r.auditedPerson && (
                            <div className="mt-0.5">
                              <span className="text-slate-500">ĐKT:</span>{' '}
                              <strong className="text-slate-800">{getShortPersonName(r.auditedPerson)}</strong>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2.5 align-top text-center font-mono text-xs font-bold">
                          <span>{r.sampleQty ?? '--'}</span>
                          {' / '}
                          <span className={isNg ? 'text-rose-600 font-black' : 'text-emerald-700'}>
                            {r.failedQty ?? (isNg ? 1 : 0)}
                          </span>
                        </td>
                        <td className="py-3 px-2.5 align-top text-center">
                          {isNg ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-xs font-black">
                              <XCircle className="w-3.5 h-3.5" /> Không đạt
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-black">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Đạt
                            </span>
                          )}
                          {r.stationStopped && (
                            <div className="mt-1 px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black uppercase">
                              DỪNG TRẠM {r.repeatCount ? `(${r.repeatCount} lần)` : ''}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2.5 align-top text-xs leading-relaxed">
                          <div className="font-medium text-slate-900">{r.findings}</div>
                          {r.rootCause && (
                            <div className="text-slate-700 mt-1">
                              <strong>NN gốc:</strong> {r.rootCause}
                            </div>
                          )}
                          {r.treatment && (
                            <div className="text-blue-800 mt-0.5">
                              <strong>Xử lý:</strong> {r.treatment}
                            </div>
                          )}
                          {r.stationStopped && (
                            <div className="text-[11px] text-rose-800 font-bold mt-1">
                              Dừng lúc {r.stopTime || '--'}
                              {r.resumeTime
                                ? ` • Mở lại ${r.resumeTime} (${getShortPersonName(r.resumedBy || '')})`
                                : ' • Đang chờ xác nhận mở lại trạm'}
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
                                  className="w-10 h-10 object-cover rounded border border-slate-300 cursor-zoom-in hover:brightness-95"
                                />
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2.5 align-top text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-black border ${
                              r.status === 'Đạt hoàn toàn'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : r.status === 'Đã cải tiến'
                                ? 'bg-blue-50 text-blue-800 border-blue-300'
                                : 'bg-amber-50 text-amber-800 border-amber-300'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="py-3 px-2.5 align-top text-right">
                          <div className="flex items-center justify-end gap-1">
                            {setViewDetailModal && (
                              <button
                                type="button"
                                onClick={() => setViewDetailModal({ type: 'pqc_record', data: r })}
                                className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                title="Xem chi tiết"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(r)}
                              className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                              title="Chỉnh sửa phiếu"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {(isNg || r.stationStopped) && setCapas && (
                              <button
                                type="button"
                                onClick={() => handleCreateCapaFromPqc(r)}
                                className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[10px] font-black cursor-pointer"
                                title="Tạo nhanh hồ sơ CAPA"
                              >
                                +CAPA
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteRecord(r.id)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Xóa bản ghi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
        )}
      </div>

      {/* =========================================================================
          UNIFIED CREATE / EDIT MODAL (100% IDENTICAL SCHEMA + BATCH 1.5H MODE)
      ========================================================================= */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-base font-black text-slate-900 uppercase">
                  {formMode === 'edit'
                    ? `Chỉnh sửa Nhật ký kiểm tra PQC (${editingId})`
                    : 'Ghi nhận Nhật ký kiểm tra công đoạn (PQC — QC05)'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Lưu vết đầy đủ Đạt & Không đạt • Tự động cảnh báo quy tắc 3 lỗi lặp dừng trạm
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formMode === 'create' && (
              <div className="flex gap-2 px-5 pt-3 bg-white">
                <button
                  type="button"
                  onClick={() => setCreateTab('single')}
                  className={`flex-1 py-2 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                    createTab === 'single'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  1. Ghi nhận chi tiết từng lượt kiểm
                </button>
                <button
                  type="button"
                  onClick={() => setCreateTab('batch_15h')}
                  className={`flex-1 py-2 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                    createTab === 'batch_15h'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  2. Kiểm nhanh nhiều trạm theo Lưu đồ (1,5 giờ đầu lệnh)
                </button>
              </div>
            )}

            {/* SINGLE FORM (USED IDENTICALLY FOR CREATE & EDIT) */}
            {(formMode === 'edit' || createTab === 'single') && (
              <form onSubmit={handleSubmitSingle} className="p-5 space-y-4 overflow-y-auto text-xs">
                {/* Row 1: LSX, Model, Qty */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">Mã lệnh SX (LSX) *</label>
                    <input
                      type="text"
                      value={fLsx}
                      onChange={e => {
                        const v = e.target.value;
                        setFLsx(v);
                        const match = knownLsxOptions.find(o => o.lsx.toUpperCase() === v.trim().toUpperCase());
                        if (match?.model && !fModel) setFModel(match.model);
                      }}
                      list="pqc-known-lsx"
                      placeholder="VD: 26-90"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
                      required
                    />
                    <datalist id="pqc-known-lsx">
                      {knownLsxOptions.map(o => (
                        <option key={o.lsx} value={o.lsx}>{o.model}</option>
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">Dòng xe (Model) *</label>
                    <input
                      type="text"
                      value={fModel}
                      onChange={e => setFModel(e.target.value)}
                      list="pqc-models-list"
                      placeholder="Chọn hoặc nhập Model..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold text-slate-900"
                      required
                    />
                    <datalist id="pqc-models-list">
                      {modelNames.map(m => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">SL lô lắp ráp (SLLR)</label>
                    <input
                      type="number"
                      min={0}
                      value={fQty}
                      onChange={e => setFQty(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
                    />
                  </div>
                </div>

                {/* Row 2: Date, Time, CheckType */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">Ngày kiểm tra *</label>
                    <input
                      type="text"
                      value={fDate}
                      onChange={e => setFDate(e.target.value)}
                      placeholder="dd/mm/yyyy"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">Giờ kiểm thực tế</label>
                    <input
                      type="time"
                      value={fCheckTime}
                      onChange={e => setFCheckTime(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">Loại hình kiểm tra</label>
                    <select
                      value={fCheckType}
                      onChange={e => setFCheckType(e.target.value as PqcCheckType)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold text-slate-900"
                    >
                      {CHECK_TYPES.map(ct => (
                        <option key={ct} value={ct}>{ct}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Row 3: Zone & Station */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">Tổ hợp (Lưu đồ LR)</label>
                    <select
                      value={fZone}
                      onChange={e => {
                        const z = e.target.value as PqcZoneName;
                        setFZone(z);
                        const first = allStations.find(s => s.zone === z);
                        if (first) setFStage(first.fullLabel);
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold text-slate-900"
                    >
                      {ZONES.map(z => (
                        <option key={z} value={z}>{z}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">Trạm công đoạn kiểm tra</label>
                    <select
                      value={fStage}
                      onChange={e => setFStage(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold text-slate-900"
                    >
                      {stationsInSelectedZone.map(st => (
                        <option key={st.fullLabel} value={st.fullLabel}>{st.fullLabel}</option>
                      ))}
                      {fStage && !stationsInSelectedZone.some(s => s.fullLabel === fStage) && (
                        <option value={fStage}>{fStage}</option>
                      )}
                    </select>
                  </div>
                </div>

                {/* Row 4: Shared Fixed Personnel (Checker & Audited Person) + Sample/Failed Qty */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">Người kiểm tra</label>
                    <select
                      value={fCheckedBy}
                      onChange={e => setFCheckedBy(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-bold text-slate-900"
                    >
                      {sharedPersonnel.map(p => (
                        <option key={p} value={p}>{getShortPersonName(p)} — {p}</option>
                      ))}
                      {fCheckedBy && !sharedPersonnel.includes(fCheckedBy) && (
                        <option value={fCheckedBy}>{fCheckedBy}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">Người được kiểm</label>
                    <select
                      value={fAuditedPerson}
                      onChange={e => setFAuditedPerson(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-bold text-slate-900"
                    >
                      <option value="">-- Chọn nhân sự --</option>
                      {sharedPersonnel.map(p => (
                        <option key={p} value={p}>{getShortPersonName(p)} — {p}</option>
                      ))}
                      {fAuditedPerson && !sharedPersonnel.includes(fAuditedPerson) && (
                        <option value={fAuditedPerson}>{fAuditedPerson}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">SL kiểm mẫu</label>
                    <input
                      type="number"
                      min={1}
                      value={fSampleQty}
                      onChange={e => setFSampleQty(Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">SL xe lỗi</label>
                    <input
                      type="number"
                      min={0}
                      value={fResult === 'Đạt' ? 0 : fFailedQty}
                      disabled={fResult === 'Đạt'}
                      onChange={e => setFFailedQty(Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono font-bold disabled:bg-slate-100"
                    />
                  </div>
                </div>

                {/* Row 5: Big Result Toggle (ĐẠT vs KHÔNG ĐẠT) */}
                <div>
                  <label className="block font-extrabold text-slate-700 mb-1.5 uppercase text-[11px]">Kết luận lượt kiểm tra *</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setFResult('Đạt');
                        setFFailedQty(0);
                        setFStationStopped(false);
                        setFStatus('Đạt hoàn toàn');
                      }}
                      className={`py-3 rounded-xl border-2 font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                        fResult === 'Đạt'
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-emerald-50'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      ĐẠT CHUẨN (OK) — Lưu vết ngay
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFResult('Không đạt');
                        if (fFailedQty <= 0) setFFailedQty(1);
                        setFStatus('Đang cải tiến');
                      }}
                      className={`py-3 rounded-xl border-2 font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                        fResult === 'Không đạt'
                          ? 'bg-rose-600 text-white border-rose-700 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-rose-50'
                      }`}
                    >
                      <XCircle className="w-4 h-4" />
                      KHÔNG ĐẠT (NG) — Có lỗi
                    </button>
                  </div>
                </div>

                {/* 3-REPEAT STOP STATION AUTOMATIC ALERT */}
                {fResult === 'Không đạt' && (
                  <div
                    className={`p-3.5 rounded-xl border-2 space-y-3 ${
                      mustTriggerStopStation || fStationStopped
                        ? 'bg-rose-50 border-rose-400'
                        : projectedRepeatCount === 2
                        ? 'bg-amber-50 border-amber-300'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-black text-xs">
                        {mustTriggerStopStation || fStationStopped ? (
                          <>
                            <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0" />
                            <span className="text-rose-800 uppercase">
                              QUY TẮC 3 LỖI LẶP DỪNG TRẠM — Lỗi lần {projectedRepeatCount} tại trạm này (LSX {fLsx})!
                            </span>
                          </>
                        ) : projectedRepeatCount === 2 ? (
                          <>
                            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                            <span className="text-amber-900">
                              Cảnh báo: Đây là lỗi lặp lần 2 tại trạm này trong LSX {fLsx} (lần 3 sẽ bắt buộc dừng trạm).
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-700">
                            Ghi nhận lỗi lần {projectedRepeatCount} tại trạm này trong LSX {fLsx || '--'}.
                          </span>
                        )}
                      </div>
                      <label className="inline-flex items-center gap-1.5 font-extrabold text-rose-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fStationStopped}
                          onChange={e => {
                            setFStationStopped(e.target.checked);
                            if (e.target.checked && !fStopTime) setFStopTime(getNowTimeHHmm());
                          }}
                          className="w-4 h-4 accent-rose-600"
                        />
                        Kích hoạt Dừng trạm
                      </label>
                    </div>

                    {fStationStopped && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-rose-200">
                        <div>
                          <label className="block font-bold text-rose-900 mb-1 text-[11px]">Giờ dừng trạm</label>
                          <input
                            type="time"
                            value={fStopTime}
                            onChange={e => setFStopTime(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white border border-rose-300 rounded-lg font-mono font-bold"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1 text-[11px]">Giờ cho chạy lại</label>
                          <input
                            type="time"
                            value={fResumeTime}
                            onChange={e => setFResumeTime(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1 text-[11px]">Người xác nhận mở trạm</label>
                          <select
                            value={fResumedBy}
                            onChange={e => setFResumedBy(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                          >
                            <option value="">-- Chưa mở lại --</option>
                            {sharedPersonnel.map(p => (
                              <option key={p} value={p}>{getShortPersonName(p)} — {p}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Findings, Root Cause (QA03), Treatment & Status */}
                <div className="space-y-3">
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">
                      {fResult === 'Đạt' ? 'Ghi chú kiểm tra (Không bắt buộc khi Đạt)' : 'Mô tả chi tiết lỗi phát hiện *'}
                    </label>
                    <textarea
                      rows={2}
                      value={fFindings}
                      onChange={e => setFFindings(e.target.value)}
                      placeholder={
                        fResult === 'Đạt'
                          ? 'Để trống hệ thống tự ghi "Đạt tiêu chuẩn kỹ thuật"...'
                          : 'Mô tả rõ vị trí lỗi, hiện tượng sai lệch tại công đoạn...'
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-medium"
                    />
                  </div>

                  {fResult === 'Không đạt' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-extrabold text-rose-700 mb-1 uppercase text-[11px]">
                          Nguyên nhân gốc (Bắt buộc QA03) *
                        </label>
                        <input
                          type="text"
                          value={fRootCause}
                          onChange={e => setFRootCause(e.target.value)}
                          placeholder="VD: Thao tác thiếu lực siết / Lỗi linh kiện NCC..."
                          className="w-full px-3 py-2 border border-rose-300 rounded-lg font-semibold"
                          required={fResult === 'Không đạt'}
                        />
                      </div>
                      <div>
                        <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">
                          Biện pháp xử lý tức thời
                        </label>
                        <input
                          type="text"
                          value={fTreatment}
                          onChange={e => setFTreatment(e.target.value)}
                          placeholder="VD: Siết lại lực chuẩn, nhắc công nhân, khoanh vùng lô..."
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-extrabold text-slate-700 mb-1 uppercase text-[11px]">
                          Trạng thái cải tiến
                        </label>
                        <select
                          value={fStatus}
                          onChange={e => setFStatus(e.target.value as PQCRecord['status'])}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold"
                        >
                          <option value="Đang cải tiến">Đang cải tiến</option>
                          <option value="Đã cải tiến">Đã cải tiến</option>
                          <option value="Đạt hoàn toàn">Đạt hoàn toàn</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Firebase Storage Image Upload */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600 uppercase">
                    <span>Ảnh minh chứng hiện trường (Lưu Firebase Storage)</span>
                    <span>{fImageUrls.length}/3 ảnh</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {fImageUrls.map((url, idx) => (
                      <div key={idx} className="relative h-24 rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
                        <img
                          src={url}
                          alt={`PQC-${idx}`}
                          onClick={() => setLocalZoomImage(url)}
                          className="w-full h-full object-cover cursor-zoom-in"
                        />
                        <button
                          type="button"
                          onClick={() => setFImageUrls(prev => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 bg-rose-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-black cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    {fImageUrls.length < 3 && (
                      <label className="flex flex-col items-center justify-center h-24 rounded-lg border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 cursor-pointer text-slate-500 hover:text-blue-600 transition">
                        <Plus className="w-5 h-5 mb-1" />
                        <span className="text-[11px] font-bold">{isUploadingImg ? 'Đang tải...' : 'Thêm ảnh'}</span>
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
                              else alert('Không thể tải ảnh. Vui lòng thử ảnh khác.');
                            } catch (err) {
                              alert('Lỗi tải ảnh lên Firebase Storage.');
                            } finally {
                              setIsUploadingImg(false);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowFormModal(false)}
                    className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    {formMode === 'edit' ? 'Lưu thay đổi' : 'Lưu Nhật ký PQC'}
                  </button>
                </div>
              </form>
            )}

            {/* BATCH 1.5H MULTI-STATION MODE */}
            {formMode === 'create' && createTab === 'batch_15h' && (
              <form onSubmit={handleSubmitBatch} className="p-5 space-y-4 overflow-y-auto text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 text-[11px] uppercase">Mã LSX *</label>
                    <input
                      type="text"
                      value={fLsx}
                      onChange={e => setFLsx(e.target.value)}
                      list="pqc-known-lsx"
                      placeholder="VD: 26-90"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 text-[11px] uppercase">Dòng xe (Model) *</label>
                    <input
                      type="text"
                      value={fModel}
                      onChange={e => setFModel(e.target.value)}
                      list="pqc-models-list"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 text-[11px] uppercase">Loại kiểm</label>
                    <select
                      value={fCheckType}
                      onChange={e => setFCheckType(e.target.value as PqcCheckType)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                    >
                      {CHECK_TYPES.map(ct => (
                        <option key={ct} value={ct}>{ct}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 text-[11px] uppercase">Ngày / Giờ kiểm</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={fDate}
                        onChange={e => setFDate(e.target.value)}
                        className="w-28 px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                      <input
                        type="time"
                        value={fCheckTime}
                        onChange={e => setFCheckTime(e.target.value)}
                        className="flex-1 px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 text-[11px] uppercase">Người kiểm tra</label>
                    <select
                      value={fCheckedBy}
                      onChange={e => setFCheckedBy(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                    >
                      {sharedPersonnel.map(p => (
                        <option key={p} value={p}>{getShortPersonName(p)} — {p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1 text-[11px] uppercase">Người ĐKT mặc định</label>
                    <select
                      value={fAuditedPerson}
                      onChange={e => setFAuditedPerson(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                    >
                      <option value="">-- Chọn --</option>
                      {sharedPersonnel.map(p => (
                        <option key={p} value={p}>{getShortPersonName(p)} — {p}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Stations grouped by 4 Zones */}
                <div className="space-y-3">
                  {ZONES.map(zone => {
                    const zStations = allStations.filter(s => s.zone === zone);
                    return (
                      <div key={zone} className="border-2 border-slate-200 rounded-xl overflow-hidden">
                        <div className="bg-slate-100 px-3.5 py-2 flex items-center justify-between">
                          <span className="font-black text-slate-900 uppercase text-xs">{zone} ({zStations.length} trạm)</span>
                          <button
                            type="button"
                            onClick={() => markZoneBatchOk(zone)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer"
                          >
                            Chọn cả tổ hợp ĐẠT (OK)
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {zStations.map(st => {
                            const cur = batchStationResults[st.fullLabel] || { state: 'skip', note: '', auditedPerson: fAuditedPerson };
                            return (
                              <div key={st.fullLabel} className="px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="font-semibold text-slate-800 flex-1">{st.fullLabel}</div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBatchStationResults(prev => ({
                                        ...prev,
                                        [st.fullLabel]: {
                                          ...cur,
                                          state: cur.state === 'ok' ? 'skip' : 'ok'
                                        }
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded-lg font-extrabold text-[11px] border cursor-pointer ${
                                      cur.state === 'ok'
                                        ? 'bg-emerald-600 text-white border-emerald-700'
                                        : 'bg-white text-slate-600 border-slate-300 hover:bg-emerald-50'
                                    }`}
                                  >
                                    Đạt
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBatchStationResults(prev => ({
                                        ...prev,
                                        [st.fullLabel]: {
                                          ...cur,
                                          state: cur.state === 'ng' ? 'skip' : 'ng'
                                        }
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded-lg font-extrabold text-[11px] border cursor-pointer ${
                                      cur.state === 'ng'
                                        ? 'bg-rose-600 text-white border-rose-700'
                                        : 'bg-white text-slate-600 border-slate-300 hover:bg-rose-50'
                                    }`}
                                  >
                                    Không đạt
                                  </button>
                                </div>
                                {cur.state === 'ng' && (
                                  <input
                                    type="text"
                                    value={cur.note}
                                    onChange={e =>
                                      setBatchStationResults(prev => ({
                                        ...prev,
                                        [st.fullLabel]: { ...cur, note: e.target.value }
                                      }))
                                    }
                                    placeholder="Ghi ngắn gọn lỗi & nguyên nhân..."
                                    className="w-full sm:w-56 px-2.5 py-1 border border-rose-300 rounded-lg text-xs"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                  <span className="text-xs font-bold text-slate-600">
                    Đã chọn:{' '}
                    <strong className="text-blue-700">
                      {(Object.values(batchStationResults) as BatchStationEntry[]).filter(v => v.state !== 'skip').length} trạm
                    </strong>
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFormModal(false)}
                      className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                    >
                      Hủy bỏ
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      Lưu hàng loạt các trạm đã chọn
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          CONFIG MODAL: DANH SÁCH NHÂN SỰ CỐ ĐỊNH DÙNG CHUNG & TRẠM TÙY CHỈNH
      ========================================================================= */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-2xl max-w-xl w-full p-5 space-y-5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Cấu hình Danh sách Nhân sự cố định & Trạm công đoạn PQC
                </h3>
                <p className="text-xs text-slate-600">
                  Dùng chung cho cả Người kiểm tra & Người được kiểm • Tự động đồng bộ Cloud
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Shared Fixed Personnel */}
            <div className="space-y-2.5">
              <div className="text-xs font-black uppercase text-slate-800">
                1. Danh sách nhân sự cố định dùng chung ({sharedPersonnel.length} người)
              </div>
              <div className="flex flex-wrap gap-2">
                {sharedPersonnel.map(p => (
                  <span
                    key={p}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold"
                  >
                    {p}
                    {sharedPersonnel.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          persistPqcConfig({
                            ...pqcConfig,
                            personnel: sharedPersonnel.filter(x => x !== p)
                          })
                        }
                        className="text-rose-600 hover:text-rose-800 font-black cursor-pointer"
                        title="Xóa khỏi danh sách"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPersonInput}
                  onChange={e => setNewPersonInput(e.target.value)}
                  placeholder="Nhập tên nhân sự mới (VD: Nguyễn Văn B)..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newPersonInput.trim();
                    if (!clean) return;
                    if (!sharedPersonnel.includes(clean)) {
                      persistPqcConfig({
                        ...pqcConfig,
                        personnel: [...sharedPersonnel, clean]
                      });
                    }
                    setNewPersonInput('');
                  }}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  + Thêm tên
                </button>
              </div>
            </div>

            {/* Custom Stations */}
            <div className="space-y-2.5 pt-3 border-t border-slate-200">
              <div className="text-xs font-black uppercase text-slate-800">
                2. Bổ sung Trạm công đoạn tùy chỉnh (Ngoài 30 trạm chuẩn Lưu đồ DKBike)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={newStationZone}
                  onChange={e => setNewStationZone(e.target.value as PqcZoneName)}
                  className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  {ZONES.map(z => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newStationCode}
                  onChange={e => setNewStationCode(e.target.value)}
                  placeholder="Mã trạm (VD: LC19)"
                  className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                />
                <input
                  type="text"
                  value={newStationName}
                  onChange={e => setNewStationName(e.target.value)}
                  placeholder="Nội dung công đoạn..."
                  className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const code = newStationCode.trim();
                  const name = newStationName.trim();
                  if (!name) return;
                  const fullLabel = code ? `${code} — ${name}` : name;
                  const nextSt: PqcStationOption = { code: code || 'TC', zone: newStationZone, name, fullLabel };
                  persistPqcConfig({
                    ...pqcConfig,
                    customStations: [...(pqcConfig.customStations || []), nextSt]
                  });
                  setNewStationCode('');
                  setNewStationName('');
                }}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
              >
                + Bổ sung trạm mới
              </button>

              {(pqcConfig.customStations || []).length > 0 && (
                <div className="space-y-1 pt-2">
                  {pqcConfig.customStations.map((st, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <span>
                        <strong className="text-blue-700">[{st.zone}]</strong> {st.fullLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          persistPqcConfig({
                            ...pqcConfig,
                            customStations: pqcConfig.customStations.filter((_, i) => i !== idx)
                          })
                        }
                        className="text-rose-600 font-bold hover:underline cursor-pointer"
                      >
                        Xóa
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
