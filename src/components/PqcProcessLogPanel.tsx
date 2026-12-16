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

  // Compact single-row filters
  const [searchText, setSearchText] = useState('');
  const [filterMonth, setFilterMonth] = useState('All');
  const [filterResult, setFilterResult] = useState<'All' | 'Đạt' | 'Không đạt' | 'Dừng trạm'>('All');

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
  const [fCheckedBy, setFCheckedBy] = useState<string>('Hoàng Văn Phấn');
  const [fAuditedPerson, setFAuditedPerson] = useState<string>('Tân');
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
    const cleanStage = fStage.trim();
    if (!cleanLsx || !cleanStage) return 0;
    return pqcRecords.filter(r => {
      if (formMode === 'edit' && r.id === editingId) return false;
      return (
        String(r.lsx || '').trim().toUpperCase() === cleanLsx &&
        String(r.stage || '').trim() === cleanStage &&
        isPqcRecordNg(r)
      );
    }).length;
  }, [pqcRecords, fLsx, fStage, formMode, editingId]);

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
    setFCheckedBy(sharedPersonnel.includes('Hoàng Văn Phấn') ? 'Hoàng Văn Phấn' : sharedPersonnel[0] || '');
    setFAuditedPerson(sharedPersonnel.includes('Tân') ? 'Tân' : sharedPersonnel[0] || '');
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
    setFStage(r.stage || PQC_DEFAULT_STATIONS[1].fullLabel);
    setFCheckedBy(r.checkedBy || sharedPersonnel[0] || '');
    setFAuditedPerson(r.auditedPerson || '');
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

  // LSX coverage summary for QC05
  const lsxSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        lsx: string;
        model: string;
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
      const cur = map.get(lsx);
      if (!cur) {
        map.set(lsx, {
          lsx,
          model: o.model || '--',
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
      }
    });

    filteredRecords.forEach(p => {
      const lsx = String(p.lsx || '').trim().toUpperCase();
      if (!lsx) return;
      let cur = map.get(lsx);
      if (!cur) {
        cur = {
          lsx,
          model: p.model || '--',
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
      if (a.isComplete !== b.isComplete) return a.isComplete ? 1 : -1;
      return b.lsx.localeCompare(a.lsx);
    });
  }, [oqcRecords, filteredRecords, filterMonth, searchText]);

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
      alert('Vui lòng nhập Mã LSX và Dòng xe (Model)!');
      return;
    }
    if (fResult === 'Không đạt' && !fFindings.trim()) {
      alert('Vui lòng mô tả ngắn gọn lỗi phát hiện!');
      return;
    }
    if (fResult === 'Không đạt' && !fRootCause.trim()) {
      alert('Vui lòng điền Nguyên nhân gốc (theo chuẩn QA03)!');
      return;
    }

    const matchedStation = allStations.find(s => s.fullLabel === fStage);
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
      zone: matchedStation?.zone || 'Tổ hợp Khung',
      stage: fStage,
      qty: 0,
      sampleQty: Number(fSampleQty) || 1,
      failedQty: fResult === 'Đạt' ? 0 : 1,
      checkedBy: fCheckedBy,
      auditedPerson: fAuditedPerson,
      result: fResult,
      findings: fFindings.trim() || (fResult === 'Đạt' ? `Kiểm tra ${fStage} đạt chuẩn.` : ''),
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
    alert(`Đã tạo hồ sơ ${nextId} từ PQC ${r.id}!`);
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

  // Print PQC log sheet with Firebase Storage images
  const handlePrintPqc = (targetLsx?: string) => {
    const rows = targetLsx
      ? pqcRecords.filter(r => String(r.lsx || '').trim().toUpperCase() === targetLsx.toUpperCase())
      : filteredRecords;
    const htmlRows = rows
      .map((r, idx) => {
        const imgs = r.imageUrls && r.imageUrls.length > 0 ? r.imageUrls : r.imageUrl ? [r.imageUrl] : [];
        const imgHtml = imgs.length
          ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:5px;">${imgs
              .map(u => `<img src="${u}" style="width:86px;height:64px;object-fit:cover;border:1px solid #cbd5e1;border-radius:4px;" />`)
              .join('')}</div>`
          : '';
        return `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td><strong>${r.date}</strong><br/>${r.checkTime || '--'}</td>
          <td><strong>${r.lsx}</strong><br/>${r.model}</td>
          <td>${r.stage || '--'}${r.checkType === 'Kiểm 1,5 giờ đầu lệnh' ? '<br/><b>[1,5h đầu]</b>' : ''}</td>
          <td>KT: ${getShortName(r.checkedBy)}${r.auditedPerson ? `<br/>ĐKT: ${getShortName(r.auditedPerson)}` : ''}</td>
          <td style="text-align:center;font-weight:700;color:${isPqcRecordNg(r) ? '#dc2626' : '#059669'};">${isPqcRecordNg(r) ? 'KHÔNG ĐẠT' : 'ĐẠT'}${r.stationStopped ? '<br/><span style="font-size:10px;">DỪNG TRẠM</span>' : ''}</td>
          <td>${r.findings || ''}${r.rootCause ? `<br/><b>NN gốc:</b> ${r.rootCause}` : ''}${r.treatment ? `<br/><b>Xử lý:</b> ${r.treatment}` : ''}${imgHtml}</td>
        </tr>`;
      })
      .join('');

    const w = window.open('', '_blank', 'width=1050,height=780');
    if (!w) return;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>Nhật ký PQC — DKBike</title>
      <style>
        body{font-family:Arial,sans-serif;font-size:12px;color:#0f172a;margin:18px;}
        .hdr{border-bottom:2px solid #1d4ed8;padding-bottom:8px;margin-bottom:12px;}
        h1{font-size:16px;text-align:center;margin:8px 0 12px;text-transform:uppercase;}
        table{width:100%;border-collapse:collapse;}
        th,td{border:1px solid #94a3b8;padding:6px;vertical-align:top;}
        th{background:#eff6ff;font-size:11px;text-transform:uppercase;}
        .sign{display:flex;justify-content:space-around;margin-top:26px;text-align:center;}
      </style></head><body>
      <div class="hdr">
        <div style="font-weight:800;color:#1d4ed8;">CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike ("Xe cho cả gia đình")</div>
        <div style="font-size:11px;color:#475569;">Phòng Quản lý chất lượng (QLCL / DK QMS) • Ngày in: ${new Date().toLocaleString('vi-VN')}</div>
      </div>
      <h1>NHẬT KÝ KIỂM TRA CÔNG ĐOẠN PQC${targetLsx ? ` — LSX ${targetLsx}` : ''}</h1>
      <table><thead><tr>
        <th style="width:32px;">STT</th><th style="width:76px;">Ngày/Giờ</th><th style="width:105px;">LSX / Model</th>
        <th style="width:165px;">Trạm công đoạn</th><th style="width:95px;">KT / ĐKT</th><th style="width:76px;">Kết quả</th><th>Nội dung & Ảnh minh chứng</th>
      </tr></thead><tbody>${htmlRows || '<tr><td colspan="7" style="text-align:center;padding:16px;">Chưa có dữ liệu.</td></tr>'}</tbody></table>
      <div class="sign">
        <div><strong>Người kiểm tra PQC</strong></div>
        <div><strong>Quản lý dây chuyền</strong></div>
        <div><strong>Trưởng phòng QLCL</strong><br/>Nguyễn Xuân Thao</div>
      </div>
      <script>window.onload=function(){setTimeout(function(){window.print();},300);};</script>
      </body></html>`);
    w.document.close();
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm p-4 space-y-4">
      {/* SINGLE COMPACT TOP BAR: TABS + SUMMARY BADGE + ACTIONS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-300">
            <button
              type="button"
              onClick={() => setSubView('logs')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                subView === 'logs' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-700 hover:bg-white'
              }`}
            >
              Nhật ký PQC ({filteredRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('lsx')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                subView === 'lsx' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-700 hover:bg-white'
              }`}
            >
              Đối chiếu LSX — QC05 ({summary.coveredLsx}/{summary.totalLsx})
            </button>
          </div>

          <span className="text-xs font-bold text-slate-600 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">
            QC05: <strong className={summary.qc05Rate >= 100 ? 'text-emerald-700' : 'text-blue-700'}>{summary.qc05Rate}%</strong>
            {' • '}
            <span className="text-emerald-700">{summary.passCount} Đạt</span>
            {' / '}
            <span className={summary.ngCount > 0 ? 'text-rose-600' : 'text-slate-500'}>{summary.ngCount} Lỗi</span>
            {summary.stopCount > 0 && (
              <span className="text-rose-700 font-black"> • {summary.stopCount} Dừng trạm</span>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            Ghi nhận PQC
          </button>
          <button
            type="button"
            onClick={() => setShowConfigModal(true)}
            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
            title="Quản lý danh sách nhân sự cố định dùng chung & trạm"
          >
            <Settings className="w-3.5 h-3.5" />
            Nhân sự
          </button>
          <button
            type="button"
            onClick={handleExportPqcExcel}
            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => handlePrintPqc()}
            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            In
          </button>
        </div>
      </div>

      {/* SIMPLE 1-ROW FILTER */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            placeholder="Tìm theo LSX, Model, Trạm công đoạn, Người kiểm hoặc Lỗi..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium focus:bg-white focus:outline-none focus:border-blue-600"
          />
        </div>
        <select
          value={filterResult}
          onChange={e => setFilterResult(e.target.value as any)}
          className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700"
        >
          <option value="All">Tất cả kết quả</option>
          <option value="Đạt">Đạt (OK)</option>
          <option value="Không đạt">Không đạt (NG)</option>
          <option value="Dừng trạm">Dừng trạm (3 lỗi)</option>
        </select>
        <select
          value={filterMonth}
          onChange={e => setFilterMonth(e.target.value)}
          className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700"
        >
          <option value="All">Tất cả tháng</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
            <option key={m} value={String(m)}>Tháng {m}</option>
          ))}
        </select>
      </div>

      {/* VIEW 1: CLEAN 6-COLUMN PQC LOG TABLE */}
      {subView === 'logs' && (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm min-w-[880px]">
            <thead>
              <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 font-black text-xs uppercase">
                <th className="py-3 px-3 w-28">Ngày / Giờ</th>
                <th className="py-3 px-3 w-36">LSX & Model</th>
                <th className="py-3 px-3 w-64">Trạm công đoạn</th>
                <th className="py-3 px-3 w-36">Người KT / ĐKT</th>
                <th className="py-3 px-3">Kết quả & Nội dung</th>
                <th className="py-3 px-3 text-right w-32">Thao tác</th>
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
                filteredRecords.map(r => {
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
                        {r.zone && <div className="text-[11px] text-slate-500 mt-0.5">{r.zone}</div>}
                      </td>
                      <td className="py-3 px-3 align-top text-xs">
                        <div>
                          <span className="text-slate-500">KT:</span>{' '}
                          <strong className="text-slate-900">{getShortName(r.checkedBy)}</strong>
                        </div>
                        {r.auditedPerson && (
                          <div className="mt-0.5">
                            <span className="text-slate-500">ĐKT:</span>{' '}
                            <strong className="text-slate-800">{getShortName(r.auditedPerson)}</strong>
                          </div>
                        )}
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
      )}

      {/* VIEW 2: COMPACT LSX QC05 COVERAGE TABLE */}
      {subView === 'lsx' && (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm min-w-[760px]">
            <thead>
              <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 font-black text-xs uppercase">
                <th className="py-3 px-3 w-28">Mã LSX</th>
                <th className="py-3 px-3">Model</th>
                <th className="py-3 px-3 text-center w-24">Lượt PQC</th>
                <th className="py-3 px-3 text-center w-32">1,5h đầu lệnh</th>
                <th className="py-3 px-3 text-center w-28">Đạt / Lỗi</th>
                <th className="py-3 px-3 text-center w-32">Đánh giá QC05</th>
                <th className="py-3 px-3 text-right w-36">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {lsxSummaries.map(row => (
                <tr key={row.lsx} className="hover:bg-slate-50 transition">
                  <td className="py-3 px-3 font-mono font-black text-blue-700">{row.lsx}</td>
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
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openCreateModal(row.lsx, row.model !== '--' ? row.model : '')}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        + Kiểm
                      </button>
                      {row.totalLogs > 0 && (
                        <button
                          type="button"
                          onClick={() => handlePrintPqc(row.lsx)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 border border-slate-300 cursor-pointer"
                          title={`In phiếu LSX ${row.lsx}`}
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* =========================================================================
          MINIMAL 1-SCREEN UNIFIED FORM MODAL (CREATE & EDIT IDENTICAL)
      ========================================================================= */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-2xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-black text-slate-900 uppercase">
                {formMode === 'edit' ? `Sửa Nhật ký PQC (${editingId})` : 'Ghi nhận Kiểm tra Công đoạn (PQC)'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 space-y-3.5 overflow-y-auto text-xs">
              {/* Row 1: LSX, Model, Date + Time */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mã LSX *</label>
                  <input
                    type="text"
                    value={fLsx}
                    onChange={e => {
                      const v = e.target.value;
                      setFLsx(v);
                      const m = knownLsxOptions.find(o => o.lsx === v.trim().toUpperCase());
                      if (m?.model && !fModel) setFModel(m.model);
                    }}
                    list="pqc-simple-lsx"
                    placeholder="VD: 26-90"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                    required
                  />
                  <datalist id="pqc-simple-lsx">
                    {knownLsxOptions.map(o => (
                      <option key={o.lsx} value={o.lsx}>{o.model}</option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Model xe *</label>
                  <input
                    type="text"
                    value={fModel}
                    onChange={e => setFModel(e.target.value)}
                    list="pqc-simple-models"
                    placeholder="Model..."
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-bold"
                    required
                  />
                  <datalist id="pqc-simple-models">
                    {modelNames.map(m => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ngày KT *</label>
                  <input
                    type="text"
                    value={fDate}
                    onChange={e => setFDate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Giờ KT</label>
                  <input
                    type="time"
                    value={fCheckTime}
                    onChange={e => setFCheckTime(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              {/* Row 2: Single grouped Station select + 1.5h checkbox */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">Trạm công đoạn (Lưu đồ DKBike) *</label>
                  <label className="inline-flex items-center gap-1.5 font-extrabold text-blue-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fIsFirst15h}
                      onChange={e => setFIsFirst15h(e.target.checked)}
                      className="w-4 h-4 accent-blue-600"
                    />
                    Kiểm 1,5 giờ đầu lệnh
                  </label>
                </div>
                <select
                  value={fStage}
                  onChange={e => setFStage(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold text-slate-900"
                >
                  {ZONES.map(zone => (
                    <optgroup key={zone} label={zone}>
                      {allStations
                        .filter(s => s.zone === zone)
                        .map(st => (
                          <option key={st.fullLabel} value={st.fullLabel}>{st.fullLabel}</option>
                        ))}
                    </optgroup>
                  ))}
                  {fStage && !allStations.some(s => s.fullLabel === fStage) && (
                    <option value={fStage}>{fStage}</option>
                  )}
                </select>
              </div>

              {/* Row 3: Checker + Audited Person (shared list) + Sample Qty */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Người kiểm tra</label>
                  <select
                    value={fCheckedBy}
                    onChange={e => setFCheckedBy(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-bold"
                  >
                    {sharedPersonnel.map(p => (
                      <option key={p} value={p}>{getShortName(p)} — {p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Người được kiểm</label>
                  <select
                    value={fAuditedPerson}
                    onChange={e => setFAuditedPerson(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="">-- Chọn --</option>
                    {sharedPersonnel.map(p => (
                      <option key={p} value={p}>{getShortName(p)} — {p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">SL kiểm mẫu</label>
                  <input
                    type="number"
                    min={1}
                    value={fSampleQty}
                    onChange={e => setFSampleQty(Number(e.target.value))}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              {/* Row 4: Big Pass / Fail Toggle */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFResult('Đạt');
                    setFStationStopped(false);
                    setFStatus('Đạt hoàn toàn');
                  }}
                  className={`py-2.5 rounded-xl border-2 font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    fResult === 'Đạt'
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-emerald-50'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" /> ĐẠT (OK)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFResult('Không đạt');
                    setFStatus('Đang cải tiến');
                  }}
                  className={`py-2.5 rounded-xl border-2 font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    fResult === 'Không đạt'
                      ? 'bg-rose-600 text-white border-rose-700'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-rose-50'
                  }`}
                >
                  <XCircle className="w-4 h-4" /> KHÔNG ĐẠT (NG)
                </button>
              </div>

              {/* If Đạt: just 1 optional note */}
              {fResult === 'Đạt' ? (
                <div>
                  <input
                    type="text"
                    value={fFindings}
                    onChange={e => setFFindings(e.target.value)}
                    placeholder="Ghi chú nhanh (không bắt buộc — để trống hệ thống tự ghi Đạt chuẩn)..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              ) : (
                /* If Không đạt: compact NG details + auto 3-repeat stop station + image upload */
                <div className="space-y-2.5 p-3 rounded-xl bg-rose-50/50 border border-rose-200">
                  {(mustTriggerStopStation || projectedRepeatCount === 2 || fStationStopped) && (
                    <div className={`p-2.5 rounded-lg text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 ${
                      mustTriggerStopStation || fStationStopped ? 'bg-rose-100 text-rose-900 border border-rose-300' : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}>
                      <span className="flex items-center gap-1.5">
                        {mustTriggerStopStation || fStationStopped ? (
                          <><ShieldAlert className="w-4 h-4" /> Lỗi lần {projectedRepeatCount} — BẮT BUỘC DỪNG TRẠM!</>
                        ) : (
                          <><AlertTriangle className="w-4 h-4" /> Cảnh báo: Lỗi lần 2 tại trạm này (lần 3 dừng trạm)</>
                        )}
                      </span>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fStationStopped}
                          onChange={e => setFStationStopped(e.target.checked)}
                          className="w-4 h-4 accent-rose-600"
                        />
                        Dừng trạm
                      </label>
                    </div>
                  )}

                  {!mustTriggerStopStation && projectedRepeatCount < 2 && (
                    <label className="inline-flex items-center gap-1.5 font-bold text-rose-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={fStationStopped}
                        onChange={e => setFStationStopped(e.target.checked)}
                        className="w-3.5 h-3.5 accent-rose-600"
                      />
                      Kích hoạt Dừng trạm thủ công (nếu lỗi nghiêm trọng)
                    </label>
                  )}

                  {fStationStopped && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="time"
                        value={fResumeTime}
                        onChange={e => setFResumeTime(e.target.value)}
                        title="Giờ cho chạy lại trạm"
                        className="px-2.5 py-1.5 bg-white border border-rose-300 rounded-lg font-mono font-bold"
                      />
                      <select
                        value={fResumedBy}
                        onChange={e => setFResumedBy(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-rose-300 rounded-lg font-bold"
                      >
                        <option value="">Người mở lại trạm (chưa mở)</option>
                        {sharedPersonnel.map(p => (
                          <option key={p} value={p}>Mở trạm: {getShortName(p)}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Mô tả lỗi phát hiện *</label>
                    <input
                      type="text"
                      value={fFindings}
                      onChange={e => setFFindings(e.target.value)}
                      placeholder="VD: Lỏng ốc càng sau / Xước sườn nhựa..."
                      className="w-full px-3 py-2 bg-white border border-rose-300 rounded-lg font-semibold"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-rose-800 mb-1">Nguyên nhân gốc (QA03) *</label>
                      <input
                        type="text"
                        value={fRootCause}
                        onChange={e => setFRootCause(e.target.value)}
                        placeholder="VD: Thiếu lực siết / Lỗi linh kiện NCC..."
                        className="w-full px-3 py-2 bg-white border border-rose-300 rounded-lg font-semibold"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Hướng xử lý tức thời</label>
                      <input
                        type="text"
                        value={fTreatment}
                        onChange={e => setFTreatment(e.target.value)}
                        placeholder="VD: Siết lại lực chuẩn, nhắc công nhân..."
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Compact Image Upload (Firebase Storage) */}
                  <div className="flex items-center gap-2 pt-1">
                    {fImageUrls.map((url, idx) => (
                      <div key={idx} className="relative w-14 h-14 rounded-lg overflow-hidden border border-slate-300 shrink-0">
                        <img src={url} alt="PQC" onClick={() => setLocalZoomImage(url)} className="w-full h-full object-cover cursor-zoom-in" />
                        <button
                          type="button"
                          onClick={() => setFImageUrls(prev => prev.filter((_, i) => i !== idx))}
                          className="absolute top-0.5 right-0.5 bg-rose-600 text-white rounded-full w-4 h-4 text-[10px] font-black cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    {fImageUrls.length < 3 && (
                      <label className="px-3 py-2 rounded-lg border border-dashed border-slate-400 bg-white hover:border-blue-600 text-slate-700 font-bold cursor-pointer flex items-center gap-1">
                        <Plus className="w-3.5 h-3.5" />
                        {isUploadingImg ? 'Đang tải...' : `Ảnh lỗi (${fImageUrls.length}/3)`}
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
                        className="ml-auto px-2.5 py-2 bg-white border border-slate-300 rounded-lg font-bold"
                      >
                        <option value="Đang cải tiến">Đang cải tiến</option>
                        <option value="Đã cải tiến">Đã cải tiến</option>
                        <option value="Đạt hoàn toàn">Đạt hoàn toàn</option>
                      </select>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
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
          SIMPLE CONFIG MODAL: SHARED PERSONNEL & CUSTOM STATION
      ========================================================================= */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-2xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-black text-slate-900 uppercase">Danh sách Nhân sự cố định & Trạm PQC</h3>
              <button type="button" onClick={() => setShowConfigModal(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-700">Nhân sự dùng chung (Người kiểm & Người được kiểm):</div>
              <div className="flex flex-wrap gap-1.5">
                {sharedPersonnel.map(p => (
                  <span key={p} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold">
                    {p}
                    {sharedPersonnel.length > 1 && (
                      <button
                        type="button"
                        onClick={() => persistPqcConfig({ ...pqcConfig, personnel: sharedPersonnel.filter(x => x !== p) })}
                        className="text-rose-600 font-black cursor-pointer"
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
                  placeholder="Nhập tên nhân sự mới..."
                  className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold"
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
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  + Thêm
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="text-xs font-extrabold text-slate-700">Thêm trạm công đoạn mới (nếu phát sinh):</div>
              <div className="flex gap-2">
                <select
                  value={newStationZone}
                  onChange={e => setNewStationZone(e.target.value as PqcZoneName)}
                  className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  {ZONES.map(z => <option key={z} value={z}>{z}</option>)}
                </select>
                <input
                  type="text"
                  value={newStationName}
                  onChange={e => setNewStationName(e.target.value)}
                  placeholder="Tên trạm mới..."
                  className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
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
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  + Thêm
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button type="button" onClick={() => setShowConfigModal(false)} className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-extrabold cursor-pointer">
                Xong
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
