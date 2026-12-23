import fs from 'fs';
import path from 'path';
import { initializeApp } from 'firebase/app';
import { initializeFirestore, collection, getDocs } from 'firebase/firestore';

const app = initializeApp({
  projectId: 'steel-balancer-gq7jp',
  apiKey: 'AIzaSyAz6X3rJv4ScGNSoo7fsuFUKyEd4VAQrac',
  appId: '1:228875273175:web:476199da31f115fdb38192'
});
const db = initializeFirestore(app, {}, 'ai-studio-24f3ad28-43fa-4e4b-b0ee-f6e3fbdfeee3');
const snap = await getDocs(collection(db, 'dk_db_sync', 'dk_bom_parts', 'records'));

const groupOrder = {
  'PT khung': 1,
  'PT điện': 2,
  'PT ốc': 3,
  'Nhựa màu': 4,
  'Nhựa chung': 5,
  'nhựa chung': 5
};

const readySpecs = {
  'LEMDV201041401': `I. THÔNG SỐ KỸ THUẬT:
- Tên linh kiện: Giảm xóc trước trái (310mm) — Dùng chung DK V1, DK V2, S5, S5+
- Chiều dài lắp đặt (Đỉnh ty → Tâm lỗ trục bánh xe): 310.0 ±1.0 mm (Chiều dài tổng ~328 mm)
- Đường kính ngoài ty trong: Ø27.0 ±0.05 mm (đo thực tế: 26.98 mm), đầu ty có nút ren lục giác chìm
- Bề rộng cụm chân trục bánh xe: 32.1 ±0.2 mm (đo thực tế: 32.06 mm, tính cả vấu bích phía trong)
- Tai bắt heo dầu phanh đĩa (2 lỗ): Khoảng cách tâm 43.3 ±0.2 mm (đo: 43.28 mm); Bề dày tai trên 17.74 mm / tai dưới 18.21 mm
- Chi tiết phụ: Có 1 tai nhỏ bắt kẹp dây dầu/chắn bùn gần cổ phớt chắn bụi
- Vật liệu & bề mặt: Ty trong thép mạ Crôm cứng; Vỏ ngoài hợp kim nhôm đúc sơn tĩnh điện đen mờ
- NCC: Zhejiang Miheng Technology Co., Ltd. (Thiên Bình)

II. YÊU CẦU KỸ THUẬT (TIÊU CHUẨN IQC):
1. Ngoại quan: Bề mặt mạ Crôm ty trong sáng bóng đồng đều, không trầy xước, rỗ khí, bong tróc; vỏ nhôm sơn đen mờ đều màu, không bavia, nứt vỡ.
2. Chức năng thủy lực: Hành trình nén-hồi êm dịu, không kẹt, không phát tiếng kêu bất thường; tuyệt đối không rò rỉ dầu qua phớt chắn dầu.
3. Lắp ghép & dung sai: Kiểm tra đúng chiều Trái (LH) có đủ 2 tai heo dầu + 1 tai dây dầu; dung sai chung kích thước không ghi theo ISO 2768-mK.`,

  'LEMDV201041402': `I. THÔNG SỐ KỸ THUẬT:
- Tên linh kiện: Giảm xóc trước phải (310mm) — Dùng chung DK V1, DK V2, S5, S5+
- Chiều dài lắp đặt (Đỉnh ty → Tâm lỗ trục bánh xe): 310.0 ±1.0 mm (Chiều dài tổng ~328 mm)
- Đường kính ngoài ty trong: Ø27.0 ±0.05 mm (đo thực tế: 26.98 mm), đầu ty có nút ren lục giác chìm
- Bề rộng cụm chân trục bánh xe: 29.9 ±0.2 mm (đo thực tế: 29.85 mm, hẹp hơn bên trái ~2.21 mm)
- Kết cấu thân vỏ: Thân vỏ trơn hoàn toàn (không có tai bắt heo dầu phanh đĩa & không có tai kẹp dây dầu)
- Vật liệu & bề mặt: Ty trong thép mạ Crôm cứng; Vỏ ngoài hợp kim nhôm đúc sơn tĩnh điện đen mờ
- NCC: Zhejiang Miheng Technology Co., Ltd. (Thiên Bình)

II. YÊU CẦU KỸ THUẬT (TIÊU CHUẨN IQC):
1. Ngoại quan: Bề mặt mạ Crôm ty trong sáng bóng đồng đều, không trầy xước, rỗ khí; vỏ nhôm sơn đen mờ đều màu, không bavia.
2. Chức năng thủy lực: Hành trình nén-hồi êm dịu, không kẹt, không tiếng kêu lạ; tuyệt đối không rò rỉ dầu qua phớt.
3. Lắp ghép & dung sai: Đúng chiều Phải (RH) thân trơn, đúng bề rộng chân trục 29.9 ±0.2 mm; dung sai chung theo ISO 2768-mK.`,

  'LEMDD101041302': `I. THÔNG SỐ KỸ THUẬT:
- Tên linh kiện: Giảm xóc trước trái (27-380) — Model DK D1
- Chiều dài lắp đặt (Đỉnh ty → Tâm lỗ trục bánh xe): 380.0 ±1.0 mm (Chiều dài tổng ~396 mm)
- Đường kính ngoài ty trong: Ø27.0 ±0.08 mm (đo thực tế: 26.93 mm)
- Tai bắt heo dầu phanh đĩa (2 lỗ): Khoảng cách tâm 44.1 ±0.2 mm (đo thực tế: 44.12 mm)
- Chi tiết phụ: Có 1 tai nhỏ kẹp dây dầu gần cổ phớt; thân vỏ có hốc gân lõm tăng cứng dọc mặt ngoài nửa dưới
- Vật liệu & bề mặt: Ty trong thép mạ Crôm cứng; Vỏ ngoài hợp kim nhôm đúc sơn đen mờ
- NCC: Zhejiang Miheng Technology Co., Ltd. (Thiên Bình)

II. YÊU CẦU KỸ THUẬT (TIÊU CHUẨN IQC):
1. Ngoại quan: Lớp mạ Crôm ty trong sáng bóng, không xước/rỗ; vỏ nhôm đúc sắc nét, sơn đen mờ đều màu, không bavia.
2. Chức năng thủy lực: Nén-hồi êm, không kẹt hành trình, không kêu lục cục, tuyệt đối không chảy/thấm dầu qua phớt.
3. Lắp ghép & dung sai: Kiểm tra đúng tâm 2 lỗ tai heo dầu 44.1 ±0.2 mm; dung sai chung theo ISO 2768-mK.`,

  'LEMDD101041303': `I. THÔNG SỐ KỸ THUẬT:
- Tên linh kiện: Giảm xóc trước phải (27-380) — Model DK D1
- Chiều dài lắp đặt (Đỉnh ty → Tâm lỗ trục bánh xe): 380.0 ±1.0 mm (Chiều dài tổng ~396 mm)
- Đường kính ngoài ty trong: Ø27.0 ±0.08 mm (đo thực tế: 26.92 mm)
- Kết cấu thân vỏ: Thân vỏ trơn (không có tai bắt heo dầu & không có tai kẹp dây dầu), có hốc gân lõm tăng cứng dọc mặt ngoài nửa dưới
- Vật liệu & bề mặt: Ty trong thép mạ Crôm cứng; Vỏ ngoài hợp kim nhôm đúc sơn đen mờ
- NCC: Zhejiang Miheng Technology Co., Ltd. (Thiên Bình)

II. YÊU CẦU KỸ THUẬT (TIÊU CHUẨN IQC):
1. Ngoại quan: Bề mặt mạ Crôm ty trong không trầy xước, bong tróc; vỏ nhôm sơn đen mờ đều màu, không nứt/bavia.
2. Chức năng thủy lực: Nén-hồi êm mượt, không kẹt, tuyệt đối không rò rỉ dầu qua phớt chắn bụi/phớt dầu.
3. Lắp ghép & dung sai: Đúng chiều dài 380 ±1.0 mm và đường kính ty Ø27; dung sai chung theo ISO 2768-mK.`,

  'LEMEZ101041602': `I. THÔNG SỐ KỸ THUẬT:
- Tên linh kiện: Giảm xóc trước trái EZ (27-320) — Dùng chung DK EZ1, EZ2, EZ3, EZ5, EZ5+
- Chiều dài lắp đặt (Đỉnh ty → Tâm lỗ trục bánh xe): 320.0 ±1.0 mm (Chiều dài tổng ~338 mm)
- Đường kính ngoài ty trong: Ø27.0 ±0.05 mm (đo thực tế: 26.96 mm), đầu ty có nút ren lục giác chìm
- Bề rộng cụm chân trục bánh xe: 33.4 ±0.2 mm (đo thực tế: 33.35 mm)
- Tai bắt heo dầu phanh đĩa (2 lỗ liền màng gân): Bề dày tai trên 17.22 mm / tai dưới 17.18 mm
- Dấu nhận diện & chi tiết phụ: Có dấu đúc nổi "PW" tại cụm chân trục; có 1 tai nhỏ kẹp dây dầu gần cổ phớt
- Vật liệu & bề mặt: Ty trong thép mạ Crôm cứng; Vỏ ngoài hợp kim nhôm đúc trụ thẳng sơn đen mờ
- NCC: Zhejiang Miheng Technology Co., Ltd. (Thiên Bình)

II. YÊU CẦU KỸ THUẬT (TIÊU CHUẨN IQC):
1. Ngoại quan: Ty mạ Crôm cứng bóng đều, không xước/rỗ; vỏ nhôm sơn đen mờ đều màu, chữ đúc "PW" rõ nét, không bavia.
2. Chức năng thủy lực: Nén-hồi êm, không kẹt, không kêu, tuyệt đối không rò rỉ dầu qua phớt.
3. Lắp ghép & dung sai: Đúng bề rộng chân trục 33.4 ±0.2 mm và bề dày 2 tai heo dầu 17.2 ±0.2 mm; dung sai chung theo ISO 2768-mK.`,

  'LEMEZ101041603': `I. THÔNG SỐ KỸ THUẬT:
- Tên linh kiện: Giảm xóc trước phải EZ (27-320) — Dùng chung DK EZ1, EZ2, EZ3, EZ5, EZ5+
- Chiều dài lắp đặt (Đỉnh ty → Tâm lỗ trục bánh xe): 320.0 ±1.0 mm (Chiều dài tổng ~338 mm)
- Đường kính ngoài ty trong: Ø27.0 ±0.05 mm (đo thực tế: 26.96 mm), đầu ty có nút ren lục giác chìm
- Bề rộng cụm chân trục bánh xe: 30.5 ±0.2 mm (đo thực tế: 30.48 mm, hẹp hơn bên trái ~2.87 mm)
- Kết cấu thân vỏ: Thân vỏ trơn hoàn toàn (không tai phanh đĩa), có dấu đúc nổi "PW" tại cụm chân trục
- Vật liệu & bề mặt: Ty trong thép mạ Crôm cứng; Vỏ ngoài hợp kim nhôm đúc trụ thẳng sơn đen mờ
- NCC: Zhejiang Miheng Technology Co., Ltd. (Thiên Bình)

II. YÊU CẦU KỸ THUẬT (TIÊU CHUẨN IQC):
1. Ngoại quan: Ty mạ Crôm không trầy xước, rỗ khí; vỏ nhôm sơn đen mờ đều màu, không bavia.
2. Chức năng thủy lực: Nén-hồi êm mượt, không kẹt, tuyệt đối không rò rỉ dầu qua phớt.
3. Lắp ghép & dung sai: Đúng bề rộng chân trục 30.5 ±0.2 mm; dung sai chung theo ISO 2768-mK.`,

  'LEMNOV010404': `I. THÔNG SỐ KỸ THUẬT:
- Tên linh kiện: Giảm xóc trước trái Nova (410mm) — Dùng chung DK Nova, DK Nova X
- Kiểu kết cấu: Giảm xóc ống lồng thủy lực cụm chân trục lệch tâm về phía trước (Leading-axle)
- Chiều dài lắp đặt (Đỉnh ty → Tâm lỗ trục bánh xe): 410.0 ±1.0 mm (Chiều dài tổng ~430 mm)
- Đường kính ngoài ty trong: Ø27.1 ±0.10 mm (đo thực tế: 27.07 mm), đầu ty trên có rãnh cài phe kẹp chảng ba
- Bề rộng cụm chân trục bánh xe: 35.4 ±0.2 mm (đo thực tế: 35.41 mm)
- Tai bắt heo dầu phanh đĩa (2 lỗ phía sau thân vỏ): Bề dày tai trên 20.40 mm / tai dưới 20.39 mm; có 1 tai kẹp dây dầu phía trên
- Dấu nhận diện: Dấu đúc nổi "MAP-37" trên thân vỏ nhôm đen mờ
- NCC: Zhejiang Miheng Technology Co., Ltd. (Thiên Bình)

II. YÊU CẦU KỸ THUẬT (TIÊU CHUẨN IQC):
1. Ngoại quan: Ty mạ Crôm sáng bóng, rãnh phe cài sắc nét không ba-via; vỏ nhôm sơn đen mờ đều màu, ký hiệu MAP-37 rõ.
2. Chức năng thủy lực: Nén-hồi êm dịu, không kẹt, không tiếng kêu lạ, tuyệt đối không thấm/rò rỉ dầu qua phớt.
3. Lắp ghép & dung sai: Đúng bề rộng chân trục 35.4 ±0.2 mm và bề dày tai heo dầu 20.4 ±0.2 mm; dung sai chung theo ISO 2768-mK.`,

  'LEMNOV010405': `I. THÔNG SỐ KỸ THUẬT:
- Tên linh kiện: Giảm xóc trước phải Nova (410mm) — Dùng chung DK Nova, DK Nova X
- Kiểu kết cấu: Giảm xóc ống lồng thủy lực cụm chân trục lệch tâm về phía trước (Leading-axle)
- Chiều dài lắp đặt (Đỉnh ty → Tâm lỗ trục bánh xe): 410.0 ±1.0 mm (Chiều dài tổng ~430 mm)
- Đường kính ngoài ty trong: Ø27.1 ±0.10 mm (đo thực tế: 27.15 mm), đầu ty trên có rãnh cài phe kẹp chảng ba
- Bề rộng cụm chân trục bánh xe: 32.9 ±0.2 mm (đo thực tế: 32.86 mm, hẹp hơn bên trái ~2.55 mm)
- Kết cấu thân vỏ: Thân vỏ trơn (không tai bắt heo dầu), có dấu đúc nổi "MAP-37" trên thân vỏ nhôm đen mờ
- NCC: Zhejiang Miheng Technology Co., Ltd. (Thiên Bình)

II. YÊU CẦU KỸ THUẬT (TIÊU CHUẨN IQC):
1. Ngoại quan: Ty mạ Crôm không xước/rỗ, rãnh phe đầu ty đạt chuẩn; vỏ nhôm sơn đen mờ đều màu, không nứt/bavia.
2. Chức năng thủy lực: Hành trình nén-hồi êm, không kẹt, tuyệt đối không rò rỉ dầu qua phớt.
3. Lắp ghép & dung sai: Đúng chiều dài 410 ±1.0 mm và bề rộng chân trục 32.9 ±0.2 mm; dung sai chung theo ISO 2768-mK.`
};

