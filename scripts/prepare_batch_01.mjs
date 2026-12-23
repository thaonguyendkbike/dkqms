import fs from 'fs';
import path from 'path';
import { initializeApp } from 'firebase/app';
import { initializeFirestore, doc, getDoc } from 'firebase/firestore';

const trackerPath = 'd:/dkqms/scripts/lk_specs_tracker.json';
const tracker = JSON.parse(fs.readFileSync(trackerPath, 'utf8'));
const pending50 = tracker.items.filter((x) => x.status === 'pending').slice(0, 50);

console.log('Batch 01 count:', pending50.length);
console.log('Groups:', [...new Set(pending50.map((x) => x.specGroup))].join(', '));

const app = initializeApp({
  projectId: 'steel-balancer-gq7jp',
  apiKey: 'AIzaSyAz6X3rJv4ScGNSoo7fsuFUKyEd4VAQrac',
  appId: '1:228875273175:web:476199da31f115fdb38192'
});
const db = initializeFirestore(app, {}, 'ai-studio-24f3ad28-43fa-4e4b-b0ee-f6e3fbdfeee3');

const scratch = 'C:/Users/admin/.gemini/antigravity/brain/24b4c111-bb50-4f15-a2e5-fa50e3d20110/scratch';
const imgDir = `${scratch}/batch_01_imgs`;
fs.mkdirSync(imgDir, { recursive: true });

const manifest = [];
let totalImgs = 0;

// Fetch Firestore docs in parallel
const docs = await Promise.all(
  pending50.map(async (it) => {
    const s = await getDoc(doc(db, 'dk_db_sync', 'dk_bom_parts', 'records', it.docId));
    return s.exists() ? { meta: it, data: s.data() } : null;
  })
);

// Download images with concurrency limit of 12
const dlQueue = [];
for (const entry of docs.filter(Boolean)) {
  const { meta, data } = entry;
  const rawImgs = Array.isArray(data.images) ? data.images : [];
  const validImgs = rawImgs
    .map((x, idx) => ({
      idx: idx + 1,
      url: typeof x === 'string' ? x : x?.url || '',
      label: typeof x === 'object' ? (x?.label || x?.caption || '') : ''
    }))
    .filter((x) => x.url.startsWith('http'));

  const files = [];
  for (const img of validImgs) {
    const fname = `${meta.partCode}_${img.idx}.jpg`;
    files.push({ fname, label: img.label });
    dlQueue.push({ url: img.url, dest: path.join(imgDir, fname) });
    totalImgs++;
  }
  manifest.push({
    partCode: meta.partCode,
    docId: meta.docId,
    partName: String(data.partName || meta.partName || '').trim(),
    specGroup: String(data.specGroup || meta.specGroup || '').trim(),
    supplierName: String(data.supplierName || meta.supplierName || '').trim(),
    unit: String(data.unit || 'Cái').trim(),
    note: String(data.note || '').trim(),
    files
  });
}

// Execute downloads in chunks of 16
for (let i = 0; i < dlQueue.length; i += 16) {
  const chunk = dlQueue.slice(i, i + 16);
  await Promise.all(
    chunk.map(async (j) => {
      if (fs.existsSync(j.dest) && fs.statSync(j.dest).size > 1000) return;
      try {
        const res = await fetch(j.url);
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(j.dest, buf);
      } catch (e) {
        console.warn('DL fail:', j.dest, e.message);
      }
    })
  );
}

fs.writeFileSync(`${scratch}/batch_01_manifest.json`, JSON.stringify(manifest, null, 2), 'utf8');
console.log(`Manifest saved: ${manifest.length} parts, ${totalImgs} images downloaded!`);
manifest.forEach((m, i) => console.log(`${String(i + 1).padStart(2, '0')}. ${m.partCode} | ${m.partName} | NCC: ${m.supplierName} | imgs: ${m.files.length}`));
process.exit(0);
