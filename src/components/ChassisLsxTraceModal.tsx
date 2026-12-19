import React, { useMemo, useState } from 'react';
import { Search, X, ShieldCheck, Wrench, AlertTriangle, CheckCircle2, ClipboardList } from 'lucide-react';
import { OQCRecord, PQCRecord } from '../qualityTestData';
import { CAPA, MarketDefect } from '../types';

interface ChassisLsxTraceModalProps {
  isOpen: boolean;
  onClose: () => void;
  oqcRecords: OQCRecord[];
  pqcRecords: PQCRecord[];
  defects: MarketDefect[];
  capas: CAPA[];
  initialQuery?: string;
}

const norm = (val?: string | number | null): string =>
  String(val ?? '').trim().toLowerCase();

export const ChassisLsxTraceModal: React.FC<ChassisLsxTraceModalProps> = ({
  isOpen,
  onClose,
  oqcRecords,
  pqcRecords,
  defects,
  capas,
  initialQuery = ''
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [activeSection, setActiveSection] = useState<'all' | 'oqc' | 'pqc' | 'defects'>('all');

  const trimmedQuery = query.trim();
  const qLower = trimmedQuery.toLowerCase();

  const traceResult = useMemo(() => {
    if (qLower.length < 2) {
      return {
        matchedOqc: [] as OQCRecord[],
        matchedPqc: [] as PQCRecord[],
        matchedDefects: [] as MarketDefect[],
        matchedCapas: [] as CAPA[],
        linkedLsxSet: [] as string[],
        oqcPassCount: 0,
        oqcFailCount: 0,
        oqcUncheckedCount: 0,
        topDefects: [] as { name: string; count: number }[]
      };
    }

    // 1. Tra OQC theo Số khung / Sêri / Số máy / LSX
    const matchedOqc = oqcRecords.filter((r) => {
      const serial = norm(r.serialNo);
      const chassis = norm(r.chassisNo);
      const engine = norm(r.engineNo);
      const lsx = norm(r.lsx);
      return (
        serial.includes(qLower) ||
        chassis.includes(qLower) ||
        engine.includes(qLower) ||
        lsx.includes(qLower)
      );
    });

    // Tự động suy ra các mã LSX & Sêri liên quan từ xe OQC tìm thấy để truy ngược sang PQC và Phản ánh KH
    const lsxSet = new Set<string>();
    const serialSet = new Set<string>();
    matchedOqc.forEach((r) => {
      const l = String(r.lsx || '').trim();
      if (l) lsxSet.add(l.toLowerCase());
      const s = String(r.serialNo || '').trim();
      if (s) serialSet.add(s.toLowerCase());
      const c = String(r.chassisNo || '').trim();
      if (c) serialSet.add(c.toLowerCase());
    });

    // 2. Tra PQC theo LSX gõ trực tiếp hoặc LSX liên kết từ xe OQC
    const matchedPqc = pqcRecords.filter((p) => {
      const lsx = norm(p.lsx);
      const findings = norm(p.findings);
      if (lsx.includes(qLower) || findings.includes(qLower)) return true;
      if (lsx && lsxSet.has(lsx)) return true;
      return false;
    });

    // 3. Tra Phản ánh khách hàng / Bảo hành theo Số khung / Số máy / mô tả / liên kết xe OQC
    const matchedDefects = defects.filter((d) => {
      const ch = norm(d.chassisNo);
      const eng = norm(d.engineNo);
      const desc = norm(d.description);
      const id = norm(d.id);
      if (ch.includes(qLower) || eng.includes(qLower) || desc.includes(qLower) || id.includes(qLower)) {
        return true;
      }
      if (ch && serialSet.has(ch)) return true;
      return false;
    });

    // 4. Tra CAPA liên quan (theo mã truy vấn, số khung hoặc mã CAPA gắn trên Phản ánh KH)
    const linkedCapaIds = new Set(
      matchedDefects.map((d) => norm(d.capaId)).filter(Boolean)
    );
    const matchedCapas = capas.filter((c) => {
      const cid = norm(c.id || c.CAPAID);
      const title = norm(c.title || c.Issue || c.issue);
      const rc = norm(c.rootCause || c.RootCause);
      if (linkedCapaIds.has(cid)) return true;
      if (cid.includes(qLower) || title.includes(qLower) || rc.includes(qLower)) return true;
      return false;
    });

    let oqcPassCount = 0;
    let oqcFailCount = 0;
    let oqcUncheckedCount = 0;
    const defectFreq = new Map<string, number>();

    matchedOqc.forEach((r) => {
      if (r.status === 'Đạt') oqcPassCount++;
      else if (r.status === 'Lỗi') {
        oqcFailCount++;
        String(r.defectDetail || '')
          .split(/[,;\n]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((d) => defectFreq.set(d, (defectFreq.get(d) || 0) + 1));
      } else {
        oqcUncheckedCount++;
      }
    });

    const topDefects = Array.from(defectFreq.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      matchedOqc,
      matchedPqc,
      matchedDefects,
      matchedCapas,
      linkedLsxSet: Array.from(lsxSet),
      oqcPassCount,
      oqcFailCount,
      oqcUncheckedCount,
      topDefects
    };
  }, [qLower, oqcRecords, pqcRecords, defects, capas]);

  if (!isOpen) return null;

  const totalCheckedOqc = traceResult.oqcPassCount + traceResult.oqcFailCount;
  const fpyPct = totalCheckedOqc > 0 ? ((traceResult.oqcPassCount / totalCheckedOqc) * 100).toFixed(1) : '--';

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-[999] animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl max-w-4xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              Tra cứu nhanh theo Số khung / Lệnh SX (LSX)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Kết nối xuyên suốt lịch sử PQC (công đoạn) &harr; OQC (xuất xưởng) &harr; Phản ánh KH / CAPA
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200 cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Input Bar */}
        <div className="px-4 sm:px-6 py-3 bg-white border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập Số khung, Sêri xe hoặc mã LSX (VD: 26-15, TEMDV...)..."
              className="w-full pl-10 pr-10 py-2.5 bg-slate-50 focus:bg-white border-2 border-slate-300 focus:border-indigo-600 rounded-xl text-base sm:text-sm font-bold text-slate-900 focus:outline-none transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Xóa từ khóa"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {qLower.length >= 2 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'all' as const, label: `Tất cả (${traceResult.matchedOqc.length + traceResult.matchedPqc.length + traceResult.matchedDefects.length})` },
                { key: 'oqc' as const, label: `OQC (${traceResult.matchedOqc.length})` },
                { key: 'pqc' as const, label: `PQC (${traceResult.matchedPqc.length})` },
                { key: 'defects' as const, label: `Phản ánh KH & CAPA (${traceResult.matchedDefects.length + traceResult.matchedCapas.length})` }
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveSection(t.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    activeSection === t.key
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
              {traceResult.linkedLsxSet.length > 0 && (
                <span className="ml-auto text-[11px] font-mono text-slate-500">
                  LSX liên kết: <strong className="text-slate-800">{traceResult.linkedLsxSet.slice(0, 4).join(', ').toUpperCase()}</strong>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50/60">
          {qLower.length < 2 ? (
            <div className="text-center py-12 px-4 space-y-2">
              <Search className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-600">
                Nhập tối thiểu 2 ký tự Số khung, Sêri hoặc LSX để tra cứu tức thì
              </p>
              <p className="text-xs text-slate-400">
                Ví dụ: nhập 1 số khung bị đại lý phản ánh để xem ngay xe đó thuộc LSX nào, lúc xuất xưởng OQC có lỗi gì và công đoạn PQC hôm đó ghi nhận gì.
              </p>
            </div>
          ) : traceResult.matchedOqc.length === 0 &&
            traceResult.matchedPqc.length === 0 &&
            traceResult.matchedDefects.length === 0 &&
            traceResult.matchedCapas.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-1.5">
              <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                Không tìm thấy dữ liệu khớp với "{trimmedQuery}"
              </p>
              <p className="text-xs text-slate-500">
                Thử nhập 6–8 số cuối của số khung/sêri hoặc mã LSX ngắn gọn (VD: 26-15).
              </p>
            </div>
          ) : (
            <>
              {/* Compact OQC Summary Strip */}
              {traceResult.matchedOqc.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-bold text-slate-700">
                      Tổng xe OQC: <strong className="font-mono text-slate-900">{traceResult.matchedOqc.length}</strong>
                    </span>
                    <span className="font-bold text-emerald-700">
                      Đạt: <strong className="font-mono">{traceResult.oqcPassCount}</strong>
                    </span>
                    <span className="font-bold text-rose-700">
                      Lỗi: <strong className="font-mono">{traceResult.oqcFailCount}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 font-extrabold font-mono">
                      FPY: {fpyPct}%
                    </span>
                  </div>
                  {traceResult.topDefects.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-slate-500 font-bold">Top lỗi:</span>
                      {traceResult.topDefects.map((d) => (
                        <span key={d.name} className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 font-semibold">
                          {d.name} ({d.count})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Section 1: OQC */}
              {(activeSection === 'all' || activeSection === 'oqc') && traceResult.matchedOqc.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                    1. Nghiệm thu Xuất xưởng OQC ({traceResult.matchedOqc.length} xe
                    {traceResult.matchedOqc.length > 30 ? ' — hiển thị 30 xe đầu' : ''})
                  </h4>
                  <div className="space-y-2">
                    {traceResult.matchedOqc.slice(0, 30).map((r) => (
                      <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-3 text-xs space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-extrabold text-slate-900">{r.serialNo}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">{r.model}</span>
                            {r.color && <span className="text-slate-500">{r.color}</span>}
                            {r.lsx && (
                              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono font-bold">
                                LSX: {r.lsx}
                              </span>
                            )}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full font-extrabold text-[11px] ${
                              r.status === 'Đạt'
                                ? 'bg-emerald-100 text-emerald-800'
                                : r.status === 'Lỗi'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                          <span>Ngày kiểm: <strong className="text-slate-800">{r.date || '--'} {r.checkTime || ''}</strong></span>
                          <span>Người kiểm: <strong className="text-slate-800">{r.checkedBy || '--'}</strong></span>
                        </div>
                        {(r.defectDetail || r.rootCause || r.treatment) && (
                          <div className="pt-1.5 border-t border-slate-100 space-y-1">
                            {r.defectDetail && (
                              <p className="text-rose-800 font-semibold">Lỗi: {r.defectDetail}</p>
                            )}
                            <p className="text-slate-700">
                              Nguyên nhân gốc:{' '}
                              <strong className={r.rootCause ? 'text-slate-900' : 'text-amber-700'}>
                                {r.rootCause || 'Chưa cập nhật'}
                              </strong>
                            </p>
                            {r.treatment && (
                              <p className="text-slate-700">
                                Hướng xử lý: <strong className="text-slate-900">{r.treatment}</strong>
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Section 2: PQC */}
              {(activeSection === 'all' || activeSection === 'pqc') && traceResult.matchedPqc.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-indigo-600" />
                    2. Nhật ký Công đoạn PQC ({traceResult.matchedPqc.length} lượt)
                  </h4>
                  <div className="space-y-2">
                    {traceResult.matchedPqc.slice(0, 25).map((p) => (
                      <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-3 text-xs space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-mono font-extrabold">
                              LSX: {p.lsx || '--'}
                            </span>
                            <span className="font-bold text-slate-900">{p.model}</span>
                            {p.stage && <span className="text-slate-600">• {p.stage}</span>}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full font-extrabold text-[11px] ${
                              p.result === 'Không đạt' || Number(p.failedQty || 0) > 0
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {p.result || p.status || 'Đạt'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                          <span>Ngày: <strong className="text-slate-800">{p.date} {p.checkTime || ''}</strong></span>
                          <span>Người kiểm: <strong className="text-slate-800">{p.checkedBy || '--'}</strong></span>
                          {p.checkType && <span>Loại: <strong className="text-slate-800">{p.checkType}</strong></span>}
                        </div>
                        {p.findings && <p className="text-slate-800 font-medium">Ghi nhận: {p.findings}</p>}
                        {p.rootCause && <p className="text-slate-700">Nguyên nhân: <strong>{p.rootCause}</strong></p>}
                        {p.treatment && <p className="text-slate-700">Xử lý: <strong>{p.treatment}</strong></p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Section 3: Phản ánh KH & CAPA */}
              {(activeSection === 'all' || activeSection === 'defects') &&
                (traceResult.matchedDefects.length > 0 || traceResult.matchedCapas.length > 0) && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-600" />
                      3. Phản ánh Khách hàng ({traceResult.matchedDefects.length}) &amp; Hồ sơ CAPA ({traceResult.matchedCapas.length})
                    </h4>
                    <div className="space-y-2">
                      {traceResult.matchedDefects.slice(0, 20).map((d) => (
                        <div key={d.id} className="bg-white rounded-xl border border-amber-200 p-3 text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-extrabold">Phản ánh KH</span>
                              <span className="font-mono font-bold text-slate-900">{d.chassisNo || d.id}</span>
                              <span className="font-bold text-slate-700">{d.model}</span>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 font-bold text-[11px]">
                              {d.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                            <span>Đại lý: <strong className="text-slate-800">{d.dealer || '--'}</strong></span>
                            <span>Ngày báo: <strong className="text-slate-800">{d.defectDate || '--'}</strong></span>
                          </div>
                          <p className="text-slate-900 font-semibold">{d.description}</p>
                          {d.rootCause && <p className="text-slate-700">Nguyên nhân: <strong>{d.rootCause}</strong></p>}
                          {d.correction && <p className="text-slate-700">Khắc phục: <strong>{d.correction}</strong></p>}
                        </div>
                      ))}

                      {traceResult.matchedCapas.slice(0, 10).map((c) => (
                        <div key={c.id || c.CAPAID} className="bg-white rounded-xl border border-indigo-200 p-3 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <ClipboardList className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                              <span className="font-mono font-extrabold text-indigo-800">{c.id || c.CAPAID}</span>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 font-bold text-[11px]">
                              {c.status || c.Status || 'Mở'}
                            </span>
                          </div>
                          <p className="font-bold text-slate-900">{c.title || c.Issue || c.issue}</p>
                          {(c.rootCause || c.RootCause) && (
                            <p className="text-slate-700">Nguyên nhân gốc: <strong>{c.rootCause || c.RootCause}</strong></p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-6 py-3 bg-white border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer transition"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChassisLsxTraceModal;