const items = [];
snap.forEach(d => {
  const p = d.data();
  const imgs = Array.isArray(p.images) ? p.images.filter(x => x && (typeof x === 'string' ? x.startsWith('http') : x.url?.startsWith('http'))) : [];
  if (imgs.length === 0) return;
  const hasSpec = String(p.techSpecs || '').trim().length > 0;
  if (hasSpec) return;
  const grp = String(p.specGroup || 'Chưa phân nhóm').trim() || 'Chưa phân nhóm';
  const code = String(p.partCode || d.id).trim().toUpperCase();
  const isReady = Boolean(readySpecs[code]);
  items.push({
    docId: d.id,
    partCode: code,
    partName: String(p.partName || '').trim(),
    specGroup: grp,
    priority: groupOrder[grp] || 9,
    supplierName: String(p.supplierName || '').trim(),
    imageCount: imgs.length,
    status: isReady ? 'ready_to_import' : 'pending',
    batchId: isReady ? 'batch_00_giam_xoc_truoc' : null,
    updatedDate: isReady ? '2026-12-23' : null
  });
});

items.sort((a, b) => a.priority - b.priority || b.imageCount - a.imageCount || a.partCode.localeCompare(b.partCode));

const scriptsDir = 'd:/dkqms/scripts';
const batchDir = path.join(scriptsDir, 'lk_specs_batches');
fs.mkdirSync(batchDir, { recursive: true });

