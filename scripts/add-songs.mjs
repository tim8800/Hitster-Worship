import fs from 'node:fs/promises';
import path from 'node:path';
import { getEraForYear } from './curated-songs.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SONGS_PATH = path.join(ROOT, 'src', 'data', 'songs.json');
const LOCK_PATH = path.join(ROOT, 'scripts', 'card-id-lock.json');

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
  '8-bit',
  'piano cover',
  'kinder lieder',
  'kinderlieder',
  'kita',
  'simone sommerland',
  'klingendes gesangbuch',
  'vorspiel',
  'mitsingen',
  'mistsingen',
  'bernd dietrich',
  'piano hymnal',
  'organ accompaniment',
  'guntermann',
  'matthias lange',
  'posaunen',
  'blechbläser',
  'orgel',
  'pipe organ',
  'medley',
];

// Curated expansion candidates (ONLY appended starting at WH-316 — never touches WH-001..WH-315!)
const NEW_CANDIDATES = [
  // === MUST-HAVE ===
  {
    title: 'Gut geliebt',
    artist: 'Nele Anne',
    year: 2026,
    language: 'de',
    exactTrackId: 6820740486,
  },

  // === DEUTSCH (Modern Worship, Jugend, Lobpreis & Klassiker) ===
  { title: 'Mit Dir renn ich los', artist: 'Koenige & Priester', year: 2015, language: 'de' },
  { title: 'Dass ich Dich erleben darf', artist: 'Koenige & Priester', year: 2015, language: 'de' },
  { title: 'Nah an Dein Herz', artist: 'Koenige & Priester', year: 2015, language: 'de' },
  { title: 'Der Himmel leuchtet', artist: 'Koenige & Priester', year: 2019, language: 'de' },
  { title: 'Wir sind eins', artist: 'Koenige & Priester', year: 2016, language: 'de' },
  { title: 'In aller Welt', artist: 'Outbreakband', year: 2009, language: 'de' },
  { title: 'Alpha und Omega', artist: 'Outbreakband', year: 2025, language: 'de' },
  { title: 'Wie ein Adler', artist: "O'Bros", year: 2020, language: 'de' },
  { title: 'Undercover', artist: "O'Bros", year: 2022, language: 'de' },
  { title: 'Besser', artist: "O'Bros", year: 2021, language: 'de' },
  { title: 'Größer als jede Macht der Welt', artist: 'Lothar Kosse', year: 2001, language: 'de' },
  { title: 'Mein Herz brennt', artist: 'Lothar Kosse', year: 2001, language: 'de' },
  { title: 'Was für ein König', artist: 'Lothar Kosse', year: 2011, language: 'de' },
  { title: 'Privileg zu sein', artist: 'Samuel Harfst', year: 2010, language: 'de' },
  { title: 'Alles Gute', artist: 'Samuel Harfst', year: 2012, language: 'de' },
  { title: 'Mittelpunkt', artist: 'Albert Frey', year: 2003, language: 'de' },
  { title: 'Über alle Welt', artist: 'Albert Frey', year: 2005, language: 'de' },
  { title: 'Halleluja, unser Gott regiert', artist: 'Albert Frey', year: 2008, language: 'de' },
  { title: 'Lege deine Sorgen nieder', artist: 'Sefora Nelson', year: 2009, language: 'de' },
  { title: 'Du bist ein Gott, der mich sieht', artist: 'Sefora Nelson', year: 2009, language: 'de' },
  { title: 'Dein Reich komme', artist: 'Urban Life Worship', year: 2020, language: 'de' },
  { title: 'All meine Hoffnung', artist: 'Urban Life Worship', year: 2022, language: 'de' },
  { title: 'Nichts ist unmöglich', artist: 'ICF Worship', year: 2014, language: 'de' },
  { title: 'Mein Retter', artist: 'ICF Worship', year: 2016, language: 'de' },
  { title: 'Herr, ich will dir danken', artist: 'Peter Strauch', year: 1983, language: 'de' },
  { title: "Sei ein lebend'ger Fisch", artist: 'Wolfgang F. / NGL', year: 1982, language: 'de' },
  { title: 'Gott ist die Liebe', artist: 'August Rische', year: 1856, language: 'de' },
  { title: 'Ich steh an deiner Krippen hier', artist: 'Paul Gerhardt', year: 1653, language: 'de' },
  { title: 'O komm, o komm, Immanuel', artist: 'Lateinischer Hymnus / DE', year: 1710, language: 'de' },
  { title: 'Bleib bei mir, Herr', artist: 'Henry F. Lyte / DE', year: 1847, language: 'de' },
  { title: 'Herr, deine Güte reicht so weit', artist: 'Albert Knapp / Werner Götze', year: 1965, language: 'de' },
  { title: 'Danke für deine Gnade', artist: 'Arne Kopfermann', year: 2007, language: 'de' },
  { title: 'Ich will dir danken, Herr', artist: 'Manfred Siebald', year: 1981, language: 'de' },
  { title: 'Weil du da bist', artist: 'Alive Worship', year: 2021, language: 'de' },
  { title: 'Licht der Welt', artist: 'YADA Worship', year: 2020, language: 'de' },
  { title: 'Du bist mein Friede', artist: 'Martin Pepper', year: 1996, language: 'de' },
  { title: 'Alles was ich habe', artist: 'Feiert Jesus', year: 2005, language: 'de' },
  { title: 'Lobe den Herrn (Du bist gut)', artist: 'DMMK', year: 2020, language: 'de' },
  { title: 'Gott der Ewigkeit', artist: 'Lothar Kosse', year: 2006, language: 'de' },
  { title: 'Immer bei mir', artist: 'Outbreakband', year: 2021, language: 'de' },
  { title: 'Mein Gott, mein Retter', artist: 'ICF Worship', year: 2019, language: 'de' },
  { title: 'Gnade über Gnade', artist: 'Arne Kopfermann', year: 2012, language: 'de' },

  // === ENGLISCH (Modern Hits, Worship Classics & Hymns) ===
  { title: 'Fishes and Loaves', artist: 'Josiah Queen', year: 2024, language: 'en' },
  { title: 'Garden in Manhattan', artist: 'Josiah Queen', year: 2023, language: 'en' },
  { title: 'Tear Off the Roof', artist: 'Brandon Lake', year: 2023, language: 'en' },
  { title: 'Adoption Song', artist: 'Brandon Lake', year: 2023, language: 'en' },
  { title: 'LION', artist: 'Elevation Worship', year: 2022, language: 'en' },
  { title: 'Sure Been Good', artist: 'Elevation Worship', year: 2023, language: 'en' },
  { title: 'Make a Way', artist: 'Elevation Worship', year: 2023, language: 'en' },
  { title: 'Worthy', artist: 'Elevation Worship', year: 2019, language: 'en' },
  { title: 'Available', artist: 'Elevation Worship', year: 2020, language: 'en' },
  { title: 'My Testimony', artist: 'Elevation Worship', year: 2020, language: 'en' },
  { title: 'The Jesus Way', artist: 'Phil Wickham', year: 2023, language: 'en' },
  { title: 'Cannons', artist: 'Phil Wickham', year: 2007, language: 'en' },
  { title: 'Till I Found You', artist: 'Phil Wickham', year: 2018, language: 'en' },
  { title: 'What an Awesome God', artist: 'Phil Wickham', year: 2025, language: 'en' },
  { title: 'It Is Well', artist: 'Bethel Music', year: 2014, language: 'en' },
  { title: 'You Make Me Brave', artist: 'Bethel Music', year: 2014, language: 'en' },
  { title: 'Have It All', artist: 'Bethel Music', year: 2016, language: 'en' },
  { title: 'We Praise You', artist: 'Bethel Music', year: 2020, language: 'en' },
  { title: 'Champion', artist: 'Bethel Music', year: 2020, language: 'en' },
  { title: 'God I Look to You', artist: 'Bethel Music', year: 2011, language: 'en' },
  { title: 'O Praise the Name (Anástasis)', artist: 'Hillsong Worship', year: 2015, language: 'en' },
  { title: 'I Surrender', artist: 'Hillsong Worship', year: 2011, language: 'en' },
  { title: 'Grace to Grace', artist: 'Hillsong Worship', year: 2016, language: 'en' },
  { title: 'Highlands (Song of Ascent)', artist: 'Hillsong UNITED', year: 2019, language: 'en' },
  { title: 'Fresh Wind', artist: 'Hillsong Worship', year: 2021, language: 'en' },
  { title: 'Be Thou My Vision', artist: 'Irish Hymn / Mary Byrne', year: 1905, language: 'en' },
  { title: 'Victory in Jesus', artist: 'E. M. Bartlett', year: 1939, language: 'en' },
  { title: 'This Little Light of Mine', artist: 'Harry Dixon Loes', year: 1920, language: 'en' },
  { title: 'Because He Lives (Amen)', artist: 'Matt Maher', year: 2014, language: 'en' },
  { title: 'Christ Be All Around Me', artist: 'All Sons & Daughters', year: 2014, language: 'en' },
  { title: 'Abide', artist: 'The Worship Initiative', year: 2022, language: 'en' },
  { title: 'The Anthem', artist: 'Planetshakers', year: 2012, language: 'en' },
  { title: 'Altar', artist: 'Forrest Frank', year: 2024, language: 'en' },
  { title: 'Celebration', artist: 'Forrest Frank', year: 2025, language: 'en' },
  { title: 'Worthy of It All', artist: 'David Brymer / CeCe Winans', year: 2012, language: 'en' },
  { title: 'Same Power', artist: 'Jeremy Camp', year: 2015, language: 'en' },
  { title: 'He Knows My Name', artist: 'Tommy Walker', year: 1996, language: 'en' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function norm(str = '') {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isBad(t) {
  if (!t || !t.trackId || !t.previewUrl || !t.trackName) return true;
  if (t.wrapperType && t.wrapperType !== 'track') return true;
  if (t.kind && t.kind !== 'song') return true;
  const hay = `${t.trackName} ${t.artistName || ''} ${t.collectionName || ''}`.toLowerCase();
  return BAD_WORDS.some((w) => hay.includes(w));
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

async function fetchExact(trackId) {
  const res = await fetch(`https://itunes.apple.com/lookup?id=${trackId}&country=DE`);
  if (!res.ok) return null;
  const data = await res.json();
  return data?.results?.[0] || null;
}

async function searchItunes(term, country, attempt = 0) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&entity=song&limit=12`;
  const res = await fetch(url, { headers: { 'User-Agent': 'HimmelHitsCatalog/1.0' } });
  if (res.status === 429 || res.status === 403) {
    if (attempt >= 3) return { rateLimited: true, results: [] };
    await sleep(2200 * Math.pow(2, attempt));
    return searchItunes(term, country, attempt + 1);
  }
  if (!res.ok) return { rateLimited: false, results: [] };
  const data = await res.json();
  return { rateLimited: false, results: Array.isArray(data.results) ? data.results : [] };
}

function matchScore(cand, track) {
  if (isBad(track)) return -1;
  const targetCore = norm(cand.title.replace(/\([^)]*\)/g, ''));
  const tCore = norm(track.trackName.replace(/\([^)]*\)/g, ''));

  let score = -1;
  if (tCore === targetCore) score = 100;
  else if (targetCore.length >= 4 && tCore.startsWith(targetCore)) score = 84;
  else if (targetCore.length >= 5 && tCore.includes(targetCore)) score = 68;
  else return -1;

  // Reject wrong language cross-matches
  if (cand.language === 'de' && /\b(english|spanish|french)\b/i.test(track.trackName)) return -1;
  if (cand.language === 'en' && /\b(deutsch|german|spanish|espanol)\b/i.test(track.trackName)) return -1;

  const primaryArtist = norm(cand.artist.split(/[/,&]/)[0]);
  const aWords = primaryArtist.split(' ').filter((w) => w.length >= 3 && !['the', 'and', 'und', 'music', 'worship'].includes(w));
  const rec = norm(`${track.artistName || ''} ${track.collectionName || ''}`);
  const hits = aWords.filter((w) => rec.includes(w)).length;
  if (aWords.length > 0 && hits > 0) {
    score += Math.round((hits / aWords.length) * 55);
  } else if (cand.year >= 1995 && !/hymn|feiert jesus/i.test(cand.artist)) {
    return -1; // Modern songs MUST match artist
  }

  if (/\blive\b/i.test(track.trackName)) score -= 4;
  if (track.trackTimeMillis && track.trackTimeMillis < 90000) score -= 18;
  return score;
}

async function main() {
  const existing = JSON.parse(await fs.readFile(SONGS_PATH, 'utf8'));
  const lock = JSON.parse(await fs.readFile(LOCK_PATH, 'utf8'));

  const usedAppleIds = new Set(existing.map((s) => s.appleMusicId));
  const usedTitleLang = new Set(existing.map((s) => `${norm(s.title)}::${s.language}`));
  const maxNum = Math.max(...existing.map((s) => s.cardNumber));

  console.log(`Existing locked songs: ${existing.length} (max card #${maxNum})`);

  const found = [];
  let rateLimits = 0;

  for (const cand of NEW_CANDIDATES) {
    const tlKey = `${norm(cand.title)}::${cand.language}`;
    if (usedTitleLang.has(tlKey)) {
      console.log(`  [SKIP DUP] ${cand.title} (${cand.language})`);
      continue;
    }

    let best = null;
    if (cand.exactTrackId) {
      best = await fetchExact(cand.exactTrackId);
    } else if (rateLimits < 3) {
      const primaryArtist = cand.artist.split(/[/,&]/)[0].trim();
      const q = cand.year < 1970 ? cand.title : `${cand.title} ${primaryArtist}`;
      const country = cand.language === 'en' ? 'US' : 'DE';
      const { rateLimited, results } = await searchItunes(q, country);
      if (rateLimited) {
        rateLimits++;
      } else {
        rateLimits = 0;
        let bestSc = -1;
        for (const r of results) {
          if (usedAppleIds.has(r.trackId)) continue;
          const sc = matchScore(cand, r);
          if (sc > bestSc) {
            bestSc = sc;
            best = r;
          }
        }
      }
      await sleep(750);
    }

    if (!best || !best.previewUrl || usedAppleIds.has(best.trackId)) {
      console.log(`  [MISS] ${cand.title} — ${cand.artist}`);
      continue;
    }

    // Verify preview URL returns HTTP 200
    let ok = false;
    try {
      const head = await fetch(best.previewUrl, { method: 'HEAD' });
      ok = head.status >= 200 && head.status < 400;
    } catch {
      ok = false;
    }
    if (!ok) {
      console.log(`  [BAD URL] ${cand.title} — ${cand.artist}`);
      continue;
    }

    usedAppleIds.add(best.trackId);
    usedTitleLang.add(tlKey);

    const spotifyQuery =
      cand.year < 1970 ? cand.title : `${cand.title.replace(/\([^)]*\)/g, '').trim()} ${cand.artist.split(/[/,&]/)[0].trim()}`;

    found.push({
      title: cand.title,
      artist: cand.artist,
      year: cand.year,
      language: cand.language,
      era: getEraForYear(cand.year),
      appleMusicId: best.trackId,
      appleMusicUrl: best.trackViewUrl,
      previewUrl: best.previewUrl,
      artworkUrl: best.artworkUrl100 ? best.artworkUrl100.replace('100x100bb', '300x300bb') : undefined,
      recordingArtist: best.artistName,
      spotifyQuery,
      spotifySearchUrl: `https://open.spotify.com/search/${encodeURIComponent(spotifyQuery)}`,
      starterDeck: false,
    });
    console.log(`  [ADD] [${cand.language}/${cand.year}] ${cand.title} — ${cand.artist} (rec: ${best.artistName})`);
  }

  // Deterministic anti-spoiler shuffle ONLY for the newly added songs!
  const shuffledNew = seededShuffle(found, 20261299);
  const appended = shuffledNew.map((s, idx) => {
    const cardNumber = maxNum + idx + 1;
    const id = `WH-${String(cardNumber).padStart(3, '0')}`;
    return { id, cardNumber, ...s };
  });

  const combined = [...existing, ...appended];
  await fs.writeFile(SONGS_PATH, JSON.stringify(combined, null, 2) + '\n', 'utf8');

  // Extend lockfile with newly appended songs (NEVER alters existing 315 entries!)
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

  const gutGeliebt = appended.find((s) => /gut geliebt/i.test(s.title));
  console.log(`\nAdded ${appended.length} new verified songs (WH-${maxNum + 1}..WH-${maxNum + appended.length}).`);
  console.log(`Total catalog size: ${combined.length}`);
  console.log(`"Gut geliebt" card ID: ${gutGeliebt ? gutGeliebt.id : 'MISSING!'}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
