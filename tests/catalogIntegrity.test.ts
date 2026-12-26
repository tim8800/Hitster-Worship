import { describe, expect, it } from 'vitest';
import songsRaw from '../src/data/songs.json';
import lockRaw from '../scripts/card-id-lock.json';
import type { WorshipSong } from '../src/types';

const songs = songsRaw as WorshipSong[];
const lock = lockRaw as Record<
  string,
  {
    cardNumber: number;
    title: string;
    language: string;
    year: number;
    era: string;
    starterDeck: boolean;
  }
>;

describe('Catalog Integrity & Immutable QR Code Lock', () => {
  it('contains all 315+ songs and exactly 120 starter deck cards', () => {
    expect(songs.length).toBeGreaterThanOrEqual(315);
    expect(songs.filter((s) => s.starterDeck)).toHaveLength(120);
  });

  it('preserves EVERY locked QR card ID identically forever', () => {
    const byId = new Map(songs.map((s) => [s.id, s]));
    for (const [id, expected] of Object.entries(lock)) {
      const actual = byId.get(id);
      expect(actual, `Missing locked card ${id}`).toBeDefined();
      expect(actual!.cardNumber).toBe(expected.cardNumber);
      expect(actual!.title).toBe(expected.title);
      expect(actual!.language).toBe(expected.language);
      expect(actual!.year).toBe(expected.year);
      expect(actual!.era).toBe(expected.era);
      expect(actual!.starterDeck).toBe(expected.starterDeck);
    }
  });

  it('has zero duplicate IDs, Apple Music IDs, or title+language pairs', () => {
    const ids = new Set<string>();
    const appleIds = new Set<number>();
    const titleLang = new Set<string>();

    for (const s of songs) {
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);

      expect(s.appleMusicId).toBeDefined();
      expect(appleIds.has(s.appleMusicId!)).toBe(false);
      appleIds.add(s.appleMusicId!);

      const key = `${s.title.toLowerCase().trim()}::${s.language}`;
      expect(titleLang.has(key)).toBe(false);
      titleLang.add(key);
    }
  });

  it('covers both DE and EN and all 5 eras from 1529 to 2025', () => {
    expect(songs.filter((s) => s.language === 'de').length).toBeGreaterThanOrEqual(100);
    expect(songs.filter((s) => s.language === 'en').length).toBeGreaterThanOrEqual(150);

    const eras = new Set(songs.map((s) => s.era));
    expect(eras).toEqual(new Set(['klassiker', '70er-80er', '90er-2000er', '2010er', '2020er']));

    const years = songs.map((s) => s.year);
    expect(Math.min(...years)).toBe(1529);
    expect(Math.max(...years)).toBeGreaterThanOrEqual(2025);
  });

  it('includes the requested song "Gut geliebt" by Nele Anne (2026)', () => {
    const gutGeliebt = songs.find(
      (s) => s.title.toLowerCase() === 'gut geliebt' && s.artist.toLowerCase().includes('nele anne')
    );
    expect(gutGeliebt).toBeDefined();
    expect(gutGeliebt!.year).toBe(2026);
    expect(gutGeliebt!.language).toBe('de');
    expect(gutGeliebt!.cardNumber).toBeGreaterThanOrEqual(316);
  });

  it('has valid HTTPS preview URLs and zero blocked instrumental/children recordings', () => {
    const forbidden = /klingendes gesangbuch|vorspiel|mitsingen|mistsingen|bernd dietrich|piano hymnal|organ accompaniment|guntermann|matthias lange|posaunen|blechbläser|kinder lieder|one voice children/i;
    for (const s of songs) {
      expect(s.previewUrl).toMatch(/^https:\/\//);
      expect(forbidden.test(s.recordingArtist || '')).toBe(false);
    }
  });

  it('includes expanded coverage for requested artists (430+ total songs)', () => {
    expect(songs.length).toBeGreaterThanOrEqual(430);
    expect(songs.filter((s) => /o'bros/i.test(s.artist)).length).toBeGreaterThanOrEqual(12);
    expect(songs.filter((s) => /brandon lake/i.test(s.artist)).length).toBeGreaterThanOrEqual(15);
    expect(songs.filter((s) => /lauren daigle/i.test(s.artist)).length).toBeGreaterThanOrEqual(10);
    expect(songs.filter((s) => /\bnf\b/i.test(s.artist)).length).toBeGreaterThanOrEqual(12);
    expect(songs.filter((s) => /josiah queen/i.test(s.artist)).length).toBeGreaterThanOrEqual(12);
  });
});