const tracker = {
  createdAt: '2026-12-23',
  updatedAt: '2026-12-23',
  dailyQuotaPlan: {
    planTier: 'Pro (50-60% token/đợt)',
    mechanicalAndElectrical: '50-60 mã/đợt',
    plastics: '80-100 mã/đợt',
    estimatedTotalDays: '8-9 ngày'
  },
  summary: {
    totalToProcess: items.length,
    readyToImport: items.filter(x => x.status === 'ready_to_import').length,
    doneOnCloud: 0,
    pending: items.filter(x => x.status === 'pending').length
  },
  items
};
fs.writeFileSync(path.join(scriptsDir, 'lk_specs_tracker.json'), JSON.stringify(tracker, null, 2), 'utf8');

const batch00 = {
  batchId: 'batch_00_giam_xoc_truoc',
  createdAt: '2026-12-23',
  description: 'Lô #00: 8 mã giảm xóc trước Trái/Phải (DK V2, DK D1, DK EZ, DK Nova)',
  items: Object.entries(readySpecs).map(([partCode, techSpecs]) => {
    const meta = items.find(x => x.partCode === partCode);
    return {
      partCode,
      partName: meta?.partName || '',
      techSpecs
    };
  })
};
fs.writeFileSync(path.join(batchDir, 'batch_00_giam_xoc_truoc_8ma.json'), JSON.stringify(batch00, null, 2), 'utf8');

