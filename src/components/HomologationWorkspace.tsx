import React, { useMemo, useState } from 'react';
import XLSXStyle from 'xlsx-js-style';
import {
  FileCheck2,
  Plus,
  Search,
  Pencil,
  Trash2,
  FileSpreadsheet,
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { HomologationBatchRecord, HomologationModelProject } from '../types';
import { getLocalYmd, formatDateStrVi, parseFlexibleDate } from '../utils/dateUtils';
import { showQmsToast } from '../utils/qmsToast';

interface HomologationWorkspaceProps {
  batches: HomologationBatchRecord[];
  modelsProjects: HomologationModelProject[];
  onSaveBatches: (nextList: HomologationBatchRecord[]) => void;
  onSaveModelProjects: (nextList: HomologationModelProject[]) => void;
  onDeleteBatch?: (id: string) => void;
  onDeleteModelProject?: (id: string) => void;
  modelNames: string[];
  staffNames?: string[];
  canEdit: boolean;
  defaultOwner?: string;
}

const HOMOLOGATION_OWNERS = ['Đoàn Minh Cương', 'Mông Văn Tiến', 'Nguyễn Xuân Thao'];
const PAGE_SIZE = 20;

const calcDaysDiff = (startStr?: string, endStr?: string): number | undefined => {
  if (!startStr || !endStr) return undefined;
  const s = parseFlexibleDate(startStr);
  const e = parseFlexibleDate(endStr);
  if (!s || !e) return undefined;
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 3600 * 24));
  return diff >= 0 ? diff : 0;
};

const shortName = (full?: string): string => {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : '--';
};

