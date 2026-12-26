import { describe, expect, it } from 'vitest';
import {
  buildBatchIssueUrl,
  buildReportIssueUrl,
  buildSuggestionIssueUrl,
  formatFeedbackShareText,
  GITHUB_REPO_URL,
} from '../src/services/feedback';
import type { SongReportFeedback, SongSuggestionFeedback } from '../src/types';

const sampleReport: SongReportFeedback = {
  id: 'rep-1',
  kind: 'report',
  createdAt: '2026-12-26T00:00:00.000Z',
  songId: 'WH-105',
  cardNumber: 105,
  songTitle: 'Ich bin bei dir',
  songArtist: 'Koenige & Priester',
  songYear: 2017,
  recordingArtist: 'Arne Kopfermann',
  reason: 'wrong_recording',
  note: 'Bitte Originalaufnahme prüfen',
};

const sampleSuggestion: SongSuggestionFeedback = {
  id: 'sug-1',
  kind: 'suggestion',
  createdAt: '2026-12-26T00:01:00.000Z',
  title: 'In der Stille',
  artist: 'Albert Frey',
  year: 2008,
  language: 'de',
  appleMusicId: 123456,
  note: 'Super für den Jugendgottesdienst',
};

describe('Spam-free Feedback Service', () => {
  it('builds structured GitHub report issue URL without any mailto or email address', () => {
    const urlStr = buildReportIssueUrl(sampleReport);
    expect(urlStr.startsWith(`${GITHUB_REPO_URL}/issues/new?`)).toBe(true);
    expect(urlStr).not.toMatch(/mailto:|@gmail|@icloud|@web\.de/i);

    const url = new URL(urlStr);
    expect(url.searchParams.get('labels')).toBe('fehler-melden');
    expect(url.searchParams.get('title')).toContain('WH-105');
    expect(url.searchParams.get('body')).toContain('Arne Kopfermann');
    expect(url.searchParams.get('body')).toContain('Falsche Aufnahme / Cover');
    expect(url.searchParams.get('body')).toContain('Bitte Originalaufnahme prüfen');
  });

  it('builds structured GitHub suggestion issue URL', () => {
    const url = new URL(buildSuggestionIssueUrl(sampleSuggestion));
    expect(url.searchParams.get('labels')).toBe('liedvorschlag');
    expect(url.searchParams.get('title')).toContain('In der Stille');
    expect(url.searchParams.get('body')).toContain('123456');
    expect(url.searchParams.get('body')).toContain('DE');
    expect(url.searchParams.get('body')).toContain('2008');
  });

  it('batches multiple reports & suggestions into ONE GitHub issue', () => {
    const { url: urlStr, truncated } = buildBatchIssueUrl([sampleReport, sampleSuggestion]);
    expect(truncated).toBe(false);
    const url = new URL(urlStr);
    expect(url.searchParams.get('labels')).toBe('fehler-melden,liedvorschlag');
    const body = url.searchParams.get('body') || '';
    expect(body).toContain('Fehlermeldungen');
    expect(body).toContain('WH-105');
    expect(body).toContain('Liedvorschläge');
    expect(body).toContain('In der Stille');
  });

  it('truncates oversized batch URLs safely', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      ...sampleReport,
      id: `rep-${i}`,
      note: 'Sehr langer Hinweis '.repeat(12),
    }));
    const { url, truncated } = buildBatchIssueUrl(many);
    expect(truncated).toBe(true);
    expect(url.length).toBeLessThan(7000);
  });

  it('formats clean German share text for chat groups', () => {
    const txt = formatFeedbackShareText([sampleReport, sampleSuggestion]);
    expect(txt).toContain('Worship Hitster — Feedback');
    expect(txt).toContain('WH-105 Ich bin bei dir (2017): Falsche Aufnahme / Cover');
    expect(txt).toContain('In der Stille — Albert Frey (2008) [DE]');
  });
});
