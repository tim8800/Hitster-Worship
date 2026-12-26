import { useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  ExternalLink,
  Flag,
  Lightbulb,
  ListChecks,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {
  REPORT_REASONS,
  type FeedbackItem,
  type FeedbackModalState,
  type ReportReason,
  type SongLanguage,
  type SongReportFeedback,
  type SongSuggestionFeedback,
} from '../types';
import {
  buildBatchIssueUrl,
  buildReportIssueUrl,
  buildSuggestionIssueUrl,
  formatFeedbackShareText,
  getReportReasonLabel,
} from '../services/feedback';

interface FeedbackModalProps {
  modal: NonNullable<FeedbackModalState>;
  queue: FeedbackItem[];
  onClose: () => void;
  onAddItem: (item: FeedbackItem) => void;
  onRemoveItem: (id: string) => void;
  onClearQueue: () => void;
  onNotify: (msg: string) => void;
}

interface ItunesHit {
  trackId: number;
  trackName: string;
  artistName: string;
  releaseDate?: string;
  trackViewUrl?: string;
}

export function FeedbackModal({
  modal,
  queue,
  onClose,
  onAddItem,
  onRemoveItem,
  onClearQueue,
  onNotify,
}: FeedbackModalProps) {
  // Report state
  const [reason, setReason] = useState<ReportReason>('wrong_recording');
  const [note, setNote] = useState('');

  // Suggestion state
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [year, setYear] = useState('');
  const [language, setLanguage] = useState<SongLanguage>('de');
  const [appleMusicId, setAppleMusicId] = useState<number | undefined>();
  const [appleMusicUrl, setAppleMusicUrl] = useState<string | undefined>();

  // Optional Apple Music live lookup for suggestions
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchHits, setSearchHits] = useState<ItunesHit[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  const buildCurrentReport = (): SongReportFeedback | null => {
    if (modal.mode !== 'report') return null;
    const s = modal.song;
    return {
      id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'report',
      createdAt: new Date().toISOString(),
      songId: s.id,
      cardNumber: s.cardNumber,
      songTitle: s.title,
      songArtist: s.artist,
      songYear: s.year,
      recordingArtist: s.recordingArtist,
      reason,
      note: note.trim(),
    };
  };

  const buildCurrentSuggestion = (): SongSuggestionFeedback | null => {
    if (!title.trim() || !artist.trim()) return null;
    const parsedYear = parseInt(year, 10);
    return {
      id: `sug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'suggestion',
      createdAt: new Date().toISOString(),
      title: title.trim(),
      artist: artist.trim(),
      year: Number.isFinite(parsedYear) && parsedYear >= 1000 && parsedYear <= 2030 ? parsedYear : undefined,
      language,
      appleMusicId,
      appleMusicUrl,
      note: note.trim(),
    };
  };

  const shareOrCopy = async (items: FeedbackItem[]) => {
    const text = formatFeedbackShareText(items);
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: 'Worship Hitster Feedback', text });
        return;
      }
    } catch {
      // fall through to clipboard if user cancels or share unavailable
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify('In Zwischenablage kopiert!');
    } catch {
      onNotify('Kopieren nicht möglich — bitte direkt GitHub nutzen.');
    }
  };

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(searchQuery.trim())}&country=DE&entity=song&limit=6`
      );
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      setSearchHits(Array.isArray(data.results) ? data.results : []);
    } catch {
      setSearchError('Apple-Music-Suche gerade nicht erreichbar — gib den Vorschlag einfach manuell ein.');
    } finally {
      setSearching(false);
    }
  };

  const applyHit = (hit: ItunesHit) => {
    setTitle(hit.trackName);
    setArtist(hit.artistName);
    setYear(hit.releaseDate ? hit.releaseDate.slice(0, 4) : '');
    setAppleMusicId(hit.trackId);
    setAppleMusicUrl(hit.trackViewUrl);
    setSearchHits([]);
    setSearchQuery('');
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // Build live preview GitHub URLs
  const reportPreview = modal.mode === 'report' ? buildCurrentReport() : null;
  const suggestionPreview = modal.mode === 'suggest' ? buildCurrentSuggestion() : null;
  const batchPreview = modal.mode === 'queue' && queue.length > 0 ? buildBatchIssueUrl(queue) : null;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card glass-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-wrap">
            {modal.mode === 'report' && <Flag size={20} className="modal-accent-icon" />}
            {modal.mode === 'suggest' && <Lightbulb size={20} className="modal-accent-icon" />}
            {modal.mode === 'queue' && <ListChecks size={20} className="modal-accent-icon" />}
            <h3>
              {modal.mode === 'report'
                ? 'Fehler bei Lied melden'
                : modal.mode === 'suggest'
                ? 'Lied vorschlagen'
                : `Sammelliste (${queue.length})`}
            </h3>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Schließen">
            <X size={18} />
          </button>
        </div>

        {/* Spam-free privacy hint */}
        <p className="muted-xs modal-hint">
          Spam-frei &amp; ohne E-Mail-Adresse: Du kannst Meldungen lokal sammeln und gebündelt als{' '}
          <strong>GitHub-Issue</strong> einreichen oder per Chat-Text teilen.
        </p>

        {/* ========== REPORT MODE ========== */}
        {modal.mode === 'report' && (
          <div className="modal-body">
            <div className="report-song-summary">
              <span className="card-num-badge">{modal.song.id}</span>
              <div>
                <strong>{modal.song.title} ({modal.song.year})</strong>
                <div className="muted-xs">
                  Karte: {modal.song.artist}
                  {modal.song.recordingArtist ? ` · Aufnahme: ${modal.song.recordingArtist}` : ''}
                </div>
              </div>
            </div>

            <div className="setting-group" style={{ margin: '10px 0' }}>
              <label className="setting-label">Was stimmt nicht?</label>
              <div className="reason-chips">
                {REPORT_REASONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`pill ${reason === r.id ? 'active' : ''}`}
                    onClick={() => setReason(r.id)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="setting-group" style={{ margin: '10px 0' }}>
              <label className="setting-label" htmlFor="report-note">Hinweis / Quelle (optional)</label>
              <textarea
                id="report-note"
                className="text-input"
                rows={2}
                placeholder="z. B. Originalaufnahme ist von … / Lied erschien eigentlich …"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const item = buildCurrentReport();
                  if (!item) return;
                  onAddItem(item);
                  onNotify(`Fehler für ${item.songId} in Sammelliste gemerkt.`);
                  onClose();
                }}
              >
                <BookmarkPlus size={16} />
                <span>Für später merken</span>
              </button>

              {reportPreview && (
                <a
                  href={buildReportIssueUrl(reportPreview)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary"
                >
                  <ExternalLink size={15} />
                  <span>Auf GitHub melden</span>
                </a>
              )}

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => reportPreview && void shareOrCopy([reportPreview])}
              >
                {canShare ? <Share2 size={14} /> : <Copy size={14} />}
                <span>{canShare ? 'Teilen' : 'Kopieren'}</span>
              </button>
            </div>
          </div>
        )}

        {/* ========== SUGGEST MODE ========== */}
        {modal.mode === 'suggest' && (
          <div className="modal-body">
            <form className="manual-row" onSubmit={runSearch} style={{ marginBottom: 8 }}>
              <div className="input-with-icon">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Optional: Bei Apple Music suchen …"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-secondary btn-sm" disabled={searching}>
                {searching ? '…' : 'Suchen'}
              </button>
            </form>

            {searchError && <div className="inline-alert error">{searchError}</div>}

            {searchHits.length > 0 && (
              <div className="search-results" style={{ marginBottom: 10 }}>
                {searchHits.map((hit) => (
                  <button
                    key={hit.trackId}
                    type="button"
                    className="search-hit-btn"
                    onClick={() => applyHit(hit)}
                  >
                    <div>
                      <strong>{hit.trackName}</strong>
                      <div className="muted-xs">
                        {hit.artistName} · {hit.releaseDate?.slice(0, 4) || '—'}
                      </div>
                    </div>
                    <span className="pill active">Übernehmen</span>
                  </button>
                ))}
              </div>
            )}

            <div className="suggest-grid">
              <label className="small-field">
                <span>Titel *</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="z. B. Goodness of God"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="small-field">
                <span>Interpret / Komponist *</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="z. B. Bethel Music"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                />
              </label>
              <label className="small-field">
                <span>Sprache</span>
                <select
                  className="select-input"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as SongLanguage)}
                >
                  <option value="de">Deutsch</option>
                  <option value="en">Englisch</option>
                </select>
              </label>
              <label className="small-field">
                <span>Originaljahr (optional)</span>
                <input
                  type="number"
                  className="text-input"
                  placeholder="z. B. 2019"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </label>
            </div>

            <label className="small-field" style={{ display: 'block', marginTop: 8 }}>
              <span>Hinweis (optional)</span>
              <textarea
                className="text-input"
                rows={2}
                placeholder="Warum sollte das Lied dabei sein? Optional Link zur Originalversion."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!suggestionPreview}
                onClick={() => {
                  if (!suggestionPreview) return;
                  onAddItem(suggestionPreview);
                  onNotify(`„${suggestionPreview.title}“ in Sammelliste gemerkt.`);
                  onClose();
                }}
              >
                <BookmarkPlus size={16} />
                <span>Für später merken</span>
              </button>

              {suggestionPreview ? (
                <a
                  href={buildSuggestionIssueUrl(suggestionPreview)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary"
                >
                  <ExternalLink size={15} />
                  <span>Auf GitHub vorschlagen</span>
                </a>
              ) : (
                <button type="button" className="btn btn-secondary" disabled>
                  <ExternalLink size={15} />
                  <span>Auf GitHub vorschlagen</span>
                </button>
              )}

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={!suggestionPreview}
                onClick={() => suggestionPreview && void shareOrCopy([suggestionPreview])}
              >
                {canShare ? <Share2 size={14} /> : <Copy size={14} />}
                <span>{canShare ? 'Teilen' : 'Kopieren'}</span>
              </button>
            </div>
          </div>
        )}

        {/* ========== QUEUE MODE ========== */}
        {modal.mode === 'queue' && (
          <div className="modal-body">
            {queue.length === 0 ? (
              <p className="muted-sm" style={{ textAlign: 'center', padding: '18px 0' }}>
                Noch keine Einträge gemerkt. Nutze beim Spielen „Fehler melden“ oder in „Lieder“ den Button „Lied vorschlagen“.
              </p>
            ) : (
              <>
                <div className="feedback-queue-list">
                  {queue.map((item) => (
                    <div key={item.id} className="feedback-queue-item">
                      <span className={`feedback-badge ${item.kind}`}>
                        {item.kind === 'report' ? 'Fehler' : 'Vorschlag'}
                      </span>
                      <div className="flex-1">
                        {item.kind === 'report' ? (
                          <>
                            <strong>{item.songId} · {item.songTitle} ({item.songYear})</strong>
                            <div className="muted-xs">
                              {getReportReasonLabel(item.reason)}
                              {item.note ? ` — ${item.note}` : ''}
                            </div>
                          </>
                        ) : (
                          <>
                            <strong>
                              {item.title} — {item.artist}
                            </strong>
                            <div className="muted-xs">
                              {item.language.toUpperCase()}
                              {item.year ? ` · ${item.year}` : ''}
                              {item.note ? ` — ${item.note}` : ''}
                            </div>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label="Eintrag entfernen"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                {batchPreview?.truncated && (
                  <div className="inline-alert info">
                    Die Liste ist sehr lang — für den vollständigen Text nutze zusätzlich „Alle kopieren / teilen“.
                  </div>
                )}

                <div className="modal-actions">
                  {batchPreview && (
                    <a
                      href={batchPreview.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-primary"
                    >
                      <ExternalLink size={16} />
                      <span>Gesammelt auf GitHub (1 Issue)</span>
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void shareOrCopy(queue)}
                  >
                    {canShare ? <Share2 size={15} /> : <Copy size={15} />}
                    <span>{canShare ? 'Alle teilen' : 'Alle kopieren'}</span>
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={onClearQueue}>
                    <Trash2 size={14} />
                    <span>Liste leeren</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
