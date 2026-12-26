import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SONGS_PATH = path.join(ROOT, 'src', 'data', 'songs.json');
const CACHE_PATH = path.join(ROOT, 'scripts', 'originals-cache.json');
const CATALOG_CACHE_PATH = path.join(ROOT, 'scripts', 'catalog-cache.json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  'commentary',
  'remix',
  '8-bit',
  'piano cover',
  'children',
  'kids',
  'kinder lieder',
  'kinderchor',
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
  'medley',
];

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

function getArtistParts(artistStr) {
  return artistStr
    .split(/[/,&]/)
    .map((p) => normalize(p))
    .filter((p) => p.length >= 3 && !['de', 'en', 'spiritual', 'hymn', 'feiert jesus'].includes(p));
}

function artistMatches(artistStr, trackArtist = '', collectionName = '') {
  const parts = getArtistParts(artistStr);
  const hay = normalize(`${trackArtist} ${collectionName}`);
  const recOnly = normalize(trackArtist);
  let best = 0;

  for (const p of parts) {
    const words = p
      .split(' ')
      .filter((w) => w.length >= 3 && !['music', 'worship', 'deutsch', 'band', 'the', 'and', 'und', 'von', 'der', 'die', 'das'].includes(w));
    if (words.length === 0) continue;

    if (recOnly.includes(p)) {
      best = Math.max(best, 100);
    } else if (words.every((w) => recOnly.includes(w))) {
      best = Math.max(best, 90);
    } else if (words.every((w) => hay.includes(w))) {
      best = Math.max(best, 68);
    } else {
      const hitCount = words.filter((w) => recOnly.includes(w)).length;
      if (hitCount > 0) {
        best = Math.max(best, Math.round((hitCount / words.length) * 52));
      }
    }
  }
  return best;
}

function scoreOriginal(song, track) {
  if (isBadTrack(track)) return -999;

  const targetFull = normalize(song.title);
  const targetCore = titleCore(song.title);
  const candFull = normalize(track.trackName);
  const candCore = titleCore(track.trackName);

  // Strict title similarity
  let titleScore = -999;
  if (candFull === targetFull) titleScore = 100;
  else if (candCore && targetCore && candCore === targetCore) titleScore = 92;
  else if (targetCore.length >= 5 && candCore.startsWith(targetCore)) titleScore = 76;
  else if (targetCore.length >= 6 && candFull.includes(targetCore)) titleScore = 64;
  else {
    const tTok = tokens(targetCore);
    const cTok = new Set(tokens(candCore));
    if (tTok.length > 0) {
      const hits = tTok.filter((w) => cTok.has(w)).length;
      const ratio = hits / tTok.length;
      if (ratio >= 0.8) titleScore = Math.round(ratio * 70);
    }
  }
  if (titleScore < 60) return -999;

  // Reject wrong language versions
  const rawTitle = (track.trackName || '').toLowerCase();
  if (song.language === 'de' && /\b(english|spanish|french|portuguese|italiano)\b/.test(rawTitle)) return -999;
  if (song.language === 'en' && /\b(deutsch|german|spanish|espanol|french|portuguese|italiano)\b/.test(rawTitle)) return -999;

  // Strong artist match weight (originals!)
  const aMatch = artistMatches(song.artist, track.artistName, track.collectionName);

  // Year proximity bonus (prefer original-era recording!)
  let yearBonus = 0;
  if (track.releaseDate) {
    const relYear = parseInt(track.releaseDate.slice(0, 4), 10);
    if (Number.isFinite(relYear)) {
      const diff = Math.abs(relYear - song.year);
      if (diff <= 1) yearBonus = 36;
      else if (diff <= 3) yearBonus = 24;
      else if (diff <= 6) yearBonus = 12;
      else if (relYear - song.year > 15 && song.year >= 1970) yearBonus = -18;
    }
  }

  // Prefer studio over live/acoustic when same artist
  let formatBonus = 0;
  if (/\blive\b/.test(rawTitle)) formatBonus -= 6;
  if (/\bacoustic\b/.test(rawTitle)) formatBonus -= 4;
  if (/maranatha/i.test(track.artistName || '') && !/maranatha/i.test(song.artist)) formatBonus -= 28;
  if (/one voice children|kids|kinder/i.test(track.artistName || '')) formatBonus -= 60;
  if (/singschule|knabenchor/i.test(track.artistName || '')) formatBonus -= 45;

  if (track.trackTimeMillis && track.trackTimeMillis < 95000) formatBonus -= 20;

  return titleScore + aMatch * 1.6 + yearBonus + formatBonus;
}

