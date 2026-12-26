import { describe, expect, it } from 'vitest';
import {
  findSongByInput,
  getMirroredSheetLayout,
  parseCardCode,
} from '../src/services/gameEngine';
import { getEraForYear, type WorshipSong } from '../src/types';

function makeSong(num: number): WorshipSong {
  const id = `WH-${String(num).padStart(3, '0')}`;
  return {
    id,
    cardNumber: num,
    title: `Lied ${num}`,
    artist: 'Artist',
    year: 2000,
    language: 'de',
    era: getEraForYear(2000),
    starterDeck: num <= 120,
    spotifyQuery: `Lied ${num}`,
    spotifySearchUrl: 'https://open.spotify.com',
  };
}

describe('QR & Manual Card Lookup', () => {
  const songs = Array.from({ length: 120 }, (_, i) => makeSong(i + 1));

  it('parses raw IDs and deep-link URLs', () => {
    expect(parseCardCode('wh-001')).toBe('WH-001');
    expect(parseCardCode('  42 ')).toBe('42');
    expect(parseCardCode('https://tim8800.github.io/Hitster-Worship/?card=wh-105')).toBe('WH-105');
    expect(parseCardCode('https://example.com/?id=WH-012')).toBe('WH-012');
  });

  it('finds songs by exact ID, lowercase ID, bare number, or URL', () => {
    expect(findSongByInput(songs, 'WH-001')?.cardNumber).toBe(1);
    expect(findSongByInput(songs, 'wh-042')?.cardNumber).toBe(42);
    expect(findSongByInput(songs, '42')?.cardNumber).toBe(42);
    expect(findSongByInput(songs, 'https://example.com/?card=WH-105')?.cardNumber).toBe(105);
  });

  it('rejects invalid input safely', () => {
    expect(findSongByInput(songs, '')).toBeNull();
    expect(findSongByInput(songs, 'abc-xyz')).toBeNull();
    expect(findSongByInput(songs, 'foo 12')).toBeNull();
    expect(findSongByInput(songs, 'WH-999')).toBeNull();
  });
});

describe('Duplex Print Mirroring', () => {
  it('mirrors 3×4 Color grid horizontally for long-edge duplex', () => {
    const sheet = Array.from({ length: 12 }, (_, i) => makeSong(i + 1));
    const mirrored = getMirroredSheetLayout(sheet, 3, 4, 'long');
    expect(mirrored.map((s) => s?.cardNumber)).toEqual([
      3, 2, 1,
      6, 5, 4,
      9, 8, 7,
      12, 11, 10,
    ]);
  });

  it('mirrors 4×5 B/W Compact grid horizontally for long-edge duplex', () => {
    const sheet = Array.from({ length: 20 }, (_, i) => makeSong(i + 1));
    const mirrored = getMirroredSheetLayout(sheet, 4, 5, 'long');
    expect(mirrored.map((s) => s?.cardNumber)).toEqual([
      4, 3, 2, 1,
      8, 7, 6, 5,
      12, 11, 10, 9,
      16, 15, 14, 13,
      20, 19, 18, 17,
    ]);
  });

  it('mirrors 5×7 B/W Mini grid horizontally for long-edge duplex (35 cards/sheet)', () => {
    const sheet = Array.from({ length: 35 }, (_, i) => makeSong(i + 1));
    const mirrored = getMirroredSheetLayout(sheet, 5, 7, 'long');
    expect(mirrored).toHaveLength(35);
    expect(mirrored.slice(0, 5).map((s) => s?.cardNumber)).toEqual([5, 4, 3, 2, 1]);
    expect(mirrored.slice(30, 35).map((s) => s?.cardNumber)).toEqual([35, 34, 33, 32, 31]);
  });

  it('handles partial last sheet with null padding on long-edge duplex', () => {
    const sheet = [makeSong(1), makeSong(2)];
    const mirrored = getMirroredSheetLayout(sheet, 3, 2, 'long');
    expect(mirrored.map((s) => s?.cardNumber ?? null)).toEqual([
      null, 2, 1,
      null, null, null,
    ]);
  });

  it('mirrors vertically for short-edge duplex', () => {
    const sheet = Array.from({ length: 6 }, (_, i) => makeSong(i + 1));
    const mirrored = getMirroredSheetLayout(sheet, 3, 2, 'short');
    expect(mirrored.map((s) => s?.cardNumber)).toEqual([
      4, 5, 6,
      1, 2, 3,
    ]);
  });
});
