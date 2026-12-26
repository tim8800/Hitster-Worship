import fs from 'node:fs/promises';
import path from 'node:path';
import { CURATED_SONGS, getEraForYear } from './curated-songs.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const CACHE_PATH = path.join(ROOT, 'scripts', 'catalog-cache.json');
const OUTPUT_PATH = path.join(ROOT, 'src', 'data', 'songs.json');

const BAD_WORDS = [
  'karaoke',
  'instrumental',
  'ringtone',
  'lullaby',
  'baby',
  'music box',
  'tribute',
  'backing track',
  'split track',
  'minus one',
  'playalong',
  'play-along',
  'demo',
  'commentary',
  'remix',
  '8-bit',
  'piano cover',
  'acoustic guitar karaoke',
  'workout',
  'sleep',
  'in the style of',
  'made famous by',
  'bläserensemble',
  'blaeserensemble',
  'brass ensemble',
  'hörbücher',
  'knabenchor',
  'orgelmusik',
  'pipe organ',
  'klingendes gesangbuch',
  'vorspiel',
  'mitsingen',
  'mistsingen',
  'bernd dietrich',
  'piano hymnal',
  'accompaniment',
  'guntermann',
  'organ accompaniments',
];

const BATCH_QUERIES = [
  // International Worship
  { term: 'Hillsong Worship', country: 'DE', limit: 200 },
  { term: 'Hillsong UNITED', country: 'DE', limit: 200 },
  { term: 'Hillsong Young Free', country: 'DE', limit: 100 },
  { term: 'Elevation Worship', country: 'DE', limit: 200 },
  { term: 'Elevation Rhythm', country: 'DE', limit: 60 },
  { term: 'Bethel Music', country: 'DE', limit: 200 },
  { term: 'Chris Tomlin', country: 'DE', limit: 200 },
  { term: 'Matt Redman', country: 'DE', limit: 150 },
  { term: 'Phil Wickham', country: 'DE', limit: 150 },
  { term: 'Maverick City Music', country: 'DE', limit: 150 },
  { term: 'Brandon Lake', country: 'DE', limit: 100 },
  { term: 'Cody Carnes', country: 'DE', limit: 100 },
  { term: 'Kari Jobe', country: 'DE', limit: 100 },
  { term: 'Michael W Smith', country: 'DE', limit: 150 },
  { term: 'Casting Crowns', country: 'DE', limit: 120 },
  { term: 'Delirious', country: 'DE', limit: 120 },
  { term: 'Tim Hughes', country: 'DE', limit: 80 },
  { term: 'Paul Baloche', country: 'DE', limit: 100 },
  { term: 'Matt Maher', country: 'DE', limit: 100 },
  { term: 'Israel Houghton', country: 'DE', limit: 100 },
  { term: 'Lauren Daigle', country: 'DE', limit: 80 },
  { term: 'Charity Gayle', country: 'DE', limit: 60 },
  { term: 'Forrest Frank', country: 'DE', limit: 80 },
  { term: 'Josiah Queen', country: 'DE', limit: 50 },
  { term: 'Amy Grant', country: 'DE', limit: 100 },
  { term: 'Keith Green', country: 'DE', limit: 100 },
  { term: 'Rich Mullins', country: 'DE', limit: 80 },
  { term: 'Twila Paris', country: 'DE', limit: 80 },
  { term: 'Don Moen', country: 'DE', limit: 100 },
  { term: 'Maranatha Praise', country: 'DE', limit: 100 },
  { term: 'CityAlight', country: 'DE', limit: 80 },
  { term: 'Keith Getty', country: 'DE', limit: 100 },
  { term: 'Brooke Ligertwood', country: 'DE', limit: 60 },
  { term: 'Passion worship', country: 'DE', limit: 150 },
  { term: 'Traditional Hymns', country: 'DE', limit: 200 },
  { term: 'Christian Hymns Choir', country: 'DE', limit: 150 },
  // German Worship & Kirchenlieder
  { term: 'Outbreakband', country: 'DE', limit: 200 },
  { term: 'Urban Life Worship', country: 'DE', limit: 150 },
  { term: 'ICF Worship', country: 'DE', limit: 150 },
  { term: 'Koenige Priester', country: 'DE', limit: 150 },
  { term: 'Alive Worship', country: 'DE', limit: 120 },
  { term: 'Yada Worship', country: 'DE', limit: 100 },
  { term: 'DMMK', country: 'DE', limit: 100 },
  { term: 'Albert Frey', country: 'DE', limit: 200 },
  { term: 'Lothar Kosse', country: 'DE', limit: 180 },
  { term: 'Feiert Jesus', country: 'DE', limit: 200 },
  { term: 'Feiert Jesus 1', country: 'DE', limit: 120 },
  { term: 'Feiert Jesus 2', country: 'DE', limit: 120 },
  { term: 'Feiert Jesus 3', country: 'DE', limit: 120 },
  { term: 'Arne Kopfermann', country: 'DE', limit: 150 },
  { term: 'Manfred Siebald', country: 'DE', limit: 200 },
  { term: 'Martin Pepper', country: 'DE', limit: 150 },
  { term: 'Sefora Nelson', country: 'DE', limit: 150 },
  { term: 'Clemens Bittlinger', country: 'DE', limit: 120 },
  { term: 'Hella Heizmann', country: 'DE', limit: 120 },
  { term: 'Gerhard Schnitter', country: 'DE', limit: 120 },
  { term: 'Siegfried Fietz', country: 'DE', limit: 120 },
  { term: 'Johannes Nitsch', country: 'DE', limit: 100 },
  { term: 'Peter Strauch', country: 'DE', limit: 100 },
  { term: 'O Bros', country: 'DE', limit: 100 },
  { term: 'Hillsong Deutsch', country: 'DE', limit: 100 },
  { term: 'Evangelisches Gesangbuch', country: 'DE', limit: 200 },
  { term: 'Kirchenlieder Chor', country: 'DE', limit: 200 },
  { term: 'Die schönsten Kirchenlieder', country: 'DE', limit: 200 },
  { term: 'Gotteslob', country: 'DE', limit: 150 },
  { term: 'Paul Gerhardt Lieder', country: 'DE', limit: 120 },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function normalize(str = '') {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[’'`"„“()[\]{}.,!?;:/\\&+-]/g, ' ')
    .replace(/\b(feat|ft|live|version|remix|edit|single|radio|acoustic|remastered|original|deutsch|german|english|studio|reprise|chor|choir)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleCore(str = '') {
  return normalize(str.replace(/\([^)]*\)/g, ' '));
}

function tokens(str = '') {
  return normalize(str)
    .split(' ')
    .filter((w) => w.length >= 2);
}

function isBadTrack(track) {
  if (!track || !track.trackId || !track.previewUrl || !track.trackName) return true;
  if (track.wrapperType && track.wrapperType !== 'track') return true;
  if (track.kind && track.kind !== 'song') return true;
  const hay = `${track.trackName || ''} ${track.artistName || ''} ${track.collectionName || ''}`.toLowerCase();
  return BAD_WORDS.some((w) => hay.includes(w));
}

function scoreCandidate(song, track) {
  if (isBadTrack(track)) return -1;

  const targetFull = normalize(song.title);
  const targetCore = titleCore(song.title);
  const candFull = normalize(track.trackName);
  const candCore = titleCore(track.trackName);

  const rawTitle = (track.trackName || '').toLowerCase();
  const targetRaw = song.title.toLowerCase();

  let score = 0;

  if (candFull === targetFull) score += 120;
  else if (candCore && targetCore && candCore === targetCore) score += 108;
  else if (targetCore.length >= 5 && candCore.startsWith(targetCore)) score += 88;
  else if (candCore.length >= 5 && targetCore.startsWith(candCore)) {
    // Reject partial prefix matches where target is a longer distinct song (e.g. "So will ich" matching "So Will I")
    if (Math.abs(targetCore.length - candCore.length) > 0 && targetCore.length - candCore.length <= 4) {
      return -1;
    }
    score += 78;
  } else if (targetCore.length >= 6 && candFull.includes(targetCore)) score += 70;
  else {
    const tTok = tokens(targetCore);
    const cTok = new Set(tokens(candCore));
    if (tTok.length === 0) return -1;
    let hits = 0;
    for (const w of tTok) {
      if (cTok.has(w)) hits++;
    }
    const ratio = hits / tTok.length;
    if (ratio < 0.72) return -1;
    score += Math.round(ratio * 65);
  }

  // Prevent language cross-matches on famous bilingual hymns & false friends
  if (song.language === 'de') {
    if (/\b(english|spanish|french|portuguese|italiano|medley)\b/i.test(rawTitle)) score -= 25;
    if (/\bso will i\b/i.test(rawTitle) && /\bso will ich\b/i.test(targetRaw)) return -1;
    if (/\btochter zion\b/i.test(rawTitle) && !/\btochter zion\b/i.test(targetRaw)) return -1;
    if (/\bkomm heiliger geist\b/i.test(targetRaw) && /\bherre gott\b/i.test(rawTitle)) return -1;
    if (/\bhallelujah\b/i.test(targetRaw) && /casting crowns/i.test(track.artistName || '')) return -1;
  } else {
    if (/\b(deutsch|german|spanish|espanol|french|portuguese|italiano)\b/i.test(rawTitle)) score -= 25;
  }

  // Artist match bonus
  const artistWords = tokens(song.artist).filter(
    (w) => !['de', 'en', 'spiritual', 'hymn', 'worship', 'music', 'the', 'and', 'und', 'von', 'der', 'die', 'das'].includes(w)
  );
  const candArtist = normalize(`${track.artistName || ''} ${track.collectionName || ''}`);
  let artistHits = 0;
  for (const w of artistWords) {
    if (candArtist.includes(w)) artistHits++;
  }
  if (artistWords.length > 0 && artistHits > 0) {
    score += Math.min(45, artistHits * 18);
  } else if (song.year >= 1995 && !/hymn|spiritual|kirchenlied/i.test(song.artist)) {
    // Modern songs with very short/generic titles MUST match their artist
    if (targetCore.length <= 10 || targetCore.split(' ').length <= 2) {
      return -1;
    }
    score -= 10;
  }

  // Prefer studio versions over live/medley when not requested
  if (/\bmedley\b/i.test(rawTitle) && !/\bmedley\b/i.test(targetRaw)) score -= 22;
  if (/\blive\b/i.test(rawTitle)) score -= 4;
  if (/\bacoustic\b/i.test(rawTitle)) score -= 3;
  if (/\b(short|radio)\b/i.test(rawTitle)) score += 2;
  if (track.trackTimeMillis && track.trackTimeMillis < 90000) score -= 18;
  if (track.trackTimeMillis && track.trackTimeMillis > 600000) score -= 8;

  // Prefer exact track title length closeness
  const lenDiff = Math.abs(candCore.length - targetCore.length);
  score -= Math.min(12, Math.floor(lenDiff / 4));

  return score;
}

async function fetchItunes(term, country = 'DE', limit = 15, attempt = 0) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&entity=song&limit=${limit}`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'WorshipHitsterCatalogBuilder/1.0' } });
    if (res.status === 429 || res.status === 403) {
      if (attempt >= 4) {
        console.warn(`  [WARN] Rate limit (${res.status}) for "${term}" after retries.`);
        return [];
      }
      const wait = 1800 * Math.pow(2, attempt);
      console.warn(`  [RATE ${res.status}] Waiting ${wait}ms for "${term}"...`);
      await sleep(wait);
      return fetchItunes(term, country, limit, attempt + 1);
    }
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.results) ? data.results : [];
  } catch (err) {
    if (attempt < 2) {
      await sleep(1000 * (attempt + 1));
      return fetchItunes(term, country, limit, attempt + 1);
    }
    return [];
  }
}

function seededShuffle(items, seed = 20261226) {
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

function simplifyTrack(t) {
  return {
    trackId: t.trackId,
    trackName: t.trackName,
    artistName: t.artistName,
    collectionName: t.collectionName,
    trackViewUrl: t.trackViewUrl,
    previewUrl: t.previewUrl,
    artworkUrl100: t.artworkUrl100,
    releaseDate: t.releaseDate,
    trackTimeMillis: t.trackTimeMillis,
    wrapperType: t.wrapperType,
    kind: t.kind,
  };
}

function buildSpotifyQuery(song) {
  if (song.spotifyQuery) return song.spotifyQuery;
  const cleanTitle = song.title.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  const primaryArtist = song.artist.split(/[/,&]/)[0].trim();
  if (song.year < 1970) {
    return `${cleanTitle}`;
  }
  return `${cleanTitle} ${primaryArtist}`;
}

async function loadCache() {
  try {
    const raw = await fs.readFile(CACHE_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { batches: {}, searches: {} };
  }
}

async function saveCache(cache) {
  await fs.writeFile(CACHE_PATH, JSON.stringify(cache), 'utf8');
}

function selectBalancedStarterDeck(songs, targetSize = 120) {
  const buckets = new Map();
  for (const s of songs) {
    const key = `${s.era}:${s.language}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(s);
  }

  for (const [key, list] of buckets) {
    buckets.set(key, seededShuffle(list, key.length * 1337 + 42));
  }

  const keys = [...buckets.keys()].sort();
  const selected = new Set();
  const starter = [];

  // Desired approximate targets per era (total 120, ~50% DE / ~50% EN)
  const eraTargets = {
    klassiker: 20,
    '70er-80er': 20,
    '90er-2000er': 28,
    '2010er': 28,
    '2020er': 24,
  };

  for (const [era, count] of Object.entries(eraTargets)) {
    const half = Math.floor(count / 2);
    const deList = buckets.get(`${era}:de`) || [];
    const enList = buckets.get(`${era}:en`) || [];

    for (const s of deList.slice(0, half)) {
      if (!selected.has(s.appleMusicId)) {
        selected.add(s.appleMusicId);
        starter.push(s);
      }
    }
    for (const s of enList.slice(0, count - half)) {
      if (!selected.has(s.appleMusicId)) {
        selected.add(s.appleMusicId);
        starter.push(s);
      }
    }
  }

  // Fill up to targetSize round-robin from remaining songs
  let idx = 0;
  while (starter.length < targetSize && idx < 200) {
    for (const key of keys) {
      if (starter.length >= targetSize) break;
      const list = buckets.get(key);
      if (idx < list.length) {
        const candidate = list[idx];
        if (!selected.has(candidate.appleMusicId)) {
          selected.add(candidate.appleMusicId);
          starter.push(candidate);
        }
      }
    }
    idx++;
  }

  return starter;
}

async function main() {
  const OFFLINE = process.argv.includes('--offline');
  console.log(`Worship Hitster Catalog Builder${OFFLINE ? ' (cache-only)' : ''}`);
  console.log(`Curated candidates: ${CURATED_SONGS.length}`);

  const cache = await loadCache();
  cache.batches = cache.batches || {};
  cache.searches = cache.searches || {};

  // Step 1: Fetch batch artist/collection indexes
  const poolMap = new Map();
  let batchFetched = 0;
  for (const b of BATCH_QUERIES) {
    const cacheKey = `${b.country}:${b.term}:${b.limit}`;
    let rows = cache.batches[cacheKey];
    if (!rows && !OFFLINE) {
      const results = await fetchItunes(b.term, b.country, b.limit);
      rows = results.filter((r) => !isBadTrack(r)).map(simplifyTrack);
      cache.batches[cacheKey] = rows;
      batchFetched++;
      if (batchFetched % 10 === 0) {
        await saveCache(cache);
        console.log(`  Batch progress: ${batchFetched} fetched, pool=${poolMap.size}`);
      }
      await sleep(320);
    }
    if (rows) {
      for (const r of rows) {
        poolMap.set(r.trackId, r);
      }
    }
  }
  // Also include any previously cached individual search tracks in the pool
  for (const rows of Object.values(cache.searches)) {
    for (const r of rows) {
      if (r && r.trackId) poolMap.set(r.trackId, r);
    }
  }
  if (!OFFLINE) await saveCache(cache);
  const pool = [...poolMap.values()];
  console.log(`Indexed ${pool.length} unique tracks from ${BATCH_QUERIES.length} batch queries (${batchFetched} new network calls).`);

  // Step 2: Match curated songs against pool first, then fallback to targeted search
  const matched = [];
  const usedTrackIds = new Set();
  const usedTitleLang = new Set();
  const missed = [];

  for (const song of CURATED_SONGS) {
    const titleLangKey = `${normalize(song.title)}::${song.language}`;
    if (usedTitleLang.has(titleLangKey)) continue;

    // Search pool
    let best = null;
    let bestScore = -1;
    for (const cand of pool) {
      if (usedTrackIds.has(cand.trackId)) continue;
      const sc = scoreCandidate(song, cand);
      if (sc > bestScore) {
        bestScore = sc;
        best = cand;
      }
    }

    const minPoolScore = song.year >= 1995 ? 105 : 95;
    if (!OFFLINE && (!best || bestScore < minPoolScore)) {
      // Targeted individual search
      const queries = [song.search || `${song.title} ${song.artist}`, ...(song.altSearches || [])];
      const countries = song.language === 'en' ? ['DE', 'US'] : ['DE'];

      outer: for (const q of queries) {
        for (const country of countries) {
          const sKey = `${country}:${q}`;
          let rows = cache.searches[sKey];
          if (!rows) {
            const res = await fetchItunes(q, country, 12);
            rows = res.filter((r) => !isBadTrack(r)).map(simplifyTrack);
            cache.searches[sKey] = rows;
            await sleep(400);
          }
          for (const cand of rows) {
            if (usedTrackIds.has(cand.trackId)) continue;
            const sc = scoreCandidate(song, cand);
            if (sc > bestScore) {
              bestScore = sc;
              best = cand;
            }
          }
          if (best && bestScore >= 115) break outer;
        }
      }
    }

    if (best && bestScore >= 68) {
      usedTrackIds.add(best.trackId);
      usedTitleLang.add(titleLangKey);
      const spotifyQuery = buildSpotifyQuery(song);
      matched.push({
        title: song.title,
        artist: song.artist,
        year: song.year,
        language: song.language,
        era: getEraForYear(song.year),
        appleMusicId: best.trackId,
        appleMusicUrl: best.trackViewUrl,
        previewUrl: best.previewUrl,
        artworkUrl: best.artworkUrl100 ? best.artworkUrl100.replace('100x100bb', '300x300bb') : undefined,
        recordingArtist: best.artistName,
        spotifyQuery,
        spotifySearchUrl: `https://open.spotify.com/search/${encodeURIComponent(spotifyQuery)}`,
        _score: bestScore,
      });
    } else {
      missed.push({ title: song.title, artist: song.artist, year: song.year, language: song.language, bestScore });
    }
  }

  await saveCache(cache);

  // Step 3: Preserve ALL locked QR card IDs forever; only append new songs after highest locked number
  let lock = {};
  let existingSongs = [];
  try {
    lock = JSON.parse(await fs.readFile(path.join(ROOT, 'scripts', 'card-id-lock.json'), 'utf8'));
  } catch {
    lock = {};
  }
  try {
    existingSongs = JSON.parse(await fs.readFile(OUTPUT_PATH, 'utf8'));
  } catch {
    existingSongs = [];
  }

  let finalSongs;
  if (Object.keys(lock).length > 0 && existingSongs.length > 0) {
    const matchedByKey = new Map(
      matched.map((m) => [`${normalize(m.title)}::${m.language}`, m])
    );
    const usedKeys = new Set();
    const lockedList = [];
    let maxNum = 0;

    for (const ex of existingSongs) {
      if (lock[ex.id]) {
        maxNum = Math.max(maxNum, ex.cardNumber);
        usedKeys.add(`${normalize(ex.title)}::${ex.language}`);
        lockedList.push(ex);
      }
    }

    const brandNew = [];
    for (const m of matched) {
      const k = `${normalize(m.title)}::${m.language}`;
      if (!usedKeys.has(k)) {
        brandNew.push(m);
      }
    }

    const shuffledNew = seededShuffle(brandNew, 99922026);
    const appended = shuffledNew.map((s, idx) => {
      const cardNumber = maxNum + idx + 1;
      const id = `WH-${String(cardNumber).padStart(3, '0')}`;
      const { _score, ...clean } = s;
      return {
        id,
        cardNumber,
        ...clean,
        starterDeck: false,
      };
    });

    finalSongs = [...lockedList, ...appended].sort((a, b) => a.cardNumber - b.cardNumber);
    console.log(`\nQR Lock preserved ${lockedList.length} existing cards; appended ${appended.length} new cards (starting at WH-${String(maxNum + 1).padStart(3, '0')}).`);
  } else {
    const starterSongs = selectBalancedStarterDeck(matched, Math.min(120, matched.length));
    const starterIds = new Set(starterSongs.map((s) => s.appleMusicId));
    const remainingSongs = matched.filter((s) => !starterIds.has(s.appleMusicId));

    const shuffledStarter = seededShuffle(starterSongs, 77712026);
    const shuffledRemaining = seededShuffle(remainingSongs, 99922026);
    const ordered = [...shuffledStarter, ...shuffledRemaining];

    finalSongs = ordered.map((s, index) => {
      const cardNumber = index + 1;
      const id = `WH-${String(cardNumber).padStart(3, '0')}`;
      const { _score, ...clean } = s;
      return {
        id,
        cardNumber,
        ...clean,
        starterDeck: cardNumber <= shuffledStarter.length,
      };
    });
  }

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(finalSongs, null, 2), 'utf8');

  console.log(`\nSaved ${finalSongs.length} verified songs to src/data/songs.json`);
  console.log(`Starter deck: ${finalSongs.filter((s) => s.starterDeck).length} cards`);
  console.log(`Missed (${missed.length}):`);
  for (const m of missed.slice(0, 30)) {
    console.log(`  - [${m.language}/${m.year}] ${m.title} — ${m.artist} (score=${m.bestScore})`);
  }
  if (missed.length > 30) {
    console.log(`  ... and ${missed.length - 30} more`);
  }

  // Stats
  const byLang = {};
  const byEra = {};
  for (const s of finalSongs) {
    byLang[s.language] = (byLang[s.language] || 0) + 1;
    byEra[s.era] = (byEra[s.era] || 0) + 1;
  }
  console.log('\nDistribution by language:', byLang);
  console.log('Distribution by era:', byEra);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
