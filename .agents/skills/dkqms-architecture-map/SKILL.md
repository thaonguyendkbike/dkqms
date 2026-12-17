---
name: dkqms-architecture-map
description: >-
  Architecture map, Firestore sync registry, safeStorage, Firebase Storage image pipeline,
  and performance checklist for the DK QMS app (d:\dkqms). Use whenever locating modules,
  adding persisted state or new sync keys, deleting synced records, handling image uploads,
  or diagnosing UI lag in DK QMS.
---

# DK QMS Architecture, Sync & Storage Map

Use this runbook before editing state, persistence, sync, or large modules in `d:\dkqms`.

## 1. Key File & Module Map

Several files are very large — always search with targeted patterns and read narrow line ranges instead of loading whole files.

| Area / Module | Primary Files | Notes |
|---|---|---|
| Main Shell, Auth, Cloud Sync, Defects, CAPA, ECO, Daily Logs | `src/App.tsx` (~1.86 MB) | Holds top-level state, `onSnapshot` listeners, `isDirty` guard, and shared helpers (`trackDeletedId`, `getLastName`, `standardizeDate`). |
| Sync Keys Single Source of Truth | `src/syncRegistry.ts` | Authoritative list of every Firestore-synced key (`ALL_SYNC_KEYS`). |
| Local Persistence Engine | `src/safeStorage.ts` | IndexedDB (`dk_qms_storage_db`) + LocalStorage fallback + quota recovery. |
| Firebase Init | `src/firebase.ts` | Exports `auth`, `db`, `storage`. |
| Image Upload & Compression | `src/services/qmsImageService.ts`, `src/imageCompressor.ts`, `src/services/bomStorageService.ts` | High-res Storage upload + `<30KB` Base64 offline fallback. |
| Full Backup / Restore | `src/services/fullBackupService.ts` | JSON backup/restore across all sync keys. |
| IQC / PQC / OQC / Color Change / SQC | `src/components/QualityInspectionRecords.tsx` (~1 MB), `src/components/PqcProcessLogPanel.tsx`, `src/qualityTestData.ts` | PQC `QC05` process logs, 30 assembly stations, shared personnel list (`dk_custom_pqc_items`). |
| Quality Planning (Weekly/Monthly/Tasks) | `src/components/QualityPlanning.tsx` | Priority `A/B/C`, short multi-assignee names, Goal (`Mục tiêu`) column. |
| KPI Dashboard (2027 Framework) | `src/components/KPIDashboard.tsx`, `src/initialKpis.ts` | 22 KPIs (`QT01–KT04`, 100% weight), live `QC05`/`QA03` sync, 4-sheet Excel export. |
| PTSP & Sample Part Evaluations | `src/components/PtspWorkspace.tsx`, `src/components/PtspSampleEvaluationsTab.tsx`, `src/utils/ptspSampleExcel.ts` | Multi-item sample evaluation slips, 4-language print, Excel export. |
| Reports Hub | `src/reports/ReportsHub.tsx`, `src/reports/reportEngine.ts`, `src/reports/reportExportExcel.ts`, `src/reports/reportExportPrint.ts` | Reference UI benchmark. |
| QMS Process Workflow | `src/components/QMSWorkflowTab.tsx` | Inline expandable step cards. |
| BOM & Parts Center (`/lk`) | `src/components/PartsBomCenter.tsx`, `src/services/bomCatalogService.ts`, `src/utils/bomExcel.ts` | BOM catalog & Lark sync. |
| Equipment & Maintenance | `src/components/MachineryMaintenance.tsx` | Equipment, calibration, fabrication jobs. |
| Shared Types | `src/types.ts` | Core TypeScript interfaces. |

## 2. Cloud Firestore Sync Checklist (`dk_db_sync`)

Every persisted dataset belongs to one of 4 tiers in `src/syncRegistry.ts`:
1. `CHUNKED_KEYS`: Very large arrays split into chunk docs (`dk_oqc_records`, `dk_part_evaluations`).
2. `SUBCOLLECTION_KEYS`: Item-per-doc subcollections for high-write modules (`dk_iqc_records`, `dk_pqc_records`, `dk_daily_logs`, `dk_capas`, `dk_ecos`, `dk_defects`, `dk_ptsp_sample_evaluations`, `dk_qms_quality_planning_tasks`, etc.).
3. `STANDARD_DOC_SYNC_KEYS`: Single-document arrays/configs (`dk_kpis`, `dk_staff`, `dk_models`, `dk_suppliers`, `dk_custom_pqc_items`, `OPERATIONAL_SETTINGS_SYNC_KEYS`, `COMPONENT_EXTERNAL_SYNC_KEYS`).
4. `STANDALONE_LISTENER_KEYS`: Dedicated realtime listeners (`dk_oqc_handover_list`, `dk_oqc_color_changes`).

**Mandatory rules when modifying synced data:**
- **Adding a new key**: Register it in the right tier in `src/syncRegistry.ts` + add a label in `SYNC_KEY_LABELS` + wire `safeStorage` load/save and cloud push/listener in `src/App.tsx`.
- **Writing locally**: ALWAYS call `safeStorage.setItem(key, JSON.stringify(data))` — NEVER raw `localStorage.setItem`.
- **Deleting items**: ALWAYS call `trackDeletedId(key, id)` or `trackDeletedIdsBatch(key, ids)` (exported from `src/App.tsx`) before/during deletion so `onSnapshot` merges never resurrect deleted records.
- **Protecting unsynced edits**: Preserve the `isDirty` flag lifecycle in `src/App.tsx` so incoming snapshots do not overwrite pending local edits on page reload.
- **Protected files**: Never touch unrelated backup/data dumps (`src/data/oqcRecovered*.ts`) or pre-existing untracked files in repo root.

## 3. Image Upload Standard (All Modules)

NEVER store raw camera Base64 strings directly into state, `safeStorage`, or Firestore.

```ts
import { uploadQmsImage } from '../services/qmsImageService';

// Uploads 1400x1400 JPEG (q=0.82) to Firebase Storage at dk_qms_images/<folder>/<prefix>_*.jpg
// Returns lightweight HTTPS URL (~150 bytes).
// Automatically falls back to compressImageFile(file, 500, 500, 0.4) (<30KB Base64) if offline.
const imageUrl = await uploadQmsImage(file, 'capa', `capa_${recordId}`);
```

## 4. Performance Guardrails

Because `App.tsx` owns many large arrays, avoid triggering full-app re-renders on every keystroke or tab click:
- Keep text inputs and form drafts in **local component state** (or debounced state) and commit to parent state on Save/Blur, rather than updating top-level `App.tsx` arrays on every `onChange`.
- Wrap expensive filtered/sorted lists and KPI aggregations in `useMemo`, and paginate dense tables (20 rows/page default).
- Avoid inline anonymous object/array allocations inside large table rows.

## 5. Mandatory Verification & Testing

- **NEVER open localhost in a browser** (strictly forbidden by `AGENTS.md`).
- After every code change, verify syntax and types with:
  ```powershell
  npx tsc --noEmit
  ```
- Report concise results and ask/push to git for anh Thao to test on his browser/phone.
