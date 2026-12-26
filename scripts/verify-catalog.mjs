import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SONGS_PATH = path.join(ROOT, 'src', 'data', 'songs.json');
const LOCK_PATH = path.join(ROOT, 'scripts', 'card-id-lock.json');

async function main() {
  const raw = await fs.readFile(SONGS_PATH, 'utf8');
  const songs = JSON.parse(raw);

  const errors = [];
  const ids = new Set();
  const appleIds = new Set();
  const titleLang = new Set();
  const byLang = { de: 0, en: 0 };
  const byEra = {};
  let starterCount = 0;

  for (const s of songs) {
    if (!s.id || !s.title || !s.artist || !s.year || !s.appleMusicId || !s.previewUrl) {
      errors.push(`Missing required fields on ${s.id || s.title}`);
    }
    if (ids.has(s.id)) errors.push(`Duplicate id: ${s.id}`);
    ids.add(s.id);

    if (appleIds.has(s.appleMusicId)) errors.push(`Duplicate appleMusicId: ${s.appleMusicId} (${s.title})`);
    appleIds.add(s.appleMusicId);

    const tl = `${s.title.toLowerCase().trim()}::${s.language}`;
    if (titleLang.has(tl)) errors.push(`Duplicate title+lang: ${tl}`);
    titleLang.add(tl);

    byLang[s.language] = (byLang[s.language] || 0) + 1;
    byEra[s.era] = (byEra[s.era] || 0) + 1;
    if (s.starterDeck) starterCount++;
  }

  // STRICT QR-CODE COMPATIBILITY CHECK against scripts/card-id-lock.json
  let lockedChecked = 0;
  try {
    const lockRaw = await fs.readFile(LOCK_PATH, 'utf8');
    const lock = JSON.parse(lockRaw);
    const byId = new Map(songs.map((s) => [s.id, s]));
    for (const [id, expected] of Object.entries(lock)) {
      lockedChecked++;
      const actual = byId.get(id);
      if (!actual) {
        errors.push(`LOCK VIOLATION: Existing QR card ID ${id} (${expected.title}) is MISSING!`);
        continue;
      }
      for (const field of ['cardNumber', 'title', 'language', 'year', 'era', 'starterDeck']) {
        if (actual[field] !== expected[field]) {
          errors.push(
            `LOCK VIOLATION on ${id}: field "${field}" changed from ${JSON.stringify(expected[field])} to ${JSON.stringify(actual[field])}`
          );
        }
      }
    }
  } catch (err) {
    errors.push(`Could not read scripts/card-id-lock.json: ${err.message}`);
  }

  console.log(`Total songs: ${songs.length}`);
  console.log(`Starter deck: ${starterCount}`);
  console.log(`QR Lock check: ${lockedChecked} locked IDs verified`);
  console.log(`Languages:`, byLang);
  console.log(`Eras:`, byEra);
  console.log(`Year range: ${Math.min(...songs.map((s) => s.year))} – ${Math.max(...songs.map((s) => s.year))}`);

  // Sample HTTP check on 10 previewUrls evenly distributed
  console.log('\nChecking 10 sample preview URLs...');
  const step = Math.max(1, Math.floor(songs.length / 10));
  let okCount = 0;
  for (let i = 0; i < 10 && i * step < songs.length; i++) {
    const s = songs[i * step];
    try {
      const res = await fetch(s.previewUrl, { method: 'HEAD' });
      const ok = res.status >= 200 && res.status < 400;
      if (ok) okCount++;
      console.log(`  [${ok ? 'OK' : 'FAIL ' + res.status}] ${s.id} ${s.title} (${s.year})`);
      if (!ok) errors.push(`Preview URL failed (${res.status}) for ${s.id}`);
    } catch (err) {
      console.log(`  [ERR] ${s.id} ${s.title}: ${err.message}`);
      errors.push(`Preview URL error for ${s.id}: ${err.message}`);
    }
  }

  if (songs.length < 300) {
    errors.push(`Song count (${songs.length}) is below minimum target 300`);
  }

  console.log(`\nPreview check: ${okCount}/10 OK`);
  if (errors.length > 0) {
    console.error('\nVerification errors:');
    for (const e of errors) console.error('  -', e);
    process.exit(1);
  }
  console.log('\nALL CATALOG & QR LOCK CHECKS PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
