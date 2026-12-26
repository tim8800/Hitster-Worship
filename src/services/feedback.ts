import {
  REPORT_REASONS,
  type FeedbackItem,
  type ReportReason,
  type SongReportFeedback,
  type SongSuggestionFeedback,
} from '../types';

export const GITHUB_REPO_URL = 'https://github.com/tim8800/Hitster-Worship';
const MAX_ISSUE_URL_LENGTH = 6500;

export function getReportReasonLabel(reason: ReportReason): string {
  return REPORT_REASONS.find((r) => r.id === reason)?.label ?? 'Tippfehler / Sonstiges';
}

function escapeCell(val: string | number | undefined): string {
  if (val === undefined || val === null || val === '') return '—';
  return String(val).replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim();
}

export function buildReportIssueUrl(item: SongReportFeedback): string {
  const reasonLabel = getReportReasonLabel(item.reason);
  const title = `[Fehler ${item.songId}] ${item.songTitle} — ${reasonLabel}`;
  const lines = [
    '### Fehlermeldung zu einer bestehenden Karte',
    '',
    `- **Karten-ID:** \`${item.songId}\` (#${String(item.cardNumber).padStart(3, '0')})`,
    `- **Titel:** ${item.songTitle}`,
    `- **Interpret / Komponist:** ${item.songArtist}`,
    `- **Jahr auf der Karte:** ${item.songYear}`,
    item.recordingArtist ? `- **Aktuelle Aufnahme:** ${item.recordingArtist}` : null,
    `- **Grund:** ${reasonLabel}`,
    item.note ? `- **Hinweis:** ${item.note}` : null,
    '',
    '> _Hinweis: Die QR-Code-ID (`WH-xxx`) bleibt bei Korrekturen unverändert._',
  ].filter((l): l is string => l !== null);

  const params = new URLSearchParams({
    title,
    labels: 'fehler-melden',
    body: lines.join('\n'),
  });
  return `${GITHUB_REPO_URL}/issues/new?${params.toString()}`;
}

export function buildSuggestionIssueUrl(item: SongSuggestionFeedback): string {
  const title = `[Liedvorschlag] ${item.title} — ${item.artist}`;
  const lines = [
    '### Neuer Liedvorschlag',
    '',
    `- **Titel:** ${item.title}`,
    `- **Interpret / Komponist:** ${item.artist}`,
    `- **Sprache:** ${item.language.toUpperCase()}`,
    item.year ? `- **Originaljahr:** ${item.year}` : '- **Originaljahr:** _(bitte prüfen)_',
    item.appleMusicId ? `- **Apple Music ID:** \`${item.appleMusicId}\`` : null,
    item.appleMusicUrl ? `- **Apple Music Link:** ${item.appleMusicUrl}` : null,
    item.note ? `- **Hinweis:** ${item.note}` : null,
    '',
    '> _Neue Songs werden immer ans Ende des Katalogs angehängt, damit bestehende QR-Codes kompatibel bleiben._',
  ].filter((l): l is string => l !== null);

  const params = new URLSearchParams({
    title,
    labels: 'liedvorschlag',
    body: lines.join('\n'),
  });
  return `${GITHUB_REPO_URL}/issues/new?${params.toString()}`;
}

export function buildBatchIssueUrl(items: FeedbackItem[]): {
  url: string;
  truncated: boolean;
} {
  const reports = items.filter((i): i is SongReportFeedback => i.kind === 'report');
  const suggestions = items.filter((i): i is SongSuggestionFeedback => i.kind === 'suggestion');

  const parts: string[] = [];
  if (reports.length > 0) parts.push(`${reports.length} Fehler`);
  if (suggestions.length > 0) parts.push(`${suggestions.length} Liedvorschläge`);
  const title = `[Feedback-Sammlung] ${parts.join(' & ') || 'Einträge'}`;

  const lines: string[] = [
    '### Gesammeltes Feedback vom Spieleabend',
    '',
  ];

  if (reports.length > 0) {
    lines.push('#### Fehlermeldungen');
    lines.push('| ID | Titel | Jahr | Aufnahme | Grund | Hinweis |');
    lines.push('|---|---|---|---|---|---|');
    for (const r of reports) {
      lines.push(
        `| \`${r.songId}\` | ${escapeCell(r.songTitle)} | ${r.songYear} | ${escapeCell(r.recordingArtist)} | ${escapeCell(getReportReasonLabel(r.reason))} | ${escapeCell(r.note)} |`
      );
    }
    lines.push('');
  }

  if (suggestions.length > 0) {
    lines.push('#### Liedvorschläge');
    lines.push('| Titel | Interpret | Sprache | Jahr | Hinweis |');
    lines.push('|---|---|---|---|---|');
    for (const s of suggestions) {
      lines.push(
        `| ${escapeCell(s.title)} | ${escapeCell(s.artist)} | ${s.language.toUpperCase()} | ${escapeCell(s.year)} | ${escapeCell(s.note)} |`
      );
    }
    lines.push('');
  }

  const label =
    reports.length > 0 && suggestions.length > 0
      ? 'fehler-melden,liedvorschlag'
      : reports.length > 0
      ? 'fehler-melden'
      : 'liedvorschlag';

  const body = lines.join('\n');
  const params = new URLSearchParams({ title, labels: label, body });
  const fullUrl = `${GITHUB_REPO_URL}/issues/new?${params.toString()}`;

  if (fullUrl.length <= MAX_ISSUE_URL_LENGTH) {
    return { url: fullUrl, truncated: false };
  }

  // Fallback: truncate cleanly so GitHub accepts the URL
  const shortBody = `${body.slice(0, 3200)}\n\n_… (Liste gekürzt — bitte ggf. über „Kopieren / Teilen“ vollständig einfügen.)_`;
  const shortParams = new URLSearchParams({ title, labels: label, body: shortBody });
  return {
    url: `${GITHUB_REPO_URL}/issues/new?${shortParams.toString()}`,
    truncated: true,
  };
}

export function formatFeedbackShareText(items: FeedbackItem[]): string {
  const reports = items.filter((i): i is SongReportFeedback => i.kind === 'report');
  const suggestions = items.filter((i): i is SongSuggestionFeedback => i.kind === 'suggestion');
  const lines: string[] = ['Worship Hitster — Feedback'];

  if (reports.length > 0) {
    lines.push('', 'Fehlermeldungen:');
    for (const r of reports) {
      const note = r.note ? ` — ${r.note}` : '';
      lines.push(`• ${r.songId} ${r.songTitle} (${r.songYear}): ${getReportReasonLabel(r.reason)}${note}`);
    }
  }

  if (suggestions.length > 0) {
    lines.push('', 'Liedvorschläge:');
    for (const s of suggestions) {
      const yr = s.year ? ` (${s.year})` : '';
      const note = s.note ? ` — ${s.note}` : '';
      lines.push(`• ${s.title} — ${s.artist}${yr} [${s.language.toUpperCase()}]${note}`);
    }
  }

  return lines.join('\n');
}
