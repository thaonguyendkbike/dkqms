---
name: dkqms-ui-mobile-standard
description: >-
  UI visual consistency, anti-clutter layout, unified create/edit forms, and mobile-first
  shop-floor responsiveness guidelines for DK QMS (d:\dkqms). Use whenever creating or
  modifying screens, headers, tables, cards, modals, or forms in DK QMS.
---

# DK QMS UI Consistency & Mobile-First Standard

Follow these project-specific UI standards so every module matches anh Thao's design expectations and works smoothly on QC staff phones.

## 1. Visual Benchmark & Design Tokens

- **Reference modules**: Match the clean typography, card framing, borders, and spacing of **Báo cáo** (`src/reports/ReportsHub.tsx`) and **Phản ánh khách hàng** (Defects tab in `src/App.tsx`).
- **Brand Palette** (defined in `src/index.css`):
  - Primary brand indigo: `indigo-600` (`#0213b0`), `indigo-700` (`#010c7b`), `indigo-900` (`#00032c`)
  - Neutral surfaces: white cards (`bg-white`), light slate backgrounds (`bg-slate-50`), subtle borders (`border-slate-200`), crisp dark text (`text-slate-900` / `text-slate-700`).
- **Typography**:
  - Font: `Inter` (`--font-sans`), numeric/code IDs: `JetBrains Mono` (`font-mono`).
  - Readable body text: minimum `14px` in tables and content (`#view_*` containers enforce `14px` cells and `12px` bold uppercase `th` headers in `src/index.css`). Never use tiny unreadable `9px–10px` body text.
- **Sidebar Icons**: Keep navigation icons uniform in color (matching the **Lập kế hoạch Chất lượng** icon color).

## 2. Anti-Clutter Rules

Apply these defaults across all tabs and modals unless anh Thao explicitly requests otherwise:
1. **Minimal Top Headers**: Keep tab headers compact on 1 bar (title + primary action button + essential filter). Do NOT add giant gradient hero boxes, multi-paragraph subtitles, duplicate buttons doing the same action, or unrequested summary stat cards on top of tables.
2. **No Decorative Leading Icons/Emojis**: Do NOT prepend emojis or filler icons in front of section titles, labels, or table headings when plain clean Vietnamese text is clearer.
3. **Short Staff Names**: Display compact names in tables, tags, and selectors using `getLastName(fullName)` from `src/App.tsx` (e.g., `Nguyễn Xuân Thao` -> `Thao`) to save horizontal space.
4. **Compact Badges**: Use short priority codes (`A`, `B`, `C`) and concise status pills instead of verbose multi-word badges.
5. **Inline Expansion Over Distant Detail Panels**: When clicking a card or list item to inspect details (as in `src/components/QMSWorkflowTab.tsx`), expand/dropdown directly beneath that item instead of forcing the user to scroll to the bottom of the page.
6. **Newest-First Ordering & Pagination**: Sort logs/records/LSX from **newest to oldest** and paginate large lists (default `20` items/page) to keep screens fast and scannable.

## 3. Unified Create / Edit Forms (Mandatory)

- **Single source of truth**: Use ONE shared form/modal component for both **Create** and **Edit** (`editingItem ? 'Cập nhật...' : 'Thêm mới...'`).
- If separate components exist in legacy code, ALWAYS update both simultaneously so they share identical:
  - Field list and order
  - Control types (select, multi-checkbox, text input, custom-entry toggle)
  - Object property names (always use `id` consistently, never mix `code`/`id`)
  - Image upload behavior (`uploadQmsImage`)

## 4. Mobile-First Shop-Floor Standard (IQC / PQC / OQC / Field Entry)

QC inspectors carry phones on the production line (reference implementation: `src/components/PqcProcessLogPanel.tsx`):
- **Zero horizontal scroll on mobile (`< 768px`)**:
  - Desktop (`hidden md:block`): clean data table.
  - Mobile (`md:hidden`): stacked touch cards showing key metadata, status badge, and full-width or large tap-target action buttons (`min-h-[40px]` / `44px`).
- **Prevent mobile browser auto-zoom**: Set `text-base sm:text-sm` (`16px` on mobile) on all `<input>`, `<select>`, and `<textarea>` elements inside mobile-used forms.
- **Bottom-Sheet Modals on Mobile**:
  - Outer backdrop: `fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4`
  - Panel: `w-full sm:max-w-2xl max-h-[92dvh] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden`
  - Scrollable body (`flex-1 overflow-y-auto`) + sticky footer action bar (`shrink-0 border-t bg-white`) so Save/Cancel buttons stay reachable with one thumb.
- **Quick Entry UX**: Allow typing custom values outside preset lists when appropriate (e.g., custom PQC station outside the 30-station flowchart).

## 5. Strict Scoping Rule

- Only modify the specific module/issue requested by anh Thao.
- Do NOT restyle, recolor, or reorganize untouched tabs or existing KPI cards without asking anh Thao first.
- Verify with `npx tsc --noEmit` (never open localhost browser).
