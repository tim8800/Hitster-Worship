import fs from 'node:fs/promises';
import path from 'node:path';
import { getEraForYear } from './curated-songs.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SONGS_PATH = path.join(ROOT, 'src', 'data', 'songs.json');
const LOCK_PATH = path.join(ROOT, 'scripts', 'card-id-lock.json');

const FORBIDDEN_RECORDING =
  /klingendes gesangbuch|vorspiel|mitsingen|mistsingen|bernd dietrich|piano hymnal|organ accompaniment|guntermann|matthias lange|posaunen|blechbläser|kinder lieder|one voice children/i;

// Artist Expansion Pack — ONLY appended starting at WH-361 (never touches WH-001..WH-360!)
const ARTIST_PACK = [
  // === O'Bros (de, 15 songs) ===
  { group: "O'Bros", exactTrackId: 1838750182, title: 'Ja ich glaub', artist: "O'Bros", year: 2025, language: 'de' },
  { group: "O'Bros", exactTrackId: 6773633692, title: 'Wolken im Moshpit', artist: "O'Bros", year: 2026, language: 'de' },
  { group: "O'Bros", exactTrackId: 1611654503, title: 'Wunden zu Wunder', artist: "O'Bros", year: 2022, language: 'de' },
  { group: "O'Bros", exactTrackId: 1625207424, title: 'blessed', artist: "O'Bros", year: 2022, language: 'de' },
  { group: "O'Bros", exactTrackId: 1593174919, title: 'Real Life', artist: "O'Bros", year: 2021, language: 'de' },
  { group: "O'Bros", exactTrackId: 1593174920, title: 'Wenn ich heute geh', artist: "O'Bros", year: 2021, language: 'de' },
  { group: "O'Bros", exactTrackId: 1511681735, title: 'Kein Hype', artist: "O'Bros", year: 2020, language: 'de' },
  { group: "O'Bros", exactTrackId: 1511681911, title: 'Vergiss Nicht Zu Atmen', artist: "O'Bros", year: 2020, language: 'de' },
  { group: "O'Bros", exactTrackId: 1704149256, title: 'Amen Bruder', artist: "O'Bros", year: 2023, language: 'de' },
  { group: "O'Bros", exactTrackId: 1704149239, title: 'Durch die Flut', artist: "O'Bros", year: 2023, language: 'de' },
  { group: "O'Bros", exactTrackId: 1750224903, title: 'Liebesrausch', artist: "O'Bros & Copain", year: 2024, language: 'de' },
  { group: "O'Bros", exactTrackId: 1804067240, title: 'Egal was auch passiert', artist: "O'Bros", year: 2025, language: 'de' },
  { group: "O'Bros", exactTrackId: 1320183577, title: 'Chvrchies', artist: "O'Bros", year: 2017, language: 'de' },
  { group: "O'Bros", exactTrackId: 1320183989, title: 'Bekenntnis', artist: "O'Bros", year: 2017, language: 'de' },
  { group: "O'Bros", exactTrackId: 1049850877, title: 'Schalabanda-Flow', artist: "O'Bros", year: 2015, language: 'de' },

  // === Josiah Queen (en, 13 songs) ===
  { group: 'Josiah Queen', exactTrackId: 1785997621, title: "Can't Steal My Joy", artist: 'Josiah Queen & Brandon Lake', year: 2025, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 1843881107, title: 'JESUS IS COMING BACK SOON', artist: 'Forrest Frank & Josiah Queen', year: 2025, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 6786331745, title: 'AMAZING!', artist: 'ELEVATION RHYTHM & Josiah Queen', year: 2026, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 1861978106, title: 'demons', artist: 'Josiah Queen', year: 2026, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 6762682058, title: 'make heaven crowded', artist: 'Josiah Queen', year: 2026, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 6795596931, title: 'sundays', artist: 'Josiah Queen', year: 2026, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 1810587347, title: 'Two Wooden Beams', artist: 'Josiah Queen', year: 2025, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 1797657165, title: 'Yesterday Is Dead', artist: 'Josiah Queen', year: 2025, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 1818407517, title: 'Cloud And Fire', artist: 'Josiah Queen', year: 2025, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 1726167540, title: 'My Promised Land', artist: 'Josiah Queen', year: 2024, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 1778570539, title: 'lowest of lows', artist: 'Josiah Queen', year: 2024, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 1818407506, title: 'Watch Your Mouth', artist: 'Josiah Queen', year: 2025, language: 'en' },
  { group: 'Josiah Queen', exactTrackId: 1882829414, title: 'judas', artist: 'Josiah Queen', year: 2026, language: 'en' },

  // === Brandon Lake (en, 7 songs) ===
  { group: 'Brandon Lake', exactTrackId: 6798404527, title: 'How Good God Is', artist: 'Brandon Lake', year: 2026, language: 'en' },
  { group: 'Brandon Lake', exactTrackId: 1860392557, title: 'When A Cowboy Prays', artist: 'Brandon Lake & Cody Johnson', year: 2026, language: 'en' },
  { group: 'Brandon Lake', exactTrackId: 1887978274, title: 'The Jesus I Know Now', artist: 'Brandon Lake & Lainey Wilson', year: 2026, language: 'en' },
  { group: 'Brandon Lake', exactTrackId: 6763327641, title: 'The Author', artist: 'Brandon Lake & Nick Jonas', year: 2026, language: 'en' },
  { group: 'Brandon Lake', exactTrackId: 1804396311, title: "Daddy's DNA", artist: 'Brandon Lake', year: 2025, language: 'en' },
  { group: 'Brandon Lake', exactTrackId: 1804396335, title: 'SEVENS', artist: 'Brandon Lake', year: 2025, language: 'en' },
  { group: 'Brandon Lake', exactTrackId: 1619825494, title: "Don't You Give Up On Me", artist: 'Brandon Lake', year: 2022, language: 'en' },

  // === Lauren Daigle (en, 10 songs) ===
  { group: 'Lauren Daigle', exactTrackId: 1560656297, title: 'Trust in You', artist: 'Lauren Daigle', year: 2015, language: 'en' },
  { group: 'Lauren Daigle', exactTrackId: 1560661434, title: 'How Can It Be', artist: 'Lauren Daigle', year: 2014, language: 'en' },
  { group: 'Lauren Daigle', exactTrackId: 1447184847, title: 'Look Up Child', artist: 'Lauren Daigle', year: 2018, language: 'en' },
  { group: 'Lauren Daigle', exactTrackId: 1447184831, title: 'Still Rolling Stones', artist: 'Lauren Daigle', year: 2018, language: 'en' },
  { group: 'Lauren Daigle', exactTrackId: 1694346754, title: 'Thank God I Do', artist: 'Lauren Daigle', year: 2023, language: 'en' },
  { group: 'Lauren Daigle', exactTrackId: 1827130545, title: 'Let It Be A Hallelujah', artist: 'Lauren Daigle', year: 2025, language: 'en' },
  { group: 'Lauren Daigle', exactTrackId: 1447184851, title: 'Remember', artist: 'Lauren Daigle', year: 2018, language: 'en' },
  { group: 'Lauren Daigle', exactTrackId: 1447184846, title: 'Love Like This', artist: 'Lauren Daigle', year: 2018, language: 'en' },
  { group: 'Lauren Daigle', exactTrackId: 1560658895, title: 'Light of the World', artist: 'Lauren Daigle', year: 2013, language: 'en' },
  { group: 'Lauren Daigle', exactTrackId: 1447184845, title: 'Everything', artist: 'Lauren Daigle', year: 2018, language: 'en' },

  // === NF (en, 17 songs) ===
  { group: 'NF', exactTrackId: 1440849363, title: 'Let You Down', artist: 'NF', year: 2017, language: 'en' },
  { group: 'NF', exactTrackId: 1470132471, title: 'The Search', artist: 'NF', year: 2019, language: 'en' },
  { group: 'NF', exactTrackId: 1470132722, title: 'When I Grow Up', artist: 'NF', year: 2019, language: 'en' },
  { group: 'NF', exactTrackId: 1670412645, title: 'HOPE', artist: 'NF', year: 2023, language: 'en' },
  { group: 'NF', exactTrackId: 1670413058, title: 'HAPPY', artist: 'NF', year: 2023, language: 'en' },
  { group: 'NF', exactTrackId: 1670413039, title: 'MOTTO', artist: 'NF', year: 2023, language: 'en' },
  { group: 'NF', exactTrackId: 1670413233, title: 'RUNNING', artist: 'NF', year: 2023, language: 'en' },
  { group: 'NF', exactTrackId: 1553381058, title: 'CLOUDS', artist: 'NF', year: 2021, language: 'en' },
  { group: 'NF', exactTrackId: 1553381287, title: 'JUST LIKE YOU', artist: 'NF', year: 2021, language: 'en' },
  { group: 'NF', exactTrackId: 1470132720, title: 'Time', artist: 'NF', year: 2019, language: 'en' },
  { group: 'NF', exactTrackId: 1440849544, title: 'If You Want Love', artist: 'NF', year: 2017, language: 'en' },
  { group: 'NF', exactTrackId: 1440849677, title: 'Lie', artist: 'NF', year: 2017, language: 'en' },
  { group: 'NF', exactTrackId: 1440816527, title: 'Mansion', artist: 'NF feat. Fleurie', year: 2015, language: 'en' },
  { group: 'NF', exactTrackId: 1440816733, title: 'Paralyzed', artist: 'NF', year: 2015, language: 'en' },
  { group: 'NF', exactTrackId: 1440845894, title: 'Therapy Session', artist: 'NF', year: 2016, language: 'en' },
  { group: 'NF', exactTrackId: 1440845900, title: 'How Could You Leave Us', artist: 'NF', year: 2016, language: 'en' },
  { group: 'NF', exactTrackId: 1848272862, title: 'FEAR', artist: 'NF', year: 2025, language: 'en' },

  // === for KING & COUNTRY (en, 4 songs) ===
  { group: 'for KING & COUNTRY', exactTrackId: 1398353598, title: 'God Only Knows', artist: 'for KING & COUNTRY', year: 2018, language: 'en' },
  { group: 'for KING & COUNTRY', exactTrackId: 1163435938, title: 'The Proof of Your Love', artist: 'for KING & COUNTRY', year: 2012, language: 'en' },
  { group: 'for KING & COUNTRY', exactTrackId: 1398353596, title: 'joy.', artist: 'for KING & COUNTRY', year: 2018, language: 'en' },
  { group: 'for KING & COUNTRY', exactTrackId: 1219039821, title: 'Priceless', artist: 'for KING & COUNTRY', year: 2016, language: 'en' },

  // === TobyMac (en, 5 songs) ===
  { group: 'TobyMac', exactTrackId: 1804448193, title: 'Heaven On My Mind', artist: 'TobyMac & Forrest Frank', year: 2025, language: 'en' },
  { group: 'TobyMac', exactTrackId: 1444889254, title: 'I just need U.', artist: 'TobyMac', year: 2018, language: 'en' },
  { group: 'TobyMac', exactTrackId: 720105409, title: 'Speak Life', artist: 'TobyMac', year: 2012, language: 'en' },
  { group: 'TobyMac', exactTrackId: 1553371780, title: 'Help Is On The Way (Maybe Midnight)', artist: 'TobyMac', year: 2021, language: 'en' },
  { group: 'TobyMac', exactTrackId: 1440845078, title: 'Love Broke Thru', artist: 'TobyMac', year: 2015, language: 'en' },

  // === Hulvey (en, 3 songs) ===
  { group: 'Hulvey', exactTrackId: 1789910772, title: 'BRING HEAVEN DOWN', artist: 'Hulvey', year: 2025, language: 'en' },
  { group: 'Hulvey', exactTrackId: 1809174847, title: 'RAIN ON ME', artist: 'Hulvey & Alex Jean', year: 2025, language: 'en' },
  { group: 'Hulvey', exactTrackId: 1590013628, title: "Can't Tell It All (Remix)", artist: 'Hulvey, KB & Lecrae', year: 2021, language: 'en' },

  // === Tauren Wells (en, 5 songs) ===
  { group: 'Tauren Wells', exactTrackId: 1249506858, title: 'Hills and Valleys', artist: 'Tauren Wells', year: 2016, language: 'en' },
  { group: 'Tauren Wells', exactTrackId: 1249506863, title: 'Known', artist: 'Tauren Wells', year: 2017, language: 'en' },
  { group: 'Tauren Wells', exactTrackId: 1249506867, title: "God's Not Done with You", artist: 'Tauren Wells', year: 2017, language: 'en' },
  { group: 'Tauren Wells', exactTrackId: 1616545960, title: 'Joy In The Morning', artist: 'Tauren Wells', year: 2022, language: 'en' },
  { group: 'Tauren Wells', exactTrackId: 1894277395, title: 'How Great', artist: 'Phil Wickham, Tauren Wells & Hulvey', year: 2026, language: 'en' },

  // === Anne Wilson (en, 4 songs) ===
  { group: 'Anne Wilson', exactTrackId: 1561276638, title: 'My Jesus', artist: 'Anne Wilson', year: 2021, language: 'en' },
  { group: 'Anne Wilson', exactTrackId: 6798862464, title: 'Who I Am To You', artist: 'Anne Wilson', year: 2026, language: 'en' },
  { group: 'Anne Wilson', exactTrackId: 1818232400, title: 'God Story', artist: 'Anne Wilson', year: 2025, language: 'en' },
  { group: 'Anne Wilson', exactTrackId: 1707420074, title: 'Strong', artist: 'Anne Wilson', year: 2023, language: 'en' },

  // === Copain (de, 4 songs) ===
  { group: 'Copain', exactTrackId: 1733616609, title: 'Ruf zu Dir', artist: 'Copain & Maik the Maker', year: 2024, language: 'de' },
  { group: 'Copain', exactTrackId: 1568582865, title: 'Sola Gratia', artist: 'PRAY & Copain', year: 2021, language: 'de' },
  { group: 'Copain', exactTrackId: 1762606729, title: 'Näher an dein Herz', artist: 'vu.anesa, Copain & Maik the Maker', year: 2024, language: 'de' },
  { group: 'Copain', exactTrackId: 1643666898, title: 'Momente', artist: 'Copain & FRED', year: 2022, language: 'de' },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function seededShuffle(items, seed = 20261227) {
  const arr = [...items];
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function batchLookup(ids, country) {
  const map = new Map();
  const batches = chunk(ids, 35);
  for (let i = 0; i < batches.length; i++) {
    const csv = batches[i].join(',');
    const url = `https://itunes.apple.com/lookup?id=${csv}&country=${country}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'HimmelHitsCatalog/1.0' } });
    if (!res.ok) {
      console.warn(`  [WARN] Lookup ${country} batch ${i + 1} HTTP ${res.status}`);
    } else {
      const data = await res.json();
      for (const item of data?.results || []) {
        if (item.trackId && item.previewUrl && item.previewUrl.startsWith('https://')) {
          map.set(item.trackId, item);
        }
      }
    }
    if (i < batches.length - 1) await sleep(500);
  }
  return map;
}

async function checkPreviewUrl(url) {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    return res.status >= 200 && res.status < 400;
  } catch {
    return false;
  }
}

async function runWithConcurrency(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await fn(items[current], current);
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const existing = JSON.parse(await fs.readFile(SONGS_PATH, 'utf8'));
  const lock = JSON.parse(await fs.readFile(LOCK_PATH, 'utf8'));

  const usedAppleIds = new Set(existing.map((s) => s.appleMusicId));
  const usedTitleLang = new Set(existing.map((s) => `${s.title.toLowerCase().trim()}::${s.language}`));
  const maxNum = Math.max(...existing.map((s) => s.cardNumber));

  console.log(`Loaded ${existing.length} existing songs (max cardNumber: ${maxNum}).`);
  console.log(`Fetching metadata for ${ARTIST_PACK.length} candidate tracks via iTunes batch lookup...`);

  const allIds = ARTIST_PACK.map((c) => c.exactTrackId);
  const deMap = await batchLookup(allIds, 'DE');
  console.log(`  DE lookup returned ${deMap.size}/${allIds.length} tracks with HTTPS previewUrl.`);

  const missingIds = allIds.filter((id) => !deMap.has(id));
  const usMap = missingIds.length > 0 ? await batchLookup(missingIds, 'US') : new Map();
  if (missingIds.length > 0) {
    console.log(`  US fallback returned ${usMap.size}/${missingIds.length} missing tracks.`);
  }

  const candidates = [];
  const skipped = [];

  for (const cand of ARTIST_PACK) {
    const tlKey = `${cand.title.toLowerCase().trim()}::${cand.language}`;
    if (usedAppleIds.has(cand.exactTrackId) || usedTitleLang.has(tlKey)) {
      skipped.push({ reason: 'duplicate', cand });
      continue;
    }

    const track = deMap.get(cand.exactTrackId) || usMap.get(cand.exactTrackId);
    if (!track || !track.previewUrl || !track.previewUrl.startsWith('https://')) {
      skipped.push({ reason: 'missing/no-preview', cand });
      continue;
    }

    if (FORBIDDEN_RECORDING.test(track.artistName || '')) {
      skipped.push({ reason: 'forbidden-artist', cand, rec: track.artistName });
      continue;
    }

    candidates.push({ cand, track, tlKey });
  }

  console.log(`Checking preview URLs (HEAD, concurrency 8) for ${candidates.length} tracks...`);
  const headResults = await runWithConcurrency(candidates, 8, async ({ cand, track }) => {
    const ok = await checkPreviewUrl(track.previewUrl);
    if (!ok) console.log(`  [BAD URL] ${cand.title} — ${cand.artist} (${track.trackId})`);
    return ok;
  });

  const found = [];
  const addedByGroup = {};

  for (let i = 0; i < candidates.length; i++) {
    if (!headResults[i]) {
      skipped.push({ reason: 'bad-preview-url', cand: candidates[i].cand });
      continue;
    }
    const { cand, track, tlKey } = candidates[i];
    if (usedAppleIds.has(track.trackId) || usedTitleLang.has(tlKey)) {
      skipped.push({ reason: 'duplicate', cand });
      continue;
    }

    usedAppleIds.add(track.trackId);
    usedTitleLang.add(tlKey);

    const spotifyQuery = `${cand.title} ${cand.artist}`;
    found.push({
      title: cand.title,
      artist: cand.artist,
      year: cand.year,
      language: cand.language,
      era: getEraForYear(cand.year),
      appleMusicId: track.trackId,
      appleMusicUrl: track.trackViewUrl,
      previewUrl: track.previewUrl,
      artworkUrl: track.artworkUrl100 ? track.artworkUrl100.replace('100x100bb', '300x300bb') : undefined,
      recordingArtist: track.artistName,
      spotifyQuery,
      spotifySearchUrl: `https://open.spotify.com/search/${encodeURIComponent(spotifyQuery)}`,
      starterDeck: false,
    });
    addedByGroup[cand.group] = (addedByGroup[cand.group] || 0) + 1;
  }

  // Deterministic shuffle ONLY for the newly added batch (never touches WH-001..WH-360!)
  const shuffledNew = seededShuffle(found, 20261227);
  const appended = shuffledNew.map((s, idx) => {
    const cardNumber = maxNum + idx + 1;
    const id = `WH-${String(cardNumber).padStart(3, '0')}`;
    return { id, cardNumber, ...s };
  });

  const combined = [...existing, ...appended];
  await fs.writeFile(SONGS_PATH, JSON.stringify(combined, null, 2) + '\n', 'utf8');

  // Append ONLY the new IDs to scripts/card-id-lock.json
  for (const s of appended) {
    lock[s.id] = {
      cardNumber: s.cardNumber,
      title: s.title,
      language: s.language,
      year: s.year,
      era: s.era,
      starterDeck: s.starterDeck,
    };
  }
  await fs.writeFile(LOCK_PATH, JSON.stringify(lock, null, 2) + '\n', 'utf8');

  console.log(`\nAdded ${appended.length} new verified songs (WH-${maxNum + 1}..WH-${maxNum + appended.length}).`);
  console.log(`Total catalog size: ${combined.length}`);
  console.log('\nAdded per artist group:');
  for (const [group, count] of Object.entries(addedByGroup)) {
    console.log(`  - ${group}: +${count}`);
  }
  if (skipped.length > 0) {
    console.log(`\nSkipped (${skipped.length}):`);
    for (const sk of skipped) {
      console.log(`  - [${sk.reason}] ${sk.cand.group}: ${sk.cand.title} — ${sk.cand.artist} (${sk.cand.exactTrackId})`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
