import fs from 'fs';
import path from 'path';
import { initializeApp } from 'firebase/app';
import { initializeFirestore, collection, getDocs } from 'firebase/firestore';

// 1. Strip '- NCC: ...' line from batch_00 and batch_01
for (const fp of [
  'd:/dkqms/scripts/lk_specs_batches/batch_00_giam_xoc_truoc_8ma.json',
  'd:/dkqms/scripts/lk_specs_batches/batch_01_pt_khung_50ma.json'
]) {
  const obj = JSON.parse(fs.readFileSync(fp, 'utf8'));
  obj.items.forEach((it) => {
    it.techSpecs = it.techSpecs.replace(/\n-\s*NCC:[^\n]*/g, '').replace(/\n{3,}/g, '\n\n').trim();
  });
  fs.writeFileSync(fp, JSON.stringify(obj, null, 2), 'utf8');
  console.log('Stripped NCC from:', path.basename(fp), obj.items.length, 'items');
}

// 2. Query ALL shock absorbers with images on /lk
const app = initializeApp({
  projectId: 'steel-balancer-gq7jp',
  apiKey: 'AIzaSyAz6X3rJv4ScGNSoo7fsuFUKyEd4VAQrac',
  appId: '1:228875273175:web:476199da31f115fdb38192'
});
const db = initializeFirestore(app, {}, 'ai-studio-24f3ad28-43fa-4e4b-b0ee-f6e3fbdfeee3');
const snap = await getDocs(collection(db, 'dk_db_sync', 'dk_bom_parts', 'records'));

const shocks = [];
snap.forEach((d) => {
  const p = d.data();
  const nm = String(p.partName || '');
  const low = nm.toLowerCase();
  if (!(low.includes('giảm xóc') || low.includes('giam xoc') || low.includes('giảm sóc') || low.includes('phuộc') || low.includes('thụt'))) return;
  const imgs = (Array.isArray(p.images) ? p.images : [])
    .map((x, idx) => ({ idx: idx + 1, url: typeof x === 'string' ? x : x?.url || '' }))
    .filter((x) => x.url.startsWith('http'));
  if (imgs.length === 0) return;
  shocks.push({
    docId: d.id,
    partCode: String(p.partCode || d.id).trim().toUpperCase(),
    partName: nm.trim(),
    specGroup: String(p.specGroup || '').trim(),
    hasSpec: String(p.techSpecs || '').trim().length > 0,
    imgs
  });
});

shocks.sort((a, b) => a.partCode.localeCompare(b.partCode));
console.log('\n=== ALL SHOCK ABSORBERS WITH IMAGES ON /lk:', shocks.length, '===');
shocks.forEach((s, i) => console.log(`${String(i + 1).padStart(2, '0')}. ${s.partCode} | ${s.partName} | imgs:${s.imgs.length} | hasSpec:${s.hasSpec}`));

const alreadyDrawn = new Set([
  'LEMDV201041401', 'LEMDV201041402', 'LEMDD101041302', 'LEMDD101041303',
  'LEMEZ101041602', 'LEMEZ101041603', 'LEMNOV010404', 'LEMNOV010405'
]);
const toDownload = shocks.filter((s) => !alreadyDrawn.has(s.partCode));
const outDir = 'C:/Users/admin/.gemini/antigravity/brain/24b4c111-bb50-4f15-a2e5-fa50e3d20110/scratch/shocks_all';
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(toDownload, null, 2), 'utf8');

const dlJobs = [];
for (const s of toDownload) {
  for (const im of s.imgs) {
    dlJobs.push({ url: im.url, dest: path.join(outDir, `${s.partCode}_${im.idx}.jpg`) });
  }
}
for (let i = 0; i < dlJobs.length; i += 16) {
  await Promise.all(
    dlJobs.slice(i, i + 16).map(async (j) => {
      if (fs.existsSync(j.dest) && fs.statSync(j.dest).size > 1000) return;
      const res = await fetch(j.url);
      fs.writeFileSync(j.dest, Buffer.from(await res.arrayBuffer()));
    })
  );
}
console.log('Downloaded', dlJobs.length, 'images for', toDownload.length, 'remaining shock absorbers!');
process.exit(0);
