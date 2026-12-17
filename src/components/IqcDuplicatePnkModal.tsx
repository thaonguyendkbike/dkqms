import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search, Trash2, X } from 'lucide-react';
import { IQCRecord } from '../qualityTestData';
import { extractEcountVoucherNo } from '../utils/iqcLineItems';

export interface IqcDuplicatePnkEntry {
  pnk: string;
  missingRecord: IQCRecord;
  matchedDetailedRecords: IQCRecord[];
  sameSupplier: boolean;
}

const normStr = (s?: string) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[\s,.\-_()\[\]/\\]+/g, '')
    .trim();

const suppliersRoughlyMatch = (a?: string, b?: string): boolean => {
  const na = normStr(a);
  const nb = normStr(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na))) return true;
  return false;
};

export function findDuplicateMissingDetailIqcByPnk(iqcRecords: IQCRecord[]): IqcDuplicatePnkEntry[] {
  const detailedByPnk = new Map<string, IQCRecord[]>();
  iqcRecords.forEach((r) => {
    if (!r.items || r.items.length === 0) return;
    const pnk = extractEcountVoucherNo(r.ecountVoucherNo || '') || extractEcountVoucherNo(r.content || '');
    if (!pnk) return;
    const list = detailedByPnk.get(pnk) || [];
    list.push(r);
    detailedByPnk.set(pnk, list);
  });

  const duplicates: IqcDuplicatePnkEntry[] = [];
  iqcRecords.forEach((r) => {
    if (r.items && r.items.length > 0) return;
    const pnk = extractEcountVoucherNo(r.ecountVoucherNo || '') || extractEcountVoucherNo(r.content || '');
    if (!pnk) return;
    const matched = detailedByPnk.get(pnk);
    if (!matched || matched.length === 0) return;
    const sameSupplier = matched.some((m) =>
      (r.supplierId && m.supplierId && r.supplierId === m.supplierId) ||
      suppliersRoughlyMatch(r.supplierName, m.supplierName)
    );
    duplicates.push({
      pnk,
      missingRecord: r,
      matchedDetailedRecords: matched,
      sameSupplier,
    });
  });

  return duplicates.sort((a, b) => {
    if (a.sameSupplier !== b.sameSupplier) return a.sameSupplier ? -1 : 1;
    return a.pnk.localeCompare(b.pnk);
  });
}

interface IqcDuplicatePnkModalProps {
  open: boolean;
  onClose: () => void;
  entries: IqcDuplicatePnkEntry[];
  totalMissingDetailCount: number;
  onDeleteMissingIds: (idsToDelete: string[]) => void;
}

