import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Eye,
  Filter,
  FlaskConical,
  Layers,
  LayoutList,
  Loader2,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X
} from 'lucide-react';
import XLSXStyle from 'xlsx-js-style';
import {
  PtspSampleConclusion,
  PtspSampleCriterion,
  PtspSampleCriterionStatus,
  PtspSamplePartEvaluation,
  PtspSampleRound
} from '../types';
import { uploadQmsImage } from '../services/qmsImageService';

interface PtspSampleEvaluationsTabProps {
  evaluations: PtspSamplePartEvaluation[];
  onSaveEvaluation: (item: PtspSamplePartEvaluation, isEdit: boolean) => boolean;
  onDeleteEvaluation: (id: string) => void;
  canEdit: boolean;
  ptspModelNames: string[];
  allModels: string[];
  suppliers: string[];
  defaultEvaluator?: string;
  triggerToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const PART_CATEGORIES = [
  'Hệ thống điện (IC / Động cơ / Sạc / Pin)',
  'Đèn / Còi / Đồng hồ / Công tắc',
  'Khung sườn / Càng / Gác chân',
  'Dàn nhựa / Tem / Yên xe',
  'Hệ thống phanh / Giảm xóc / Bánh xe',
  'Khóa / Chống trộm / Dây điện',
  'Phụ kiện / Chi tiết cơ khí khác'
];

const SAMPLE_ROUNDS: PtspSampleRound[] = [
  'Mẫu lần 1',
  'Mẫu lần 2 (Cải tiến)',
  'Mẫu lần 3+',
  'Mẫu đối chứng'
];

const CONCLUSION_OPTIONS: {
  value: PtspSampleConclusion;
  shortLabel: string;
  badgeClass: string;
  activeClass: string;
}[] = [
  {
    value: 'Đạt - Đề xuất chọn',
    shortLabel: 'Đạt - Chọn',
    badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-300',
    activeClass: 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
  },
  {
    value: 'Đạt có điều kiện / Cần cải tiến',
    shortLabel: 'Cần cải tiến',
    badgeClass: 'bg-amber-100 text-amber-800 border border-amber-300',
    activeClass: 'bg-amber-600 text-white border-amber-700 shadow-sm'
  },
  {
    value: 'Đang thử nghiệm',
    shortLabel: 'Đang thử nghiệm',
    badgeClass: 'bg-sky-100 text-sky-800 border border-sky-300',
    activeClass: 'bg-sky-600 text-white border-sky-700 shadow-sm'
  },
  {
    value: 'Không đạt - Loại',
    shortLabel: 'Không đạt - Loại',
    badgeClass: 'bg-rose-100 text-rose-800 border border-rose-300',
    activeClass: 'bg-rose-600 text-white border-rose-700 shadow-sm'
  }
];

const createDefaultCriteria = (): PtspSampleCriterion[] => [
  {
    id: `cr-${Date.now()}-1`,
    name: 'Ngoại quan & Hoàn thiện bề mặt',
    requirement: 'Màu sắc đồng đều, không xước/móp/ba via, hoàn thiện sắc nét',
    actualResult: '',
    status: 'Đạt'
  },
  {
    id: `cr-${Date.now()}-2`,
    name: 'Kích thước & Độ lắp lẫn lên xe',
    requirement: 'Đúng kích thước bản vẽ/mẫu đối chứng, lỗ bắt ốc khớp, khe hở đều',
    actualResult: '',
    status: 'Đạt'
  },
  {
    id: `cr-${Date.now()}-3`,
    name: 'Vật liệu & Kết cấu cơ khí',
    requirement: 'Độ dày, trọng lượng, độ cứng vững, mối hàn/giắc cắm chắc chắn',
    actualResult: '',
    status: 'Đạt'
  },
  {
    id: `cr-${Date.now()}-4`,
    name: 'Thông số kỹ thuật & Tính năng',
    requirement: 'Đạt thông số điện/cơ/quang học theo tiêu chuẩn thiết kế DKBike',
    actualResult: '',
    status: 'Đạt'
  },
  {
    id: `cr-${Date.now()}-5`,
    name: 'Thử nghiệm thực tế & Độ bền',
    requirement: 'Chạy thử tải ổn định, chống nước/rung lắc/nhiệt độ/độ ồn đạt yêu cầu',
    actualResult: '',
    status: 'Không áp dụng'
  },
  {
    id: `cr-${Date.now()}-6`,
    name: 'Bao gói, Tem nhãn & Hồ sơ KT',
    requirement: 'Có quy cách, mã hàng, đóng gói chống va đập khi vận chuyển',
    actualResult: '',
    status: 'Đạt'
  }
];

const getTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatDateVn = (iso: string | undefined): string => {
  if (!iso) return '—';
  const s = iso.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  return s;
};

const escapeHtml = (unsafe: string | number | undefined): string =>
  String(unsafe ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const generateNextSampleEvalId = (list: PtspSamplePartEvaluation[], dateIso: string): string => {
  const clean = (dateIso || getTodayIso()).replace(/-/g, '').slice(2, 8);
  const prefix = `DGM-${clean}-`;
  let maxSeq = 0;
  list.forEach((item) => {
    if (item.id && item.id.startsWith(prefix)) {
      const suffix = parseInt(item.id.slice(prefix.length), 10);
      if (!isNaN(suffix) && suffix > maxSeq) maxSeq = suffix;
    }
  });
  return `${prefix}${String(maxSeq + 1).padStart(2, '0')}`;
};

const isFirebaseStorageUrl = (url: string): boolean =>
  /^https?:\/\/firebasestorage\.googleapis\.com/i.test(url) || /^https?:\/\//i.test(url);

const getConclusionMeta = (conclusion: PtspSampleConclusion) =>
  CONCLUSION_OPTIONS.find((o) => o.value === conclusion) || CONCLUSION_OPTIONS[2];

const countCriteriaStats = (criteria: PtspSampleCriterion[] = []) => {
  const applicable = criteria.filter((c) => c.status !== 'Không áp dụng');
  const pass = applicable.filter((c) => c.status === 'Đạt').length;
  const fail = applicable.filter((c) => c.status === 'Không đạt').length;
  const improve = applicable.filter((c) => c.status === 'Cần cải tiến').length;
  return { total: applicable.length, pass, fail, improve };
};

export const PtspSampleEvaluationsTab: React.FC<PtspSampleEvaluationsTabProps> = ({
  evaluations,
  onSaveEvaluation,
  onDeleteEvaluation,
  canEdit,
  ptspModelNames,
  allModels,
  suppliers,
  defaultEvaluator = 'Nguyễn Xuân Thao',
  triggerToast
}) => {
  // Chế độ hiển thị & Bộ lọc
  const [viewMode, setViewMode] = useState<'list' | 'compare'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterModel, setFilterModel] = useState('All');
  const [filterSupplier, setFilterSupplier] = useState('All');
  const [filterConclusion, setFilterConclusion] = useState('All');

  // Modal Tạo mới / Chỉnh sửa (Đồng nhất 100% trường dữ liệu)
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Omit<PtspSamplePartEvaluation, 'createdAt' | 'updatedAt'>>({
    id: '',
    evaluationDate: getTodayIso(),
    partCategory: PART_CATEGORIES[0],
    partName: '',
    partCode: '',
    appliedModels: '',
    supplierName: '',
    supplierContact: '',
    sampleQty: 1,
    sampleRound: 'Mẫu lần 1',
    evaluator: defaultEvaluator,
    criteria: createDefaultCriteria(),
    pros: '',
    cons: '',
    conclusion: 'Đang thử nghiệm',
    recommendation: '',
    images: []
  });

  // Upload ảnh Firebase Storage
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal Xem chi tiết & Lightbox ảnh
  const [viewingRecord, setViewingRecord] = useState<PtspSamplePartEvaluation | null>(null);
  const [lightboxState, setLightboxState] = useState<{ images: string[]; index: number } | null>(null);

  // Danh sách gợi ý đồng bộ từ hệ thống + lịch sử đã nhập
  const suggestedModels = useMemo(() => {
    const set = new Set<string>();
    ptspModelNames.forEach((m) => m.trim() && set.add(m.trim()));
    allModels.forEach((m) => m.trim() && set.add(m.trim()));
    evaluations.forEach((ev) => ev.appliedModels?.trim() && set.add(ev.appliedModels.trim()));
    set.add('Dùng chung nhiều dòng xe');
    return Array.from(set);
  }, [ptspModelNames, allModels, evaluations]);

  const suggestedSuppliers = useMemo(() => {
    const set = new Set<string>();
    suppliers.forEach((s) => s.trim() && set.add(s.trim()));
    evaluations.forEach((ev) => ev.supplierName?.trim() && set.add(ev.supplierName.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [suppliers, evaluations]);

  const suggestedPartNames = useMemo(() => {
    const set = new Set<string>();
    evaluations.forEach((ev) => ev.partName?.trim() && set.add(ev.partName.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [evaluations]);

  const usedModelsForFilter = useMemo(() => {
    const set = new Set<string>();
    evaluations.forEach((ev) => ev.appliedModels?.trim() && set.add(ev.appliedModels.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [evaluations]);

  const usedSuppliersForFilter = useMemo(() => {
    const set = new Set<string>();
    evaluations.forEach((ev) => ev.supplierName?.trim() && set.add(ev.supplierName.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [evaluations]);

  // Lọc danh sách
  const filteredEvaluations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...evaluations]
      .filter((ev) => {
        if (filterCategory !== 'All' && ev.partCategory !== filterCategory) return false;
        if (filterModel !== 'All' && (ev.appliedModels || '') !== filterModel) return false;
        if (filterSupplier !== 'All' && (ev.supplierName || '') !== filterSupplier) return false;
        if (filterConclusion !== 'All' && ev.conclusion !== filterConclusion) return false;
        if (q) {
          const hay = [
            ev.id,
            ev.partName,
            ev.partCode,
            ev.partCategory,
            ev.supplierName,
            ev.supplierContact,
            ev.appliedModels,
            ev.evaluator,
            ev.pros,
            ev.cons,
            ev.recommendation
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const d = (b.evaluationDate || '').localeCompare(a.evaluationDate || '');
        if (d !== 0) return d;
        return (b.updatedAt || b.createdAt || b.id).localeCompare(a.updatedAt || a.createdAt || a.id);
      });
  }, [evaluations, searchTerm, filterCategory, filterModel, filterSupplier, filterConclusion]);

  // Gom nhóm theo tên linh kiện để so sánh nhiều NCC chào hàng
  const groupedByPart = useMemo(() => {
    const map = new Map<string, { partName: string; partCategory: string; items: PtspSamplePartEvaluation[] }>();
    filteredEvaluations.forEach((ev) => {
      const key = (ev.partName || 'Chưa đặt tên').trim().toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.items.push(ev);
      } else {
        map.set(key, {
          partName: ev.partName.trim() || 'Chưa đặt tên',
          partCategory: ev.partCategory || '',
          items: [ev]
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.items.length - a.items.length || a.partName.localeCompare(b.partName, 'vi'));
  }, [filteredEvaluations]);

  // Thống kê KPI
  const kpiStats = useMemo(() => {
    let selected = 0;
    let needImprove = 0;
    let testing = 0;
    let rejected = 0;
    const distinctParts = new Set<string>();
    const distinctSuppliers = new Set<string>();

    filteredEvaluations.forEach((ev) => {
      if (ev.partName?.trim()) distinctParts.add(ev.partName.trim().toLowerCase());
      if (ev.supplierName?.trim()) distinctSuppliers.add(ev.supplierName.trim().toLowerCase());
      if (ev.conclusion === 'Đạt - Đề xuất chọn') selected++;
      else if (ev.conclusion === 'Đạt có điều kiện / Cần cải tiến') needImprove++;
      else if (ev.conclusion === 'Đang thử nghiệm') testing++;
      else if (ev.conclusion === 'Không đạt - Loại') rejected++;
    });

    return {
      total: filteredEvaluations.length,
      selected,
      needImprove,
      testing,
      rejected,
      distinctParts: distinctParts.size,
      distinctSuppliers: distinctSuppliers.size
    };
  }, [filteredEvaluations]);

  // Mở modal Tạo mới
  const openCreateModal = () => {
    if (!canEdit) {
      alert('Tài khoản của bạn ở chế độ Chỉ xem.');
      return;
    }
    const today = getTodayIso();
    setEditingId(null);
    setFormState({
      id: generateNextSampleEvalId(evaluations, today),
      evaluationDate: today,
      partCategory: PART_CATEGORIES[0],
      partName: '',
      partCode: '',
      appliedModels: ptspModelNames[0] || '',
      supplierName: '',
      supplierContact: '',
      sampleQty: 1,
      sampleRound: 'Mẫu lần 1',
      evaluator: defaultEvaluator,
      criteria: createDefaultCriteria(),
      pros: '',
      cons: '',
      conclusion: 'Đang thử nghiệm',
      recommendation: '',
      images: []
    });
    setShowFormModal(true);
  };

  // Mở modal Sửa (Đồng nhất 100% trường)
  const openEditModal = (rec: PtspSamplePartEvaluation) => {
    if (!canEdit) {
      alert('Tài khoản của bạn ở chế độ Chỉ xem.');
      return;
    }
    setEditingId(rec.id);
    setFormState({
      id: rec.id,
      evaluationDate: rec.evaluationDate || getTodayIso(),
      partCategory: rec.partCategory || PART_CATEGORIES[0],
      partName: rec.partName || '',
      partCode: rec.partCode || '',
      appliedModels: rec.appliedModels || '',
      supplierName: rec.supplierName || '',
      supplierContact: rec.supplierContact || '',
      sampleQty: Math.max(1, Number(rec.sampleQty) || 1),
      sampleRound: rec.sampleRound || 'Mẫu lần 1',
      evaluator: rec.evaluator || defaultEvaluator,
      criteria:
        Array.isArray(rec.criteria) && rec.criteria.length > 0
          ? rec.criteria.map((c) => ({ ...c }))
          : createDefaultCriteria(),
      pros: rec.pros || '',
      cons: rec.cons || '',
      conclusion: rec.conclusion || 'Đang thử nghiệm',
      recommendation: rec.recommendation || '',
      images: Array.isArray(rec.images) ? [...rec.images] : []
    });
    setShowFormModal(true);
  };

  // Nhân bản nhanh để đánh giá NCC khác chào cùng 1 loại linh kiện
  const openCloneForAnotherSupplier = (rec: PtspSamplePartEvaluation) => {
    if (!canEdit) {
      alert('Tài khoản của bạn ở chế độ Chỉ xem.');
      return;
    }
    const today = getTodayIso();
    setEditingId(null);
    setFormState({
      id: generateNextSampleEvalId(evaluations, today),
      evaluationDate: today,
      partCategory: rec.partCategory || PART_CATEGORIES[0],
      partName: rec.partName || '',
      partCode: '',
      appliedModels: rec.appliedModels || '',
      supplierName: '',
      supplierContact: '',
      sampleQty: 1,
      sampleRound: 'Mẫu lần 1',
      evaluator: defaultEvaluator,
      criteria: (rec.criteria || createDefaultCriteria()).map((c, idx) => ({
        id: `cr-${Date.now()}-${idx}`,
        name: c.name,
        requirement: c.requirement,
        actualResult: '',
        status: 'Đạt'
      })),
      pros: '',
      cons: '',
      conclusion: 'Đang thử nghiệm',
      recommendation: '',
      images: []
    });
    setShowFormModal(true);
    triggerToast?.(`Đã tạo mẫu đánh giá NCC mới cho linh kiện "${rec.partName}"`, 'info');
  };

  // Tải nhiều ảnh lên Firebase Storage
  const handlePickImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    setUploadingImages(true);
    const uploadedUrls: string[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setUploadProgressText(`Đang tải ảnh ${i + 1}/${files.length} lên Firebase Storage...`);
        const prefix = (formState.partName || formState.id || 'sample').slice(0, 24);
        const url = await uploadQmsImage(files[i], 'ptsp_sample_parts', prefix);
        if (url) uploadedUrls.push(url);
      }
      if (uploadedUrls.length > 0) {
        setFormState((prev) => ({
          ...prev,
          images: [...prev.images, ...uploadedUrls]
        }));
        const cloudCount = uploadedUrls.filter(isFirebaseStorageUrl).length;
        triggerToast?.(
          cloudCount === uploadedUrls.length
            ? `Đã tải ${cloudCount} ảnh lên Firebase Storage thành công`
            : `Đã đính kèm ${uploadedUrls.length} ảnh (${cloudCount} ảnh lên Firebase Storage)`,
          'success'
        );
      }
    } catch (err) {
      console.error('[PTSP Sample Image Upload Error]:', err);
      triggerToast?.('Có lỗi khi tải ảnh. Vui lòng thử lại.', 'error');
    } finally {
      setUploadingImages(false);
      setUploadProgressText('');
      e.target.value = '';
    }
  };

  const handleRemoveImage = (index: number) => {
    setFormState((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index)
    }));
  };

  // Thao tác tiêu chí đánh giá trong Form
  const handleAddCriterion = () => {
    setFormState((prev) => ({
      ...prev,
      criteria: [
        ...prev.criteria,
        {
          id: `cr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: '',
          requirement: '',
          actualResult: '',
          status: 'Đạt'
        }
      ]
    }));
  };

  const handleUpdateCriterion = (
    id: string,
    field: keyof PtspSampleCriterion,
    value: string
  ) => {
    setFormState((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    }));
  };

  const handleDeleteCriterion = (id: string) => {
    setFormState((prev) => ({
      ...prev,
      criteria: prev.criteria.filter((c) => c.id !== id)
    }));
  };

  // Lưu phiếu đánh giá
  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!formState.partName.trim()) {
      alert('Vui lòng nhập Tên linh kiện mẫu.');
      return;
    }
    if (!formState.supplierName.trim()) {
      alert('Vui lòng nhập Nhà cung cấp chào hàng.');
      return;
    }

    const nowIso = new Date().toISOString();
    const existing = editingId ? evaluations.find((x) => x.id === editingId) : null;
    const finalId = editingId || formState.id.trim() || generateNextSampleEvalId(evaluations, formState.evaluationDate);

    const cleanedCriteria = formState.criteria
      .filter((c) => c.name.trim() || c.requirement.trim() || c.actualResult.trim())
      .map((c, idx) => ({
        ...c,
        id: c.id || `cr-${Date.now()}-${idx}`,
        name: c.name.trim() || `Tiêu chí ${idx + 1}`,
        requirement: c.requirement.trim(),
        actualResult: c.actualResult.trim()
      }));

    const payload: PtspSamplePartEvaluation = {
      id: finalId,
      evaluationDate: formState.evaluationDate || getTodayIso(),
      partCategory: formState.partCategory,
      partName: formState.partName.trim(),
      partCode: formState.partCode?.trim() || '',
      appliedModels: formState.appliedModels.trim() || 'Chưa chỉ định',
      supplierName: formState.supplierName.trim(),
      supplierContact: formState.supplierContact?.trim() || '',
      sampleQty: Math.max(1, Number(formState.sampleQty) || 1),
      sampleRound: formState.sampleRound,
      evaluator: formState.evaluator.trim() || defaultEvaluator,
      criteria: cleanedCriteria,
      pros: formState.pros?.trim() || '',
      cons: formState.cons?.trim() || '',
      conclusion: formState.conclusion,
      recommendation: formState.recommendation?.trim() || '',
      images: formState.images,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso
    };

    const ok = onSaveEvaluation(payload, Boolean(editingId));
    if (ok) {
      setShowFormModal(false);
      if (viewingRecord && viewingRecord.id === payload.id) {
        setViewingRecord(payload);
      }
    }
  };

  // In Phiếu Đánh Giá Linh Kiện Mẫu A4 chuẩn thương hiệu DKBike
  const handlePrintEvaluation = (rec: PtspSamplePartEvaluation) => {
    const win = window.open('', '_blank', 'width=1050,height=820');
    if (!win) return;
    const stats = countCriteriaStats(rec.criteria);
    win.document.open();
    win.document.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Phiếu đánh giá linh kiện mẫu - ${escapeHtml(rec.id)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: "Times New Roman", Arial, sans-serif; color: #0f172a; font-size: 12px; margin: 0; line-height: 1.4; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0213b0; padding-bottom: 6px; margin-bottom: 10px; }
    .brand { font-size: 13px; font-weight: bold; color: #0213b0; }
    .sub { font-size: 11px; color: #334155; }
    h1 { text-align: center; font-size: 16px; text-transform: uppercase; margin: 8px 0 4px; letter-spacing: 0.3px; }
    .doc-sub { text-align: center; font-size: 11px; color: #475569; margin-bottom: 10px; }
    .info-grid { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    .info-grid td { border: 1px solid #94a3b8; padding: 5px 8px; vertical-align: top; }
    .info-label { background: #f1f5f9; font-weight: bold; width: 17%; color: #1e293b; }
    table.crit { width: 100%; border-collapse: collapse; margin-top: 6px; margin-bottom: 10px; }
    table.crit th, table.crit td { border: 1px solid #334155; padding: 5px 6px; vertical-align: top; }
    table.crit th { background: #e2e8f0; text-align: left; }
    .center { text-align: center; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-weight: bold; border: 1px solid #334155; }
    .box { border: 1px solid #94a3b8; padding: 7px 9px; margin-bottom: 8px; border-radius: 4px; }
    .box-title { font-weight: bold; margin-bottom: 3px; text-transform: uppercase; font-size: 11px; color: #0f172a; }
    .img-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 6px; }
    .img-grid img { width: 100%; height: 150px; object-fit: contain; border: 1px solid #cbd5e1; background: #f8fafc; }
    .sign { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 22px; text-align: center; }
    .sign-space { height: 55px; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <div class="brand">CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike</div>
      <div class="sub">Phòng Quản lý chất lượng (QLCL / DK QMS) • Slogan: Xe cho cả gia đình</div>
    </div>
    <div style="text-align:right;" class="sub">
      <div><strong>Mã phiếu:</strong> ${escapeHtml(rec.id)}</div>
      <div><strong>Ngày đánh giá:</strong> ${escapeHtml(formatDateVn(rec.evaluationDate))}</div>
    </div>
  </div>

  <h1>PHIẾU ĐÁNH GIÁ LINH KIỆN MẪU CHÀO HÀNG (PTSP)</h1>
  <div class="doc-sub">Phục vụ nghiên cứu phát triển sản phẩm &amp; phê duyệt nhà cung cấp linh kiện</div>

  <table class="info-grid">
    <tr>
      <td class="info-label">Tên linh kiện mẫu</td>
      <td style="width:33%;"><strong>${escapeHtml(rec.partName)}</strong></td>
      <td class="info-label">Mã / Quy cách NCC</td>
      <td>${escapeHtml(rec.partCode || '—')}</td>
    </tr>
    <tr>
      <td class="info-label">Nhóm linh kiện</td>
      <td>${escapeHtml(rec.partCategory)}</td>
      <td class="info-label">Model dự kiến áp dụng</td>
      <td><strong>${escapeHtml(rec.appliedModels || '—')}</strong></td>
    </tr>
    <tr>
      <td class="info-label">Nhà cung cấp chào hàng</td>
      <td><strong>${escapeHtml(rec.supplierName)}</strong></td>
      <td class="info-label">Liên hệ / Báo giá</td>
      <td>${escapeHtml(rec.supplierContact || '—')}</td>
    </tr>
    <tr>
      <td class="info-label">Số lượng &amp; Lần gửi mẫu</td>
      <td>${escapeHtml(rec.sampleQty)} mẫu • ${escapeHtml(rec.sampleRound)}</td>
      <td class="info-label">Người đánh giá</td>
      <td>${escapeHtml(rec.evaluator)}</td>
    </tr>
  </table>

  <div class="box-title">I. Kết quả kiểm tra chi tiết theo tiêu chí kỹ thuật (${stats.pass}/${stats.total} tiêu chí Đạt)</div>
  <table class="crit">
    <thead>
      <tr>
        <th style="width:34px;" class="center">STT</th>
        <th style="width:22%;">Hạng mục kiểm tra</th>
        <th style="width:30%;">Yêu cầu / Tiêu chuẩn</th>
        <th>Ghi nhận / Giá trị đo thực tế</th>
        <th style="width:92px;" class="center">Đánh giá</th>
      </tr>
    </thead>
    <tbody>
      ${(rec.criteria || [])
        .map(
          (c, i) => `<tr>
          <td class="center">${i + 1}</td>
          <td><strong>${escapeHtml(c.name)}</strong></td>
          <td>${escapeHtml(c.requirement)}</td>
          <td>${escapeHtml(c.actualResult || '—')}</td>
          <td class="center"><strong>${escapeHtml(c.status)}</strong></td>
        </tr>`
        )
        .join('')}
    </tbody>
  </table>

  <div class="box">
    <div class="box-title">II. Tổng hợp nhận xét &amp; Kết luận đánh giá</div>
    <p style="margin:3px 0;"><strong>• Ưu điểm:</strong> ${escapeHtml(rec.pros || '—')}</p>
    <p style="margin:3px 0;"><strong>• Nhược điểm / Lỗi phát hiện:</strong> ${escapeHtml(rec.cons || '—')}</p>
    <p style="margin:5px 0;"><strong>• Kết luận:</strong> <span class="badge">${escapeHtml(rec.conclusion)}</span></p>
    <p style="margin:3px 0;"><strong>• Đề xuất / Bước tiếp theo:</strong> ${escapeHtml(rec.recommendation || '—')}</p>
  </div>

  ${
    rec.images && rec.images.length > 0
      ? `<div class="box">
          <div class="box-title">III. Hình ảnh thực tế mẫu linh kiện (${rec.images.length} ảnh)</div>
          <div class="img-grid">
            ${rec.images.map((img) => `<img src="${escapeHtml(img)}" alt="Ảnh linh kiện mẫu" />`).join('')}
          </div>
        </div>`
      : ''
  }

  <div class="sign">
    <div>
      <strong>NGƯỜI ĐÁNH GIÁ</strong>
      <div class="sign-space"></div>
      <div>${escapeHtml(rec.evaluator)}</div>
    </div>
    <div>
      <strong>TRƯỞNG PHÒNG QLCL</strong>
      <div class="sign-space"></div>
      <div>Nguyễn Xuân Thao</div>
    </div>
    <div>
      <strong>BAN GIÁM ĐỐC / PHÊ DUYỆT</strong>
      <div class="sign-space"></div>
      <div>(Ký, ghi rõ họ tên)</div>
    </div>
  </div>

  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 450); };</script>
</body>
</html>`);
    win.document.close();
  };

  // Xuất Excel bảng tổng hợp đánh giá linh kiện mẫu
  const handleExportExcel = () => {
    if (filteredEvaluations.length === 0) {
      triggerToast?.('Không có dữ liệu để xuất Excel', 'info');
      return;
    }
    const headers = [
      'STT',
      'Mã phiếu',
      'Ngày đánh giá',
      'Nhóm linh kiện',
      'Tên linh kiện mẫu',
      'Mã / Quy cách NCC',
      'Model áp dụng',
      'Nhà cung cấp chào hàng',
      'Liên hệ / Báo giá',
      'SL mẫu',
      'Lần gửi mẫu',
      'Tiêu chí đạt',
      'Kết luận',
      'Ưu điểm',
      'Nhược điểm / Lỗi',
      'Đề xuất tiếp theo',
      'Người đánh giá',
      'Số ảnh'
    ];
    const rows = filteredEvaluations.map((ev, idx) => {
      const st = countCriteriaStats(ev.criteria);
      return [
        idx + 1,
        ev.id,
        formatDateVn(ev.evaluationDate),
        ev.partCategory,
        ev.partName,
        ev.partCode || '',
        ev.appliedModels || '',
        ev.supplierName,
        ev.supplierContact || '',
        ev.sampleQty,
        ev.sampleRound,
        `${st.pass}/${st.total}`,
        ev.conclusion,
        ev.pros || '',
        ev.cons || '',
        ev.recommendation || '',
        ev.evaluator,
        ev.images?.length || 0
      ];
    });

    const aoa = [
      ['CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike — PHÒNG QUẢN LÝ CHẤT LƯỢNG (QLCL / DK QMS)'],
      ['TỔNG HỢP ĐÁNH GIÁ LINH KIỆN MẪU CHÀO HÀNG (NGHIÊN CỨU & PHÁT TRIỂN SẢN PHẨM)'],
      [`Ngày xuất: ${formatDateVn(getTodayIso())} | Tổng số phiếu: ${filteredEvaluations.length}`],
      [],
      headers,
      ...rows
    ];

    const ws = XLSXStyle.utils.aoa_to_sheet(aoa);
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: headers.length - 1 } }
    ];
    ws['!cols'] = [
      { wch: 5 },
      { wch: 16 },
      { wch: 13 },
      { wch: 26 },
      { wch: 26 },
      { wch: 18 },
      { wch: 20 },
      { wch: 24 },
      { wch: 22 },
      { wch: 8 },
      { wch: 16 },
      { wch: 12 },
      { wch: 26 },
      { wch: 28 },
      { wch: 28 },
      { wch: 28 },
      { wch: 18 },
      { wch: 8 }
    ];

    const wb = XLSXStyle.utils.book_new();
    XLSXStyle.utils.book_append_sheet(wb, ws, 'Danh_Gia_Linh_Kien_Mau');
    XLSXStyle.writeFile(wb, `DKBike_PTSP_DanhGiaLinhKienMau_${getTodayIso()}.xlsx`);
    triggerToast?.('Đã xuất file Excel tổng hợp đánh giá linh kiện mẫu', 'success');
  };

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    filterCategory !== 'All' ||
    filterModel !== 'All' ||
    filterSupplier !== 'All' ||
    filterConclusion !== 'All';

  const resetFilters = () => {
    setSearchTerm('');
    setFilterCategory('All');
    setFilterModel('All');
    setFilterSupplier('All');
    setFilterConclusion('All');
  };

  return (
    <div className="space-y-4">
      {/* KPI tổng quan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500">Tổng phiếu đánh giá mẫu</div>
          <div className="text-2xl font-black text-slate-900 mt-0.5 font-mono">{kpiStats.total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {kpiStats.distinctParts} loại linh kiện • {kpiStats.distinctSuppliers} NCC
          </div>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 shadow-2xs">
          <div className="text-[11px] font-bold text-emerald-700">Đạt — Đề xuất chọn</div>
          <div className="text-2xl font-black text-emerald-700 mt-0.5 font-mono">{kpiStats.selected}</div>
          <div className="text-[11px] text-emerald-600 mt-0.5">Sẵn sàng chốt mẫu chuẩn IQC</div>
        </div>
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 shadow-2xs">
          <div className="text-[11px] font-bold text-amber-800">Cần cải tiến / Đang thử</div>
          <div className="text-2xl font-black text-amber-700 mt-0.5 font-mono">
            {kpiStats.needImprove + kpiStats.testing}
          </div>
          <div className="text-[11px] text-amber-700 mt-0.5">
            {kpiStats.needImprove} cần cải tiến • {kpiStats.testing} đang thử nghiệm
          </div>
        </div>
        <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-3.5 shadow-2xs">
          <div className="text-[11px] font-bold text-rose-700">Không đạt — Loại</div>
          <div className="text-2xl font-black text-rose-700 mt-0.5 font-mono">{kpiStats.rejected}</div>
          <div className="text-[11px] text-rose-600 mt-0.5">Lưu lịch sử đối chiếu NCC</div>
        </div>
      </div>

      {/* Thanh công cụ: Tìm kiếm, Lọc, Chuyển chế độ xem, Xuất Excel, Tạo mới */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-black text-slate-900 uppercase flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4 text-indigo-600" />
              <span>Hồ Sơ Đánh Giá Linh Kiện Mẫu Chào Hàng Từ Nhà Cung Cấp</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Lưu đánh giá kỹ thuật, so sánh nhiều NCC chào cùng 1 loại linh kiện • Ảnh thực tế lưu trực tiếp trên Firebase Storage &amp; đồng bộ Cloud realtime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Chuyển chế độ Danh sách / So sánh theo Linh kiện */}
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1 transition cursor-pointer ${
                  viewMode === 'list' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Danh sách</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compare')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1 transition cursor-pointer ${
                  viewMode === 'compare' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>So sánh NCC</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất Excel</span>
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={openCreateModal}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo phiếu đánh giá mẫu</span>
              </button>
            )}
          </div>
        </div>

        {/* Bộ lọc chi tiết */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-2 border-t border-slate-100">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm tên linh kiện, NCC, mã phiếu..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
          >
            <option value="All">Tất cả nhóm linh kiện</option>
            {PART_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={filterModel}
            onChange={(e) => setFilterModel(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
          >
            <option value="All">Tất cả Model áp dụng</option>
            {usedModelsForFilter.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={filterSupplier}
            onChange={(e) => setFilterSupplier(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
          >
            <option value="All">Tất cả Nhà cung cấp</option>
            {usedSuppliersForFilter.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <select
              value={filterConclusion}
              onChange={(e) => setFilterConclusion(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
            >
              <option value="All">Tất cả kết luận</option>
              {CONCLUSION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value}
                </option>
              ))}
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Xóa bộ lọc"
                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer shrink-0 flex items-center gap-1"
              >
                <Filter className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Nội dung chính: Rỗng / Danh sách / So sánh NCC */}
      {filteredEvaluations.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <PackageCheck className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-slate-700">
            {evaluations.length === 0
              ? 'Chưa có phiếu đánh giá linh kiện mẫu nào'
              : 'Không tìm thấy phiếu đánh giá phù hợp với bộ lọc'}
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Khi nhà cung cấp gửi mẫu linh kiện chào hàng trong quá trình nghiên cứu phát triển sản phẩm, bấm{' '}
            <strong>Tạo phiếu đánh giá mẫu</strong> để ghi nhận tiêu chí kiểm tra, hình ảnh và kết luận.
          </p>
          {canEdit && evaluations.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo phiếu đầu tiên</span>
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        /* ==================== CHẾ ĐỘ 1: DANH SÁCH PHIẾU ==================== */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-900 text-white text-[11px]">
                <tr>
                  <th className="p-2.5 w-10 text-center">STT</th>
                  <th className="p-2.5 w-28">Mã / Ngày</th>
                  <th className="p-2.5 min-w-[190px]">Linh kiện mẫu &amp; Model</th>
                  <th className="p-2.5 min-w-[160px]">Nhà cung cấp chào hàng</th>
                  <th className="p-2.5 w-24 text-center">Tiêu chí</th>
                  <th className="p-2.5 min-w-[200px]">Nhận xét / Đề xuất</th>
                  <th className="p-2.5 w-24 text-center">Ảnh mẫu</th>
                  <th className="p-2.5 w-36 text-center">Kết luận</th>
                  <th className="p-2.5 w-32 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvaluations.map((ev, idx) => {
                  const st = countCriteriaStats(ev.criteria);
                  const meta = getConclusionMeta(ev.conclusion);
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50/80 transition">
                      <td className="p-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                      <td className="p-2.5">
                        <div className="font-mono font-extrabold text-indigo-700 text-[11px]">{ev.id}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{formatDateVn(ev.evaluationDate)}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{ev.sampleRound}</div>
                      </td>
                      <td className="p-2.5">
                        <div className="font-extrabold text-slate-900">{ev.partName}</div>
                        {ev.partCode && (
                          <div className="text-[11px] font-mono text-slate-500">Mã NCC: {ev.partCode}</div>
                        )}
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                            {ev.appliedModels || 'Chưa gắn model'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                            SL: {ev.sampleQty}
                          </span>
                        </div>
                      </td>
                      <td className="p-2.5">
                        <div className="font-bold text-slate-800">{ev.supplierName}</div>
                        {ev.supplierContact && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{ev.supplierContact}</div>
                        )}
                        <div className="text-[10px] text-slate-400 mt-0.5">Đánh giá: {ev.evaluator}</div>
                      </td>
                      <td className="p-2.5 text-center">
                        <div className="inline-flex flex-col items-center px-2 py-1 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="font-mono font-black text-slate-900">
                            {st.pass}/{st.total}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {st.fail > 0 ? `${st.fail} K.đạt` : st.improve > 0 ? `${st.improve} Cải tiến` : 'Đạt'}
                          </span>
                        </div>
                      </td>
                      <td className="p-2.5 text-[11px] text-slate-700 space-y-1 max-w-xs">
                        {ev.pros && (
                          <div className="line-clamp-2">
                            <span className="font-bold text-emerald-700">+ Ưu: </span>
                            {ev.pros}
                          </div>
                        )}
                        {ev.cons && (
                          <div className="line-clamp-2">
                            <span className="font-bold text-rose-700">- Nhược: </span>
                            {ev.cons}
                          </div>
                        )}
                        {ev.recommendation && (
                          <div className="line-clamp-1 text-indigo-700 font-medium">→ {ev.recommendation}</div>
                        )}
                        {!ev.pros && !ev.cons && !ev.recommendation && <span className="text-slate-400 italic">—</span>}
                      </td>
                      <td className="p-2.5 text-center">
                        {ev.images && ev.images.length > 0 ? (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setLightboxState({ images: ev.images, index: 0 })}
                              className="relative group cursor-pointer"
                              title={`Xem ${ev.images.length} ảnh thực tế`}
                            >
                              <img
                                src={ev.images[0]}
                                alt={ev.partName}
                                className="w-12 h-12 object-cover rounded-lg border border-slate-200 group-hover:ring-2 group-hover:ring-indigo-400"
                              />
                              {ev.images.length > 1 && (
                                <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-slate-900 text-white text-[9px] font-black">
                                  +{ev.images.length - 1}
                                </span>
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="p-2.5 text-center">
                        <span className={`inline-block px-2 py-1 rounded-lg text-[10px] font-extrabold ${meta.badgeClass}`}>
                          {ev.conclusion}
                        </span>
                      </td>
                      <td className="p-2.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingRecord(ev)}
                            title="Xem chi tiết phiếu"
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintEvaluation(ev)}
                            title="In phiếu đánh giá A4"
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => openCloneForAnotherSupplier(ev)}
                                title="Đánh giá NCC khác cho cùng linh kiện này"
                                className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-700 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(ev)}
                                title="Chỉnh sửa phiếu"
                                className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteEvaluation(ev.id)}
                                title="Xóa phiếu"
                                className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ==================== CHẾ ĐỘ 2: SO SÁNH CÁC NCC THEO TỪNG LINH KIỆN ==================== */
        <div className="space-y-4">
          {groupedByPart.map((group) => (
            <div key={group.partName} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-black text-slate-900">{group.partName}</h4>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-extrabold">
                      {group.items.length} mẫu / NCC
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">{group.partCategory}</div>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => openCloneForAnotherSupplier(group.items[0])}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm NCC đánh giá linh kiện này</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {group.items.map((ev) => {
                  const st = countCriteriaStats(ev.criteria);
                  const meta = getConclusionMeta(ev.conclusion);
                  return (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex flex-col justify-between gap-2.5 hover:border-indigo-300 transition"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-black text-slate-900">{ev.supplierName}</div>
                            <div className="text-[10px] font-mono text-slate-500">
                              {ev.id} • {formatDateVn(ev.evaluationDate)} • {ev.sampleRound}
                            </div>
                          </div>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${meta.badgeClass}`}>
                            {meta.shortLabel}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-bold text-indigo-700">
                            Model: {ev.appliedModels}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono font-bold text-slate-700">
                            Đạt {st.pass}/{st.total} tiêu chí
                          </span>
                          {ev.supplierContact && (
                            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                              {ev.supplierContact}
                            </span>
                          )}
                        </div>

                        {ev.images && ev.images.length > 0 && (
                          <div className="flex gap-1.5 overflow-x-auto pb-1">
                            {ev.images.slice(0, 4).map((img, i) => (
                              <img
                                key={i}
                                src={img}
                                alt=""
                                onClick={() => setLightboxState({ images: ev.images, index: i })}
                                className="w-16 h-16 object-cover rounded-lg border border-slate-200 shrink-0 cursor-pointer hover:ring-2 hover:ring-indigo-400"
                              />
                            ))}
                          </div>
                        )}

                        <div className="text-[11px] space-y-1 text-slate-700">
                          {ev.pros && (
                            <div>
                              <strong className="text-emerald-700">Ưu:</strong> {ev.pros}
                            </div>
                          )}
                          {ev.cons && (
                            <div>
                              <strong className="text-rose-700">Nhược:</strong> {ev.cons}
                            </div>
                          )}
                          {ev.recommendation && (
                            <div className="text-indigo-700 font-semibold">→ {ev.recommendation}</div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-200/80">
                        <button
                          type="button"
                          onClick={() => setViewingRecord(ev)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                        >
                          Chi tiết
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintEvaluation(ev)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                        >
                          In A4
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Sửa
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== MODAL TẠO MỚI / CHỈNH SỬA ĐỒNG NHẤT 100% ==================== */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleSubmitForm}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            {/* Header Modal */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50 shrink-0">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-indigo-600" />
                  <span>
                    {editingId
                      ? `Chỉnh sửa Phiếu Đánh Giá Linh Kiện Mẫu (${editingId})`
                      : 'Tạo Phiếu Đánh Giá Linh Kiện Mẫu (NCC Chào Hàng)'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Công ty TNHH Xe điện DK Việt Nhật (DKBike) • Ảnh đính kèm được tự động lưu lên Firebase Storage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body Modal */}
            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              {/* PHẦN 1: Thông tin chung linh kiện mẫu & NCC */}
              <div className="space-y-3">
                <div className="text-xs font-black text-indigo-800 uppercase tracking-wide border-b border-indigo-100 pb-1">
                  1. Thông tin linh kiện mẫu &amp; Nhà cung cấp chào hàng
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Mã phiếu đánh giá</label>
                    <input
                      type="text"
                      value={formState.id}
                      disabled={Boolean(editingId)}
                      onChange={(e) => setFormState((p) => ({ ...p, id: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ngày đánh giá *</label>
                    <input
                      type="date"
                      required
                      value={formState.evaluationDate}
                      onChange={(e) => setFormState((p) => ({ ...p, evaluationDate: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nhóm linh kiện *</label>
                    <select
                      value={formState.partCategory}
                      onChange={(e) => setFormState((p) => ({ ...p, partCategory: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      {PART_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tên linh kiện mẫu *</label>
                    <input
                      type="text"
                      required
                      list="ptsp_sample_part_names_list"
                      value={formState.partName}
                      onChange={(e) => setFormState((p) => ({ ...p, partName: e.target.value }))}
                      placeholder="VD: Đèn pha 4 bi cầu, Giảm xóc sau..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <datalist id="ptsp_sample_part_names_list">
                      {suggestedPartNames.map((n) => (
                        <option key={n} value={n} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Mã hàng / Quy cách NCC</label>
                    <input
                      type="text"
                      value={formState.partCode || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, partCode: e.target.value }))}
                      placeholder="VD: LED-4BI-48V, L=320mm..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Model xe dự kiến áp dụng</label>
                    <input
                      type="text"
                      list="ptsp_sample_models_list"
                      value={formState.appliedModels}
                      onChange={(e) => setFormState((p) => ({ ...p, appliedModels: e.target.value }))}
                      placeholder="Chọn hoặc nhập tên model..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <datalist id="ptsp_sample_models_list">
                      {suggestedModels.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nhà cung cấp chào hàng *</label>
                    <input
                      type="text"
                      required
                      list="ptsp_sample_suppliers_list"
                      value={formState.supplierName}
                      onChange={(e) => setFormState((p) => ({ ...p, supplierName: e.target.value }))}
                      placeholder="Nhập hoặc chọn NCC..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <datalist id="ptsp_sample_suppliers_list">
                      {suggestedSuppliers.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Liên hệ NCC / Báo giá tham khảo</label>
                    <input
                      type="text"
                      value={formState.supplierContact || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, supplierContact: e.target.value }))}
                      placeholder="VD: Mr. Minh - 185.000đ/bộ (MOQ 500)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">SL mẫu</label>
                      <input
                        type="number"
                        min={1}
                        value={formState.sampleQty}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, sampleQty: Math.max(1, Number(e.target.value) || 1) }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Lần gửi mẫu</label>
                      <select
                        value={formState.sampleRound}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, sampleRound: e.target.value as PtspSampleRound }))
                        }
                        className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        {SAMPLE_ROUNDS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Người đánh giá</label>
                    <input
                      type="text"
                      value={formState.evaluator}
                      onChange={(e) => setFormState((p) => ({ ...p, evaluator: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>
              </div>

              {/* PHẦN 2: Bảng tiêu chí đánh giá kỹ thuật */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-indigo-100 pb-1">
                  <span className="text-xs font-black text-indigo-800 uppercase tracking-wide">
                    2. Đánh giá chi tiết theo tiêu chí kỹ thuật ({formState.criteria.length} hạng mục)
                  </span>
                  <button
                    type="button"
                    onClick={handleAddCriterion}
                    className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm tiêu chí</span>
                  </button>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-700 text-[11px]">
                      <tr>
                        <th className="p-2 w-8 text-center">#</th>
                        <th className="p-2 w-44">Hạng mục kiểm tra</th>
                        <th className="p-2 w-56">Yêu cầu / Tiêu chuẩn</th>
                        <th className="p-2">Ghi nhận / Giá trị đo thực tế</th>
                        <th className="p-2 w-32 text-center">Kết quả</th>
                        <th className="p-2 w-9 text-center">Xóa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {formState.criteria.map((c, idx) => (
                        <tr key={c.id} className="bg-white">
                          <td className="p-1.5 text-center font-mono text-slate-400">{idx + 1}</td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={c.name}
                              onChange={(e) => handleUpdateCriterion(c.id, 'name', e.target.value)}
                              placeholder="Tên hạng mục..."
                              className="w-full px-2 py-1.5 rounded border border-slate-200 font-semibold"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={c.requirement}
                              onChange={(e) => handleUpdateCriterion(c.id, 'requirement', e.target.value)}
                              placeholder="Tiêu chuẩn chấp nhận..."
                              className="w-full px-2 py-1.5 rounded border border-slate-200 text-slate-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={c.actualResult}
                              onChange={(e) => handleUpdateCriterion(c.id, 'actualResult', e.target.value)}
                              placeholder="VD: Độ dày 3.2mm, lắp khít, sáng đều..."
                              className="w-full px-2 py-1.5 rounded border border-slate-200"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <select
                              value={c.status}
                              onChange={(e) =>
                                handleUpdateCriterion(c.id, 'status', e.target.value as PtspSampleCriterionStatus)
                              }
                              className={`w-full px-2 py-1.5 rounded border font-bold text-[11px] ${
                                c.status === 'Đạt'
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                  : c.status === 'Không đạt'
                                  ? 'bg-rose-50 border-rose-300 text-rose-800'
                                  : c.status === 'Cần cải tiến'
                                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                                  : 'bg-slate-50 border-slate-300 text-slate-500'
                              }`}
                            >
                              <option value="Đạt">Đạt</option>
                              <option value="Cần cải tiến">Cần cải tiến</option>
                              <option value="Không đạt">Không đạt</option>
                              <option value="Không áp dụng">Không áp dụng</option>
                            </select>
                          </td>
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteCriterion(c.id)}
                              className="p-1 rounded hover:bg-rose-50 text-rose-500 cursor-pointer"
                              title="Xóa dòng"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* PHẦN 3: Nhận xét tổng hợp & Kết luận */}
              <div className="space-y-3">
                <div className="text-xs font-black text-indigo-800 uppercase tracking-wide border-b border-indigo-100 pb-1">
                  3. Nhận xét tổng hợp &amp; Kết luận đánh giá
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-emerald-700 mb-1">Ưu điểm nổi bật</label>
                    <textarea
                      rows={2}
                      value={formState.pros || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, pros: e.target.value }))}
                      placeholder="VD: Hoàn thiện tốt, giắc chống nước chắc, giá cạnh tranh..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-rose-700 mb-1">Nhược điểm / Lỗi phát hiện</label>
                    <textarea
                      rows={2}
                      value={formState.cons || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, cons: e.target.value }))}
                      placeholder="VD: Lỗ bắt ốc lệch 1.5mm, dây nguồn hơi ngắn..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Kết luận đánh giá *</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {CONCLUSION_OPTIONS.map((opt) => {
                      const active = formState.conclusion === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setFormState((p) => ({ ...p, conclusion: opt.value }))}
                          className={`px-3 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer ${
                            active ? opt.activeClass : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {opt.value}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Đề xuất / Bước tiếp theo</label>
                  <input
                    type="text"
                    value={formState.recommendation || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, recommendation: e.target.value }))}
                    placeholder="VD: Yêu cầu NCC sửa khuôn pát bắt gửi lại mẫu lần 2 trước ngày 20/12; hoặc Chốt ký mẫu chuẩn IQC..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              {/* PHẦN 4: Hình ảnh thực tế mẫu linh kiện (Firebase Storage) */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-1">
                  <span className="text-xs font-black text-indigo-800 uppercase tracking-wide flex items-center gap-1.5">
                    <Cloud className="w-4 h-4 text-sky-600" />
                    <span>4. Hình ảnh thực tế linh kiện mẫu (Lưu Firebase Storage)</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePickImages}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingImages}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      {uploadingImages ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      <span>{uploadingImages ? uploadProgressText || 'Đang tải...' : 'Thêm ảnh mẫu (chọn nhiều ảnh)'}</span>
                    </button>
                  </div>
                </div>

                {formState.images.length === 0 ? (
                  <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-slate-500">
                    Chưa có ảnh nào. Bấm <strong>Thêm ảnh mẫu</strong> để tải ảnh sắc nét trực tiếp lên Firebase Storage.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                    {formState.images.map((url, idx) => (
                      <div
                        key={idx}
                        className="relative group rounded-xl border border-slate-200 overflow-hidden bg-slate-50 aspect-square"
                      >
                        <img
                          src={url}
                          alt={`Mẫu ${idx + 1}`}
                          onClick={() => setLightboxState({ images: formState.images, index: idx })}
                          className="w-full h-full object-cover cursor-pointer"
                        />
                        <span
                          className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                            isFirebaseStorageUrl(url)
                              ? 'bg-sky-600/90 text-white'
                              : 'bg-slate-800/85 text-slate-100'
                          }`}
                        >
                          {isFirebaseStorageUrl(url) ? 'Storage' : 'Offline'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          title="Xóa ảnh này"
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white shadow hover:bg-rose-700 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Modal */}
            <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
              <div className="text-[11px] text-slate-500">
                Dữ liệu tự động lưu cục bộ an toàn (<code>safeStorage</code>) và đồng bộ Cloud Realtime.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-xs cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={uploadingImages}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{editingId ? 'Lưu cập nhật' : 'Lưu phiếu đánh giá'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL XEM CHI TIẾT PHIẾU ==================== */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-black text-indigo-700">{viewingRecord.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                      getConclusionMeta(viewingRecord.conclusion).badgeClass
                    }`}
                  >
                    {viewingRecord.conclusion}
                  </span>
                </div>
                <h3 className="text-base font-black text-slate-900 mt-0.5">{viewingRecord.partName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div>
                  <div className="text-[10px] text-slate-500 font-bold">Nhà cung cấp</div>
                  <div className="font-extrabold text-slate-900">{viewingRecord.supplierName}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 font-bold">Model áp dụng</div>
                  <div className="font-bold text-indigo-700">{viewingRecord.appliedModels || '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 font-bold">Ngày đánh giá</div>
                  <div className="font-mono font-bold text-slate-800">{formatDateVn(viewingRecord.evaluationDate)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 font-bold">Nhóm linh kiện</div>
                  <div className="font-medium text-slate-800">{viewingRecord.partCategory}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 font-bold">Mã / Quy cách NCC</div>
                  <div className="font-mono text-slate-800">{viewingRecord.partCode || '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 font-bold">SL &amp; Lần mẫu / Người ĐG</div>
                  <div className="text-slate-800">
                    {viewingRecord.sampleQty} mẫu ({viewingRecord.sampleRound}) • {viewingRecord.evaluator}
                  </div>
                </div>
                {viewingRecord.supplierContact && (
                  <div className="col-span-2 sm:col-span-3">
                    <div className="text-[10px] text-slate-500 font-bold">Liên hệ NCC / Báo giá tham khảo</div>
                    <div className="font-medium text-slate-800">{viewingRecord.supplierContact}</div>
                  </div>
                )}
              </div>

              <div>
                <div className="font-black text-slate-800 uppercase text-[11px] mb-1.5">
                  Kết quả kiểm tra tiêu chí kỹ thuật
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-700 text-[11px]">
                      <tr>
                        <th className="p-2 w-8 text-center">#</th>
                        <th className="p-2">Hạng mục</th>
                        <th className="p-2">Yêu cầu</th>
                        <th className="p-2">Thực tế</th>
                        <th className="p-2 w-24 text-center">Kết quả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(viewingRecord.criteria || []).map((c, i) => (
                        <tr key={c.id}>
                          <td className="p-2 text-center font-mono text-slate-400">{i + 1}</td>
                          <td className="p-2 font-bold text-slate-800">{c.name}</td>
                          <td className="p-2 text-slate-600">{c.requirement}</td>
                          <td className="p-2 text-slate-800">{c.actualResult || '—'}</td>
                          <td className="p-2 text-center">
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                c.status === 'Đạt'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : c.status === 'Không đạt'
                                  ? 'bg-rose-100 text-rose-800'
                                  : c.status === 'Cần cải tiến'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
                  <div className="font-bold text-emerald-800 mb-1">Ưu điểm</div>
                  <div className="text-slate-700 whitespace-pre-line">{viewingRecord.pros || '—'}</div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200">
                  <div className="font-bold text-rose-800 mb-1">Nhược điểm / Lỗi phát hiện</div>
                  <div className="text-slate-700 whitespace-pre-line">{viewingRecord.cons || '—'}</div>
                </div>
              </div>

              {viewingRecord.recommendation && (
                <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200">
                  <div className="font-bold text-indigo-800 mb-0.5">Đề xuất / Bước tiếp theo</div>
                  <div className="text-slate-800">{viewingRecord.recommendation}</div>
                </div>
              )}

              {viewingRecord.images && viewingRecord.images.length > 0 && (
                <div>
                  <div className="font-black text-slate-800 uppercase text-[11px] mb-1.5">
                    Hình ảnh thực tế ({viewingRecord.images.length} ảnh)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {viewingRecord.images.map((img, i) => (
                      <img
                        key={i}
                        src={img}
                        alt=""
                        onClick={() => setLightboxState({ images: viewingRecord.images, index: i })}
                        className="w-full h-28 object-cover rounded-xl border border-slate-200 cursor-pointer hover:ring-2 hover:ring-indigo-400"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => handlePrintEvaluation(viewingRecord)}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In phiếu A4</span>
              </button>
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const rec = viewingRecord;
                      setViewingRecord(null);
                      openCloneForAnotherSupplier(rec);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Đánh giá NCC khác</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const rec = viewingRecord;
                      setViewingRecord(null);
                      openEditModal(rec);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Chỉnh sửa</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== LIGHTBOX XEM ẢNH LỚN ==================== */}
      {lightboxState && (
        <div
          onClick={() => setLightboxState(null)}
          className="fixed inset-0 z-[60] bg-slate-950/85 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxState(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {lightboxState.images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxState((prev) =>
                    prev
                      ? {
                          ...prev,
                          index: (prev.index - 1 + prev.images.length) % prev.images.length
                        }
                      : null
                  );
                }}
                className="absolute left-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxState((prev) =>
                    prev
                      ? {
                          ...prev,
                          index: (prev.index + 1) % prev.images.length
                        }
                      : null
                  );
                }}
                className="absolute right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-2 max-w-[92vw] max-h-[90vh]"
          >
            <img
              src={lightboxState.images[lightboxState.index]}
              alt=""
              className="max-w-full max-h-[82vh] rounded-xl shadow-2xl object-contain"
            />
            <div className="text-xs font-mono text-white/80">
              Ảnh {lightboxState.index + 1} / {lightboxState.images.length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PtspSampleEvaluationsTab;