async function fetchItunes(term, country = 'DE', limit = 15, attempt = 0) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&entity=song&limit=${limit}`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'WorshipHitsterOriginals/1.0' } });
    if (res.status === 429 || res.status === 403) {
      if (attempt >= 3) {
        return { rateLimited: true, results: [] };
      }
      const wait = 2500 * Math.pow(2, attempt);
      console.log(`  [RATE ${res.status}] waiting ${wait}ms for "${term}"...`);
      await sleep(wait);
      return fetchItunes(term, country, limit, attempt + 1);
    }
    if (!res.ok) return { rateLimited: false, results: [] };
    const data = await res.json();
    return { rateLimited: false, results: Array.isArray(data.results) ? data.results : [] };
  } catch {
    return { rateLimited: false, results: [] };
  }
}

async function main() {
  const OFFLINE = process.argv.includes('--offline');
  const songs = JSON.parse(await fs.readFile(SONGS_PATH, 'utf8'));

  // Load existing local catalog cache (7,666+ already verified tracks!)
  const poolMap = new Map();
  try {
    const catCache = JSON.parse(await fs.readFile(CATALOG_CACHE_PATH, 'utf8'));
    for (const rows of [...Object.values(catCache.batches || {}), ...Object.values(catCache.searches || {})]) {
      for (const r of rows) {
        if (r && r.trackId && !isBadTrack(r)) poolMap.set(r.trackId, r);
      }
    }
  } catch {
    // optional
  }

  let cache = {};
  try {
    cache = JSON.parse(await fs.readFile(CACHE_PATH, 'utf8'));
    for (const rows of Object.values(cache)) {
      for (const r of rows) {
        if (r && r.trackId && !isBadTrack(r)) poolMap.set(r.trackId, r);
      }
    }
  } catch {
    cache = {};
  }

  console.log(`Loaded ${songs.length} locked songs and ${poolMap.size} candidate tracks from local caches.`);

  // Identify songs whose recordingArtist doesn't cleanly match the card's original artist (year >= 1970)
  const needsUpgrade = songs.filter((s) => {
    if (s.year < 1970) return false;
    if (/feiert jesus/i.test(s.artist) && /feiert jesus/i.test(s.recordingArtist || '')) return false;
    const am = artistMatches(s.artist, s.recordingArtist || '', '');
    return am < 80;
  });

  console.log(`Songs to check for better original recording (year >= 1970): ${needsUpgrade.length}`);

  const usedAppleIds = new Set(songs.map((s) => s.appleMusicId));
  const pool = [...poolMap.values()];

  let upgradedFromCache = 0;
  let upgradedFromApi = 0;
  let consecutiveRateLimits = 0;
  const changes = [];

  for (const song of needsUpgrade) {
    const currentTrack = poolMap.get(song.appleMusicId) || {
      trackId: song.appleMusicId,
      trackName: song.title,
      artistName: song.recordingArtist || '',
      previewUrl: song.previewUrl,
      releaseDate: '',
    };
    const currentScore = scoreOriginal(song, currentTrack);
    const currentArtMatch = artistMatches(song.artist, song.recordingArtist || '', '');

    // Step A: Search local pool first (zero network!)
    let best = null;
    let bestScore = currentScore;
    let bestSource = 'current';

    for (const cand of pool) {
      if (cand.trackId !== song.appleMusicId && usedAppleIds.has(cand.trackId)) continue;
      const sc = scoreOriginal(song, cand);
      const am = artistMatches(song.artist, cand.artistName, cand.collectionName);
      if (sc > bestScore + 14 && am >= currentArtMatch + 15) {
        best = cand;
        bestScore = sc;
        bestSource = 'cache';
      } else if (currentArtMatch < 50 && am >= 80 && sc >= 160 && sc > bestScore) {
        best = cand;
        bestScore = sc;
        bestSource = 'cache';
      }
    }

    // Step B: If still not original artist match, run ONE targeted API search (respect rate limit!)
    const bestArtMatch = best ? artistMatches(song.artist, best.artistName, best.collectionName) : currentArtMatch;
    if (!OFFLINE && bestArtMatch < 80 && consecutiveRateLimits < 3) {
      const primaryArtist = song.artist.split(/[/,&]/)[0].trim();
      const cleanTitle = song.title.replace(/\([^)]*\)/g, '').trim();
      const query = `${cleanTitle} ${primaryArtist}`;
      const country = song.language === 'en' ? 'US' : 'DE';
      const cacheKey = `${country}:${query}`;

      let rows = cache[cacheKey];
      if (!rows) {
        const res = await fetchItunes(query, country, 12);
        if (res.rateLimited) {
          consecutiveRateLimits++;
          rows = [];
        } else {
          consecutiveRateLimits = 0;
          rows = res.results.filter((r) => !isBadTrack(r)).map((t) => ({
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
          }));
          cache[cacheKey] = rows;
          await fs.writeFile(CACHE_PATH, JSON.stringify(cache), 'utf8');
        }
        await sleep(1100);
      }

      for (const cand of rows) {
        if (cand.trackId !== song.appleMusicId && usedAppleIds.has(cand.trackId)) continue;
        const sc = scoreOriginal(song, cand);
        const am = artistMatches(song.artist, cand.artistName, cand.collectionName);
        if (am >= 68 && sc > bestScore + 10) {
          best = cand;
          bestScore = sc;
          bestSource = 'api';
        }
      }
    }

    if (best && best.trackId !== song.appleMusicId) {
      const oldRec = song.recordingArtist;
      usedAppleIds.delete(song.appleMusicId);
      usedAppleIds.add(best.trackId);

      // IMPORTANT: NEVER touch id, cardNumber, title, year, language, era, starterDeck!
      song.appleMusicId = best.trackId;
      song.appleMusicUrl = best.trackViewUrl || song.appleMusicUrl;
      song.previewUrl = best.previewUrl;
      if (best.artworkUrl100) {
        song.artworkUrl = best.artworkUrl100.replace('100x100bb', '300x300bb');
      }
      song.recordingArtist = best.artistName;

      if (bestSource === 'cache') upgradedFromCache++;
      else upgradedFromApi++;
      changes.push({
        id: song.id,
        title: song.title,
        artist: song.artist,
        from: oldRec,
        to: best.artistName,
        source: bestSource,
      });
    }
  }

  await fs.writeFile(SONGS_PATH, JSON.stringify(songs, null, 2) + '\n', 'utf8');

  console.log(`\nUpgraded ${changes.length} recordings (${upgradedFromCache} from local cache, ${upgradedFromApi} from iTunes API).`);
  if (consecutiveRateLimits >= 3) {
    console.log('Note: Stopped extra API calls early due to Apple rate limit; cache-based upgrades were still applied.');
  }
  for (const c of changes) {
    console.log(`  [${c.source.toUpperCase()}] ${c.id} ${c.title} (${c.artist}): "${c.from}" -> "${c.to}"`);
  }

  // Show remaining notable non-matches
  const stillNonMatch = songs.filter((s) => {
    if (s.year < 1970) return false;
    if (/feiert jesus/i.test(s.artist) && /feiert jesus/i.test(s.recordingArtist || '')) return false;
    return artistMatches(s.artist, s.recordingArtist || '', '') < 68;
  });
  console.log(`\nRemaining non-exact artist matches (year >= 1970): ${stillNonMatch.length}`);
  for (const s of stillNonMatch.slice(0, 20)) {
    console.log(`  - ${s.id} [${s.language}/${s.year}] ${s.title} | Card: ${s.artist} | Rec: ${s.recordingArtist}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
