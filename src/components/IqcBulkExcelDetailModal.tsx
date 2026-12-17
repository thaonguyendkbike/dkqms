import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  Layers,
  PlusCircle,
  Search,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import { IQCRecord } from '../qualityTestData';
import { Supplier } from '../types';
import { getLocalDmy } from '../utils/dateUtils';
import {
  applyIqcItemsToRecord,
  EcountBulkMatchedEntry,
  EcountBulkParseResult,
  matchBulkEcountVouchersToIqc,
  normalizeRecordDateDmy,
  parseEcountBulkDetailTsv,
  parseEcountBulkDetailWorkbook,
} from '../utils/iqcLineItems';

interface IqcBulkExcelDetailModalProps {
  open: boolean;
  onClose: () => void;
  iqcRecords: IQCRecord[];
  suppliers: Supplier[];
  onApplyRecords: (updatedRecords: IQCRecord[], summaryMsg: string) => void;
}

const MATCH_BADGE: Record<EcountBulkMatchedEntry['matchReason'], { label: string; cls: string }> = {
  exact_date_content: { label: 'Khớp Ngày + Nội dung', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pnk_match: { label: 'Khớp mã PNK', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  date_supplier_qty: { label: 'Khớp Ngày + NCC + SL', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
  new: { label: 'Phiếu mới', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const normalizeStr = (s: string | undefined | null) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[\s,.\-_()\[\]/\\]+/g, '')
    .trim();

export default function IqcBulkExcelDetailModal({
  open,
  onClose,
  iqcRecords,
  suppliers,
  onApplyRecords,
}: IqcBulkExcelDetailModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [fileName, setFileName] = useState<string>('');
  const [pasteText, setPasteText] = useState<string>('');
  const [parseResult, setParseResult] = useState<EcountBulkParseResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [createNewIfUnmatched, setCreateNewIfUnmatched] = useState<boolean>(true);
  const [overwriteExistingItems, setOverwriteExistingItems] = useState<boolean>(false);
  const [filterMode, setFilterMode] = useState<'all' | 'matched' | 'new' | 'has_items'>('all');
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [showAllRows, setShowAllRows] = useState<boolean>(false);

  const matchedEntries = useMemo<EcountBulkMatchedEntry[]>(() => {
    if (!parseResult || parseResult.vouchers.length === 0) return [];
    return matchBulkEcountVouchersToIqc(parseResult.vouchers, iqcRecords);
  }, [parseResult, iqcRecords]);

  const stats = useMemo(() => {
    let matchedWillUpdate = 0;
    let matchedDateRepairOnly = 0;
    let matchedSkippedHasItems = 0;
    let newCount = 0;
    let missingDateCount = 0;
    matchedEntries.forEach((e) => {
      if (!e.voucher.date) missingDateCount++;
      if (e.matchedRecordId) {
        if (e.alreadyHasItems && !overwriteExistingItems) {
          const existingHasValidDate = Boolean(normalizeRecordDateDmy(e.matchedRecord?.date));
          if (!existingHasValidDate && e.voucher.date) {
            matchedDateRepairOnly++;
          } else {
            matchedSkippedHasItems++;
          }
        } else {
          matchedWillUpdate++;
        }
      } else {
        newCount++;
      }
    });
    return {
      totalVouchers: matchedEntries.length,
      matchedTotal: matchedWillUpdate + matchedDateRepairOnly + matchedSkippedHasItems,
      matchedWillUpdate,
      matchedDateRepairOnly,
      matchedSkippedHasItems,
      newCount,
      missingDateCount,
      willApplyTotal: matchedWillUpdate + matchedDateRepairOnly + (createNewIfUnmatched ? newCount : 0),
    };
  }, [matchedEntries, overwriteExistingItems, createNewIfUnmatched]);

  const filteredEntries = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    return matchedEntries.filter((e) => {
      if (filterMode === 'matched' && !e.matchedRecordId) return false;
      if (filterMode === 'new' && e.matchedRecordId) return false;
      if (filterMode === 'has_items' && !e.alreadyHasItems) return false;
      if (!q) return true;
      return (
        e.voucher.voucherKey.toLowerCase().includes(q) ||
        e.voucher.supplierName.toLowerCase().includes(q) ||
        e.voucher.content.toLowerCase().includes(q) ||
        (e.matchedRecordId || '').toLowerCase().includes(q) ||
        e.voucher.items.some(
          (it) =>
            it.partCode.toLowerCase().includes(q) ||
            it.partName.toLowerCase().includes(q)
        )
      );
    });
  }, [matchedEntries, filterMode, searchKeyword]);

  if (!open) return null;

  const handleFileSelected = async (file?: File) => {
    if (!file) return;
    setErrorMsg('');
    setFileName(file.name);
    setShowAllRows(false);
    try {
      const buf = await file.arrayBuffer();
      const res = parseEcountBulkDetailWorkbook(buf);
      if (res.vouchers.length === 0) {
        setParseResult(null);
        setErrorMsg(
          'Không nhận diện được dòng linh kiện hợp lệ trong file Excel. Vui lòng kiểm tra file có các cột: Ngày | Mã mặt hàng | Tên mặt hàng | Thông số | Đơn vị | Số lượng | ... | Tên khách hàng/nhà cung cấp | Nội dung.'
        );
        return;
      }
      setParseResult(res);
    } catch (err: any) {
      console.error('[IQC Bulk Excel Import Error]:', err);
      setParseResult(null);
      setErrorMsg(`Lỗi đọc file Excel: ${err?.message || String(err)}`);
    }
  };

  const handleParsePasteText = (text: string) => {
    setPasteText(text);
    setErrorMsg('');
    setShowAllRows(false);
    if (!text.trim()) {
      setParseResult(null);
      return;
    }
    const res = parseEcountBulkDetailTsv(text);
    if (res.vouchers.length === 0) {
      setParseResult(null);
      setErrorMsg('Không nhận diện được dòng chi tiết linh kiện hợp lệ từ nội dung dán.');
      return;
    }
    setParseResult(res);
  };

  const findSupplierMatch = (supName: string): { id: string; name: string } => {
    const clean = (supName || '').trim();
    if (!clean) return { id: '', name: 'Chưa xác định' };
    const normTarget = normalizeStr(clean);
    const matched = suppliers.find((s) => {
      const nName = normalizeStr(s.name);
      const nId = normalizeStr(s.id);
      if (!nName && !nId) return false;
      if (nId && normTarget === nId) return true;
      if (nName && (nName === normTarget || nName.includes(normTarget) || normTarget.includes(nName))) return true;
      return false;
    });
    if (matched) return { id: matched.id, name: matched.name };
    return { id: '', name: clean };
  };

  const handleApply = () => {
    if (!parseResult || stats.willApplyTotal === 0) return;

    const updatesById = new Map<string, EcountBulkMatchedEntry>();
    const dateRepairOnlyById = new Map<string, string>();
    const newEntries: EcountBulkMatchedEntry[] = [];

    matchedEntries.forEach((entry) => {
      if (entry.matchedRecordId) {
        if (!entry.alreadyHasItems || overwriteExistingItems) {
          updatesById.set(entry.matchedRecordId, entry);
        } else if (!normalizeRecordDateDmy(entry.matchedRecord?.date) && entry.voucher.date) {
          dateRepairOnlyById.set(entry.matchedRecordId, entry.voucher.date);
        }
      } else if (createNewIfUnmatched) {
        newEntries.push(entry);
      }
    });

    const updatedExisting = iqcRecords.map((rec) => {
      const match = updatesById.get(rec.id);
      if (match) {
        const withItems = applyIqcItemsToRecord(rec, match.voucher.items);
        const cleanDate = match.voucher.date || normalizeRecordDateDmy(withItems.date) || withItems.date;
        return {
          ...withItems,
          date: cleanDate,
          ecountVoucherNo: withItems.ecountVoucherNo || match.voucher.ecountVoucherNo || undefined,
        };
      }
      const repairDate = dateRepairOnlyById.get(rec.id);
      if (repairDate) {
        return {
          ...rec,
          date: repairDate,
        };
      }
      return rec;
    });

    const batchTs = Date.now();
    const fallbackTodayDmy = getLocalDmy();
    const createdRecords: IQCRecord[] = newEntries.map((entry, idx) => {
      const v = entry.voucher;
      const sup = findSupplierMatch(v.supplierName);
      const baseRec: IQCRecord = {
        id: `IQC-EC-${batchTs.toString().slice(-6)}-${idx + 1}`,
        date: v.date || fallbackTodayDmy,
        supplierId: sup.id,
        supplierName: sup.name,
        content: v.content || v.voucherKey,
        ecountVoucherNo: v.ecountVoucherNo || undefined,
        totalQty: v.totalQty,
        checkedQty: v.checkedQty,
        checkedBy: v.notePic || 'Trưởng nhóm IQC',
        failedQty: 0,
        defectRate: 0,
        itemSummary: v.content || v.voucherKey,
        result: 'Đạt',
        defectDetail: '',
        imageUrl: '',
      };
      return applyIqcItemsToRecord(baseRec, v.items);
    });

    const nextRecords = [...createdRecords, ...updatedExisting];
    const summaryParts: string[] = [];
    if (updatesById.size > 0) summaryParts.push(`cập nhật chi tiết ${updatesById.size} phiếu đã có`);
    if (dateRepairOnlyById.size > 0) summaryParts.push(`bổ sung lại Ngày cho ${dateRepairOnlyById.size} phiếu bị thiếu ngày`);
    if (createdRecords.length > 0) summaryParts.push(`tạo mới ${createdRecords.length} phiếu`);
    if (stats.matchedSkippedHasItems > 0) summaryParts.push(`giữ nguyên ${stats.matchedSkippedHasItems} phiếu đã có chi tiết`);

    onApplyRecords(
      nextRecords,
      `Đã nạp chi tiết hàng loạt từ Ecount Excel thành công: ${summaryParts.join(', ')} (${parseResult.totalValidLines} dòng linh kiện, đã tự lọc ${parseResult.excludedExpenseLines} dòng L777777777).`
    );

    // Reset state & close
    setParseResult(null);
    setFileName('');
    setPasteText('');
    setErrorMsg('');
    onClose();
  };

  const visibleEntries = showAllRows ? filteredEntries : filteredEntries.slice(0, 120);

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-6xl w-full flex flex-col max-h-[92dvh] border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0f172a] px-4 sm:px-5 py-3.5 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="bg-emerald-600 p-2 rounded-lg text-white shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider font-mono truncate">
                DKBike QLCL • Nạp Hàng Loạt Chi Tiết IQC
              </div>
              <h3 className="text-sm font-extrabold text-white leading-snug">
                Nhập 1 lần toàn bộ Chi tiết Phiếu mua hàng từ Excel Ecount
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white bg-slate-800 p-1.5 rounded-full cursor-pointer transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Input Mode Tabs & Dropzone */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setInputMode('file')}
                className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition cursor-pointer ${
                  inputMode === 'file' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Upload className="w-3.5 h-3.5" /> Tải file Excel (.xlsx / .xls / .csv)
              </button>
              <button
                type="button"
                onClick={() => setInputMode('paste')}
                className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition cursor-pointer ${
                  inputMode === 'paste' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" /> Dán trực tiếp từ Excel (Ctrl+V)
              </button>
            </div>
            <div className="text-[11px] text-slate-500">
              Cột chuẩn Ecount: <span className="font-mono font-semibold text-slate-700">Ngày · Mã mặt hàng · Tên mặt hàng · Thông số · Đơn vị · Số lượng · ... · Nhà cung cấp · Nội dung</span>
            </div>
          </div>

          {inputMode === 'file' ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileSelected(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-white hover:bg-emerald-50/40 rounded-xl px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 cursor-pointer transition"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-800">
                    {fileName ? `Đã chọn: ${fileName}` : 'Bấm để chọn file Excel Ecount hoặc kéo-thả file vào đây'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Tự động gom nhóm từng phiếu theo cột <span className="font-mono font-semibold">Ngày (VD: 02/01/2026 -3)</span> + <span className="font-mono font-semibold">Nội dung PNK</span>, tự loại mã <span className="font-mono">L777777777</span> và tự tính cỡ mẫu AQL.
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold shrink-0">
                Chọn file Excel
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  handleFileSelected(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          ) : (
            <textarea
              value={pasteText}
              onChange={(e) => handleParsePasteText(e.target.value)}
              placeholder="Mở file Excel Ecount → Ctrl+A → Ctrl+C → bấm vào đây và Ctrl+V (hệ thống tự phân tích ngay)..."
              className="w-full h-24 text-base sm:text-sm font-mono bg-white border border-indigo-200 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500"
            />
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Preview & Options */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 min-h-0 bg-white">
          {!parseResult ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Layers className="w-10 h-10 mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-500">Chưa có dữ liệu xem trước</p>
              <p className="text-xs max-w-lg mx-auto">
                Chọn file Excel xuất từ Ecount (Tình hình mua hàng / Chi tiết mua hàng). Hệ thống sẽ tự ghép chi tiết linh kiện vào đúng các phiếu IQC đã nhập trước đó mà không cần mở sửa từng phiếu.
              </p>
            </div>
          ) : (
            <>
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Tổng phiếu tách được</div>
                  <div className="text-lg font-black text-slate-800">{stats.totalVouchers.toLocaleString('vi-VN')} phiếu</div>
                  <div className="text-[10px] text-slate-500">
                    {parseResult.totalValidLines.toLocaleString('vi-VN')} dòng LK · lọc {parseResult.excludedExpenseLines} L777777777
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-emerald-700">Khớp phiếu IQC đã có</div>
                  <div className="text-lg font-black text-emerald-800">{stats.matchedTotal.toLocaleString('vi-VN')} phiếu</div>
                  <div className="text-[10px] text-emerald-700">
                    Sẽ điền: {stats.matchedWillUpdate}{stats.matchedDateRepairOnly > 0 ? ` · bổ sung ngày: ${stats.matchedDateRepairOnly}` : ''} · giữ nguyên: {stats.matchedSkippedHasItems}
                  </div>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-blue-700">Phiếu mới chưa có</div>
                  <div className="text-lg font-black text-blue-800">{stats.newCount.toLocaleString('vi-VN')} phiếu</div>
                  <div className="text-[10px] text-blue-700">
                    {createNewIfUnmatched ? 'Sẽ tự tạo mới kèm chi tiết' : 'Bỏ qua (chỉ nạp phiếu đã có)'}
                  </div>
                </div>
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-indigo-700">Sẽ áp dụng ngay</div>
                  <div className="text-lg font-black text-indigo-900">{stats.willApplyTotal.toLocaleString('vi-VN')} phiếu</div>
                  <div className="text-[10px] text-indigo-700">Đồng bộ Cloud 1 lần duy nhất</div>
                </div>
              </div>

              {/* Options + Search */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={createNewIfUnmatched}
                      onChange={(e) => setCreateNewIfUnmatched(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Tự tạo phiếu mới cho các phiếu chưa có ({stats.newCount})
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={overwriteExistingItems}
                      onChange={(e) => setOverwriteExistingItems(e.target.checked)}
                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                    />
                    Ghi đè phiếu đã có chi tiết ({matchedEntries.filter((e) => e.alreadyHasItems).length})
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                  {(['all', 'matched', 'new', 'has_items'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFilterMode(m)}
                      className={`min-h-[36px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-md text-xs sm:text-[11px] font-bold cursor-pointer border transition ${
                        filterMode === m
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m === 'all' ? 'Tất cả' : m === 'matched' ? 'Đã khớp' : m === 'new' ? 'Phiếu mới' : 'Đã có chi tiết'}
                    </button>
                  ))}
                  <div className="relative w-full sm:w-48">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      placeholder="Tìm PNK, NCC, mã hàng..."
                      className="w-full pl-8 pr-2.5 py-2 sm:py-1 text-base sm:text-sm bg-white border border-slate-200 rounded-lg sm:rounded-md focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* Mobile Preview Cards (<768px) */}
              <div className="md:hidden space-y-2.5">
                {visibleEntries.map((entry, idx) => {
                  const v = entry.voucher;
                  const badge = MATCH_BADGE[entry.matchReason];
                  const isSkipped =
                    (Boolean(entry.matchedRecordId) && entry.alreadyHasItems && !overwriteExistingItems) ||
                    (!entry.matchedRecordId && !createNewIfUnmatched);
                  return (
                    <div
                      key={`m-${v.voucherKey}-${idx}`}
                      className={`rounded-xl border p-3 space-y-1.5 ${isSkipped ? 'opacity-55 bg-slate-50 border-slate-200' : 'bg-white border-slate-200'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-slate-400">#{idx + 1}</span>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-bold ${badge.cls}`}>
                            {entry.matchedRecordId ? <CheckCircle2 className="w-3 h-3" /> : <PlusCircle className="w-3 h-3" />}
                            {badge.label}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-700 shrink-0">{v.date || '--'}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900">{v.supplierName || '—'}</div>
                      <div className="text-xs text-slate-700 line-clamp-2">{v.content || '—'}</div>
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 text-xs font-mono">
                        <span className="font-bold text-indigo-700">{v.items.length} dòng LK</span>
                        <span>•</span>
                        <span className="font-bold text-slate-800">SL: {v.totalQty.toLocaleString('vi-VN')}</span>
                        <span>•</span>
                        <span className="font-bold text-emerald-700">Mẫu: {v.checkedQty.toLocaleString('vi-VN')}</span>
                      </div>
                      {entry.alreadyHasItems && (
                        <div className="text-xs font-bold text-amber-700">
                          {overwriteExistingItems ? 'Sẽ ghi đè chi tiết cũ' : 'Đã có chi tiết (giữ nguyên)'}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredEntries.length > 120 && !showAllRows && (
                  <button
                    type="button"
                    onClick={() => setShowAllRows(true)}
                    className="w-full min-h-[42px] rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-indigo-700 cursor-pointer"
                  >
                    Đang hiện 120/{filteredEntries.length} phiếu — Bấm để xem toàn bộ
                  </button>
                )}
              </div>

              {/* Desktop Preview Table */}
              <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[38vh]">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-slate-100 text-slate-600 text-[10px] uppercase sticky top-0 z-10">
                      <tr>
                        <th className="p-2 w-10 text-center">#</th>
                        <th className="p-2 w-40">Trạng thái khớp</th>
                        <th className="p-2 w-28">Ngày / Số Ecount</th>
                        <th className="p-2 w-52">Nhà cung cấp</th>
                        <th className="p-2">Nội dung PNK & Mặt hàng</th>
                        <th className="p-2 w-16 text-center">Dòng LK</th>
                        <th className="p-2 w-20 text-right">Tổng SL</th>
                        <th className="p-2 w-16 text-right">Mẫu AQL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleEntries.map((entry, idx) => {
                        const v = entry.voucher;
                        const badge = MATCH_BADGE[entry.matchReason];
                        const isSkipped =
                          (Boolean(entry.matchedRecordId) && entry.alreadyHasItems && !overwriteExistingItems) ||
                          (!entry.matchedRecordId && !createNewIfUnmatched);

                        return (
                          <tr key={`${v.voucherKey}-${idx}`} className={isSkipped ? 'opacity-50 bg-slate-50' : 'hover:bg-slate-50/70'}>
                            <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
                            <td className="p-2">
                              <div className="flex flex-col gap-0.5">
                                <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold w-fit ${badge.cls}`}>
                                  {entry.matchedRecordId ? <CheckCircle2 className="w-3 h-3" /> : <PlusCircle className="w-3 h-3" />}
                                  {badge.label}
                                </span>
                                {entry.matchedRecordId && (
                                  <span className="text-[10px] font-mono text-slate-500">{entry.matchedRecordId}</span>
                                )}
                                {entry.alreadyHasItems && (
                                  <span className="text-[9.5px] font-bold text-amber-700">
                                    {overwriteExistingItems ? 'Sẽ ghi đè chi tiết cũ' : 'Đã có chi tiết (giữ nguyên)'}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="p-2 font-mono text-[10.5px] text-slate-700 whitespace-nowrap">
                              <div className="font-bold">{v.date || '--'}</div>
                              <div className="text-[9.5px] text-slate-400">{v.voucherKey}</div>
                            </td>
                            <td className="p-2 font-semibold text-slate-800">{v.supplierName || '—'}</td>
                            <td className="p-2">
                              <div className="font-semibold text-slate-800 line-clamp-1">{v.content || '—'}</div>
                              <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">
                                {v.items
                                  .slice(0, 3)
                                  .map((it) => `${it.partCode} (${it.qty})`)
                                  .join(' · ')}
                                {v.items.length > 3 ? ` +${v.items.length - 3} mã khác` : ''}
                              </div>
                            </td>
                            <td className="p-2 text-center font-mono font-bold text-indigo-700">{v.items.length}</td>
                            <td className="p-2 text-right font-mono font-bold text-slate-800">{v.totalQty.toLocaleString('vi-VN')}</td>
                            <td className="p-2 text-right font-mono font-bold text-emerald-700">{v.checkedQty.toLocaleString('vi-VN')}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {filteredEntries.length > 120 && !showAllRows && (
                  <div className="bg-slate-50 border-t border-slate-200 px-3 py-1.5 text-center text-xs">
                    <button
                      type="button"
                      onClick={() => setShowAllRows(true)}
                      className="font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      Đang hiện 120/{filteredEntries.length} phiếu — Bấm để xem toàn bộ
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-white sm:bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="text-xs text-slate-500">
            {parseResult
              ? `An toàn: mặc định KHÔNG ghi đè các phiếu đã kiểm có chi tiết & ảnh lỗi.`
              : 'Mẹo: bên Ecount vào Kiểm kê I → Mua hàng → Tình hình mua hàng → xuất Excel rồi kéo thả vào đây.'}
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm sm:text-xs font-bold cursor-pointer transition"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={!parseResult || stats.willApplyTotal === 0}
              onClick={handleApply}
              className="min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm sm:text-xs font-extrabold cursor-pointer transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Áp dụng ({stats.willApplyTotal})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
