import { showQmsToast } from '../utils/qmsToast';
import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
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
  Upload,
  X
} from 'lucide-react';
import {
  PtspSampleConclusion,
  PtspSampleItemDeliveryStatus,
  PtspSampleItemResult,
  PtspSamplePartEvaluation,
  PtspSamplePartLineItem
} from '../types';
import { uploadQmsImage } from '../services/qmsImageService';
import {
  exportPtspSampleSheetToExcel,
  formatDateVn,
  formatDayMonthVn,
  getActionableConfirmItems,
  importPtspSampleItemsFromExcel,
  normalizePtspSampleEvaluation,
  UNIT_CN_MAP
} from '../utils/ptspSampleExcel';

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

const UNIT_OPTIONS = Object.keys(UNIT_CN_MAP);

type BbxnPrintLang = 'vi_zh' | 'vi' | 'zh' | 'en';

const BBXN_PRINT_LANG_OPTIONS: {
  value: BbxnPrintLang;
  label: string;
  sub: string;
}[] = [
  { value: 'vi_zh', label: 'Tiếng Việt + Trung', sub: 'Song ngữ Việt – 中文' },
  { value: 'vi', label: 'Tiếng Việt', sub: 'Bản thuần Việt' },
  { value: 'zh', label: 'Tiếng Trung', sub: '中文版本 (Gửi NCC TQ)' },
  { value: 'en', label: 'Tiếng Anh', sub: 'English Version' }
];

const getTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const escapeHtml = (unsafe: string | number | undefined): string =>
  String(unsafe ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const isCloudUrl = (url: string): boolean => /^https?:\/\//i.test(url);

const createEmptyLineItem = (
  deliveryStatus: PtspSampleItemDeliveryStatus = 'Đã nhận mẫu'
): PtspSamplePartLineItem => ({
  id: `lk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  partNameCn: '',
  partName: '',
  unit: 'Cái',
  unitCn: '个',
  plannedQty: deliveryStatus === 'Đã nhận mẫu' ? 1 : '',
  receivedQty: deliveryStatus === 'Đã nhận mẫu' ? 1 : '',
  deliveryStatus,
  commonModelNote: deliveryStatus === 'Chưa phát / Chưa có mẫu' ? 'Chưa có mẫu' : '',
  result: deliveryStatus === 'Đã nhận mẫu' ? 'Đạt' : 'Chưa đánh giá',
  evaluationContent: '',
  qualityRequirement: '',
  note: '',
  imagesOld: [],
  imagesNew: []
});

const generateNextSheetId = (list: PtspSamplePartEvaluation[], modelName: string, dateIso: string): string => {
  const year = (dateIso || getTodayIso()).slice(0, 4);
  const modelSlug = (modelName || 'PTSP')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 8) || 'PTSP';
  const prefix = `BBXN-${year}-${modelSlug}-`;
  let maxSeq = 0;
  list.forEach((item) => {
    if (item.id && item.id.startsWith(prefix)) {
      const suffix = parseInt(item.id.slice(prefix.length), 10);
      if (!isNaN(suffix) && suffix > maxSeq) maxSeq = suffix;
    }
  });
  return `${prefix}${String(maxSeq + 1).padStart(2, '0')}`;
};

const getConclusionMeta = (conclusion: PtspSampleConclusion) =>
  CONCLUSION_OPTIONS.find((o) => o.value === conclusion) || CONCLUSION_OPTIONS[2];

const computeSheetStats = (items: PtspSamplePartLineItem[]) => {
  const received = items.filter((i) => i.deliveryStatus === 'Đã nhận mẫu');
  const pending = items.filter((i) => i.deliveryStatus !== 'Đã nhận mẫu');
  const pass = received.filter((i) => i.result === 'Đạt').length;
  const needFix = received.filter((i) => i.result === 'Cần chỉnh sửa').length;
  const fail = received.filter((i) => i.result === 'Không đạt').length;
  const totalImages = items.reduce(
    (sum, i) => sum + (i.imagesOld?.length || 0) + (i.imagesNew?.length || 0),
    0
  );
  const confirmCount = getActionableConfirmItems(items).length;
  return {
    total: items.length,
    receivedCount: received.length,
    pendingCount: pending.length,
    pass,
    needFix,
    fail,
    totalImages,
    confirmCount
  };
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
  // Chuẩn hóa toàn bộ danh sách để tương thích 100% cả dữ liệu cũ và mới
  const normalizedList = useMemo(
    () => evaluations.map(normalizePtspSampleEvaluation),
    [evaluations]
  );

  // Chế độ hiển thị & Bộ lọc
  const [viewMode, setViewMode] = useState<'sheets' | 'compare_parts'>('sheets');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterModel, setFilterModel] = useState('All');
  const [filterSupplier, setFilterSupplier] = useState('All');
  const [filterConclusion, setFilterConclusion] = useState('All');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Modal Tạo mới / Chỉnh sửa Phiếu (Đồng nhất 100% trường dữ liệu)
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Omit<PtspSamplePartEvaluation, 'createdAt' | 'updatedAt'>>({
    id: '',
    title: '',
    modelName: '',
    evaluationDate: getTodayIso(),
    receivedDate: getTodayIso(),
    orderCode: '',
    supplierName: '',
    supplierRep: '',
    supplierContact: '',
    evaluator: defaultEvaluator,
    overallConclusion: 'Đang thử nghiệm',
    generalNotes: '',
    items: [createEmptyLineItem('Đã nhận mẫu')]
  });

  // Upload ảnh Firebase Storage cho từng dòng linh kiện
  const [uploadingTarget, setUploadingTarget] = useState<{ itemId: string; kind: 'old' | 'new' } | null>(null);
  const itemImgInputRef = useRef<HTMLInputElement | null>(null);
  const activeUploadTargetRef = useRef<{ itemId: string; kind: 'old' | 'new' } | null>(null);
  const importExcelInputRef = useRef<HTMLInputElement | null>(null);

  // Modal Xem chi tiết Phiếu (2 tab: Danh sách LK | Biên bản xác nhận Việt-Trung)
  const [viewingRecord, setViewingRecord] = useState<PtspSamplePartEvaluation | null>(null);
  const [viewDetailTab, setViewDetailTab] = useState<'list' | 'bbxn'>('list');

  // Lightbox phóng to ảnh
  const [lightboxState, setLightboxState] = useState<{ images: string[]; index: number; caption?: string } | null>(null);
  // Dropdown chọn phiên bản ngôn ngữ in Biên bản Xác nhận (4 phiên bản: Việt+Trung, Việt, Trung, Anh)
  const [openPrintMenuKey, setOpenPrintMenuKey] = useState<string | null>(null);

  // Gợi ý Model, NCC, Tên linh kiện
  const suggestedModels = useMemo(() => {
    const set = new Set<string>();
    ptspModelNames.forEach((m) => m.trim() && set.add(m.trim()));
    allModels.forEach((m) => m.trim() && set.add(m.trim()));
    normalizedList.forEach((ev) => ev.modelName?.trim() && set.add(ev.modelName.trim()));
    return Array.from(set);
  }, [ptspModelNames, allModels, normalizedList]);

  const suggestedSuppliers = useMemo(() => {
    const set = new Set<string>();
    suppliers.forEach((s) => s.trim() && set.add(s.trim()));
    normalizedList.forEach((ev) => ev.supplierName?.trim() && set.add(ev.supplierName.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [suppliers, normalizedList]);

  const usedModelsForFilter = useMemo(() => {
    const set = new Set<string>();
    normalizedList.forEach((ev) => ev.modelName?.trim() && set.add(ev.modelName.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [normalizedList]);

  const usedSuppliersForFilter = useMemo(() => {
    const set = new Set<string>();
    normalizedList.forEach((ev) => ev.supplierName?.trim() && set.add(ev.supplierName.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [normalizedList]);

  // Lọc danh sách phiếu (tìm được cả tên linh kiện nằm bên trong phiếu!)
  const filteredSheets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...normalizedList]
      .filter((sheet) => {
        if (filterModel !== 'All' && (sheet.modelName || '') !== filterModel) return false;
        if (filterSupplier !== 'All' && (sheet.supplierName || '') !== filterSupplier) return false;
        if (filterConclusion !== 'All' && sheet.overallConclusion !== filterConclusion) return false;
        if (q) {
          const itemHay = sheet.items
            .map((it) => `${it.partName} ${it.partNameCn || ''} ${it.evaluationContent} ${it.qualityRequirement || ''} ${it.note || ''}`)
            .join(' ');
          const hay = [
            sheet.id,
            sheet.title,
            sheet.modelName,
            sheet.supplierName,
            sheet.orderCode,
            sheet.evaluator,
            sheet.generalNotes,
            itemHay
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
  }, [normalizedList, searchTerm, filterModel, filterSupplier, filterConclusion]);

  // Phẳng hóa linh kiện theo từng loại linh kiện để so sánh nhiều NCC
  const groupedPartsAcrossSheets = useMemo(() => {
    const map = new Map<
      string,
      {
        partName: string;
        entries: Array<{ sheet: PtspSamplePartEvaluation; item: PtspSamplePartLineItem }>;
      }
    >();
    const q = searchTerm.trim().toLowerCase();

    filteredSheets.forEach((sheet) => {
      sheet.items.forEach((item) => {
        if (q) {
          const lineHay = `${item.partName} ${item.partNameCn || ''} ${item.evaluationContent} ${item.qualityRequirement || ''} ${sheet.supplierName} ${sheet.modelName} ${sheet.id}`.toLowerCase();
          if (!lineHay.includes(q)) return;
        }
        const key = (item.partName || 'Chưa đặt tên').trim().toLowerCase();
        const cur = map.get(key);
        if (cur) {
          cur.entries.push({ sheet, item });
        } else {
          map.set(key, { partName: item.partName.trim() || 'Chưa đặt tên', entries: [{ sheet, item }] });
        }
      });
    });

    return Array.from(map.values()).sort(
      (a, b) => b.entries.length - a.entries.length || a.partName.localeCompare(b.partName, 'vi')
    );
  }, [filteredSheets, searchTerm]);

  // --- Mở Modal Tạo mới ---
  const openCreateModal = () => {
    if (!canEdit) {
      showQmsToast('Tài khoản của bạn ở chế độ Chỉ xem.');
      return;
    }
    const today = getTodayIso();
    const defaultModel = ptspModelNames[0] || '';
    setEditingId(null);
    setFormState({
      id: generateNextSheetId(normalizedList, defaultModel, today),
      title: defaultModel ? `DK - Danh sách LK mẫu ${defaultModel}` : 'DK - Danh sách đánh giá linh kiện mẫu',
      modelName: defaultModel,
      evaluationDate: today,
      receivedDate: today,
      orderCode: '',
      supplierName: '',
      supplierRep: '',
      supplierContact: '',
      evaluator: defaultEvaluator,
      overallConclusion: 'Đang thử nghiệm',
      generalNotes: '',
      items: [createEmptyLineItem('Đã nhận mẫu')]
    });
    setShowFormModal(true);
  };

  // --- Mở Modal Chỉnh sửa (Đồng nhất 100%) ---
  const openEditModal = (rawRec: PtspSamplePartEvaluation) => {
    if (!canEdit) {
      showQmsToast('Tài khoản của bạn ở chế độ Chỉ xem.');
      return;
    }
    const rec = normalizePtspSampleEvaluation(rawRec);
    setEditingId(rec.id);
    setFormState({
      id: rec.id,
      title: rec.title || '',
      modelName: rec.modelName || '',
      evaluationDate: rec.evaluationDate || getTodayIso(),
      receivedDate: rec.receivedDate || '',
      orderCode: rec.orderCode || '',
      supplierName: rec.supplierName || '',
      supplierRep: rec.supplierRep || '',
      supplierContact: rec.supplierContact || '',
      evaluator: rec.evaluator || defaultEvaluator,
      overallConclusion: rec.overallConclusion || 'Đang thử nghiệm',
      generalNotes: rec.generalNotes || '',
      items:
        rec.items.length > 0
          ? rec.items.map((it) => ({
              ...it,
              imagesOld: [...(it.imagesOld || [])],
              imagesNew: [...(it.imagesNew || [])]
            }))
          : [createEmptyLineItem('Đã nhận mẫu')]
    });
    setShowFormModal(true);
  };

  // --- Nhân bản phiếu để đánh giá NCC khác cho cùng danh sách linh kiện ---
  const openCloneSheetForAnotherSupplier = (rawRec: PtspSamplePartEvaluation) => {
    if (!canEdit) {
      showQmsToast('Tài khoản của bạn ở chế độ Chỉ xem.');
      return;
    }
    const rec = normalizePtspSampleEvaluation(rawRec);
    const today = getTodayIso();
    setEditingId(null);
    setFormState({
      id: generateNextSheetId(normalizedList, rec.modelName, today),
      title: `DK - Danh sách LK mẫu ${rec.modelName || ''}`.trim(),
      modelName: rec.modelName || '',
      evaluationDate: today,
      receivedDate: today,
      orderCode: '',
      supplierName: '',
      supplierRep: '',
      supplierContact: '',
      evaluator: defaultEvaluator,
      overallConclusion: 'Đang thử nghiệm',
      generalNotes: '',
      items: rec.items.map((it, idx) => ({
        ...it,
        id: `lk-${Date.now()}-${idx}`,
        result: it.deliveryStatus === 'Đã nhận mẫu' ? 'Chưa đánh giá' : 'Chưa đánh giá',
        evaluationContent: '',
        qualityRequirement: '',
        imagesOld: [],
        imagesNew: []
      }))
    });
    setShowFormModal(true);
    triggerToast?.(`Đã tạo phiếu mới sao chép ${rec.items.length} linh kiện để đánh giá NCC khác`, 'info');
  };

  // --- Nhập nhanh danh sách linh kiện từ file Excel mẫu (.xlsx) ---
  const handleImportExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importPtspSampleItemsFromExcel(file);
      if (imported.items.length === 0) {
        triggerToast?.('Không tìm thấy dòng linh kiện hợp lệ trong file Excel.', 'error');
        return;
      }
      setFormState((prev) => {
        const hasOnlyBlankRow =
          prev.items.length === 1 && !prev.items[0].partName.trim() && !prev.items[0].partNameCn?.trim();
        const nextModel = prev.modelName.trim() || imported.modelName || '';
        const nextSupplier = prev.supplierName.trim() || imported.supplierName || '';
        const nextTitle =
          prev.title && !prev.title.startsWith('DK - Danh sách đánh giá linh kiện mẫu')
            ? prev.title
            : imported.title || `DK - Danh sách LK mẫu ${nextModel}`.trim();
        return {
          ...prev,
          title: nextTitle,
          modelName: nextModel,
          supplierName: nextSupplier,
          items: hasOnlyBlankRow ? imported.items : [...prev.items, ...imported.items]
        };
      });
      triggerToast?.(`Đã nhập ${imported.items.length} linh kiện từ file "${file.name}"`, 'success');
    } catch (err) {
      console.error('[Import PTSP Excel Error]:', err);
      triggerToast?.('Không đọc được file Excel. Vui lòng kiểm tra lại định dạng .xlsx', 'error');
    } finally {
      e.target.value = '';
    }
  };

  // --- Thao tác dòng linh kiện trong Form ---
  const handleAddLineItem = (deliveryStatus: PtspSampleItemDeliveryStatus = 'Đã nhận mẫu') => {
    setFormState((prev) => ({
      ...prev,
      items: [...prev.items, createEmptyLineItem(deliveryStatus)]
    }));
  };

  const handleUpdateLineItem = <K extends keyof PtspSamplePartLineItem>(
    itemId: string,
    field: K,
    value: PtspSamplePartLineItem[K]
  ) => {
    setFormState((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        if (it.id !== itemId) return it;
        const next = { ...it, [field]: value };
        if (field === 'unit' && typeof value === 'string' && UNIT_CN_MAP[value]) {
          next.unitCn = UNIT_CN_MAP[value];
        }
        if (field === 'deliveryStatus' && value !== 'Đã nhận mẫu') {
          next.result = 'Chưa đánh giá';
          if (value === 'Chưa phát / Chưa có mẫu' && !next.commonModelNote) {
            next.commonModelNote = 'Chưa có mẫu';
          }
        }
        return next;
      })
    }));
  };

  const handleDuplicateLineItem = (item: PtspSamplePartLineItem) => {
    setFormState((prev) => {
      const idx = prev.items.findIndex((x) => x.id === item.id);
      const copy: PtspSamplePartLineItem = {
        ...item,
        id: `lk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        imagesOld: [...(item.imagesOld || [])],
        imagesNew: [...(item.imagesNew || [])]
      };
      const next = [...prev.items];
      next.splice(idx + 1, 0, copy);
      return { ...prev, items: next };
    });
  };

  const handleRemoveLineItem = (itemId: string) => {
    setFormState((prev) => ({
      ...prev,
      items: prev.items.filter((x) => x.id !== itemId)
    }));
  };

  // --- Tải ảnh từng linh kiện lên Firebase Storage ---
  const triggerItemImageUpload = (itemId: string, kind: 'old' | 'new') => {
    activeUploadTargetRef.current = { itemId, kind };
    itemImgInputRef.current?.click();
  };

  const handleItemImagePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    const target = activeUploadTargetRef.current;
    if (files.length === 0 || !target) return;

    setUploadingTarget(target);
    try {
      const lineItem = formState.items.find((x) => x.id === target.itemId);
      const prefix = `${(lineItem?.partName || 'lk').slice(0, 18)}_${target.kind}`;
      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const url = await uploadQmsImage(files[i], 'ptsp_sample_parts', prefix);
        if (url) urls.push(url);
      }
      if (urls.length > 0) {
        setFormState((prev) => ({
          ...prev,
          items: prev.items.map((it) => {
            if (it.id !== target.itemId) return it;
            return target.kind === 'old'
              ? { ...it, imagesOld: [...(it.imagesOld || []), ...urls] }
              : { ...it, imagesNew: [...(it.imagesNew || []), ...urls] };
          })
        }));
        const cloudCount = urls.filter(isCloudUrl).length;
        triggerToast?.(
          cloudCount === urls.length
            ? `Đã tải ${cloudCount} ảnh lên Firebase Storage`
            : `Đã đính kèm ${urls.length} ảnh (${cloudCount} ảnh lên Cloud)`,
          'success'
        );
      }
    } catch (err) {
      console.error('[PTSP Line Item Image Upload Error]:', err);
      triggerToast?.('Lỗi tải ảnh lên Firebase Storage. Vui lòng thử lại.', 'error');
    } finally {
      setUploadingTarget(null);
      e.target.value = '';
    }
  };

  const handleRemoveItemImage = (itemId: string, kind: 'old' | 'new', imgIndex: number) => {
    setFormState((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        if (it.id !== itemId) return it;
        return kind === 'old'
          ? { ...it, imagesOld: it.imagesOld.filter((_, i) => i !== imgIndex) }
          : { ...it, imagesNew: it.imagesNew.filter((_, i) => i !== imgIndex) };
      })
    }));
  };

  // --- Lưu Phiếu Đánh Giá Đa Linh Kiện ---
  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!formState.supplierName.trim()) {
      showQmsToast('Vui lòng nhập tên Nhà cung cấp chào hàng.');
      return;
    }

    const cleanedItems = formState.items
      .filter((it) => it.partName.trim() || (it.partNameCn && it.partNameCn.trim()))
      .map((it, idx) => ({
        ...it,
        id: it.id || `lk-${Date.now()}-${idx}`,
        partName: it.partName.trim() || it.partNameCn?.trim() || `Linh kiện ${idx + 1}`,
        partNameCn: it.partNameCn?.trim() || '',
        unit: it.unit.trim() || 'Cái',
        unitCn: it.unitCn?.trim() || UNIT_CN_MAP[it.unit.trim()] || '',
        commonModelNote: it.commonModelNote?.trim() || '',
        evaluationContent: it.evaluationContent.trim(),
        qualityRequirement: it.qualityRequirement?.trim() || '',
        note: it.note?.trim() || '',
        imagesOld: Array.isArray(it.imagesOld) ? it.imagesOld : [],
        imagesNew: Array.isArray(it.imagesNew) ? it.imagesNew : []
      }));

    if (cleanedItems.length === 0) {
      showQmsToast('Vui lòng nhập ít nhất 1 linh kiện mẫu trong phiếu.');
      return;
    }

    const nowIso = new Date().toISOString();
    const existing = editingId ? normalizedList.find((x) => x.id === editingId) : null;
    const finalId =
      editingId ||
      formState.id.trim() ||
      generateNextSheetId(normalizedList, formState.modelName, formState.evaluationDate);

    const finalTitle =
      formState.title.trim() ||
      `DK - Danh sách LK mẫu ${formState.modelName.trim() || ''} - ${formState.supplierName.trim()}`.trim();

    const payload: PtspSamplePartEvaluation = {
      id: finalId,
      title: finalTitle,
      modelName: formState.modelName.trim() || 'Chung',
      evaluationDate: formState.evaluationDate || getTodayIso(),
      receivedDate: formState.receivedDate || '',
      orderCode: formState.orderCode?.trim() || '',
      supplierName: formState.supplierName.trim(),
      supplierRep: formState.supplierRep?.trim() || '',
      supplierContact: formState.supplierContact?.trim() || '',
      evaluator: formState.evaluator.trim() || defaultEvaluator,
      overallConclusion: formState.overallConclusion,
      generalNotes: formState.generalNotes?.trim() || '',
      items: cleanedItems,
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

  // --- In A4: (1) Danh sách đánh giá tất cả LK HOẶC (2) Biên bản xác nhận 4 phiên bản ngôn ngữ ---
  const handlePrintSheet = (
    rawRec: PtspSamplePartEvaluation,
    mode: 'list' | 'bbxn',
    lang: BbxnPrintLang = 'vi_zh'
  ) => {
    const rec = normalizePtspSampleEvaluation(rawRec);
    const win = window.open('', '_blank', 'width=1120,height=840');
    if (!win) return;

    if (mode === 'bbxn') {
      const confirmItems = getActionableConfirmItems(rec.items);
      const htmlLang = lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en' : 'vi';

      const docTitle =
        lang === 'zh'
          ? `零部件确认记录 - ${rec.id}`
          : lang === 'en'
          ? `Component Quality Confirmation Record - ${rec.id}`
          : `Biên bản xác nhận linh kiện - ${rec.id}`;

      const headerTableHtml =
        lang === 'vi_zh'
          ? `<table>
    <tr>
      <td class="hdr-brand" style="width:28%;">
        CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT<br/>(DKBIKE)<br/>
        <span style="font-weight:normal;font-size:10px;color:#334155;">Phòng Quản lý chất lượng (QLCL)<br/>Xe cho cả gia đình</span>
      </td>
      <td class="hdr-title" style="width:36%;vertical-align:middle;">
        BIÊN BẢN XÁC NHẬN LINH KIỆN<br/>
        <span style="font-size:11px;font-weight:normal;">Yêu cầu về chất lượng linh kiện</span>
      </td>
      <td class="hdr-title" style="width:36%;vertical-align:middle;">
        零部件确认记录<br/>
        <span style="font-size:11px;font-weight:normal;">零部件质量要求</span>
      </td>
    </tr>
    <tr>
      <td colspan="2" style="font-size:10.5px;background:#f8fafc;">
        Biên bản có chức năng xác nhận linh kiện, xác nhận hạng mục chỉnh sửa linh kiện.<br/>
        Biên bản được BP QLCL lập khi phát sinh đơn mua hàng mới từ BP cung ứng của DK.<br/>
        Biên bản BẮT BUỘC phải được ký kết giữa đại diện 2 bên trong quá trình đặt hàng hoặc trước khi phát hàng cho DK.
      </td>
      <td style="font-size:10.5px;background:#f8fafc;">
        该记录具有确认零部件、确认零部件修改项目的功能。<br/>
        该记录由DK供应部门提出新采购订单时，由质量管理部编制。<br/>
        在下单过程中或发货前，该记录必须由双方代表签署确认。
      </td>
    </tr>
  </table>`
          : lang === 'vi'
          ? `<table>
    <tr>
      <td class="hdr-brand" style="width:34%;">
        CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT<br/>(DKBIKE)<br/>
        <span style="font-weight:normal;font-size:10px;color:#334155;">Phòng Quản lý chất lượng (QLCL / DK QMS)<br/>Xe cho cả gia đình</span>
      </td>
      <td class="hdr-title" style="width:66%;vertical-align:middle;">
        BIÊN BẢN XÁC NHẬN LINH KIỆN<br/>
        <span style="font-size:11.5px;font-weight:normal;">Yêu cầu về chất lượng linh kiện</span>
      </td>
    </tr>
    <tr>
      <td colspan="2" style="font-size:10.5px;background:#f8fafc;">
        Biên bản có chức năng xác nhận linh kiện, xác nhận hạng mục chỉnh sửa linh kiện. Biên bản được Bộ phận Quản lý chất lượng lập khi phát sinh đơn mua hàng mới từ Bộ phận Cung ứng của DK. Biên bản BẮT BUỘC phải được ký kết giữa đại diện 2 bên trong quá trình đặt hàng hoặc trước khi phát hàng cho DK.
      </td>
    </tr>
  </table>`
          : lang === 'zh'
          ? `<table>
    <tr>
      <td class="hdr-brand" style="width:34%;">
        越日DK电动车有限责任公司<br/>(DKBIKE)<br/>
        <span style="font-weight:normal;font-size:10px;color:#334155;">质量管理部 (QLCL / DK QMS)<br/>全家人的电动车</span>
      </td>
      <td class="hdr-title" style="width:66%;vertical-align:middle;">
        零部件确认记录<br/>
        <span style="font-size:11.5px;font-weight:normal;">零部件质量要求</span>
      </td>
    </tr>
    <tr>
      <td colspan="2" style="font-size:10.5px;background:#f8fafc;">
        该记录具有确认零部件、确认零部件修改项目的功能。该记录由DK供应部门提出新采购订单时，由质量管理部编制。在下单过程中或发货前，该记录必须由双方代表签署确认。
      </td>
    </tr>
  </table>`
          : `<table>
    <tr>
      <td class="hdr-brand" style="width:34%;">
        DK VIET NHAT ELECTRIC VEHICLE CO., LTD.<br/>(DKBIKE)<br/>
        <span style="font-weight:normal;font-size:10px;color:#334155;">Quality Management Department (DK QMS)<br/>Vehicles for the Whole Family</span>
      </td>
      <td class="hdr-title" style="width:66%;vertical-align:middle;">
        COMPONENT QUALITY CONFIRMATION RECORD<br/>
        <span style="font-size:11.5px;font-weight:normal;">Component Quality Requirements</span>
      </td>
    </tr>
    <tr>
      <td colspan="2" style="font-size:10.5px;background:#f8fafc;">
        This record serves to confirm components and component modification items. It is prepared by the Quality Management Department when a new purchase order is issued by DK's Supply Department. This record MUST be signed by representatives of both parties during ordering or prior to shipment to DK.
      </td>
    </tr>
  </table>`;

      const labels =
        lang === 'vi_zh'
          ? {
              sec1: 'I. THÔNG TIN CHUNG / 基本信息',
              code: 'Mã biên bản / 记录编号:',
              date: 'Ngày lập biên bản / 编制日期:',
              model: 'Model / Cụm linh kiện / 车型:',
              po: 'Đơn đặt hàng / 采购订单号:',
              sec2: 'II. THÔNG TIN CÁC BÊN / 双方信息',
              partyA: 'Bên A (Bên Yêu cầu)<br/>甲方 (需方)',
              partyACompany: 'Công ty TNHH Xe điện DK Việt Nhật (DKBike)',
              partyARep: `Đại diện / 代表: ${escapeHtml(rec.evaluator || 'Nguyễn Xuân Thao')} — Phòng Quản lý chất lượng (QLCL)`,
              partyB: 'Bên B (Bên Cung Cấp)<br/>乙方 (供方)',
              partyBName: 'Nhà cung cấp / 供应商:',
              partyBRep: 'Đại diện / Bộ phận / 代表:',
              partyBContact: 'Liên hệ / 联系方式:',
              sec3: `III. DANH MỤC LINH KIỆN XÁC NHẬN / 需进行质量确认的零部件清单 (${confirmItems.length})`,
              thStt: 'STT<br/>序号',
              thName: 'Tên linh kiện<br/>零部件名称',
              thContent: 'Nội dung<br/>内容',
              thOld: 'Hình ảnh / Trạng thái cũ<br/>示意图片 / 原始状态',
              thNew: 'Yêu cầu CL / Trạng thái mới<br/>质量要求 / 新状态',
              thNote: 'Ghi chú<br/>备注',
              emptyMsg:
                'Tất cả linh kiện mẫu đã đánh giá đều ĐẠT, không phát sinh hạng mục cần chỉnh sửa. / 所有评估样品零部件均合格，无需修改项目。',
              warn: 'Đề nghị nhà cung cấp đọc rõ nội dung DK yêu cầu, xác nhận lại chất lượng linh kiện. In 1 bản đã có chữ ký của DK và ký 1 bản gửi lại cho DK.<br/>请供应商认真阅读DK的要求内容，并确认零部件的质量。请打印一份已有DK签字的文件，并签署后返还一份给DK。',
              signATitle: 'BÊN A / 甲方',
              signACompany: 'Đại diện Công ty TNHH Xe điện DK Việt Nhật (DKBike)',
              signBTitle: 'BÊN B / 乙方',
              signBCompany: `Đại diện Nhà cung cấp / 供应商代表: ${escapeHtml(rec.supplierName || '…………………')}`,
              signBHint: '(Ký, ghi rõ họ tên & đóng dấu / 签字并盖章)'
            }
          : lang === 'vi'
          ? {
              sec1: 'I. THÔNG TIN CHUNG',
              code: 'Mã biên bản:',
              date: 'Ngày lập biên bản:',
              model: 'Model / Cụm linh kiện:',
              po: 'Đơn đặt hàng:',
              sec2: 'II. THÔNG TIN CÁC BÊN',
              partyA: 'Bên A (Bên Yêu cầu)',
              partyACompany: 'Công ty TNHH Xe điện DK Việt Nhật (DKBike)',
              partyARep: `Đại diện: ${escapeHtml(rec.evaluator || 'Nguyễn Xuân Thao')} — Phòng: Quản lý chất lượng (QLCL)`,
              partyB: 'Bên B (Bên Cung Cấp)',
              partyBName: 'Nhà cung cấp:',
              partyBRep: 'Đại diện / Bộ phận:',
              partyBContact: 'Liên hệ:',
              sec3: `III. DANH MỤC LINH KIỆN XÁC NHẬN (${confirmItems.length} hạng mục)`,
              thStt: 'STT',
              thName: 'Tên linh kiện',
              thContent: 'Nội dung',
              thOld: 'Hình ảnh minh họa / Trạng thái cũ',
              thNew: 'Yêu cầu chất lượng / Trạng thái mới',
              thNote: 'Ghi chú',
              emptyMsg: 'Tất cả linh kiện mẫu đã đánh giá đều ĐẠT, không phát sinh hạng mục cần chỉnh sửa.',
              warn: 'Đề nghị nhà cung cấp đọc rõ nội dung DK yêu cầu, xác nhận lại chất lượng linh kiện. In 1 bản đã có chữ ký của DK và ký 1 bản gửi lại cho DK.',
              signATitle: 'BÊN A',
              signACompany: 'Đại diện Công ty TNHH Xe điện DK Việt Nhật (DKBike)',
              signBTitle: 'BÊN B',
              signBCompany: `Đại diện Nhà cung cấp: ${escapeHtml(rec.supplierName || '…………………')}`,
              signBHint: '(Ký, ghi rõ họ tên & đóng dấu)'
            }
          : lang === 'zh'
          ? {
              sec1: '一、基本信息',
              code: '记录编号：',
              date: '编制日期：',
              model: '车型 / 零部件组：',
              po: '采购订单号：',
              sec2: '二、双方信息',
              partyA: '甲方 (需方)',
              partyACompany: '越日DK电动车有限责任公司 (DKBike)',
              partyARep: `代表：${escapeHtml(rec.evaluator || 'Nguyễn Xuân Thao')} — 部门：质量管理部 (QLCL)`,
              partyB: '乙方 (供方)',
              partyBName: '供应商名称：',
              partyBRep: '代表 / 部门：',
              partyBContact: '联系方式：',
              sec3: `三、需进行质量确认的零部件清单 (共 ${confirmItems.length} 项)`,
              thStt: '序号',
              thName: '零部件名称',
              thContent: '内容',
              thOld: '示意图片 / 原始状态',
              thNew: '质量要求 / 新状态',
              thNote: '备注',
              emptyMsg: '所有评估样品零部件均合格，无需修改项目。',
              warn: '请供应商认真阅读DK的要求内容，并确认零部件的质量。请打印一份已有DK签字的文件，并签署后返还一份给DK。',
              signATitle: '甲方',
              signACompany: '越日DK电动车有限责任公司代表 (DKBike)',
              signBTitle: '乙方',
              signBCompany: `供应商代表：${escapeHtml(rec.supplierName || '…………………')}`,
              signBHint: '（签字、正楷姓名并盖章）'
            }
          : {
              sec1: 'I. GENERAL INFORMATION',
              code: 'Record No.:',
              date: 'Issue Date:',
              model: 'Vehicle Model / Component Group:',
              po: 'Purchase Order No.:',
              sec2: 'II. PARTY INFORMATION',
              partyA: 'Party A (Requester)',
              partyACompany: 'DK Viet Nhat Electric Vehicle Co., Ltd. (DKBike)',
              partyARep: `Representative: ${escapeHtml(rec.evaluator || 'Nguyen Xuan Thao')} — Dept: Quality Management (DK QMS)`,
              partyB: 'Party B (Supplier)',
              partyBName: 'Supplier:',
              partyBRep: 'Representative / Dept:',
              partyBContact: 'Contact:',
              sec3: `III. LIST OF COMPONENTS FOR QUALITY CONFIRMATION (${confirmItems.length} items)`,
              thStt: 'No.',
              thName: 'Component Name',
              thContent: 'Issue / Details',
              thOld: 'Reference Photo / Current Condition',
              thNew: 'Quality Requirement / New Condition',
              thNote: 'Remarks',
              emptyMsg: 'All evaluated sample components PASS quality requirements; no modification items required.',
              warn: "Please carefully review DK's requirements and confirm the component quality. Print one copy signed by DK, sign it, and return a signed copy to DK.",
              signATitle: 'PARTY A',
              signACompany: 'Representative of DK Viet Nhat Electric Vehicle Co., Ltd. (DKBike)',
              signBTitle: 'PARTY B',
              signBCompany: `Supplier Representative: ${escapeHtml(rec.supplierName || '…………………')}`,
              signBHint: '(Signature, Full Name & Company Stamp)'
            };

      const renderPartNameCell = (it: PtspSamplePartLineItem) => {
        if (lang === 'zh') {
          const primary = it.partNameCn || it.partName;
          const secondary = it.partNameCn && it.partName && it.partNameCn !== it.partName ? it.partName : '';
          return `<strong>${escapeHtml(primary)}</strong>${
            secondary ? `<br/><span style="color:#475569;font-size:10.5px;">${escapeHtml(secondary)}</span>` : ''
          }`;
        }
        if (lang === 'vi') {
          return `<strong>${escapeHtml(it.partName)}</strong>`;
        }
        return `<strong>${escapeHtml(it.partName)}</strong>${
          it.partNameCn ? `<br/><span style="color:#475569;font-size:10.5px;">${escapeHtml(it.partNameCn)}</span>` : ''
        }`;
      };

      win.document.open();
      win.document.write(`<!DOCTYPE html>
<html lang="${htmlLang}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page { size: A4 portrait; margin: 11mm; }
    body { font-family: "Times New Roman", "Microsoft YaHei", Arial, sans-serif; color: #0f172a; font-size: 11.5px; margin: 0; line-height: 1.4; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
    th, td { border: 1px solid #334155; padding: 5px 6px; vertical-align: top; }
    th { background: #e2e8f0; text-align: center; }
    .hdr-brand { text-align: center; font-weight: bold; color: #0213b0; background: #eff6ff; }
    .hdr-title { text-align: center; font-weight: bold; font-size: 13.5px; }
    .sec { background: #1e3a8a; color: #fff; font-weight: bold; padding: 4px 8px; margin: 8px 0 4px; font-size: 11.5px; }
    .center { text-align: center; }
    .imgs { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; margin-top: 4px; }
    .imgs img { width: 88px; height: 88px; object-fit: cover; border: 1px solid #cbd5e1; border-radius: 3px; }
    .warn { background: #fef9c3; border: 1px solid #eab308; padding: 6px 8px; font-style: italic; font-weight: bold; margin-top: 8px; }
    .sign { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 18px; text-align: center; }
    .sign-space { height: 60px; }
  </style>
</head>
<body>
  ${headerTableHtml}

  <div class="sec">${labels.sec1}</div>
  <table>
    <tr>
      <td style="width:50%;"><strong>${labels.code}</strong> ${escapeHtml(rec.id)}</td>
      <td style="width:50%;"><strong>${labels.date}</strong> ${escapeHtml(formatDateVn(rec.evaluationDate))}</td>
    </tr>
    <tr>
      <td><strong>${labels.model}</strong> ${escapeHtml(rec.modelName || rec.title)}</td>
      <td><strong>${labels.po}</strong> ${escapeHtml(rec.orderCode || '—')}</td>
    </tr>
  </table>

  <div class="sec">${labels.sec2}</div>
  <table>
    <tr>
      <td style="width:24%;background:#f1f5f9;"><strong>${labels.partyA}</strong></td>
      <td>
        <strong>${labels.partyACompany}</strong><br/>
        ${labels.partyARep}
      </td>
    </tr>
    <tr>
      <td style="background:#f1f5f9;"><strong>${labels.partyB}</strong></td>
      <td>
        <strong>${labels.partyBName}</strong> ${escapeHtml(rec.supplierName || '……………………………')}<br/>
        ${labels.partyBRep} ${escapeHtml(rec.supplierRep || '……………………………')} &nbsp;|&nbsp; ${labels.partyBContact} ${escapeHtml(rec.supplierContact || '……………………………')}
      </td>
    </tr>
  </table>

  <div class="sec">${labels.sec3}</div>
  <table>
    <thead>
      <tr>
        <th style="width:36px;">${labels.thStt}</th>
        <th style="width:16%;">${labels.thName}</th>
        <th style="width:22%;">${labels.thContent}</th>
        <th style="width:22%;">${labels.thOld}</th>
        <th style="width:24%;">${labels.thNew}</th>
        <th style="width:12%;">${labels.thNote}</th>
      </tr>
    </thead>
    <tbody>
      ${
        confirmItems.length === 0
          ? `<tr><td colspan="6" class="center" style="padding:12px;">${labels.emptyMsg}</td></tr>`
          : confirmItems
              .map(
                (it, idx) => `<tr>
                <td class="center">${idx + 1}</td>
                <td>${renderPartNameCell(it)}</td>
                <td style="white-space:pre-line;">${escapeHtml(it.evaluationContent || it.result)}</td>
                <td class="center">
                  ${
                    it.imagesOld && it.imagesOld.length > 0
                      ? `<div class="imgs">${it.imagesOld.map((u) => `<img src="${escapeHtml(u)}" alt="" />`).join('')}</div>`
                      : '—'
                  }
                </td>
                <td>
                  <div style="white-space:pre-line;">${escapeHtml(it.qualityRequirement || '—')}</div>
                  ${
                    it.imagesNew && it.imagesNew.length > 0
                      ? `<div class="imgs">${it.imagesNew.map((u) => `<img src="${escapeHtml(u)}" alt="" />`).join('')}</div>`
                      : ''
                  }
                </td>
                <td style="white-space:pre-line;">${escapeHtml(it.note || '')}</td>
              </tr>`
              )
              .join('')
      }
    </tbody>
  </table>

  <div class="warn">${labels.warn}</div>

  <div class="sign">
    <div>
      <strong>${labels.signATitle}</strong><br/>
      ${labels.signACompany}
      <div class="sign-space"></div>
      <strong>${escapeHtml(rec.evaluator || 'Nguyễn Xuân Thao')}</strong><br/>
      <span style="font-size:10.5px;">${escapeHtml(formatDateVn(rec.evaluationDate))}</span>
    </div>
    <div>
      <strong>${labels.signBTitle}</strong><br/>
      ${labels.signBCompany}
      <div class="sign-space"></div>
      <span style="font-size:10.5px;">${labels.signBHint}</span>
    </div>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 500); };</script>
</body>
</html>`);
      win.document.close();
      return;
    }

    // In Toàn bộ Danh sách Đánh giá LK (A4 Ngang)
    const received = rec.items.filter((i) => i.deliveryStatus === 'Đã nhận mẫu');
    const pending = rec.items.filter((i) => i.deliveryStatus !== 'Đã nhận mẫu');
    win.document.open();
    win.document.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Danh sách đánh giá LK mẫu - ${escapeHtml(rec.id)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    body { font-family: "Times New Roman", Arial, sans-serif; color: #0f172a; font-size: 11px; margin: 0; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #0213b0; padding-bottom: 5px; margin-bottom: 8px; }
    h1 { text-align: center; font-size: 15px; margin: 6px 0; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #334155; padding: 4px 5px; vertical-align: top; }
    th { background: #1e293b; color: #fff; text-align: center; }
    .center { text-align: center; }
    .imgs { display: flex; flex-wrap: wrap; gap: 3px; justify-content: center; }
    .imgs img { width: 64px; height: 64px; object-fit: cover; border: 1px solid #cbd5e1; }
  </style>
</head>
<body>
  <div class="hdr">
    <div><strong style="color:#0213b0;">CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike</strong><br/>Phòng Quản lý chất lượng (QLCL / DK QMS) • Xe cho cả gia đình</div>
    <div style="text-align:right;">Mã phiếu: <strong>${escapeHtml(rec.id)}</strong> • Ngày: ${escapeHtml(formatDateVn(rec.evaluationDate))}</div>
  </div>
  <h1>${escapeHtml(rec.title)}</h1>
  <div style="margin-bottom:6px;">
    <strong>Model:</strong> ${escapeHtml(rec.modelName)} &nbsp;|&nbsp;
    <strong>Nhà cung cấp:</strong> ${escapeHtml(rec.supplierName)} &nbsp;|&nbsp;
    <strong>Người ĐG:</strong> ${escapeHtml(rec.evaluator)} &nbsp;|&nbsp;
    <strong>Kết luận chung:</strong> ${escapeHtml(rec.overallConclusion)}
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:28px;">STT</th>
        <th style="width:12%;">名称</th>
        <th style="width:14%;">Tên LK</th>
        <th style="width:48px;">ĐVT</th>
        <th style="width:42px;">SL</th>
        <th style="width:48px;">Thực nhận</th>
        <th style="width:13%;">Hình ảnh mẫu</th>
        <th style="width:72px;">Kết quả</th>
        <th>Đánh giá &amp; Yêu cầu chất lượng</th>
        <th style="width:13%;">Ghi chú</th>
      </tr>
    </thead>
    <tbody>
      ${received
        .map(
          (it, idx) => `<tr>
          <td class="center">${idx + 1}</td>
          <td>${escapeHtml(it.partNameCn || '')}</td>
          <td><strong>${escapeHtml(it.partName)}</strong></td>
          <td class="center">${escapeHtml(it.unit)}${it.unitCn ? ` / ${escapeHtml(it.unitCn)}` : ''}</td>
          <td class="center">${escapeHtml(it.plannedQty ?? '')}</td>
          <td class="center">${escapeHtml(it.receivedQty ?? '')}</td>
          <td><div class="imgs">${[...(it.imagesOld || []), ...(it.imagesNew || [])].map((u) => `<img src="${escapeHtml(u)}" alt="" />`).join('')}</div></td>
          <td class="center"><strong>${escapeHtml(it.result)}</strong></td>
          <td style="white-space:pre-line;">${escapeHtml(it.evaluationContent || (it.result === 'Đạt' ? 'Đạt' : ''))}${it.qualityRequirement ? `<br/><strong>Y/C mới:</strong> ${escapeHtml(it.qualityRequirement)}` : ''}</td>
          <td style="white-space:pre-line;">${escapeHtml(it.note || '')}</td>
        </tr>`
        )
        .join('')}
      ${
        pending.length > 0
          ? `<tr><td colspan="10" style="background:#fef3c7;font-weight:bold;">未发配件 / Những linh kiện chưa phát &amp; Dùng chung (${pending.length})</td></tr>` +
            pending
              .map(
                (it, idx) => `<tr>
                <td class="center">${idx + 1}</td>
                <td>${escapeHtml(it.partNameCn || '')}</td>
                <td><strong>${escapeHtml(it.partName)}</strong></td>
                <td class="center">${escapeHtml(it.unit)}</td>
                <td class="center">${escapeHtml(it.plannedQty ?? '')}</td>
                <td class="center" colspan="3">${escapeHtml(it.commonModelNote || it.deliveryStatus)}</td>
                <td>${escapeHtml(it.evaluationContent || '')}</td>
                <td>${escapeHtml(it.note || '')}</td>
              </tr>`
              )
              .join('')
          : ''
      }
    </tbody>
  </table>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 500); };</script>
</body>
</html>`);
    win.document.close();
  };

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    filterModel !== 'All' ||
    filterSupplier !== 'All' ||
    filterConclusion !== 'All';

  const resetFilters = () => {
    setSearchTerm('');
    setFilterModel('All');
    setFilterSupplier('All');
    setFilterConclusion('All');
  };

  // Thống kê trực tiếp trong form đang sửa
  const formStats = useMemo(() => computeSheetStats(formState.items), [formState.items]);

  return (
    <div className="space-y-4">
      {/* Thanh công cụ chính — Đồng bộ phong cách Báo cáo & Phản ánh KH */}
      <div className="bg-white border-2 border-slate-300 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-blue-600" />
              <span>Phiếu Đánh Giá Linh Kiện Mẫu &amp; Biên Bản Xác Nhận NCC (Việt – Trung)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              1 phiếu đánh giá được nhiều linh kiện mẫu • Nhập/Xuất Excel chuẩn 2 sheet (Danh sách LK + BBXN Việt–Trung) • Ảnh từng linh kiện lưu Firebase Storage &amp; đồng bộ Cloud realtime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="flex flex-wrap sm:inline-flex rounded-xl bg-slate-100 p-1 border-2 border-slate-300 w-full sm:w-auto gap-1 sm:gap-0">
              <button
                type="button"
                onClick={() => setViewMode('sheets')}
                className={`flex-1 sm:flex-initial min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'sheets' ? 'bg-blue-600 text-white shadow-sm border border-blue-700' : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5 shrink-0" />
                <span>Theo Phiếu ({filteredSheets.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compare_parts')}
                className={`flex-1 sm:flex-initial min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'compare_parts' ? 'bg-blue-600 text-white shadow-sm border border-blue-700' : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>So sánh LK ({groupedPartsAcrossSheets.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowMobileFilters((v) => !v)}
              className={`md:hidden min-h-[40px] px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                showMobileFilters || hasActiveFilters
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                  : 'bg-slate-50 text-slate-700 border-slate-300'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Bộ lọc</span>
              {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />}
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[40px] sm:min-h-0 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer ml-auto sm:ml-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo phiếu đánh giá mẫu</span>
              </button>
            )}
          </div>
        </div>

        {/* Bộ lọc (collapsible on <md) */}
        <div className={`${showMobileFilters ? 'grid' : 'hidden md:grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-3 border-t border-slate-200`}>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm mã phiếu, NCC, tên LK (Việt/Trung)..."
              className="w-full pl-9 pr-3 py-2 sm:py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-base sm:text-sm focus:bg-white focus:border-blue-600 focus:outline-none"
            />
          </div>

          <select
            value={filterModel}
            onChange={(e) => setFilterModel(e.target.value)}
            className="px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-medium text-slate-700"
          >
            <option value="All">Tất cả Model xe</option>
            {usedModelsForFilter.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={filterSupplier}
            onChange={(e) => setFilterSupplier(e.target.value)}
            className="px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-medium text-slate-700"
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
              className="flex-1 px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-medium text-slate-700"
            >
              <option value="All">Tất cả kết luận chung</option>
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
                className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer shrink-0 flex items-center gap-1"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Nội dung chính */}
      {filteredSheets.length === 0 ? (
        <div className="bg-white border-2 border-slate-300 rounded-2xl p-10 text-center space-y-2 shadow-sm">
          <PackageCheck className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-slate-700">
            {normalizedList.length === 0
              ? 'Chưa có phiếu đánh giá linh kiện mẫu nào'
              : 'Không tìm thấy phiếu đánh giá phù hợp'}
          </div>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Anh có thể bấm <strong>Tạo phiếu đánh giá mẫu</strong> để thêm nhiều linh kiện trên 1 phiếu (hoặc bấm{' '}
            <strong>Nhập từ Excel</strong> bên trong phiếu để nạp nhanh danh sách linh kiện từ file Excel mẫu).
          </p>
          {canEdit && normalizedList.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo phiếu đầu tiên</span>
            </button>
          )}
        </div>
      ) : viewMode === 'sheets' ? (
        /* ==================== CHẾ ĐỘ 1: DANH SÁCH PHIẾU ĐÁNH GIÁ ==================== */
        <div className="space-y-3">
          {filteredSheets.map((sheet) => {
            const st = computeSheetStats(sheet.items);
            const meta = getConclusionMeta(sheet.overallConclusion);
            const previewItems = sheet.items.slice(0, 8);
            const confirmItems = getActionableConfirmItems(sheet.items);

            return (
              <div
                key={sheet.id}
                className="bg-white border-2 border-slate-300 rounded-2xl p-4 shadow-sm hover:border-blue-500 transition space-y-3"
              >
                {/* Header thẻ phiếu */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {sheet.id}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-extrabold">
                        Model: {sheet.modelName || 'Chung'}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
                        NCC: {sheet.supplierName}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-xs font-extrabold ${meta.badgeClass}`}>
                        {sheet.overallConclusion}
                      </span>
                    </div>
                    <h4
                      onClick={() => {
                        setViewingRecord(sheet);
                        setViewDetailTab('list');
                      }}
                      className="text-sm sm:text-base font-black text-slate-900 hover:text-indigo-700 cursor-pointer"
                    >
                      {sheet.title}
                    </h4>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span>Ngày lập: <strong className="font-mono text-slate-700">{formatDateVn(sheet.evaluationDate)}</strong></span>
                      {sheet.receivedDate && (
                        <span>Thực nhận: <strong className="font-mono text-slate-700">{formatDateVn(sheet.receivedDate)}</strong></span>
                      )}
                      {sheet.orderCode && <span>ĐĐH: <strong className="font-mono text-slate-700">{sheet.orderCode}</strong></span>}
                      <span>Người ĐG: <strong className="text-slate-700">{sheet.evaluator}</strong></span>
                      <span>
                        Tổng <strong>{st.total}</strong> LK (
                        <span className="text-emerald-700 font-bold">{st.pass} Đạt</span>
                        {st.needFix > 0 && <>, <span className="text-amber-700 font-bold">{st.needFix} Cần sửa</span></>}
                        {st.fail > 0 && <>, <span className="text-rose-700 font-bold">{st.fail} K.đạt</span></>}
                        {st.pendingCount > 0 && <>, <span className="text-slate-600">{st.pendingCount} Chưa phát/Dùng chung</span></>}
                        )
                      </span>
                      {st.totalImages > 0 && (
                        <span className="inline-flex items-center gap-1 text-sky-700 font-bold">
                          <Cloud className="w-3 h-3" /> {st.totalImages} ảnh
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Nhóm nút thao tác nhanh trên phiếu */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        exportPtspSampleSheetToExcel(sheet);
                        triggerToast?.(`Đã xuất file Excel chuẩn mẫu cho phiếu ${sheet.id}`, 'success');
                      }}
                      className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs cursor-pointer"
                      title="Tải Excel 2 sheet theo đúng mẫu (Danh sách LK + BBXN Việt-Trung)"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Tải Excel (Mẫu)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setViewingRecord(sheet);
                        setViewDetailTab('list');
                      }}
                      className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Chi tiết</span>
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenPrintMenuKey((prev) =>
                            prev === `card:${sheet.id}` ? null : `card:${sheet.id}`
                          )
                        }
                        className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        title="Chọn phiên bản ngôn ngữ in Biên bản Xác nhận Linh kiện"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>In BBXN ({confirmItems.length})</span>
                        <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                      </button>
                      {openPrintMenuKey === `card:${sheet.id}` && (
                        <>
                          <div
                            className="fixed inset-0 z-30"
                            onClick={() => setOpenPrintMenuKey(null)}
                          />
                          <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-xl py-1 z-40">
                            <div className="px-3 py-1 text-xs font-black uppercase text-slate-400 border-b border-slate-100">
                              Chọn phiên bản in BBXN
                            </div>
                            {BBXN_PRINT_LANG_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setOpenPrintMenuKey(null);
                                  handlePrintSheet(sheet, 'bbxn', opt.value);
                                }}
                                className="w-full text-left px-3 py-2.5 sm:py-2 hover:bg-indigo-50 transition cursor-pointer flex flex-col"
                              >
                                <span className="text-xs font-extrabold text-slate-800">{opt.label}</span>
                                <span className="text-xs text-slate-500">{opt.sub}</span>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => openCloneSheetForAnotherSupplier(sheet)}
                          className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:p-1.5 flex items-center justify-center rounded-lg border border-slate-200 hover:bg-emerald-50 text-emerald-700 cursor-pointer"
                          title="Sao chép danh sách linh kiện để đánh giá NCC khác"
                        >
                          <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(sheet)}
                          className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:p-1.5 flex items-center justify-center rounded-lg border border-slate-200 hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                          title="Chỉnh sửa phiếu"
                        >
                          <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEvaluation(sheet.id)}
                          className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:p-1.5 flex items-center justify-center rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-500 cursor-pointer"
                          title="Xóa phiếu"
                        >
                          <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Danh sách chip tóm tắt các linh kiện trong phiếu */}
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                  {previewItems.map((it) => {
                    const chipStyle =
                      it.deliveryStatus !== 'Đã nhận mẫu'
                        ? 'bg-slate-100 text-slate-600 border-slate-200'
                        : it.result === 'Đạt'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : it.result === 'Cần chỉnh sửa'
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : it.result === 'Không đạt'
                        ? 'bg-rose-50 text-rose-800 border-rose-300'
                        : 'bg-white text-slate-700 border-slate-200';
                    return (
                      <span
                        key={it.id}
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 ${chipStyle}`}
                      >
                        <span>{it.partName}</span>
                        <span className="text-[10px] opacity-80">
                          ({it.deliveryStatus !== 'Đã nhận mẫu' ? it.commonModelNote || 'Chưa phát' : it.result})
                        </span>
                      </span>
                    );
                  })}
                  {sheet.items.length > previewItems.length && (
                    <button
                      type="button"
                      onClick={() => {
                        setViewingRecord(sheet);
                        setViewDetailTab('list');
                      }}
                      className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-extrabold cursor-pointer hover:bg-indigo-100"
                    >
                      +{sheet.items.length - previewItems.length} linh kiện khác...
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ==================== CHẾ ĐỘ 2: TRA CỨU & SO SÁNH THEO TỪNG LINH KIỆN ==================== */
        <div className="space-y-3">
          {groupedPartsAcrossSheets.map((group) => (
            <div key={group.partName} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-black text-slate-900">{group.partName}</h4>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-extrabold">
                    {group.entries.length} lần đánh giá / NCC
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {group.entries.map(({ sheet, item }) => {
                  const allImgs = [...(item.imagesOld || []), ...(item.imagesNew || [])];
                  return (
                    <div
                      key={`${sheet.id}-${item.id}`}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-black text-slate-900">{sheet.supplierName}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {sheet.modelName} • {sheet.id} • {formatDateVn(sheet.evaluationDate)}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                            item.deliveryStatus !== 'Đã nhận mẫu'
                              ? 'bg-slate-200 text-slate-700'
                              : item.result === 'Đạt'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.result === 'Cần chỉnh sửa'
                              ? 'bg-amber-100 text-amber-800'
                              : item.result === 'Không đạt'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.deliveryStatus !== 'Đã nhận mẫu' ? item.deliveryStatus : item.result}
                        </span>
                      </div>

                      {item.partNameCn && (
                        <div className="text-[11px] text-slate-500">名称: {item.partNameCn}</div>
                      )}
                      {item.evaluationContent && (
                        <div className="text-[11px] text-slate-800 whitespace-pre-line">
                          <strong>Đánh giá:</strong> {item.evaluationContent}
                        </div>
                      )}
                      {item.qualityRequirement && (
                        <div className="text-[11px] text-indigo-800 whitespace-pre-line">
                          <strong>Y/C chỉnh sửa:</strong> {item.qualityRequirement}
                        </div>
                      )}
                      {item.note && <div className="text-[11px] text-slate-500">Ghi chú: {item.note}</div>}

                      {allImgs.length > 0 && (
                        <div className="flex gap-1.5 pt-1 overflow-x-auto">
                          {allImgs.slice(0, 4).map((u, idx) => (
                            <img
                              key={idx}
                              src={u}
                              alt=""
                              onClick={() => setLightboxState({ images: allImgs, index: idx, caption: `${item.partName} — ${sheet.supplierName}` })}
                              className="w-14 h-14 object-cover rounded-lg border border-slate-200 cursor-pointer shrink-0 hover:ring-2 hover:ring-indigo-400"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Input ẩn dùng chung để upload nhiều ảnh Firebase Storage cho từng dòng linh kiện */}
      <input
        ref={itemImgInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleItemImagePicked}
        className="hidden"
      />

      {/* ==================== MODAL TẠO MỚI / CHỈNH SỬA PHIẾU ĐA LINH KIỆN (ĐỒNG NHẤT 100%) ==================== */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmitForm}
            className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl w-full sm:max-w-[96vw] xl:max-w-7xl max-h-[92dvh] flex flex-col overflow-hidden"
          >
            {/* Header Modal */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-200 bg-slate-50 shrink-0">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="truncate sm:whitespace-normal">
                    {editingId
                      ? `Chỉnh sửa Phiếu Đánh Giá LK Mẫu (${editingId})`
                      : 'Tạo Phiếu Đánh Giá Nhiều Linh Kiện Mẫu'}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 hidden sm:block">
                  Công ty TNHH Xe điện DK Việt Nhật (DKBike) • Thêm nhiều linh kiện trên cùng 1 phiếu • Ảnh lưu trực tiếp Firebase Storage.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={importExcelInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImportExcelFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => importExcelInputRef.current?.click()}
                  className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="Nhập nhanh danh sách linh kiện từ file Excel mẫu (VD: DKBike - Đánh giá LK xe EZ5...xlsx)"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Nhập Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body Modal */}
            <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
              {/* PHẦN 1: Thông tin chung phiếu & Thông tin 2 bên (cho cả Sheet 1 & Sheet 2 BBXN) */}
              <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="text-xs font-black text-indigo-800 uppercase">
                  1. Thông tin chung phiếu đánh giá &amp; Biên bản xác nhận (Bên A — Bên B)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Mã biên bản / Mã phiếu</label>
                    <input
                      type="text"
                      value={formState.id}
                      disabled={Boolean(editingId)}
                      onChange={(e) => setFormState((p) => ({ ...p, id: e.target.value }))}
                      placeholder="VD: BBXN-2026-EZ5-01"
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 font-mono text-base sm:text-sm bg-white disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Tiêu đề đợt đánh giá *</label>
                    <input
                      type="text"
                      required
                      value={formState.title}
                      onChange={(e) => setFormState((p) => ({ ...p, title: e.target.value }))}
                      placeholder="VD: DK - Danh sách LK mẫu EZ5 (TV Hefa)"
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Model xe áp dụng *</label>
                    <input
                      type="text"
                      required
                      list="ptsp_sample_models_datalist"
                      value={formState.modelName}
                      onChange={(e) => setFormState((p) => ({ ...p, modelName: e.target.value }))}
                      placeholder="VD: DK EZ5, Roma SX..."
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    />
                    <datalist id="ptsp_sample_models_datalist">
                      {suggestedModels.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nhà cung cấp (Bên B) *</label>
                    <input
                      type="text"
                      required
                      list="ptsp_sample_suppliers_datalist"
                      value={formState.supplierName}
                      onChange={(e) => setFormState((p) => ({ ...p, supplierName: e.target.value }))}
                      placeholder="VD: TV HEFA..."
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-base sm:text-sm"
                    />
                    <datalist id="ptsp_sample_suppliers_datalist">
                      {suggestedSuppliers.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ngày lập biên bản *</label>
                    <input
                      type="date"
                      required
                      value={formState.evaluationDate}
                      onChange={(e) => setFormState((p) => ({ ...p, evaluationDate: e.target.value }))}
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ngày thực nhận mẫu</label>
                    <input
                      type="date"
                      value={formState.receivedDate || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, receivedDate: e.target.value }))}
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Đơn đặt hàng (nếu có)</label>
                    <input
                      type="text"
                      value={formState.orderCode || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, orderCode: e.target.value }))}
                      placeholder="VD: PO-2026-05..."
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-base sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Người đánh giá (Bên A)</label>
                    <input
                      type="text"
                      value={formState.evaluator}
                      onChange={(e) => setFormState((p) => ({ ...p, evaluator: e.target.value }))}
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Đại diện Bên B (NCC)</label>
                    <input
                      type="text"
                      value={formState.supplierRep || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, supplierRep: e.target.value }))}
                      placeholder="VD: Mr. Wang - Sales"
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Điện thoại / Email Bên B</label>
                    <input
                      type="text"
                      value={formState.supplierContact || ''}
                      onChange={(e) => setFormState((p) => ({ ...p, supplierContact: e.target.value }))}
                      placeholder="SĐT / Email / WeChat..."
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kết luận chung của phiếu</label>
                    <select
                      value={formState.overallConclusion}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, overallConclusion: e.target.value as PtspSampleConclusion }))
                      }
                      className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-base sm:text-sm"
                    >
                      {CONCLUSION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.value}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* PHẦN 2: Bảng danh sách nhiều linh kiện mẫu trong phiếu */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-indigo-800 uppercase">
                      2. Danh sách linh kiện mẫu trong phiếu ({formStats.total} LK • {formStats.pass} Đạt •{' '}
                      {formStats.needFix + formStats.fail} Cần sửa/K.đạt • {formStats.pendingCount} Chưa phát/Dùng chung)
                    </div>
                    <p className="text-xs text-slate-500">
                      Những dòng chọn <strong>Cần chỉnh sửa</strong> hoặc <strong>Không đạt</strong> sẽ tự động trích sang <strong>Sheet 2 (BBXN Việt–Trung)</strong>.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAddLineItem('Đã nhận mẫu')}
                      className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm linh kiện</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddLineItem('Chưa phát / Chưa có mẫu')}
                      className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm LK chưa phát</span>
                    </button>
                  </div>
                </div>

                {/* Mobile Per-Item Edit Cards (<768px) */}
                <div className="md:hidden space-y-3">
                  {formState.items.map((it, idx) => {
                    const isPending = it.deliveryStatus !== 'Đã nhận mẫu';
                    const cardBg = isPending
                      ? 'bg-slate-50 border-slate-300'
                      : it.result === 'Đạt'
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : it.result === 'Cần chỉnh sửa'
                      ? 'bg-amber-50/60 border-amber-300'
                      : it.result === 'Không đạt'
                      ? 'bg-rose-50/60 border-rose-300'
                      : 'bg-white border-slate-300';
                    const isUploadingOld = uploadingTarget?.itemId === it.id && uploadingTarget?.kind === 'old';
                    const isUploadingNew = uploadingTarget?.itemId === it.id && uploadingTarget?.kind === 'new';

                    return (
                      <div key={it.id} className={`rounded-xl border-2 p-3.5 space-y-2.5 ${cardBg}`}>
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                          <span className="font-mono text-xs font-black text-indigo-800">Linh kiện #{idx + 1}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDuplicateLineItem(it)}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white border border-slate-300 text-indigo-600 cursor-pointer"
                              title="Nhân bản dòng này"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveLineItem(it.id)}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white border border-rose-200 text-rose-600 cursor-pointer"
                              title="Xóa dòng"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <input
                            type="text"
                            required
                            value={it.partName}
                            onChange={(e) => handleUpdateLineItem(it.id, 'partName', e.target.value)}
                            placeholder="Tên linh kiện (Tiếng Việt) *"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-slate-900 text-base"
                          />
                          <input
                            type="text"
                            value={it.partNameCn || ''}
                            onChange={(e) => handleUpdateLineItem(it.id, 'partNameCn', e.target.value)}
                            placeholder="名称 (Tên Tiếng Trung - tùy chọn)"
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-base"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">ĐVT</label>
                            <select
                              value={UNIT_OPTIONS.includes(it.unit) ? it.unit : 'Cái'}
                              onChange={(e) => handleUpdateLineItem(it.id, 'unit', e.target.value)}
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-base"
                            >
                              {UNIT_OPTIONS.map((u) => (
                                <option key={u} value={u}>{u}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">单位 (TQ)</label>
                            <input
                              type="text"
                              value={it.unitCn || ''}
                              onChange={(e) => handleUpdateLineItem(it.id, 'unitCn', e.target.value)}
                              placeholder="个 / 套..."
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-base"
                            />
                          </div>
                        </div>

                        {!isPending ? (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-xs font-bold text-slate-600 mb-1">SL Gửi</label>
                              <input
                                type="number"
                                min={0}
                                value={it.plannedQty ?? ''}
                                onChange={(e) =>
                                  handleUpdateLineItem(it.id, 'plannedQty', e.target.value === '' ? '' : Number(e.target.value))
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono text-base"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-600 mb-1">SL Thực nhận</label>
                              <input
                                type="number"
                                min={0}
                                value={it.receivedQty ?? ''}
                                onChange={(e) =>
                                  handleUpdateLineItem(it.id, 'receivedQty', e.target.value === '' ? '' : Number(e.target.value))
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono font-bold text-base"
                              />
                            </div>
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={it.commonModelNote || ''}
                            onChange={(e) => handleUpdateLineItem(it.id, 'commonModelNote', e.target.value)}
                            placeholder="VD: Dùng chung Gogo / Chưa có mẫu"
                            className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-amber-900 text-base"
                          />
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">Trạng thái nhận</label>
                            <select
                              value={it.deliveryStatus}
                              onChange={(e) =>
                                handleUpdateLineItem(it.id, 'deliveryStatus', e.target.value as PtspSampleItemDeliveryStatus)
                              }
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-base"
                            >
                              <option value="Đã nhận mẫu">Đã nhận mẫu</option>
                              <option value="Chưa phát / Chưa có mẫu">Chưa phát mẫu</option>
                              <option value="Dùng chung model khác">Dùng chung model</option>
                            </select>
                          </div>
                          {!isPending && (
                            <div>
                              <label className="block text-xs font-bold text-slate-600 mb-1">Kết quả đánh giá</label>
                              <select
                                value={it.result}
                                onChange={(e) =>
                                  handleUpdateLineItem(it.id, 'result', e.target.value as PtspSampleItemResult)
                                }
                                className={`w-full px-2.5 py-2 rounded-lg border font-extrabold text-base ${
                                  it.result === 'Đạt'
                                    ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                                    : it.result === 'Cần chỉnh sửa'
                                    ? 'bg-amber-100 border-amber-400 text-amber-900'
                                    : it.result === 'Không đạt'
                                    ? 'bg-rose-100 border-rose-400 text-rose-900'
                                    : 'bg-white border-slate-300 text-slate-600'
                                }`}
                              >
                                <option value="Đạt">Đạt</option>
                                <option value="Cần chỉnh sửa">Cần chỉnh sửa</option>
                                <option value="Không đạt">Không đạt</option>
                                <option value="Chưa đánh giá">Chưa đánh giá</option>
                              </select>
                            </div>
                          )}
                        </div>

                        <textarea
                          rows={2}
                          value={it.evaluationContent}
                          onChange={(e) => handleUpdateLineItem(it.id, 'evaluationContent', e.target.value)}
                          placeholder="Nội dung đánh giá / vấn đề phát hiện..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-base"
                        />

                        <textarea
                          rows={2}
                          value={it.qualityRequirement || ''}
                          onChange={(e) => handleUpdateLineItem(it.id, 'qualityRequirement', e.target.value)}
                          placeholder="Yêu cầu chất lượng / Trạng thái mới (đưa lên BBXN)..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-base"
                        />

                        <div className="space-y-2 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={Boolean(uploadingTarget)}
                              onClick={() => triggerItemImageUpload(it.id, 'old')}
                              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              {isUploadingOld ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                              <span>Ảnh mẫu ({it.imagesOld.length})</span>
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(uploadingTarget)}
                              onClick={() => triggerItemImageUpload(it.id, 'new')}
                              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              {isUploadingNew ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                              <span>Ảnh Y/C ({it.imagesNew.length})</span>
                            </button>
                          </div>
                          {(it.imagesOld.length > 0 || it.imagesNew.length > 0) && (
                            <div className="flex flex-wrap gap-2">
                              {it.imagesOld.map((u, i) => (
                                <div key={`old-${i}`} className="relative">
                                  <img
                                    src={u}
                                    alt=""
                                    onClick={() => setLightboxState({ images: it.imagesOld, index: i, caption: `${it.partName} — Ảnh mẫu (Cũ)` })}
                                    className="w-12 h-12 object-cover rounded-lg border border-slate-300 cursor-pointer"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItemImage(it.id, 'old', i)}
                                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-sm cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                              {it.imagesNew.map((u, i) => (
                                <div key={`new-${i}`} className="relative">
                                  <img
                                    src={u}
                                    alt=""
                                    onClick={() => setLightboxState({ images: it.imagesNew, index: i, caption: `${it.partName} — Ảnh yêu cầu (Mới)` })}
                                    className="w-12 h-12 object-cover rounded-lg border-2 border-sky-400 cursor-pointer"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItemImage(it.id, 'new', i)}
                                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-sm cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <textarea
                          rows={1}
                          value={it.note || ''}
                          onChange={(e) => handleUpdateLineItem(it.id, 'note', e.target.value)}
                          placeholder="Ghi chú (VD: Dài 330mm, 28 răng)..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-base"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Desktop 10-Col Table View (>=768px) */}
                <div className="hidden md:block overflow-x-auto border border-slate-300 rounded-xl">
                  <table className="w-full text-[11px] text-left border-collapse min-w-[1160px]">
                    <thead className="bg-slate-100 border-b-2 border-slate-300 text-slate-700">
                      <tr>
                        <th className="p-2 w-8 text-center">STT</th>
                        <th className="p-2 w-48">Tên linh kiện (Việt / 名称)</th>
                        <th className="p-2 w-24 text-center">ĐVT / 单位</th>
                        <th className="p-2 w-28 text-center">SL / Thực nhận</th>
                        <th className="p-2 w-32 text-center">Trạng thái / Kết quả</th>
                        <th className="p-2 w-48">Đánh giá / Nội dung vấn đề</th>
                        <th className="p-2 w-48">Yêu cầu CL / Trạng thái mới</th>
                        <th className="p-2 w-36 text-center">Ảnh (Cũ / Mới — Storage)</th>
                        <th className="p-2 w-32">Ghi chú</th>
                        <th className="p-2 w-14 text-center">Xóa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {formState.items.map((it, idx) => {
                        const isPending = it.deliveryStatus !== 'Đã nhận mẫu';
                        const rowBg = isPending
                          ? 'bg-slate-50/90'
                          : it.result === 'Đạt'
                          ? 'bg-emerald-50/35'
                          : it.result === 'Cần chỉnh sửa'
                          ? 'bg-amber-50/55'
                          : it.result === 'Không đạt'
                          ? 'bg-rose-50/55'
                          : 'bg-white';
                        const isUploadingOld =
                          uploadingTarget?.itemId === it.id && uploadingTarget?.kind === 'old';
                        const isUploadingNew =
                          uploadingTarget?.itemId === it.id && uploadingTarget?.kind === 'new';

                        return (
                          <tr key={it.id} className={`${rowBg} align-top`}>
                            <td className="p-1.5 text-center font-mono text-slate-500 pt-2.5">{idx + 1}</td>

                            {/* Tên LK Việt + Trung */}
                            <td className="p-1.5 space-y-1">
                              <input
                                type="text"
                                required
                                value={it.partName}
                                onChange={(e) => handleUpdateLineItem(it.id, 'partName', e.target.value)}
                                placeholder="Tên linh kiện (TV)..."
                                className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-bold text-slate-900"
                              />
                              <input
                                type="text"
                                value={it.partNameCn || ''}
                                onChange={(e) => handleUpdateLineItem(it.id, 'partNameCn', e.target.value)}
                                placeholder="名称 (Tên TQ - tùy chọn)"
                                className="w-full px-2 py-1 rounded border border-slate-200 bg-white/80 text-slate-600"
                              />
                            </td>

                            {/* Đơn vị Việt / Trung */}
                            <td className="p-1.5 space-y-1">
                              <select
                                value={UNIT_OPTIONS.includes(it.unit) ? it.unit : 'Cái'}
                                onChange={(e) => handleUpdateLineItem(it.id, 'unit', e.target.value)}
                                className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white"
                              >
                                {UNIT_OPTIONS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={it.unitCn || ''}
                                onChange={(e) => handleUpdateLineItem(it.id, 'unitCn', e.target.value)}
                                placeholder="单位"
                                className="w-full px-1.5 py-1 rounded border border-slate-200 bg-white/80 text-center text-slate-600"
                              />
                            </td>

                            {/* SL gửi & Thực nhận */}
                            <td className="p-1.5 space-y-1">
                              {!isPending ? (
                                <>
                                  <div className="flex items-center gap-1">
                                    <span className="text-[10px] text-slate-500 w-9">Gửi:</span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={it.plannedQty ?? ''}
                                      onChange={(e) =>
                                        handleUpdateLineItem(
                                          it.id,
                                          'plannedQty',
                                          e.target.value === '' ? '' : Number(e.target.value)
                                        )
                                      }
                                      className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white font-mono text-center"
                                    />
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <span className="text-[10px] text-slate-500 w-9">Nhận:</span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={it.receivedQty ?? ''}
                                      onChange={(e) =>
                                        handleUpdateLineItem(
                                          it.id,
                                          'receivedQty',
                                          e.target.value === '' ? '' : Number(e.target.value)
                                        )
                                      }
                                      className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white font-mono text-center font-bold"
                                    />
                                  </div>
                                </>
                              ) : (
                                <input
                                  type="text"
                                  value={it.commonModelNote || ''}
                                  onChange={(e) => handleUpdateLineItem(it.id, 'commonModelNote', e.target.value)}
                                  placeholder="VD: Dùng chung Gogo / Chưa có mẫu"
                                  className="w-full px-2 py-1 rounded border border-amber-300 bg-white text-amber-900"
                                />
                              )}
                            </td>

                            {/* Trạng thái nhận & Kết quả đánh giá */}
                            <td className="p-1.5 space-y-1">
                              <select
                                value={it.deliveryStatus}
                                onChange={(e) =>
                                  handleUpdateLineItem(
                                    it.id,
                                    'deliveryStatus',
                                    e.target.value as PtspSampleItemDeliveryStatus
                                  )
                                }
                                className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white text-[10px] font-semibold"
                              >
                                <option value="Đã nhận mẫu">Đã nhận mẫu</option>
                                <option value="Chưa phát / Chưa có mẫu">Chưa phát mẫu</option>
                                <option value="Dùng chung model khác">Dùng chung model</option>
                              </select>

                              {!isPending && (
                                <select
                                  value={it.result}
                                  onChange={(e) =>
                                    handleUpdateLineItem(it.id, 'result', e.target.value as PtspSampleItemResult)
                                  }
                                  className={`w-full px-1.5 py-1 rounded border font-extrabold text-[11px] ${
                                    it.result === 'Đạt'
                                      ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                                      : it.result === 'Cần chỉnh sửa'
                                      ? 'bg-amber-100 border-amber-400 text-amber-900'
                                      : it.result === 'Không đạt'
                                      ? 'bg-rose-100 border-rose-400 text-rose-900'
                                      : 'bg-white border-slate-300 text-slate-600'
                                  }`}
                                >
                                  <option value="Đạt">Đạt</option>
                                  <option value="Cần chỉnh sửa">Cần chỉnh sửa</option>
                                  <option value="Không đạt">Không đạt</option>
                                  <option value="Chưa đánh giá">Chưa đánh giá</option>
                                </select>
                              )}
                            </td>

                            {/* Nội dung đánh giá */}
                            <td className="p-1.5">
                              <textarea
                                rows={2}
                                value={it.evaluationContent}
                                onChange={(e) => handleUpdateLineItem(it.id, 'evaluationContent', e.target.value)}
                                placeholder="VD: Đạt / Dài cần rút ngắn / Sai thứ tự giắc..."
                                className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                              />
                            </td>

                            {/* Yêu cầu chất lượng / Trạng thái mới */}
                            <td className="p-1.5">
                              <textarea
                                rows={2}
                                value={it.qualityRequirement || ''}
                                onChange={(e) => handleUpdateLineItem(it.id, 'qualityRequirement', e.target.value)}
                                placeholder="Yêu cầu chỉnh sửa đưa lên BBXN (nếu có)..."
                                className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                              />
                            </td>

                            {/* 2 nhóm Ảnh Firebase Storage: Cũ & Mới */}
                            <td className="p-1.5 space-y-1.5">
                              {/* Ảnh mẫu (Cũ) */}
                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  disabled={Boolean(uploadingTarget)}
                                  onClick={() => triggerItemImageUpload(it.id, 'old')}
                                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  title="Tải ảnh mẫu thực tế (trạng thái cũ) lên Firebase Storage"
                                >
                                  {isUploadingOld ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Camera className="w-3 h-3" />
                                  )}
                                  <span>Mẫu ({it.imagesOld.length})</span>
                                </button>
                                {it.imagesOld.map((u, i) => (
                                  <div key={i} className="relative group">
                                    <img
                                      src={u}
                                      alt=""
                                      onClick={() =>
                                        setLightboxState({ images: it.imagesOld, index: i, caption: `${it.partName} — Ảnh mẫu (Cũ)` })
                                      }
                                      className="w-8 h-8 object-cover rounded border border-slate-300 cursor-pointer"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveItemImage(it.id, 'old', i)}
                                      className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>

                              {/* Ảnh yêu cầu (Mới) */}
                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  disabled={Boolean(uploadingTarget)}
                                  onClick={() => triggerItemImageUpload(it.id, 'new')}
                                  className="px-1.5 py-0.5 rounded bg-sky-700 hover:bg-sky-800 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  title="Tải ảnh yêu cầu / trạng thái mới lên Firebase Storage"
                                >
                                  {isUploadingNew ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Camera className="w-3 h-3" />
                                  )}
                                  <span>Y/C ({it.imagesNew.length})</span>
                                </button>
                                {it.imagesNew.map((u, i) => (
                                  <div key={i} className="relative group">
                                    <img
                                      src={u}
                                      alt=""
                                      onClick={() =>
                                        setLightboxState({ images: it.imagesNew, index: i, caption: `${it.partName} — Ảnh yêu cầu (Mới)` })
                                      }
                                      className="w-8 h-8 object-cover rounded border border-sky-300 cursor-pointer"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveItemImage(it.id, 'new', i)}
                                      className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </td>

                            {/* Ghi chú */}
                            <td className="p-1.5">
                              <textarea
                                rows={2}
                                value={it.note || ''}
                                onChange={(e) => handleUpdateLineItem(it.id, 'note', e.target.value)}
                                placeholder="VD: Dài 330mm, 28 răng..."
                                className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
                              />
                            </td>

                            {/* Thao tác dòng */}
                            <td className="p-1.5 text-center">
                              <div className="flex flex-col items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateLineItem(it)}
                                  title="Nhân bản dòng này"
                                  className="p-1 rounded hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLineItem(it.id)}
                                  title="Xóa dòng"
                                  className="p-1 rounded hover:bg-rose-50 text-rose-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Thanh thêm nhanh cuối bảng */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddLineItem('Đã nhận mẫu')}
                      className="px-3 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Thêm dòng linh kiện</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddLineItem('Dùng chung model khác')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Thêm LK dùng chung</span>
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Số hạng mục sẽ tự động lên <strong>Biên bản xác nhận (Sheet 2)</strong>:{' '}
                    <span className="font-mono font-black text-rose-700">{formStats.confirmCount}</span>
                  </div>
                </div>
              </div>

              {/* Ghi chú chung */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Ghi chú chung của phiếu (tùy chọn)</label>
                <input
                  type="text"
                  value={formState.generalNotes || ''}
                  onChange={(e) => setFormState((p) => ({ ...p, generalNotes: e.target.value }))}
                  placeholder="Lưu ý chung về tiến độ gửi mẫu bổ sung, báo giá tổng thể..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-base sm:text-sm"
                />
              </div>
            </div>

            {/* Footer Modal */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-slate-200 bg-white shrink-0">
              <div className="text-xs text-slate-500 hidden sm:block">
                Đồng bộ Cloud Realtime &amp; sao lưu tự động • Ảnh mẫu lưu sắc nét trên Firebase Storage.
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-xs cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={Boolean(uploadingTarget)}
                  className="min-h-[44px] sm:min-h-0 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{editingId ? 'Lưu cập nhật phiếu' : 'Lưu phiếu đánh giá'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL XEM CHI TIẾT PHIẾU (2 TAB: DANH SÁCH LK | BBXN VIỆT-TRUNG) ==================== */}
      {viewingRecord && (() => {
        const rec = normalizePtspSampleEvaluation(viewingRecord);
        const received = rec.items.filter((i) => i.deliveryStatus === 'Đã nhận mẫu');
        const pending = rec.items.filter((i) => i.deliveryStatus !== 'Đã nhận mẫu');
        const confirmItems = getActionableConfirmItems(rec.items);

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl w-full sm:max-w-6xl max-h-[92dvh] flex flex-col overflow-hidden">
              {/* Header */}
              <div className="flex items-start justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 shrink-0">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-black text-indigo-700">{rec.id}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold">
                      {rec.modelName}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-xs font-bold">
                      NCC: {rec.supplierName}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-xs font-extrabold ${getConclusionMeta(rec.overallConclusion).badgeClass}`}>
                      {rec.overallConclusion}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 mt-0.5">{rec.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingRecord(null)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Thanh chuyển 2 Sheet xem trực tiếp */}
              <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 px-4 sm:px-5 py-2.5 bg-slate-100 border-b border-slate-200 shrink-0 overflow-x-auto whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => setViewDetailTab('list')}
                  className={`shrink-0 min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                    viewDetailTab === 'list' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sheet 1: Danh sách đánh giá LK ({rec.items.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewDetailTab('bbxn')}
                  className={`shrink-0 min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                    viewDetailTab === 'bbxn' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sheet 2: BBXN Việt–Trung ({confirmItems.length} sửa)
                </button>
              </div>

              {/* Nội dung chi tiết */}
              <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
                {viewDetailTab === 'list' ? (
                  <div className="space-y-4">
                    {/* Mobile Card View (<768px) — Sheet 1 Received */}
                    <div className="md:hidden space-y-2.5">
                      {received.map((it, idx) => (
                        <div
                          key={it.id}
                          className={`p-3.5 rounded-xl border space-y-2 ${
                            it.result === 'Cần chỉnh sửa'
                              ? 'bg-amber-50/60 border-amber-300'
                              : it.result === 'Không đạt'
                              ? 'bg-rose-50/60 border-rose-300'
                              : 'bg-slate-50/70 border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-xs font-mono text-slate-500 mr-1.5">#{idx + 1}</span>
                              <span className="text-sm font-extrabold text-slate-900">{it.partName}</span>
                              {it.partNameCn && <div className="text-xs text-slate-600">{it.partNameCn}</div>}
                            </div>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded font-extrabold text-xs ${
                                it.result === 'Đạt'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : it.result === 'Cần chỉnh sửa'
                                  ? 'bg-amber-100 text-amber-800'
                                  : it.result === 'Không đạt'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {it.result}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                            <span>ĐVT: <strong>{it.unit}{it.unitCn ? ` / ${it.unitCn}` : ''}</strong></span>
                            <span>• Gửi: <strong className="font-mono">{it.plannedQty ?? '—'}</strong></span>
                            <span>• Nhận: <strong className="font-mono">{it.receivedQty ?? '—'}</strong></span>
                          </div>
                          <div className="text-sm text-slate-800 whitespace-pre-line">
                            {it.evaluationContent || (it.result === 'Đạt' ? 'Đạt' : '—')}
                          </div>
                          {it.qualityRequirement && (
                            <div className="text-xs text-indigo-800 font-semibold whitespace-pre-line bg-indigo-50/70 border border-indigo-200 rounded-lg p-2">
                              Y/C mới: {it.qualityRequirement}
                            </div>
                          )}
                          {it.note && <div className="text-xs text-slate-600 whitespace-pre-line">Ghi chú: {it.note}</div>}
                          {(it.imagesOld.length > 0 || it.imagesNew.length > 0) && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {it.imagesOld.map((u, i) => (
                                <img
                                  key={`o-${i}`}
                                  src={u}
                                  alt=""
                                  onClick={() => setLightboxState({ images: it.imagesOld, index: i, caption: `${it.partName} — Ảnh mẫu (Cũ)` })}
                                  className="w-14 h-14 object-cover rounded-lg border border-slate-300 cursor-pointer"
                                />
                              ))}
                              {it.imagesNew.map((u, i) => (
                                <img
                                  key={`n-${i}`}
                                  src={u}
                                  alt=""
                                  onClick={() => setLightboxState({ images: it.imagesNew, index: i, caption: `${it.partName} — Ảnh yêu cầu (Mới)` })}
                                  className="w-14 h-14 object-cover rounded-lg border-2 border-sky-400 cursor-pointer"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table View (>=768px) — Sheet 1 Received */}
                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 text-xs">
                          <tr>
                            <th className="p-2 w-10 text-center">STT</th>
                            <th className="p-2">名称 (TQ)</th>
                            <th className="p-2">Tên LK</th>
                            <th className="p-2 text-center">ĐVT</th>
                            <th className="p-2 text-center">SL</th>
                            <th className="p-2 text-center">
                              Thực nhận {rec.receivedDate ? formatDayMonthVn(rec.receivedDate) : ''}
                            </th>
                            <th className="p-2 text-center">Ảnh mẫu (Cũ)</th>
                            <th className="p-2 text-center">Ảnh Y/C (Mới)</th>
                            <th className="p-2 text-center">Kết quả</th>
                            <th className="p-2">Đánh giá &amp; Yêu cầu CL</th>
                            <th className="p-2">Ghi chú</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {received.map((it, idx) => (
                            <tr
                              key={it.id}
                              className={
                                it.result === 'Cần chỉnh sửa'
                                  ? 'bg-amber-50/60'
                                  : it.result === 'Không đạt'
                                  ? 'bg-rose-50/60'
                                  : 'hover:bg-slate-50'
                              }
                            >
                              <td className="p-2 text-center font-mono text-slate-500">{idx + 1}</td>
                              <td className="p-2 text-slate-600">{it.partNameCn || '—'}</td>
                              <td className="p-2 font-bold text-slate-900">{it.partName}</td>
                              <td className="p-2 text-center">
                                {it.unit}
                                {it.unitCn ? ` / ${it.unitCn}` : ''}
                              </td>
                              <td className="p-2 text-center font-mono">{it.plannedQty ?? '—'}</td>
                              <td className="p-2 text-center font-mono font-bold">{it.receivedQty ?? '—'}</td>
                              <td className="p-2">
                                <div className="flex flex-wrap justify-center gap-1">
                                  {it.imagesOld.length === 0 ? (
                                    <span className="text-slate-300">—</span>
                                  ) : (
                                    it.imagesOld.map((u, i) => (
                                      <img
                                        key={i}
                                        src={u}
                                        alt=""
                                        onClick={() =>
                                          setLightboxState({ images: it.imagesOld, index: i, caption: `${it.partName} — Ảnh mẫu (Cũ)` })
                                        }
                                        className="w-10 h-10 object-cover rounded border border-slate-200 cursor-pointer hover:ring-2 hover:ring-indigo-400"
                                      />
                                    ))
                                  )}
                                </div>
                              </td>
                              <td className="p-2">
                                <div className="flex flex-wrap justify-center gap-1">
                                  {it.imagesNew.length === 0 ? (
                                    <span className="text-slate-300">—</span>
                                  ) : (
                                    it.imagesNew.map((u, i) => (
                                      <img
                                        key={i}
                                        src={u}
                                        alt=""
                                        onClick={() =>
                                          setLightboxState({ images: it.imagesNew, index: i, caption: `${it.partName} — Ảnh yêu cầu (Mới)` })
                                        }
                                        className="w-10 h-10 object-cover rounded border border-sky-200 cursor-pointer hover:ring-2 hover:ring-sky-400"
                                      />
                                    ))
                                  )}
                                </div>
                              </td>
                              <td className="p-2 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                                    it.result === 'Đạt'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : it.result === 'Cần chỉnh sửa'
                                      ? 'bg-amber-100 text-amber-800'
                                      : it.result === 'Không đạt'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {it.result}
                                </span>
                              </td>
                              <td className="p-2 whitespace-pre-line">
                                <div>{it.evaluationContent || (it.result === 'Đạt' ? 'Đạt' : '—')}</div>
                                {it.qualityRequirement && (
                                  <div className="mt-1 text-indigo-800 font-semibold">
                                    Y/C mới: {it.qualityRequirement}
                                  </div>
                                )}
                              </td>
                              <td className="p-2 text-slate-600 whitespace-pre-line">{it.note || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {pending.length > 0 && (
                      <div className="space-y-2">
                        <div className="font-black text-amber-900 bg-amber-100 border border-amber-300 rounded-lg px-3 py-1.5">
                          未发配件 / Những linh kiện chưa phát &amp; Dùng chung model khác ({pending.length})
                        </div>
                        {/* Mobile Card View (<768px) — Pending */}
                        <div className="md:hidden space-y-2">
                          {pending.map((it, idx) => (
                            <div key={it.id} className="p-3 rounded-xl border border-amber-200 bg-amber-50/40 space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="text-sm font-bold text-slate-900">
                                  #{idx + 1} {it.partName}
                                </div>
                                <span className="text-xs text-slate-600 shrink-0">{it.unit}</span>
                              </div>
                              {it.partNameCn && <div className="text-xs text-slate-600">{it.partNameCn}</div>}
                              <div className="text-xs font-semibold text-amber-800">{it.commonModelNote || it.deliveryStatus}</div>
                              {it.note && <div className="text-xs text-slate-600">{it.note}</div>}
                            </div>
                          ))}
                        </div>
                        {/* Desktop Table View (>=768px) — Pending */}
                        <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                          <table className="w-full text-xs text-left">
                            <thead className="bg-slate-100 text-slate-700 text-[11px]">
                              <tr>
                                <th className="p-2 w-10 text-center">STT</th>
                                <th className="p-2">名称 (TQ)</th>
                                <th className="p-2">Tên LK</th>
                                <th className="p-2 text-center">ĐVT</th>
                                <th className="p-2">Trạng thái / Dùng chung</th>
                                <th className="p-2">Ghi chú</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {pending.map((it, idx) => (
                                <tr key={it.id}>
                                  <td className="p-2 text-center font-mono text-slate-500">{idx + 1}</td>
                                  <td className="p-2 text-slate-600">{it.partNameCn || '—'}</td>
                                  <td className="p-2 font-bold text-slate-800">{it.partName}</td>
                                  <td className="p-2 text-center">{it.unit}</td>
                                  <td className="p-2 font-semibold text-amber-800">
                                    {it.commonModelNote || it.deliveryStatus}
                                  </td>
                                  <td className="p-2 text-slate-600">{it.note || '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* TAB 2: XEM TRỰC TIẾP BIÊN BẢN XÁC NHẬN VIỆT-TRUNG */
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-wrap justify-between gap-2">
                      <div>
                        <div className="font-black text-indigo-900">
                          BIÊN BẢN XÁC NHẬN LINH KIỆN / 零部件确认记录
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Bên A: Công ty TNHH Xe điện DK Việt Nhật ({rec.evaluator}) • Bên B: {rec.supplierName}
                        </div>
                      </div>
                      <div className="text-right font-mono text-xs text-slate-700">
                        <div>Mã BB: <strong>{rec.id}</strong></div>
                        <div>Ngày lập: {formatDateVn(rec.evaluationDate)}</div>
                      </div>
                    </div>

                    {/* Mobile Card View (<768px) — Sheet 2 BBXN */}
                    <div className="md:hidden space-y-2.5">
                      {confirmItems.length === 0 ? (
                        <div className="p-6 text-center text-emerald-700 font-bold border border-emerald-200 rounded-xl bg-emerald-50/40">
                          Tất cả linh kiện mẫu đã đánh giá đều ĐẠT — không có hạng mục cần lập biên bản chỉnh sửa.
                        </div>
                      ) : (
                        confirmItems.map((it, idx) => (
                          <div key={it.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                            <div>
                              <span className="text-xs font-mono text-slate-500 mr-1.5">#{idx + 1}</span>
                              <span className="text-sm font-extrabold text-slate-900">{it.partName}</span>
                              {it.partNameCn && <div className="text-xs text-slate-600">{it.partNameCn}</div>}
                            </div>
                            <div className="text-sm text-slate-800 whitespace-pre-line">
                              <strong>Nội dung:</strong> {it.evaluationContent || it.result}
                            </div>
                            <div className="text-sm font-semibold text-indigo-900 whitespace-pre-line bg-indigo-50/70 border border-indigo-200 rounded-lg p-2">
                              <strong>Yêu cầu CL / Trạng thái mới:</strong> {it.qualityRequirement || '—'}
                            </div>
                            {(it.imagesOld.length > 0 || it.imagesNew.length > 0) && (
                              <div className="flex flex-wrap gap-2">
                                {it.imagesOld.map((u, i) => (
                                  <img
                                    key={`old-${i}`}
                                    src={u}
                                    alt=""
                                    onClick={() => setLightboxState({ images: it.imagesOld, index: i, caption: `${it.partName} — Trạng thái cũ` })}
                                    className="w-16 h-16 object-cover rounded-lg border border-slate-300 cursor-pointer"
                                  />
                                ))}
                                {it.imagesNew.map((u, i) => (
                                  <img
                                    key={`new-${i}`}
                                    src={u}
                                    alt=""
                                    onClick={() => setLightboxState({ images: it.imagesNew, index: i, caption: `${it.partName} — Trạng thái mới` })}
                                    className="w-16 h-16 object-cover rounded-lg border-2 border-sky-400 cursor-pointer"
                                  />
                                ))}
                              </div>
                            )}
                            {it.note && <div className="text-xs text-slate-600 whitespace-pre-line">Ghi chú: {it.note}</div>}
                          </div>
                        ))
                      )}
                    </div>

                    {/* Desktop Table View (>=768px) — Sheet 2 BBXN */}
                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-100 border-b-2 border-slate-300 text-slate-700 text-xs">
                          <tr>
                            <th className="p-2.5 w-10 text-center">STT / 序号</th>
                            <th className="p-2.5 w-44">Tên linh kiện / 零部件名称</th>
                            <th className="p-2.5">Nội dung / 内容</th>
                            <th className="p-2.5 w-40 text-center">Trạng thái cũ / 原始状态</th>
                            <th className="p-2.5">Yêu cầu CL / Trạng thái mới / 质量要求</th>
                            <th className="p-2.5 w-32">Ghi chú / 备注</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {confirmItems.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="p-6 text-center text-emerald-700 font-bold">
                                Tất cả linh kiện mẫu đã đánh giá đều ĐẠT — không có hạng mục cần lập biên bản chỉnh sửa.
                              </td>
                            </tr>
                          ) : (
                            confirmItems.map((it, idx) => (
                              <tr key={it.id} className="hover:bg-slate-50">
                                <td className="p-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                                <td className="p-2.5">
                                  <div className="font-bold text-slate-900">{it.partName}</div>
                                  {it.partNameCn && <div className="text-[11px] text-slate-500">{it.partNameCn}</div>}
                                </td>
                                <td className="p-2.5 whitespace-pre-line text-slate-800">
                                  {it.evaluationContent || it.result}
                                </td>
                                <td className="p-2.5">
                                  <div className="flex flex-wrap justify-center gap-1">
                                    {it.imagesOld.length === 0 ? (
                                      <span className="text-slate-300">—</span>
                                    ) : (
                                      it.imagesOld.map((u, i) => (
                                        <img
                                          key={i}
                                          src={u}
                                          alt=""
                                          onClick={() =>
                                            setLightboxState({ images: it.imagesOld, index: i, caption: `${it.partName} — Trạng thái cũ` })
                                          }
                                          className="w-16 h-16 object-cover rounded-lg border border-slate-200 cursor-pointer"
                                        />
                                      ))
                                    )}
                                  </div>
                                </td>
                                <td className="p-2.5 space-y-1.5">
                                  <div className="whitespace-pre-line font-semibold text-indigo-900">
                                    {it.qualityRequirement || '—'}
                                  </div>
                                  {it.imagesNew.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {it.imagesNew.map((u, i) => (
                                        <img
                                          key={i}
                                          src={u}
                                          alt=""
                                          onClick={() =>
                                            setLightboxState({ images: it.imagesNew, index: i, caption: `${it.partName} — Trạng thái mới` })
                                          }
                                          className="w-16 h-16 object-cover rounded-lg border border-sky-300 cursor-pointer"
                                        />
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td className="p-2.5 text-slate-600 whitespace-pre-line">{it.note || '—'}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Modal chi tiết */}
              <div className="flex flex-wrap items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t border-slate-200 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    exportPtspSampleSheetToExcel(rec);
                    triggerToast?.(`Đã xuất file Excel chuẩn mẫu cho phiếu ${rec.id}`, 'success');
                  }}
                  className="min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintSheet(rec, 'list')}
                  className="min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-lg bg-slate-700 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In DS LK</span>
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenPrintMenuKey((prev) =>
                        prev === `modal:${rec.id}` ? null : `modal:${rec.id}`
                      )
                    }
                    className="min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-black text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>In Biên bản</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                  </button>
                  {openPrintMenuKey === `modal:${rec.id}` && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setOpenPrintMenuKey(null)}
                      />
                      <div className="absolute left-0 sm:left-auto sm:right-0 bottom-full mb-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-xl py-1 z-40">
                        <div className="px-3 py-1 text-xs font-black uppercase text-slate-400 border-b border-slate-100">
                          Chọn phiên bản in BBXN
                        </div>
                        {BBXN_PRINT_LANG_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setOpenPrintMenuKey(null);
                              handlePrintSheet(rec, 'bbxn', opt.value);
                            }}
                            className="w-full text-left px-3 py-2.5 sm:py-2 hover:bg-indigo-50 transition cursor-pointer flex flex-col"
                          >
                            <span className="text-xs font-extrabold text-slate-800">{opt.label}</span>
                            <span className="text-xs text-slate-500">{opt.sub}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setViewingRecord(null);
                      openEditModal(rec);
                    }}
                    className="min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Chỉnh sửa</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== LIGHTBOX PHÓNG TO ẢNH ==================== */}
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
                      ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length }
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
                    prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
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
              className="max-w-full max-h-[80vh] rounded-xl shadow-2xl object-contain"
            />
            <div className="text-xs font-mono text-white/90 text-center">
              {lightboxState.caption ? `${lightboxState.caption} • ` : ''}
              Ảnh {lightboxState.index + 1} / {lightboxState.images.length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PtspSampleEvaluationsTab;
