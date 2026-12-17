---
name: dkqms-print-excel-standard
description: >-
  Corporate branding, printable slip/report HTML layouts with embedded Firebase Storage
  images, and styled Excel export (xlsx-js-style) standards for DK QMS (d:\dkqms). Use
  whenever creating or modifying print templates, PDF/print views, or Excel exports.
---

# DK QMS Print Forms & Excel Export Standard

Use this runbook whenever creating or editing printable slips/reports or Excel exports in `d:\dkqms`.

## 1. Mandatory Corporate Brand Header (Zero Variations)

Every printed slip, report, and Excel sheet header MUST use these exact strings:
- **Company**: `Công ty TNHH Xe điện DK Việt Nhật` (never abbreviate or alter)
- **Brand**: `DKBike`
- **Slogan**: `Xe cho cả gia đình`
- **Department**: `Quản lý chất lượng` (`QLCL` / `DK QMS`)

Standard header line format:
`CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike (Xe cho cả gia đình) | Phòng Quản lý chất lượng (QLCL / DK QMS)`

## 2. Printable Slips & Reports Standard

Reference implementations:
- Multi-language print (4 versions: `Việt+Trung`, `Việt`, `Trung`, `Anh`): `src/components/PtspSampleEvaluationsTab.tsx`
- Single-slip print from table row: `src/components/PqcProcessLogPanel.tsx`
- In-page print zones (`#capa_print_zone`, `#defect_print_zone`): `src/index.css`

**Checklist for every print template:**
1. **Always Include Evidence Images**:
   - Render all attached images (both Firebase Storage `https://...` URLs and offline `data:image/...` Base64 fallbacks) in a clean responsive print grid (`grid-template-columns: repeat(2, 1fr)` or `repeat(3, 1fr)`), with `object-fit: contain` / clean border and caption if available.
   - Applies to CAPA, ECO, Market Defects, PQC slips, PTSP Sample Evaluations, and Reports.
2. **Single-Slip Print Precision**:
   - Row-level "In phiếu" buttons MUST print ONLY that single selected record/slip (never dump the whole list).
3. **Clean Page Breaks & Colors**:
   - Set `* { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }`.
   - Apply `page-break-inside: avoid; break-inside: avoid;` on `tr`, signature blocks, and image cards so photos and tables are never sliced in half across pages.
   - Define `@page { size: A4 portrait; margin: 10mm 12mm; }` (or `landscape` for wide multi-column sheets).
4. **Wait for Images Before Print**:
   - In popup `window.open` print HTML, trigger `window.print()` only after `window.onload` (or after all `<img>` elements settle with a short fallback timeout) so Firebase Storage images actually appear in the print preview.
5. **Security / Escaping**:
   - Escape dynamic user strings (`escapeHtml`) before injecting into popup print HTML strings.

## 3. Excel Export Standard (`xlsx-js-style`)

Reference implementations: `src/utils/ptspSampleExcel.ts`, `src/reports/reportExportExcel.ts`, `src/components/KPIDashboard.tsx`.

**Checklist for every Excel export:**
1. **Use `xlsx-js-style`** (`import XLSXStyle from 'xlsx-js-style'`) so borders, fills, fonts, and alignment render cleanly in Microsoft Excel and WPS Office.
2. **Short Clickable Image Links — NEVER Raw Long URLs**:
   - NEVER display raw `https://firebasestorage.googleapis.com/...` strings as cell text.
   - Display short text `(ảnh 1)`, `(ảnh 2)`, ... and attach a native Excel hyperlink object on the cell:
     ```ts
     cell.l = {
       Target: url,
       Tooltip: 'Bấm để mở ảnh gốc trên Firebase Storage',
     };
     ```
   - Style link cells with blue underlined font (`color: { rgb: '0213B0' }`, `underline: true`).
   - When a record has `N >= 2` images in an image column, create `N` sub-rows (`startRow` to `startRow + N - 1`), put `(ảnh 1)` .. `(ảnh N)` in each row's image cell, and vertically merge (`ws['!merges']`) all non-image columns across those `N` rows so every image is individually clickable.
   - If an image is offline Base64 only (no `https://` URL), show concise text like `(2 ảnh cục bộ)`.
3. **Table Polish & Readability**:
   - Always set explicit `ws['!cols']` widths and `ws['!rows']` heights (account for wrapped multi-line content).
   - Enable `alignment: { wrapText: true, vertical: 'center' }` on data cells.
   - Style header rows with DKBike brand indigo (`fill: { fgColor: { rgb: '0213B0' } }`, white bold font) and thin slate borders (`#CBD5E1`) on every data cell (including merged slave cells so borders never break).
   - Format dates consistently as `dd/MM/yyyy` (`formatDateVn`).
4. **UI-to-Excel Parity**:
   - Whenever columns or fields change in a module's UI table (e.g., adding `Mục tiêu`, switching Priority to `A/B/C`, shortening staff names), update that module's Excel export in the same task.

## 4. Verification

- Run `npx tsc --noEmit` after editing any print or Excel helper (never open localhost browser).
