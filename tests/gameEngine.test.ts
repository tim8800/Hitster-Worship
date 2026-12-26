import { describe, expect, it } from 'vitest';
import {
  evaluateTurnResolution,
  formatSlotHint,
  insertSortedByYear,
  isSlotCorrect,
} from '../src/services/gameEngine';
import { getEraForYear, type DigitalPlayer, type WorshipSong } from '../src/types';

function makeSong(id: string, year: number, title = `Song ${id}`): WorshipSong {
  return {
    id,
    cardNumber: parseInt(id.replace(/\D/g, ''), 10) || 1,
    title,
    artist: 'Test Artist',
    year,
    language: 'de',
    era: getEraForYear(year),
    starterDeck: false,
    spotifyQuery: title,
    spotifySearchUrl: 'https://open.spotify.com/search/test',
  };
}

describe('getEraForYear', () => {
  it('assigns exact boundary years correctly', () => {
    expect(getEraForYear(1529)).toBe('klassiker');
    expect(getEraForYear(1969)).toBe('klassiker');
    expect(getEraForYear(1970)).toBe('70er-80er');
    expect(getEraForYear(1989)).toBe('70er-80er');
    expect(getEraForYear(1990)).toBe('90er-2000er');
    expect(getEraForYear(2009)).toBe('90er-2000er');
    expect(getEraForYear(2010)).toBe('2010er');
    expect(getEraForYear(2019)).toBe('2010er');
    expect(getEraForYear(2020)).toBe('2020er');
    expect(getEraForYear(2025)).toBe('2020er');
  });
});

describe('isSlotCorrect', () => {
  it('handles empty timeline', () => {
    expect(isSlotCorrect(2013, [], 0)).toBe(true);
    expect(isSlotCorrect(2013, [], 1)).toBe(false);
    expect(isSlotCorrect(2013, [], -1)).toBe(false);
  });

  it('validates before, between, and after across 1529–2025', () => {
    const years = [1779, 1981, 2013];
    expect(isSlotCorrect(1529, years, 0)).toBe(true);
    expect(isSlotCorrect(1900, years, 0)).toBe(false);
    expect(isSlotCorrect(1900, years, 1)).toBe(true);
    expect(isSlotCorrect(2004, years, 2)).toBe(true);
    expect(isSlotCorrect(2004, years, 3)).toBe(false);
    expect(isSlotCorrect(2025, years, 3)).toBe(true);
  });

  it('always counts equal years as correct on either side', () => {
    const years = [1995, 2013];
    expect(isSlotCorrect(1995, years, 0)).toBe(true);
    expect(isSlotCorrect(1995, years, 1)).toBe(true);
    expect(isSlotCorrect(1995, years, 2)).toBe(false);
    expect(isSlotCorrect(2013, years, 1)).toBe(true);
    expect(isSlotCorrect(2013, years, 2)).toBe(true);
  });
});

describe('insertSortedByYear & formatSlotHint', () => {
  it('inserts cards in chronological order', () => {
    const s1 = makeSong('WH-001', 1981);
    const s2 = makeSong('WH-002', 1779);
    const s3 = makeSong('WH-003', 2023);
    const byId = new Map([s1, s2, s3].map((s) => [s.id, s]));

    let ids = ['WH-001'];
    ids = insertSortedByYear(ids, 'WH-002', byId);
    ids = insertSortedByYear(ids, 'WH-003', byId);
    expect(ids).toEqual(['WH-002', 'WH-001', 'WH-003']);
  });

  it('formats German hints cleanly', () => {
    const years = [1779, 1995, 2019];
    expect(formatSlotHint(years, 1653)).toBe('vor 1779');
    expect(formatSlotHint(years, 2024)).toBe('nach 2019');
    expect(formatSlotHint(years, 2013)).toBe('zwischen 1995 und 2019');
    expect(formatSlotHint(years, 1995)).toBe('gleiches Jahr (1995)');
    expect(formatSlotHint([], 2001)).toBe('Jahr 2001');
  });
});

describe('evaluateTurnResolution', () => {
  const sOld = makeSong('WH-010', 1972);
  const sMid = makeSong('WH-020', 2004);
  const sNew = makeSong('WH-030', 2021);
  const songById = new Map([sOld, sMid, sNew].map((s) => [s.id, s]));

  const basePlayers = (): DigitalPlayer[] => [
    { id: 'p1', name: 'Team A', color: '#f0b429', tokens: 2, timelineIds: ['WH-010', 'WH-030'] },
    { id: 'p2', name: 'Team B', color: '#3b82f6', tokens: 2, timelineIds: ['WH-010'] },
    { id: 'p3', name: 'Team C', color: '#10b981', tokens: 2, timelineIds: ['WH-030'] },
  ];

  it('awards card to active player when correct and still deducts steal-bid tokens', () => {
    const players = basePlayers();
    const res = evaluateTurnResolution({
      activePlayer: players[0],
      players,
      song: sMid,
      songById,
      placedSlot: 1, // between 1972 and 2021 -> correct
      bids: [{ playerId: 'p2', slotIndex: 0 }],
      mode: 'original',
      coopLives: 5,
    });

    expect(res.resolution.placedCorrectly).toBe(true);
    expect(res.resolution.stolenByPlayerId).toBeNull();
    expect(res.resolution.awardedToPlayerId).toBe('p1');
    expect(res.players[0].timelineIds).toEqual(['WH-010', 'WH-020', 'WH-030']);
    expect(res.players[1].tokens).toBe(1);
  });

  it('lets the correct steal bidder steal the card when active player is wrong', () => {
    const players = basePlayers();
    const res = evaluateTurnResolution({
      activePlayer: players[0],
      players,
      song: sMid,
      songById,
      placedSlot: 0, // wrong
      bids: [
        { playerId: 'p2', slotIndex: 2 }, // wrong bid
        { playerId: 'p3', slotIndex: 1 }, // correct bid!
      ],
      mode: 'original',
      coopLives: 5,
    });

    expect(res.resolution.placedCorrectly).toBe(false);
    expect(res.resolution.stolenByPlayerId).toBe('p3');
    expect(res.resolution.awardedToPlayerId).toBe('p3');
    expect(res.players[0].timelineIds).toEqual(['WH-010', 'WH-030']);
    expect(res.players[1].tokens).toBe(1);
    expect(res.players[2].tokens).toBe(1);
    expect(res.players[2].timelineIds).toEqual(['WH-020', 'WH-030']);
  });

  it('discards card when everyone misses', () => {
    const players = basePlayers();
    const res = evaluateTurnResolution({
      activePlayer: players[0],
      players,
      song: sMid,
      songById,
      placedSlot: 2,
      bids: [{ playerId: 'p2', slotIndex: 0 }],
      mode: 'original',
      coopLives: 5,
    });

    expect(res.resolution.placedCorrectly).toBe(false);
    expect(res.resolution.stolenByPlayerId).toBeNull();
    expect(res.resolution.awardedToPlayerId).toBeNull();
    expect(res.players[0].timelineIds).toHaveLength(2);
    expect(res.players[1].tokens).toBe(1);
  });

  it('decrements coop lives on a wrong placement', () => {
    const players = [basePlayers()[0]];
    const res = evaluateTurnResolution({
      activePlayer: players[0],
      players,
      song: sMid,
      songById,
      placedSlot: 0,
      bids: [],
      mode: 'coop',
      coopLives: 3,
    });

    expect(res.coopLives).toBe(2);
  });
});