const grpStats = {};
for (const it of items) {
  const g = it.specGroup.toLowerCase() === 'nhựa chung' ? 'Nhựa chung' : it.specGroup;
  if (!grpStats[g]) grpStats[g] = { total: 0, ready: 0, pending: 0, imgs: 0 };
  grpStats[g].total++;
  grpStats[g].imgs += it.imageCount;
  if (it.status === 'ready_to_import') grpStats[g].ready++;
  else grpStats[g].pending++;
}

const rowsMd = Object.entries(grpStats)
  .map(([g, s]) => `| ${g} | ${s.total} | ${s.ready} | ${s.pending} | ${s.imgs} |`)
  .join('\n');

const md = `# Tiến độ Cào Ảnh & Điền Thông Số Kỹ Thuật (/lk) — DK QMS

- **Ngày khởi tạo:** 23/12/2026
- **Tổng số mã cần xử lý (đã có ảnh, chưa có \`techSpecs\`):** **${items.length}** mã
- **Định mức gói Pro (50–60% token/đợt):**
  - Nhóm Cơ khí & Điện (\`PT khung\`, \`PT điện\`, \`PT ốc\`): **50–60 mã / đợt**
  - Nhóm Nhựa (\`Nhựa màu\`, \`Nhựa chung\`): **80–100 mã / đợt**
  - Dự kiến hoàn thành toàn bộ: **8–9 ngày**

## Tổng hợp theo nhóm vật tư
| Nhóm vật tư | Tổng mã | Đã soạn (chờ/đã nhập) | Còn lại | Tổng số ảnh |
|---|---:|---:|---:|---:|
${rowsMd}

## Lịch sử các lô đã xuất JSON
| Mã lô | Ngày | Số mã | File JSON nhập vào \`/lk\` | Trạng thái |
|---|---|---:|---|---|
| \`batch_00_giam_xoc_truoc\` | 23/12/2026 | 8 | \`scripts/lk_specs_batches/batch_00_giam_xoc_truoc_8ma.json\` | Sẵn sàng nhập lên \`/lk\` |

> Mỗi lần bắt đầu đợt mới, anh Thao chỉ cần nhắn: **"Chạy lô thông số /lk tiếp theo"** — hệ thống sẽ đọc \`scripts/lk_specs_tracker.json\` và lấy đúng 50–60 mã \`pending\` kế tiếp.
`;
fs.writeFileSync(path.join(scriptsDir, 'TIEN_DO_THONG_SO_LK.md'), md, 'utf8');
console.log('DONE! Total:', items.length, 'Ready:', tracker.summary.readyToImport, 'Pending:', tracker.summary.pending);
process.exit(0);