export default function HomologationWorkspace({
  batches,
  modelsProjects,
  onSaveBatches,
  onSaveModelProjects,
  onDeleteBatch,
  onDeleteModelProject,
  modelNames,
  staffNames = [],
  canEdit,
  defaultOwner = 'Đoàn Minh Cương'
}: HomologationWorkspaceProps) {
  const [subTab, setSubTab] = useState<'batches' | 'models'>('batches');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | 'Cấp/Trả phiếu đơn hàng' | 'Xin phôi phiếu Cục ĐK'>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [page, setPage] = useState(1);

  // Unified Batch Modal (Create & Edit)
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [batchForm, setBatchForm] = useState<Omit<HomologationBatchRecord, 'id'>>({
    recordType: 'Cấp/Trả phiếu đơn hàng',
    date: getLocalYmd(new Date()),
    model: modelNames[0] || '',
    lsx: '',
    orderCode: '',
    requestedQty: 26,
    issuedQty: 26,
    processingMinutes: 20,
    requestDate: getLocalYmd(new Date()),
    receivedDate: '',
    leadTimeDays: undefined,
    owner: defaultOwner || 'Đoàn Minh Cương',
    status: 'Hoàn thành',
    notes: ''
  });

  // Unified Model Project Modal (Create & Edit)
  const [showModelModal, setShowModelModal] = useState(false);
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [modelForm, setModelForm] = useState<Omit<HomologationModelProject, 'id'>>({
    code: '',
    modelName: modelNames[0] || '',
    projectType: 'Đăng kiểm mới toàn xe',
    sampleSentDate: getLocalYmd(new Date()),
    certReceivedDate: '',
    plannedCompleteDate: getLocalYmd(new Date(Date.now() + 25 * 86400000)),
    testDurationDays: undefined,
    sealedSamplesRequired: 10,
    sealedSamplesStored: 0,
    certNo: '',
    owner: defaultOwner || 'Đoàn Minh Cương',
    status: 'Đang thử nghiệm',
    notes: ''
  });

  const ownerOptions = useMemo(() => {
    const merged = Array.from(new Set([...HOMOLOGATION_OWNERS, ...staffNames.filter(Boolean)]));
    return merged;
  }, [staffNames]);

  // Live 5-KPI Summary (DK01 - DK05)
  const kpiSummary = useMemo(() => {
    const safeBatches = Array.isArray(batches) ? batches : [];
    const safeModels = Array.isArray(modelsProjects) ? modelsProjects : [];

    // DK01: Tỷ lệ cấp và trả phiếu đăng kiểm khớp KH (sum issued / sum requested)
    const totalReq = safeBatches.reduce((sum, b) => sum + Math.max(0, Number(b.requestedQty || 0)), 0);
    const totalIssued = safeBatches.reduce((sum, b) => sum + Math.max(0, Number(b.issuedQty || 0)), 0);
    const dk01Rate = totalReq > 0 ? Number(((totalIssued / totalReq) * 100).toFixed(1)) : null;

    // DK02: Thời gian xử lý trả phiếu theo đơn hàng 26 xe (Phút, ≤ 30p)
    const order26List = safeBatches.filter(
      (b) => b.recordType === 'Cấp/Trả phiếu đơn hàng' && Number(b.processingMinutes || 0) > 0
    );
    const dk02Minutes =
      order26List.length > 0
        ? Number((order26List.reduce((s, b) => s + Number(b.processingMinutes || 0), 0) / order26List.length).toFixed(1))
        : null;

    // DK03: Thời gian xin phôi phiếu Cục ĐK (Ngày, ≤ 3 ngày)
    const blankList = safeBatches
      .filter((b) => b.recordType === 'Xin phôi phiếu Cục ĐK')
      .map((b) => {
        const d =
          typeof b.leadTimeDays === 'number' && !Number.isNaN(b.leadTimeDays)
            ? b.leadTimeDays
            : calcDaysDiff(b.requestDate || b.date, b.receivedDate);
        return d;
      })
      .filter((d): d is number => typeof d === 'number' && d >= 0);
    const dk03Days =
      blankList.length > 0
        ? Number((blankList.reduce((s, v) => s + v, 0) / blankList.length).toFixed(1))
        : null;

    // DK04: Tỷ lệ hoàn thành đăng kiểm mới toàn xe đúng kế hoạch & mẫu lưu
    const newVehicleProjects = safeModels.filter((m) => m.projectType === 'Đăng kiểm mới toàn xe' || safeModels.length > 0);
    const onTimeProjects = newVehicleProjects.filter((m) => {
      if (m.status !== 'Đã cấp GCN') return false;
      if (m.certReceivedDate && m.plannedCompleteDate) {
        const rec = parseFlexibleDate(m.certReceivedDate);
        const plan = parseFlexibleDate(m.plannedCompleteDate);
        if (rec && plan) return rec.getTime() <= plan.getTime();
      }
      return true;
    }).length;
    const dk04Rate =
      newVehicleProjects.length > 0
        ? Number(((onTimeProjects / newVehicleProjects.length) * 100).toFixed(1))
        : null;
    const totalSealedStored = safeModels.reduce((s, m) => s + Math.max(0, Number(m.sealedSamplesStored || 0)), 0);
    const totalSealedReq = safeModels.reduce((s, m) => s + Math.max(0, Number(m.sealedSamplesRequired || 0)), 0);

    // DK05: Thời gian thử nghiệm đăng kiểm toàn xe (Ngày, ≤ 25 ngày)
    const testDurations = safeModels
      .map((m) => {
        const d =
          typeof m.testDurationDays === 'number' && !Number.isNaN(m.testDurationDays)
            ? m.testDurationDays
            : calcDaysDiff(m.sampleSentDate, m.certReceivedDate);
        return d;
      })
      .filter((d): d is number => typeof d === 'number' && d > 0);
    const dk05Days =
      testDurations.length > 0
        ? Number((testDurations.reduce((s, v) => s + v, 0) / testDurations.length).toFixed(1))
        : null;

    return {
      totalReq,
      totalIssued,
      dk01Rate,
      dk02Minutes,
      order26Count: order26List.length,
      dk03Days,
      blankCount: blankList.length,
      dk04Rate,
      onTimeProjects,
      totalModelsCount: newVehicleProjects.length,
      totalSealedStored,
      totalSealedReq,
      dk05Days,
      testDurationCount: testDurations.length
    };
  }, [batches, modelsProjects]);

  // Filtered & sorted newest-first lists
  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...(Array.isArray(batches) ? batches : [])]
      .filter((b) => {
        if (typeFilter !== 'All' && b.recordType !== typeFilter) return false;
        if (statusFilter !== 'All' && b.status !== statusFilter) return false;
        if (q) {
          const hay = `${b.id} ${b.model} ${b.lsx || ''} ${b.orderCode || ''} ${b.owner} ${b.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const da = parseFlexibleDate(a.date)?.getTime() || 0;
        const db = parseFlexibleDate(b.date)?.getTime() || 0;
        if (db !== da) return db - da;
        return String(b.createdAt || b.id).localeCompare(String(a.createdAt || a.id));
      });
  }, [batches, searchQuery, typeFilter, statusFilter]);

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...(Array.isArray(modelsProjects) ? modelsProjects : [])]
      .filter((m) => {
        if (statusFilter !== 'All' && m.status !== statusFilter) return false;
        if (q) {
          const hay = `${m.code} ${m.modelName} ${m.certNo || ''} ${m.owner} ${m.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const da = parseFlexibleDate(a.plannedCompleteDate || a.sampleSentDate)?.getTime() || 0;
        const db = parseFlexibleDate(b.plannedCompleteDate || b.sampleSentDate)?.getTime() || 0;
        if (db !== da) return db - da;
        return String(b.createdAt || b.id).localeCompare(String(a.createdAt || a.id));
      });
  }, [modelsProjects, searchQuery, statusFilter]);

  const activeListLength = subTab === 'batches' ? filteredBatches.length : filteredModels.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedBatches = filteredBatches.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const pagedModels = filteredModels.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Handlers: Open Create / Edit Modals
  const openCreateBatch = () => {
    if (!canEdit) {
      showQmsToast('Tài khoản của bạn đang ở quyền Chỉ xem, không thể thêm mới.', 'error');
      return;
    }
    setEditingBatchId(null);
    const today = getLocalYmd(new Date());
    setBatchForm({
      recordType: 'Cấp/Trả phiếu đơn hàng',
      date: today,
      model: modelNames[0] || '',
      lsx: '',
      orderCode: '',
      requestedQty: 26,
      issuedQty: 26,
      processingMinutes: 20,
      requestDate: today,
      receivedDate: '',
      leadTimeDays: undefined,
      owner: defaultOwner || 'Đoàn Minh Cương',
      status: 'Hoàn thành',
      notes: ''
    });
    setShowBatchModal(true);
  };

  const openEditBatch = (item: HomologationBatchRecord) => {
    if (!canEdit) {
      showQmsToast('Tài khoản của bạn đang ở quyền Chỉ xem, không thể chỉnh sửa.', 'error');
      return;
    }
    setEditingBatchId(item.id);
    setBatchForm({
      recordType: item.recordType,
      date: item.date || getLocalYmd(new Date()),
      model: item.model || '',
      lsx: item.lsx || '',
      orderCode: item.orderCode || '',
      requestedQty: Number(item.requestedQty || 0),
      issuedQty: Number(item.issuedQty || 0),
      processingMinutes: item.processingMinutes,
      requestDate: item.requestDate || item.date || '',
      receivedDate: item.receivedDate || '',
      leadTimeDays: item.leadTimeDays,
      owner: item.owner || 'Đoàn Minh Cương',
      status: item.status || 'Đang xử lý',
      notes: item.notes || '',
      createdAt: item.createdAt
    });
    setShowBatchModal(true);
  };

  const handleSubmitBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!batchForm.model.trim()) {
      showQmsToast('Vui lòng chọn hoặc nhập Dòng xe / Model.', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    const computedLeadDays =
      batchForm.recordType === 'Xin phôi phiếu Cục ĐK'
        ? batchForm.leadTimeDays !== undefined && !Number.isNaN(Number(batchForm.leadTimeDays))
          ? Number(batchForm.leadTimeDays)
          : calcDaysDiff(batchForm.requestDate || batchForm.date, batchForm.receivedDate)
        : undefined;

    const cleanRecord: HomologationBatchRecord = {
      id: editingBatchId || `DKB-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      recordType: batchForm.recordType,
      date: batchForm.date || getLocalYmd(new Date()),
      model: batchForm.model.trim(),
      lsx: batchForm.lsx?.trim() || '',
      orderCode: batchForm.orderCode?.trim() || '',
      requestedQty: Math.max(0, Number(batchForm.requestedQty || 0)),
      issuedQty: Math.max(0, Number(batchForm.issuedQty || 0)),
      processingMinutes:
        batchForm.recordType === 'Cấp/Trả phiếu đơn hàng' && batchForm.processingMinutes !== undefined
          ? Math.max(0, Number(batchForm.processingMinutes))
          : undefined,
      requestDate: batchForm.recordType === 'Xin phôi phiếu Cục ĐK' ? batchForm.requestDate || batchForm.date : undefined,
      receivedDate: batchForm.recordType === 'Xin phôi phiếu Cục ĐK' ? batchForm.receivedDate || '' : undefined,
      leadTimeDays: computedLeadDays,
      owner: batchForm.owner.trim() || 'Đoàn Minh Cương',
      status: batchForm.status,
      notes: batchForm.notes?.trim() || '',
      createdAt: editingBatchId ? batchForm.createdAt || nowIso : nowIso,
      updatedAt: nowIso
    };

    const nextList = editingBatchId
      ? batches.map((b) => (b.id === editingBatchId ? cleanRecord : b))
      : [cleanRecord, ...batches];
    onSaveBatches(nextList);
    setShowBatchModal(false);
    setEditingBatchId(null);
    showQmsToast(
      editingBatchId ? 'Đã cập nhật hồ sơ cấp/xin phôi phiếu đăng kiểm.' : 'Đã thêm mới hồ sơ cấp/xin phôi phiếu đăng kiểm.',
      'success'
    );
  };

  const openCreateModel = () => {
    if (!canEdit) {
      showQmsToast('Tài khoản của bạn đang ở quyền Chỉ xem, không thể thêm mới.', 'error');
      return;
    }
    setEditingModelId(null);
    const today = getLocalYmd(new Date());
    setModelForm({
      code: `DKM-${new Date().getFullYear()}-${String(modelsProjects.length + 1).padStart(2, '0')}`,
      modelName: modelNames[0] || '',
      projectType: 'Đăng kiểm mới toàn xe',
      sampleSentDate: today,
      certReceivedDate: '',
      plannedCompleteDate: getLocalYmd(new Date(Date.now() + 25 * 86400000)),
      testDurationDays: undefined,
      sealedSamplesRequired: 10,
      sealedSamplesStored: 0,
      certNo: '',
      owner: defaultOwner || 'Đoàn Minh Cương',
      status: 'Đang thử nghiệm',
      notes: ''
    });
    setShowModelModal(true);
  };

  const openEditModel = (item: HomologationModelProject) => {
    if (!canEdit) {
      showQmsToast('Tài khoản của bạn đang ở quyền Chỉ xem, không thể chỉnh sửa.', 'error');
      return;
    }
    setEditingModelId(item.id);
    setModelForm({
      code: item.code || '',
      modelName: item.modelName || '',
      projectType: item.projectType || 'Đăng kiểm mới toàn xe',
      sampleSentDate: item.sampleSentDate || '',
      certReceivedDate: item.certReceivedDate || '',
      plannedCompleteDate: item.plannedCompleteDate || '',
      testDurationDays: item.testDurationDays,
      sealedSamplesRequired: Number(item.sealedSamplesRequired || 0),
      sealedSamplesStored: Number(item.sealedSamplesStored || 0),
      certNo: item.certNo || '',
      owner: item.owner || 'Đoàn Minh Cương',
      status: item.status || 'Đang thử nghiệm',
      notes: item.notes || '',
      createdAt: item.createdAt
    });
    setShowModelModal(true);
  };

  const handleSubmitModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!modelForm.modelName.trim()) {
      showQmsToast('Vui lòng nhập tên Dòng xe / Model đăng kiểm.', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    const computedDuration =
      modelForm.testDurationDays !== undefined && !Number.isNaN(Number(modelForm.testDurationDays))
        ? Number(modelForm.testDurationDays)
        : calcDaysDiff(modelForm.sampleSentDate, modelForm.certReceivedDate);

    const cleanRecord: HomologationModelProject = {
      id: editingModelId || `DKM-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      code: modelForm.code.trim() || `DKM-${Date.now().toString().slice(-4)}`,
      modelName: modelForm.modelName.trim(),
      projectType: modelForm.projectType,
      sampleSentDate: modelForm.sampleSentDate || '',
      certReceivedDate: modelForm.certReceivedDate || '',
      plannedCompleteDate: modelForm.plannedCompleteDate || '',
      testDurationDays: computedDuration,
      sealedSamplesRequired: Math.max(0, Number(modelForm.sealedSamplesRequired || 0)),
      sealedSamplesStored: Math.max(0, Number(modelForm.sealedSamplesStored || 0)),
      certNo: modelForm.certNo?.trim() || '',
      owner: modelForm.owner.trim() || 'Đoàn Minh Cương',
      status: modelForm.status,
      notes: modelForm.notes?.trim() || '',
      createdAt: editingModelId ? modelForm.createdAt || nowIso : nowIso,
      updatedAt: nowIso
    };

    const nextList = editingModelId
      ? modelsProjects.map((m) => (m.id === editingModelId ? cleanRecord : m))
      : [cleanRecord, ...modelsProjects];
    onSaveModelProjects(nextList);
    setShowModelModal(false);
    setEditingModelId(null);
    showQmsToast(
      editingModelId ? 'Đã cập nhật hồ sơ đăng kiểm kiểu loại xe.' : 'Đã thêm mới dự án đăng kiểm kiểu loại xe.',
      'success'
    );
  };

  // Styled Excel Export (2 sheets, DKBike Corporate Standard)
  const handleExportExcel = () => {
    const wb = XLSXStyle.utils.book_new();
    const titleStyle = {
      font: { name: 'Times New Roman', sz: 13, bold: true, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '010C7B' } },
      alignment: { horizontal: 'center', vertical: 'center' }
    };
    const subStyle = {
      font: { name: 'Times New Roman', sz: 10, italic: true, color: { rgb: '334155' } },
      alignment: { horizontal: 'center', vertical: 'center' }
    };
    const headerStyle = {
      font: { name: 'Times New Roman', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '0213B0' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: {
        top: { style: 'thin', color: { rgb: 'CBD5E1' } },
        bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
        left: { style: 'thin', color: { rgb: 'CBD5E1' } },
        right: { style: 'thin', color: { rgb: 'CBD5E1' } }
      }
    };
    const cellStyle = {
      font: { name: 'Times New Roman', sz: 10, color: { rgb: '0F172A' } },
      alignment: { vertical: 'center', wrapText: true },
      border: {
        top: { style: 'thin', color: { rgb: 'E2E8F0' } },
        bottom: { style: 'thin', color: { rgb: 'E2E8F0' } },
        left: { style: 'thin', color: { rgb: 'E2E8F0' } },
        right: { style: 'thin', color: { rgb: 'E2E8F0' } }
      }
    };

    // Sheet 1: Batches (DK01 - DK03)
    const s1Aoa: any[][] = [
      ['CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — SỔ QUẢN LÝ CẤP/TRẢ PHIẾU & XIN PHÔI ĐĂNG KIỂM (DK01–DK03)'],
      ['Thương hiệu: DKBike — Slogan: Xe cho cả gia đình | Phòng Quản lý chất lượng (QLCL / DK QMS)'],
      [],
      [
        'STT',
        'Ngày',
        'Loại nghiệp vụ',
        'Model xe',
        'LSX',
        'Mã đơn / Hồ sơ',
        'SL yêu cầu',
        'SL cấp/nhận đủ',
        'TG trả đơn 26 xe (Phút)',
        'TG xin phôi (Ngày)',
        'Phụ trách',
        'Trạng thái',
        'Ghi chú'
      ],
      ...filteredBatches.map((b, idx) => [
        idx + 1,
        formatDateStrVi(b.date),
        b.recordType,
        b.model,
        b.lsx || '',
        b.orderCode || '',
        b.requestedQty,
        b.issuedQty,
        b.processingMinutes ?? '',
        b.leadTimeDays ?? calcDaysDiff(b.requestDate || b.date, b.receivedDate) ?? '',
        b.owner,
        b.status,
        b.notes || ''
      ])
    ];
    const ws1 = XLSXStyle.utils.aoa_to_sheet(s1Aoa);
    ws1['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } }
    ];
    ws1['!cols'] = [
      { wch: 6 }, { wch: 12 }, { wch: 24 }, { wch: 18 }, { wch: 12 }, { wch: 16 },
      { wch: 11 }, { wch: 13 }, { wch: 15 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 28 }
    ];
    ws1['A1'].s = titleStyle;
    ws1['A2'].s = subStyle;
    for (let c = 0; c <= 12; c++) {
      const ref = XLSXStyle.utils.encode_cell({ r: 3, c });
      if (ws1[ref]) ws1[ref].s = headerStyle;
    }
    for (let r = 4; r < s1Aoa.length; r++) {
      for (let c = 0; c <= 12; c++) {
        const ref = XLSXStyle.utils.encode_cell({ r, c });
        if (ws1[ref]) ws1[ref].s = cellStyle;
      }
    }
    XLSXStyle.utils.book_append_sheet(wb, ws1, 'Phieu_DangKiem_DK01_03');

    // Sheet 2: New Model Homologation (DK04 - DK05)
    const s2Aoa: any[][] = [
      ['CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — THEO DÕI ĐĂNG KIỂM KIỂU LOẠI XE & LƯU MẪU (DK04–DK05)'],
      ['Thương hiệu: DKBike — Slogan: Xe cho cả gia đình | Phòng Quản lý chất lượng (QLCL / DK QMS)'],
      [],
      [
        'STT',
        'Mã hồ sơ',
        'Dòng xe / Model',
        'Loại đăng kiểm',
        'Ngày gửi mẫu',
        'KH hoàn thành',
        'Ngày cấp GCN',
        'TG thử nghiệm (Ngày)',
        'Mẫu lưu (Đã lưu/YC)',
        'Số GCN kiểu loại',
        'Phụ trách',
        'Trạng thái',
        'Ghi chú'
      ],
      ...filteredModels.map((m, idx) => [
        idx + 1,
        m.code,
        m.modelName,
        m.projectType,
        formatDateStrVi(m.sampleSentDate),
        formatDateStrVi(m.plannedCompleteDate),
        formatDateStrVi(m.certReceivedDate),
        m.testDurationDays ?? calcDaysDiff(m.sampleSentDate, m.certReceivedDate) ?? '',
        `${m.sealedSamplesStored}/${m.sealedSamplesRequired}`,
        m.certNo || '',
        m.owner,
        m.status,
        m.notes || ''
      ])
    ];
    const ws2 = XLSXStyle.utils.aoa_to_sheet(s2Aoa);
    ws2['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } }
    ];
    ws2['!cols'] = [
      { wch: 6 }, { wch: 14 }, { wch: 22 }, { wch: 24 }, { wch: 13 }, { wch: 13 },
      { wch: 13 }, { wch: 16 }, { wch: 15 }, { wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 28 }
    ];
    ws2['A1'].s = titleStyle;
    ws2['A2'].s = subStyle;
    for (let c = 0; c <= 12; c++) {
      const ref = XLSXStyle.utils.encode_cell({ r: 3, c });
      if (ws2[ref]) ws2[ref].s = headerStyle;
    }
    for (let r = 4; r < s2Aoa.length; r++) {
      for (let c = 0; c <= 12; c++) {
        const ref = XLSXStyle.utils.encode_cell({ r, c });
        if (ws2[ref]) ws2[ref].s = cellStyle;
      }
    }
    XLSXStyle.utils.book_append_sheet(wb, ws2, 'DangKiem_Model_DK04_05');

    XLSXStyle.writeFile(wb, `DKBike_Dang_Kiem_QLCL_${getLocalYmd(new Date())}.xlsx`);
    showQmsToast('Đã xuất sổ quản lý Đăng kiểm (2 sheet) ra file Excel!', 'success');
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200" id="view_homologation_content">
      {/* Slim Unified Header Bar */}
      <div className="bg-white p-2.5 sm:p-3 rounded-2xl border-2 border-slate-300 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setSubTab('batches');
              setStatusFilter('All');
              setPage(1);
            }}
            className={`px-3 py-2 rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === 'batches' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-700 hover:bg-white'
            }`}
          >
            <span>Cấp/Trả phiếu &amp; Xin phôi (DK01–03)</span>
            <span className={`text-[10px] font-mono px-1.5 rounded-full ${subTab === 'batches' ? 'bg-indigo-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {batches.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('models');
              setStatusFilter('All');
              setPage(1);
            }}
            className={`px-3 py-2 rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === 'models' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-700 hover:bg-white'
            }`}
          >
            <span>Đăng kiểm Model mới &amp; Lưu mẫu (DK04–05)</span>
            <span className={`text-[10px] font-mono px-1.5 rounded-full ${subTab === 'models' ? 'bg-indigo-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {modelsProjects.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={subTab === 'batches' ? openCreateBatch : openCreateModel}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            <span>{subTab === 'batches' ? 'Thêm phiếu / xin phôi' : 'Thêm dự án đăng kiểm'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="min-h-[38px] px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Xuất Excel</span>
          </button>
        </div>
      </div>

      {/* Compact Live KPI Strip (DK01 - DK05) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-500 uppercase">
            <span>DK01 • Cấp/trả phiếu</span>
            <span className="font-mono text-indigo-700">100%</span>
          </div>
          <div className={`text-lg font-black font-mono mt-1 ${kpiSummary.dk01Rate === null ? 'text-slate-400' : kpiSummary.dk01Rate >= 100 ? 'text-emerald-700' : 'text-amber-700'}`}>
            {kpiSummary.dk01Rate !== null ? `${kpiSummary.dk01Rate}%` : '--'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
            {kpiSummary.totalIssued.toLocaleString('vi-VN')} / {kpiSummary.totalReq.toLocaleString('vi-VN')} phiếu
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-500 uppercase">
            <span>DK02 • Đơn 26 xe</span>
            <span className="font-mono text-indigo-700">&le; 30p</span>
          </div>
          <div className={`text-lg font-black font-mono mt-1 ${kpiSummary.dk02Minutes === null ? 'text-slate-400' : kpiSummary.dk02Minutes <= 30 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {kpiSummary.dk02Minutes !== null ? `${kpiSummary.dk02Minutes} phút` : '--'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
            {kpiSummary.order26Count} lượt bàn giao
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-500 uppercase">
            <span>DK03 • Xin phôi ĐK</span>
            <span className="font-mono text-indigo-700">&le; 3 ngày</span>
          </div>
          <div className={`text-lg font-black font-mono mt-1 ${kpiSummary.dk03Days === null ? 'text-slate-400' : kpiSummary.dk03Days <= 3 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {kpiSummary.dk03Days !== null ? `${kpiSummary.dk03Days} ngày` : '--'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
            {kpiSummary.blankCount} đợt xin phôi
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-500 uppercase">
            <span>DK04 • GCN Model mới</span>
            <span className="font-mono text-indigo-700">100%</span>
          </div>
          <div className={`text-lg font-black font-mono mt-1 ${kpiSummary.dk04Rate === null ? 'text-slate-400' : kpiSummary.dk04Rate >= 100 ? 'text-emerald-700' : 'text-amber-700'}`}>
            {kpiSummary.dk04Rate !== null ? `${kpiSummary.dk04Rate}%` : '--'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
            {kpiSummary.onTimeProjects}/{kpiSummary.totalModelsCount} xe • Lưu {kpiSummary.totalSealedStored}/{kpiSummary.totalSealedReq || 70} mẫu
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-500 uppercase">
            <span>DK05 • TG thử nghiệm</span>
            <span className="font-mono text-indigo-700">&le; 25 ngày</span>
          </div>
          <div className={`text-lg font-black font-mono mt-1 ${kpiSummary.dk05Days === null ? 'text-slate-400' : kpiSummary.dk05Days <= 25 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {kpiSummary.dk05Days !== null ? `${kpiSummary.dk05Days} ngày` : '--'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
            {kpiSummary.testDurationCount} hồ sơ đã đo
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder={
              subTab === 'batches'
                ? 'Tìm theo Model, LSX, mã đơn hàng, người phụ trách...'
                : 'Tìm theo Mã hồ sơ, Model, số GCN, người phụ trách...'
            }
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-base sm:text-sm font-medium text-slate-800 focus:bg-white focus:border-indigo-600 focus:outline-none"
          />
        </div>

        {subTab === 'batches' && (
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-base sm:text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-600"
          >
            <option value="All">Tất cả loại nghiệp vụ</option>
            <option value="Cấp/Trả phiếu đơn hàng">Cấp/Trả phiếu đơn hàng</option>
            <option value="Xin phôi phiếu Cục ĐK">Xin phôi phiếu Cục ĐK</option>
          </select>
        )}

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-base sm:text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-600"
        >
          <option value="All">Tất cả trạng thái</option>
          {subTab === 'batches' ? (
            <>
              <option value="Hoàn thành">Hoàn thành</option>
              <option value="Đang xử lý">Đang xử lý</option>
              <option value="Chậm tiến độ">Chậm tiến độ</option>
            </>
          ) : (
            <>
              <option value="Đang chuẩn bị hồ sơ">Đang chuẩn bị hồ sơ</option>
              <option value="Đang thử nghiệm">Đang thử nghiệm</option>
              <option value="Đã cấp GCN">Đã cấp GCN</option>
              <option value="Quá hạn">Quá hạn</option>
            </>
          )}
        </select>
      </div>

      {/* TAB 1: BATCHES LIST */}
      {subTab === 'batches' && (
        <>
          {pagedBatches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 py-12 px-4 text-center space-y-2">
              <FileCheck2 className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-600">Chưa có bản ghi cấp/trả phiếu hoặc xin phôi đăng kiểm</p>
              <p className="text-xs text-slate-400">
                Bấm nút "Thêm phiếu / xin phôi" để bắt đầu ghi nhận và tự động cập nhật KPI DK01, DK02, DK03.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Touch Cards (<768px) */}
              <div className="md:hidden space-y-2.5">
                {pagedBatches.map((b) => {
                  const leadDays = b.leadTimeDays ?? calcDaysDiff(b.requestDate || b.date, b.receivedDate);
                  return (
                    <div key={b.id} className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 shadow-2xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-extrabold ${b.recordType === 'Xin phôi phiếu Cục ĐK' ? 'bg-indigo-50 text-indigo-800' : 'bg-slate-100 text-slate-800'}`}>
                              {b.recordType}
                            </span>
                            <span className="text-xs font-mono text-slate-500">{formatDateStrVi(b.date)}</span>
                          </div>
                          <p className="text-sm font-extrabold text-slate-900 mt-1">
                            {b.model} {b.lsx ? `• LSX ${b.lsx}` : ''}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                            b.status === 'Hoàn thành'
                              ? 'bg-emerald-100 text-emerald-800'
                              : b.status === 'Chậm tiến độ'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {b.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        <div>
                          <span className="text-slate-500 block text-[11px]">Cấp / Yêu cầu</span>
                          <strong className="font-mono text-slate-900">{b.issuedQty} / {b.requestedQty} phiếu</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[11px]">
                            {b.recordType === 'Xin phôi phiếu Cục ĐK' ? 'TG xin phôi (DK03)' : 'TG trả phiếu (DK02)'}
                          </span>
                          <strong className="font-mono text-slate-900">
                            {b.recordType === 'Xin phôi phiếu Cục ĐK'
                              ? (leadDays !== undefined ? `${leadDays} ngày` : '--')
                              : (b.processingMinutes !== undefined ? `${b.processingMinutes} phút` : '--')}
                          </strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-xs">
                        <span className="text-slate-600 font-semibold">
                          Phụ trách: <strong className="text-slate-900">{shortName(b.owner)}</strong>
                          {b.orderCode ? ` • ${b.orderCode}` : ''}
                        </span>
                        {canEdit && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditBatch(b)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!window.confirm(`Xóa hồ sơ đăng kiểm ${b.model} (${formatDateStrVi(b.date)})?`)) return;
                                onDeleteBatch?.(b.id);
                                onSaveBatches(batches.filter((x) => x.id !== b.id));
                                showQmsToast('Đã xóa bản ghi đăng kiểm.', 'info');
                              }}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                              aria-label="Xóa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>=768px) */}
              <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-2xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr className="text-slate-600">
                      <th className="px-3 py-2.5">Ngày</th>
                      <th className="px-3 py-2.5">Loại nghiệp vụ</th>
                      <th className="px-3 py-2.5">Model / LSX</th>
                      <th className="px-3 py-2.5">Mã đơn / Hồ sơ</th>
                      <th className="px-3 py-2.5 text-right">Cấp / YC (DK01)</th>
                      <th className="px-3 py-2.5 text-center">Thời gian (DK02/03)</th>
                      <th className="px-3 py-2.5">Phụ trách</th>
                      <th className="px-3 py-2.5 text-center">Trạng thái</th>
                      <th className="px-3 py-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedBatches.map((b) => {
                      const leadDays = b.leadTimeDays ?? calcDaysDiff(b.requestDate || b.date, b.receivedDate);
                      const isOverTarget =
                        (b.recordType === 'Cấp/Trả phiếu đơn hàng' && Number(b.processingMinutes || 0) > 30) ||
                        (b.recordType === 'Xin phôi phiếu Cục ĐK' && typeof leadDays === 'number' && leadDays > 3);
                      return (
                        <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">{formatDateStrVi(b.date)}</td>
                          <td className="px-3 py-2.5">
                            <span className={`px-2 py-0.5 rounded text-xs font-bold ${b.recordType === 'Xin phôi phiếu Cục ĐK' ? 'bg-indigo-50 text-indigo-800' : 'bg-slate-100 text-slate-800'}`}>
                              {b.recordType}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-bold text-slate-900">
                            {b.model}
                            {b.lsx && <span className="ml-1.5 text-xs font-mono text-indigo-700">({b.lsx})</span>}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-600">{b.orderCode || '--'}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {b.issuedQty} / {b.requestedQty}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono font-bold whitespace-nowrap">
                            <span className={isOverTarget ? 'text-rose-700' : 'text-emerald-700'}>
                              {b.recordType === 'Xin phôi phiếu Cục ĐK'
                                ? (leadDays !== undefined ? `${leadDays} ngày` : '--')
                                : (b.processingMinutes !== undefined ? `${b.processingMinutes} phút` : '--')}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-700 whitespace-nowrap">{shortName(b.owner)}</td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${
                                b.status === 'Hoàn thành'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : b.status === 'Chậm tiến độ'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {b.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {canEdit ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditBatch(b)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                                  title="Chỉnh sửa"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!window.confirm(`Xóa hồ sơ đăng kiểm ${b.model} (${formatDateStrVi(b.date)})?`)) return;
                                    onDeleteBatch?.(b.id);
                                    onSaveBatches(batches.filter((x) => x.id !== b.id));
                                    showQmsToast('Đã xóa bản ghi đăng kiểm.', 'info');
                                  }}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                                  title="Xóa"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">Chỉ xem</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* TAB 2: MODEL HOMOLOGATION PROJECTS */}
      {subTab === 'models' && (
        <>
          {pagedModels.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 py-12 px-4 text-center space-y-2">
              <FileCheck2 className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-600">Chưa có dự án đăng kiểm kiểu loại xe mới</p>
              <p className="text-xs text-slate-400">
                Bấm nút "Thêm dự án đăng kiểm" để theo dõi tiến độ GCN toàn xe, thời gian thử nghiệm (DK05) và 70 mẫu lưu (DK04).
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-2.5">
                {pagedModels.map((m) => {
                  const testDays = m.testDurationDays ?? calcDaysDiff(m.sampleSentDate, m.certReceivedDate);
                  return (
                    <div key={m.id} className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 shadow-2xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-extrabold text-indigo-700">{m.code}</span>
                          <p className="text-sm font-extrabold text-slate-900">{m.modelName}</p>
                          <p className="text-xs text-slate-500">{m.projectType}</p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                            m.status === 'Đã cấp GCN'
                              ? 'bg-emerald-100 text-emerald-800'
                              : m.status === 'Quá hạn'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        <div>
                          <span className="text-slate-500 block text-[11px]">TG thử nghiệm (DK05)</span>
                          <strong className={`font-mono ${typeof testDays === 'number' && testDays > 25 ? 'text-rose-700' : 'text-slate-900'}`}>
                            {testDays !== undefined ? `${testDays} ngày` : '--'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[11px]">Mẫu lưu niêm phong</span>
                          <strong className="font-mono text-slate-900">
                            {m.sealedSamplesStored} / {m.sealedSamplesRequired} mẫu
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[11px]">KH hoàn thành</span>
                          <strong className="font-mono text-slate-800">{formatDateStrVi(m.plannedCompleteDate) || '--'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[11px]">Số GCN</span>
                          <strong className="font-mono text-slate-800">{m.certNo || '--'}</strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-xs">
                        <span className="text-slate-600 font-semibold">Phụ trách: <strong className="text-slate-900">{shortName(m.owner)}</strong></span>
                        {canEdit && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModel(m)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!window.confirm(`Xóa dự án đăng kiểm ${m.modelName} (${m.code})?`)) return;
                                onDeleteModelProject?.(m.id);
                                onSaveModelProjects(modelsProjects.filter((x) => x.id !== m.id));
                                showQmsToast('Đã xóa dự án đăng kiểm.', 'info');
                              }}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                              aria-label="Xóa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-2xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr className="text-slate-600">
                      <th className="px-3 py-2.5">Mã hồ sơ</th>
                      <th className="px-3 py-2.5">Model / Loại</th>
                      <th className="px-3 py-2.5">Gửi mẫu &rarr; KH &rarr; GCN</th>
                      <th className="px-3 py-2.5 text-center">TG thử (DK05)</th>
                      <th className="px-3 py-2.5 text-center">Mẫu lưu (DK04)</th>
                      <th className="px-3 py-2.5">Số GCN</th>
                      <th className="px-3 py-2.5">Phụ trách</th>
                      <th className="px-3 py-2.5 text-center">Trạng thái</th>
                      <th className="px-3 py-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedModels.map((m) => {
                      const testDays = m.testDurationDays ?? calcDaysDiff(m.sampleSentDate, m.certReceivedDate);
                      return (
                        <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-3 py-2.5 font-mono font-bold text-indigo-700 whitespace-nowrap">{m.code}</td>
                          <td className="px-3 py-2.5">
                            <div className="font-bold text-slate-900">{m.modelName}</div>
                            <div className="text-xs text-slate-500">{m.projectType}</div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-slate-700 whitespace-nowrap">
                            {formatDateStrVi(m.sampleSentDate) || '--'} &rarr; {formatDateStrVi(m.plannedCompleteDate) || '--'} &rarr;{' '}
                            <strong className="text-slate-900">{formatDateStrVi(m.certReceivedDate) || 'Chờ GCN'}</strong>
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono font-bold whitespace-nowrap">
                            <span className={typeof testDays === 'number' && testDays > 25 ? 'text-rose-700' : 'text-emerald-700'}>
                              {testDays !== undefined ? `${testDays} ngày` : '--'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono font-bold whitespace-nowrap">
                            <span className={m.sealedSamplesStored >= m.sealedSamplesRequired ? 'text-emerald-700' : 'text-amber-700'}>
                              {m.sealedSamplesStored}/{m.sealedSamplesRequired}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-700">{m.certNo || '--'}</td>
                          <td className="px-3 py-2.5 font-semibold text-slate-700 whitespace-nowrap">{shortName(m.owner)}</td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${
                                m.status === 'Đã cấp GCN'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : m.status === 'Quá hạn'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {m.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {canEdit ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditModel(m)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                                  title="Chỉnh sửa"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!window.confirm(`Xóa dự án đăng kiểm ${m.modelName} (${m.code})?`)) return;
                                    onDeleteModelProject?.(m.id);
                                    onSaveModelProjects(modelsProjects.filter((x) => x.id !== m.id));
                                    showQmsToast('Đã xóa dự án đăng kiểm.', 'info');
                                  }}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                                  title="Xóa"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">Chỉ xem</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">
          <span>Trang {safePage} / {totalPages} ({activeListLength} bản ghi)</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 disabled:opacity-40 cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Trước
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 disabled:opacity-40 cursor-pointer flex items-center gap-1"
            >
              Sau <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* UNIFIED CREATE / EDIT BATCH MODAL (DK01 - DK03) */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl max-h-[92dvh] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {editingBatchId ? 'Cập nhật phiếu / xin phôi đăng kiểm' : 'Thêm mới phiếu / xin phôi đăng kiểm'}
              </h3>
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitBatch} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {/* 1-tap recordType selector */}
                <div className="grid grid-cols-2 gap-2">
                  {(['Cấp/Trả phiếu đơn hàng', 'Xin phôi phiếu Cục ĐK'] as const).map((rt) => (
                    <button
                      key={rt}
                      type="button"
                      onClick={() => setBatchForm((prev) => ({ ...prev, recordType: rt }))}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer ${
                        batchForm.recordType === rt
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {rt}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Ngày ghi nhận *</label>
                    <input
                      type="date"
                      value={batchForm.date}
                      onChange={(e) => setBatchForm((p) => ({ ...p, date: e.target.value }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-semibold focus:bg-white focus:border-indigo-600 focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Dòng xe / Model *</label>
                    <input
                      type="text"
                      list="homologation-model-options"
                      value={batchForm.model}
                      onChange={(e) => setBatchForm((p) => ({ ...p, model: e.target.value }))}
                      placeholder="Chọn hoặc nhập tên Model..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                      required
                    />
                    <datalist id="homologation-model-options">
                      {modelNames.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Lệnh sản xuất (LSX)</label>
                    <input
                      type="text"
                      value={batchForm.lsx || ''}
                      onChange={(e) => setBatchForm((p) => ({ ...p, lsx: e.target.value }))}
                      placeholder="VD: 27-01"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-semibold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Mã đơn hàng / Mã hồ sơ Cục ĐK</label>
                    <input
                      type="text"
                      value={batchForm.orderCode || ''}
                      onChange={(e) => setBatchForm((p) => ({ ...p, orderCode: e.target.value }))}
                      placeholder="VD: DH-26X-001"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-semibold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">SL phiếu cần cấp / xin (DK01) *</label>
                    <input
                      type="number"
                      min={0}
                      value={batchForm.requestedQty}
                      onChange={(e) => setBatchForm((p) => ({ ...p, requestedQty: Number(e.target.value) }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">SL đã cấp / nhận đủ (DK01) *</label>
                    <input
                      type="number"
                      min={0}
                      value={batchForm.issuedQty}
                      onChange={(e) => setBatchForm((p) => ({ ...p, issuedQty: Number(e.target.value) }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                      required
                    />
                  </div>
                </div>

                {batchForm.recordType === 'Cấp/Trả phiếu đơn hàng' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Thời gian trả phiếu đơn 26 xe — Phút (DK02, mục tiêu &le; 30 phút)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={batchForm.processingMinutes ?? ''}
                      onChange={(e) =>
                        setBatchForm((p) => ({
                          ...p,
                          processingMinutes: e.target.value === '' ? undefined : Number(e.target.value)
                        }))
                      }
                      placeholder="VD: 20"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-indigo-50/40 p-3 rounded-xl border border-indigo-100">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Ngày gửi xin phôi</label>
                      <input
                        type="date"
                        value={batchForm.requestDate || ''}
                        onChange={(e) => {
                          const req = e.target.value;
                          const autoDays = calcDaysDiff(req, batchForm.receivedDate);
                          setBatchForm((p) => ({ ...p, requestDate: req, leadTimeDays: autoDays ?? p.leadTimeDays }));
                        }}
                        className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-base sm:text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Ngày nhận phôi</label>
                      <input
                        type="date"
                        value={batchForm.receivedDate || ''}
                        onChange={(e) => {
                          const rec = e.target.value;
                          const autoDays = calcDaysDiff(batchForm.requestDate || batchForm.date, rec);
                          setBatchForm((p) => ({ ...p, receivedDate: rec, leadTimeDays: autoDays ?? p.leadTimeDays }));
                        }}
                        className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-base sm:text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Số ngày (DK03 &le; 3)</label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={batchForm.leadTimeDays ?? ''}
                        onChange={(e) =>
                          setBatchForm((p) => ({
                            ...p,
                            leadTimeDays: e.target.value === '' ? undefined : Number(e.target.value)
                          }))
                        }
                        placeholder="Tự tính"
                        className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-base sm:text-xs font-mono font-bold"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Nhân sự phụ trách</label>
                    <select
                      value={batchForm.owner}
                      onChange={(e) => setBatchForm((p) => ({ ...p, owner: e.target.value }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-semibold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    >
                      {ownerOptions.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Trạng thái</label>
                    <select
                      value={batchForm.status}
                      onChange={(e) => setBatchForm((p) => ({ ...p, status: e.target.value as any }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    >
                      <option value="Hoàn thành">Hoàn thành</option>
                      <option value="Đang xử lý">Đang xử lý</option>
                      <option value="Chậm tiến độ">Chậm tiến độ</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Ghi chú đối soát</label>
                  <textarea
                    rows={2}
                    value={batchForm.notes || ''}
                    onChange={(e) => setBatchForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Ghi chú đối chiếu số khung/số máy hoặc vướng mắc..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm focus:bg-white focus:border-indigo-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 px-4 sm:px-6 py-3 bg-white border-t border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-xs cursor-pointer"
                >
                  {editingBatchId ? 'Lưu cập nhật' : 'Lưu hồ sơ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UNIFIED CREATE / EDIT MODEL PROJECT MODAL (DK04 - DK05) */}
      {showModelModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl max-h-[92dvh] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {editingModelId ? 'Cập nhật dự án đăng kiểm kiểu loại' : 'Thêm mới dự án đăng kiểm kiểu loại'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModelModal(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitModel} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Mã hồ sơ *</label>
                    <input
                      type="text"
                      value={modelForm.code}
                      onChange={(e) => setModelForm((p) => ({ ...p, code: e.target.value }))}
                      placeholder="VD: DKM-2027-01"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Dòng xe / Model *</label>
                    <input
                      type="text"
                      list="homologation-model-options"
                      value={modelForm.modelName}
                      onChange={(e) => setModelForm((p) => ({ ...p, modelName: e.target.value }))}
                      placeholder="VD: DK Roma SX 2027"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Loại đăng kiểm</label>
                    <select
                      value={modelForm.projectType}
                      onChange={(e) => setModelForm((p) => ({ ...p, projectType: e.target.value as any }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-semibold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    >
                      <option value="Đăng kiểm mới toàn xe">Đăng kiểm mới toàn xe</option>
                      <option value="Mở rộng / Sửa đổi kiểu loại">Mở rộng / Sửa đổi kiểu loại</option>
                      <option value="Hậu kiểm định kỳ">Hậu kiểm định kỳ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Số GCN chất lượng kiểu loại</label>
                    <input
                      type="text"
                      value={modelForm.certNo || ''}
                      onChange={(e) => setModelForm((p) => ({ ...p, certNo: e.target.value }))}
                      placeholder="VD: 1234/VAQ09-01/27"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-semibold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-indigo-50/40 p-3 rounded-xl border border-indigo-100">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Ngày gửi mẫu thử</label>
                    <input
                      type="date"
                      value={modelForm.sampleSentDate || ''}
                      onChange={(e) => {
                        const sent = e.target.value;
                        const autoDays = calcDaysDiff(sent, modelForm.certReceivedDate);
                        setModelForm((p) => ({ ...p, sampleSentDate: sent, testDurationDays: autoDays ?? p.testDurationDays }));
                      }}
                      className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-base sm:text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Kế hoạch xong *</label>
                    <input
                      type="date"
                      value={modelForm.plannedCompleteDate}
                      onChange={(e) => setModelForm((p) => ({ ...p, plannedCompleteDate: e.target.value }))}
                      className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-base sm:text-xs font-semibold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Ngày nhận GCN</label>
                    <input
                      type="date"
                      value={modelForm.certReceivedDate || ''}
                      onChange={(e) => {
                        const rec = e.target.value;
                        const autoDays = calcDaysDiff(modelForm.sampleSentDate, rec);
                        setModelForm((p) => ({
                          ...p,
                          certReceivedDate: rec,
                          testDurationDays: autoDays ?? p.testDurationDays,
                          status: rec ? 'Đã cấp GCN' : p.status
                        }));
                      }}
                      className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-base sm:text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">TG thử (DK05 &le; 25)</label>
                    <input
                      type="number"
                      min={0}
                      value={modelForm.testDurationDays ?? ''}
                      onChange={(e) =>
                        setModelForm((p) => ({
                          ...p,
                          testDurationDays: e.target.value === '' ? undefined : Number(e.target.value)
                        }))
                      }
                      placeholder="Ngày"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Mẫu lưu YC</label>
                    <input
                      type="number"
                      min={0}
                      value={modelForm.sealedSamplesRequired}
                      onChange={(e) => setModelForm((p) => ({ ...p, sealedSamplesRequired: Number(e.target.value) }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Đã niêm phong</label>
                    <input
                      type="number"
                      min={0}
                      value={modelForm.sealedSamplesStored}
                      onChange={(e) => setModelForm((p) => ({ ...p, sealedSamplesStored: Number(e.target.value) }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Phụ trách</label>
                    <select
                      value={modelForm.owner}
                      onChange={(e) => setModelForm((p) => ({ ...p, owner: e.target.value }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-semibold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    >
                      {ownerOptions.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Trạng thái</label>
                    <select
                      value={modelForm.status}
                      onChange={(e) => setModelForm((p) => ({ ...p, status: e.target.value as any }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-bold focus:bg-white focus:border-indigo-600 focus:outline-none"
                    >
                      <option value="Đang chuẩn bị hồ sơ">Đang chuẩn bị hồ sơ</option>
                      <option value="Đang thử nghiệm">Đang thử nghiệm</option>
                      <option value="Đã cấp GCN">Đã cấp GCN</option>
                      <option value="Quá hạn">Quá hạn</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Ghi chú kỹ thuật / Hậu kiểm</label>
                  <textarea
                    rows={2}
                    value={modelForm.notes || ''}
                    onChange={(e) => setModelForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Ghi chú hạng mục thử phanh/đèn/tốc độ, vị trí lưu mẫu..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm focus:bg-white focus:border-indigo-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 px-4 sm:px-6 py-3 bg-white border-t border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModelModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-xs cursor-pointer"
                >
                  {editingModelId ? 'Lưu cập nhật' : 'Lưu dự án'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