export default function IqcDuplicatePnkModal({
  open,
  onClose,
  entries,
  totalMissingDetailCount,
  onDeleteMissingIds,
}: IqcDuplicatePnkModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [onlySameSupplier, setOnlySameSupplier] = useState(false);

  // Mặc định chỉ tự tích sẵn các phiếu trùng CẢ Mã PNK + Nhà cung cấp để tuyệt đối an toàn
  useEffect(() => {
    if (open) {
      setSelectedIds(entries.filter((e) => e.sameSupplier).map((e) => e.missingRecord.id));
    }
  }, [open, entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (onlySameSupplier && !e.sameSupplier) return false;
      if (!q) return true;
      return (
        e.pnk.toLowerCase().includes(q) ||
        (e.missingRecord.id || '').toLowerCase().includes(q) ||
        (e.missingRecord.supplierName || '').toLowerCase().includes(q) ||
        (e.missingRecord.content || '').toLowerCase().includes(q)
      );
    });
  }, [entries, search, onlySameSupplier]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const sameSupplierCount = useMemo(() => entries.filter((e) => e.sameSupplier).length, [entries]);

  if (!open) return null;

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-6xl w-full flex flex-col max-h-[92dvh] border border-slate-200 overflow-hidden">
        <div className="bg-[#0f172a] px-4 sm:px-5 py-3.5 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`p-2 rounded-lg text-white shrink-0 ${entries.length > 0 ? 'bg-amber-600' : 'bg-emerald-600'}`}>
              {entries.length > 0 ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wider font-mono truncate">
                DKBike QLCL • Rà Soát Trùng Mã PNK IQC
              </div>
              <h3 className="text-sm font-extrabold text-white leading-snug">
                Đối chiếu phiếu chưa có chi tiết (0 dòng) với phiếu đã nhập chi tiết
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

        <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase text-slate-500">Tổng phiếu chưa có chi tiết</div>
              <div className="text-lg font-black text-slate-800">{totalMissingDetailCount} phiếu</div>
            </div>
            <div className={`border rounded-xl p-2.5 ${entries.length > 0 ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
              <div className={`text-[10px] font-bold uppercase ${entries.length > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                Trùng mã PNK với phiếu có chi tiết
              </div>
              <div className={`text-lg font-black ${entries.length > 0 ? 'text-amber-900' : 'text-emerald-900'}`}>
                {entries.length} phiếu
              </div>
            </div>
            <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase text-rose-700">Trùng cả PNK + cùng NCC</div>
              <div className="text-lg font-black text-rose-800">{sameSupplierCount} phiếu</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase text-slate-500">Chưa có phiếu chi tiết (PNK riêng)</div>
              <div className="text-lg font-black text-indigo-800">{Math.max(0, totalMissingDetailCount - entries.length)} phiếu</div>
            </div>
          </div>

          {entries.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700">
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlySameSupplier}
                    onChange={(e) => setOnlySameSupplier(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Chỉ hiện phiếu trùng cả PNK + NCC ({sameSupplierCount})
                </label>
                <button
                  type="button"
                  onClick={() => setSelectedIds(entries.filter((e) => e.sameSupplier).map((e) => e.missingRecord.id))}
                  className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                  Chọn tất cả trùng PNK + NCC
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer"
                >
                  Bỏ chọn hết
                </button>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm mã PNK, NCC, nội dung..."
                  className="pl-8 pr-2.5 py-2 sm:py-1.5 text-base sm:text-sm bg-white border border-slate-200 rounded-lg w-full focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 min-h-0">
          {entries.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-sm font-extrabold text-emerald-800">
                Không có phiếu 0 dòng nào bị trùng mã PNK với các phiếu đã nhập chi tiết!
              </p>
              <p className="text-xs text-slate-500">
                Tất cả {totalMissingDetailCount} phiếu chưa có chi tiết đều có mã PNK riêng biệt (hoặc chưa có mã PNK).
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Touch Cards (<768px) */}
              <div className="md:hidden space-y-2.5">
                {filtered.map((entry) => {
                  const m = entry.missingRecord;
                  const checked = selectedSet.has(m.id);
                  return (
                    <div
                      key={`m-${m.id}`}
                      onClick={() => toggleId(m.id)}
                      className={`rounded-xl border-2 p-3 space-y-2 cursor-pointer transition ${
                        checked ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                        <label className="flex items-center gap-2.5 cursor-pointer" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleId(m.id)}
                            className="w-5 h-5 rounded border-slate-300 accent-rose-600 cursor-pointer"
                          />
                          <span className="font-mono font-black text-indigo-800 text-sm">{entry.pnk}</span>
                        </label>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                            entry.sameSupplier
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {entry.sameSupplier ? 'Trùng PNK + NCC' : 'Khác NCC'}
                        </span>
                      </div>

                      <div className="bg-rose-50/50 border border-rose-200 rounded-lg p-2.5 space-y-0.5">
                        <div className="text-xs font-extrabold text-rose-800">Phiếu 0 dòng (đề xuất xóa):</div>
                        <div className="font-mono text-xs text-slate-600">
                          {m.id} • {m.date || '(trống)'} • SL: {m.totalQty}
                        </div>
                        <div className="text-sm font-bold text-slate-900">{m.supplierName || '—'}</div>
                        <div className="text-xs text-slate-600 line-clamp-2">{m.content || '—'}</div>
                      </div>

                      <div className="space-y-1.5">
                        {entry.matchedDetailedRecords.map((det) => (
                          <div key={det.id} className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-2.5 space-y-0.5">
                            <div className="text-xs font-extrabold text-emerald-800">
                              Phiếu giữ lại ({det.items?.length || 0} dòng LK):
                            </div>
                            <div className="font-mono text-xs text-emerald-900">
                              {det.id} • {det.date || '(trống)'} • SL: {det.totalQty}
                            </div>
                            <div className="text-sm font-bold text-slate-900">{det.supplierName || '—'}</div>
                            <div className="text-xs text-slate-600 line-clamp-1">{det.content || '—'}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (md and up) */}
              <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-slate-100 text-slate-600 text-[10px] uppercase sticky top-0 z-10">
                  <tr>
                    <th className="p-2 w-8 text-center">Chọn</th>
                    <th className="p-2 w-28">Mã PNK</th>
                    <th className="p-2">Phiếu CHƯA có chi tiết (0 dòng — đề xuất xóa nếu trùng)</th>
                    <th className="p-2">Phiếu ĐÃ có chi tiết (&gt;0 dòng — giữ lại)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((entry) => {
                    const m = entry.missingRecord;
                    const checked = selectedSet.has(m.id);
                    return (
                      <tr key={m.id} className={checked ? 'bg-rose-50/40' : 'hover:bg-slate-50'}>
                        <td className="p-2 text-center align-top">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleId(m.id)}
                            className="rounded border-slate-300 cursor-pointer accent-rose-600 mt-0.5"
                          />
                        </td>
                        <td className="p-2 align-top">
                          <div className="font-mono font-extrabold text-indigo-800">{entry.pnk}</div>
                          <span
                            className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${
                              entry.sameSupplier
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {entry.sameSupplier ? 'Trùng PNK + NCC' : 'Khác NCC (xem kỹ)'}
                          </span>
                        </td>
                        <td className="p-2 align-top">
                          <div className="font-mono text-[10px] font-bold text-slate-500">
                            {m.id} · Ngày: <span className="text-slate-800">{m.date || '(trống)'}</span> · SL: {m.totalQty}
                          </div>
                          <div className="font-bold text-slate-800">{m.supplierName || '—'}</div>
                          <div className="text-slate-600 line-clamp-2">{m.content || '—'}</div>
                        </td>
                        <td className="p-2 align-top space-y-1.5">
                          {entry.matchedDetailedRecords.map((det) => (
                            <div key={det.id} className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-1.5">
                              <div className="font-mono text-[10px] font-bold text-emerald-800">
                                {det.id} · Ngày: {det.date || '(trống)'} · {det.items?.length || 0} dòng LK · SL: {det.totalQty}
                              </div>
                              <div className="font-bold text-slate-800">{det.supplierName || '—'}</div>
                              <div className="text-slate-600 line-clamp-1">{det.content || '—'}</div>
                            </div>
                          ))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3 bg-white sm:bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="text-xs text-slate-500">
            Chỉ xóa các phiếu <b>0 dòng</b> anh đánh dấu chọn; toàn bộ phiếu đã có chi tiết được giữ nguyên 100%.
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm sm:text-xs font-bold cursor-pointer"
            >
              Đóng
            </button>
            {entries.length > 0 && (
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  if (
                    window.confirm(
                      `Anh có chắc muốn xóa ${selectedIds.length} phiếu IQC chưa có chi tiết (0 dòng) đang bị trùng mã PNK này không? (Các phiếu đã có chi tiết vẫn được giữ nguyên).`
                    )
                  ) {
                    onDeleteMissingIds(selectedIds);
                    onClose();
                  }
                }}
                className="min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm sm:text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Xóa {selectedIds.length} phiếu trùng</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
