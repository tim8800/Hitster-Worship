import type {
  DigitalGameMode,
  DigitalPlayer,
  DigitalResolution,
  DigitalStealBid,
  WorshipSong,
} from '../types';

export function parseCardCode(raw: string): string {
  const trimmed = raw.trim();
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const param = url.searchParams.get('card') || url.searchParams.get('id');
      if (param) return param.trim().toUpperCase();
    }
  } catch {
    // ignore invalid URL
  }
  return trimmed.toUpperCase();
}

export function findSongByInput(songs: WorshipSong[], raw: string): WorshipSong | null {
  const code = parseCardCode(raw);
  if (!code) return null;

  const exact = songs.find((s) => s.id.toUpperCase() === code);
  if (exact) return exact;

  // Reject mixed junk that isn't purely digits or WH-<digits>
  if (!/^(WH-?)?\d+$/.test(code)) return null;

  const numeric = code.replace(/[^0-9]/g, '');
  if (numeric) {
    const n = parseInt(numeric, 10);
    const byNum = songs.find((s) => s.cardNumber === n);
    if (byNum) return byNum;
  }
  return null;
}

/**
 * Checks whether placing a song with `year` into `slotIndex` of `sortedYears` is valid.
 * Equal years ALWAYS count as correct in Hitster!
 */
export function isSlotCorrect(year: number, sortedYears: number[], slotIndex: number): boolean {
  if (slotIndex < 0 || slotIndex > sortedYears.length) return false;
  const left = slotIndex > 0 ? sortedYears[slotIndex - 1] : -Infinity;
  const right = slotIndex < sortedYears.length ? sortedYears[slotIndex] : Infinity;
  return year >= left && year <= right;
}

export function insertSortedByYear(
  ids: string[],
  newId: string,
  songById: Map<string, WorshipSong>
): string[] {
  return [...ids, newId].sort((a, b) => {
    const ya = songById.get(a)?.year ?? 0;
    const yb = songById.get(b)?.year ?? 0;
    return ya - yb || a.localeCompare(b);
  });
}

export function formatSlotHint(sortedYears: number[], year: number): string {
  if (sortedYears.length === 0) return `Jahr ${year}`;
  if (year < sortedYears[0]) return `vor ${sortedYears[0]}`;
  if (year > sortedYears[sortedYears.length - 1]) return `nach ${sortedYears[sortedYears.length - 1]}`;
  for (let i = 0; i < sortedYears.length; i++) {
    if (year === sortedYears[i]) return `gleiches Jahr (${sortedYears[i]})`;
    if (i < sortedYears.length - 1 && year > sortedYears[i] && year < sortedYears[i + 1]) {
      return `zwischen ${sortedYears[i]} und ${sortedYears[i + 1]}`;
    }
  }
  return `Jahr ${year}`;
}

export interface TurnResolutionInput {
  activePlayer: DigitalPlayer;
  players: DigitalPlayer[];
  song: WorshipSong;
  songById: Map<string, WorshipSong>;
  placedSlot: number;
  bids: DigitalStealBid[];
  mode: DigitalGameMode;
  coopLives: number;
}

export interface TurnResolutionOutput {
  players: DigitalPlayer[];
  coopLives: number;
  resolution: DigitalResolution;
}

export function evaluateTurnResolution({
  activePlayer,
  players,
  song,
  songById,
  placedSlot,
  bids,
  mode,
  coopLives,
}: TurnResolutionInput): TurnResolutionOutput {
  const sortedYears = activePlayer.timelineIds.map((id) => songById.get(id)?.year ?? 0);
  const placedCorrectly = isSlotCorrect(song.year, sortedYears, placedSlot);
  const correctSlotHint = formatSlotHint(sortedYears, song.year);

  const bidPlayerIds = new Set(bids.map((b) => b.playerId));
  let stolenByPlayerId: string | null = null;
  if (!placedCorrectly && bids.length > 0) {
    const winnerBid = bids.find((b) => isSlotCorrect(song.year, sortedYears, b.slotIndex));
    if (winnerBid) stolenByPlayerId = winnerBid.playerId;
  }

  const awardedToPlayerId = placedCorrectly ? activePlayer.id : stolenByPlayerId;
  const nextCoopLives = mode === 'coop' && !placedCorrectly ? Math.max(0, coopLives - 1) : coopLives;

  const updatedPlayers = players.map((p) => {
    const tokens = Math.max(0, Math.min(5, p.tokens - (bidPlayerIds.has(p.id) ? 1 : 0)));
    const timelineIds =
      p.id === awardedToPlayerId
        ? insertSortedByYear(p.timelineIds, song.id, songById)
        : p.timelineIds;
    return { ...p, tokens, timelineIds };
  });

  return {
    players: updatedPlayers,
    coopLives: nextCoopLives,
    resolution: {
      songId: song.id,
      placedCorrectly,
      stolenByPlayerId,
      awardedToPlayerId,
      correctSlotHint,
      bonusClaimed: false,
    },
  };
}

/**
 * Computes duplex-mirrored back-sheet layout for A4 card grids.
 * - 'long': mirrors horizontally within each row (0↔cols-1) for "Flip on Long Edge"
 * - 'short': mirrors vertically across rows for "Flip on Short Edge"
 */
export function getMirroredSheetLayout(
  sheet: WorshipSong[],
  cols: number,
  rows: number,
  mirrorMode: 'long' | 'short'
): (WorshipSong | null)[] {
  const perSheet = cols * rows;
  const padded: (WorshipSong | null)[] = [...sheet.slice(0, perSheet)];
  while (padded.length < perSheet) padded.push(null);

  const out: (WorshipSong | null)[] = [];
  if (mirrorMode === 'long') {
    for (let r = 0; r < rows; r++) {
      for (let c = cols - 1; c >= 0; c--) {
        out.push(padded[r * cols + c]);
      }
    }
  } else {
    for (let r = rows - 1; r >= 0; r--) {
      for (let c = 0; c < cols; c++) {
        out.push(padded[r * cols + c]);
      }
    }
  }
  return out;
}
