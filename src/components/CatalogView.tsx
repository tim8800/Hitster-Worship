import { useMemo, useState } from 'react';
import { Disc3, Flag, Lightbulb, ListChecks, Play, Plus, Search, Trash2, X } from 'lucide-react';
import {
  ERA_BY_ID,
  ERA_LIST,
  getEraForYear,
  type SongEra,
  type SongLanguage,
  type WorshipSong,
} from '../types';

interface CatalogViewProps {
  songs: WorshipSong[];
  onPlaySong: (song: WorshipSong) => void;
  onAddCustomSong: (song: WorshipSong) => void;
  onDeleteCustomSong: (id: string) => void;
  onReportSong: (song: WorshipSong) => void;
  onSuggestSong: () => void;
  feedbackCount: number;
  onOpenFeedbackQueue: () => void;
}

interface ItunesResult {
  trackId: number;
  trackName: string;
  artistName: string;
  releaseDate?: string;
  trackViewUrl?: string;
  previewUrl?: string;
  artworkUrl100?: string;
}

export function CatalogView({
  songs,
  onPlaySong,
  onAddCustomSong,
  onDeleteCustomSong,
  onReportSong,
  onSuggestSong,
  feedbackCount,
  onOpenFeedbackQueue,
}: CatalogViewProps) {
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState<'all' | SongLanguage>('all');
  const [era, setEra] = useState<'all' | SongEra>('all');
  const [showAdd, setShowAdd] = useState(false);

  // Live Apple Music / iTunes search for custom songs
  const [searchTerm, setSearchTerm] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<ItunesResult[]>([]);
  const [customLang, setCustomLang] = useState<SongLanguage>('de');
  const [customYear, setCustomYear] = useState<string>('');
  const [customError, setCustomError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const de = songs.filter((s) => s.language === 'de').length;
    const en = songs.filter((s) => s.language === 'en').length;
    const byEra = ERA_LIST.map((e) => ({
      ...e,
      count: songs.filter((s) => s.era === e.id).length,
    }));
    return { de, en, byEra, maxEra: Math.max(1, ...byEra.map((x) => x.count)) };
  }, [songs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return songs
      .filter((s) => {
        if (lang !== 'all' && s.language !== lang) return false;
        if (era !== 'all' && s.era !== era) return false;
        if (!q) return true;
        return (
          s.title.toLowerCase().includes(q) ||
          s.artist.toLowerCase().includes(q) ||
          String(s.year).includes(q) ||
          s.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.cardNumber - b.cardNumber);
  }, [songs, query, lang, era]);

  const runItunesSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    setSearching(true);
    setCustomError(null);
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
        searchTerm.trim()
      )}&country=DE&entity=song&limit=8`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Suche fehlgeschlagen');
      const data = await res.json();
      setSearchResults(Array.isArray(data.results) ? data.results : []);
    } catch {
      setCustomError('Apple Music Suche aktuell nicht erreichbar.');
    } finally {
      setSearching(false);
    }
  };

  const addFromResult = (r: ItunesResult) => {
    const nextNum = Math.max(0, ...songs.map((s) => s.cardNumber)) + 1;
    const parsedYear = parseInt(customYear, 10);
    const releaseYear = r.releaseDate ? parseInt(r.releaseDate.slice(0, 4), 10) : new Date().getFullYear();
    const year = Number.isFinite(parsedYear) && parsedYear >= 1000 && parsedYear <= 2030 ? parsedYear : releaseYear;
    const spotifyQuery = `${r.trackName} ${r.artistName}`;

    onAddCustomSong({
      id: `WH-${String(nextNum).padStart(3, '0')}`,
      cardNumber: nextNum,
      title: r.trackName,
      artist: r.artistName,
      year,
      language: customLang,
      era: getEraForYear(year),
      starterDeck: false,
      appleMusicId: r.trackId,
      appleMusicUrl: r.trackViewUrl,
      previewUrl: r.previewUrl,
      artworkUrl: r.artworkUrl100?.replace('100x100bb', '300x300bb'),
      spotifyQuery,
      spotifySearchUrl: `https://open.spotify.com/search/${encodeURIComponent(spotifyQuery)}`,
      isCustom: true,
    });

    setShowAdd(false);
    setSearchTerm('');
    setSearchResults([]);
    setCustomYear('');
  };

  return (
    <div className="view-stack">
      {/* Stats Overview */}
      <section className="glass-panel section-card">
        <div className="section-header-row">
          <div>
            <h2><Disc3 size={20} /> Song-Katalog ({songs.length})</h2>
            <p className="muted-sm">
              {stats.de} Deutsch · {stats.en} Englisch · 1529–2026
            </p>
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            {feedbackCount > 0 && (
              <button className="btn btn-gold-outline btn-sm" onClick={onOpenFeedbackQueue}>
                <ListChecks size={15} />
                <span>Sammelliste ({feedbackCount})</span>
              </button>
            )}
            <button className="btn btn-secondary btn-sm" onClick={onSuggestSong}>
              <Lightbulb size={15} />
              <span>Lied vorschlagen</span>
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(!showAdd)}>
              {showAdd ? <X size={15} /> : <Plus size={15} />}
              <span>{showAdd ? 'Schließen' : 'Eigenes Lied'}</span>
            </button>
          </div>
        </div>

        <div className="era-bars">
          {stats.byEra.map((e) => (
            <button
              key={e.id}
              className={`era-bar-row ${era === e.id ? 'active' : ''}`}
              onClick={() => setEra(era === e.id ? 'all' : e.id)}
            >
              <span className="era-bar-label">{e.label}</span>
              <div className="era-bar-track">
                <div
                  className="era-bar-fill"
                  style={{ width: `${(e.count / stats.maxEra) * 100}%`, background: e.color }}
                />
              </div>
              <span className="era-bar-count">{e.count}</span>
            </button>
          ))}
        </div>

        {showAdd && (
          <div className="add-song-drawer">
            <h4>Eigenes Gemeindelied hinzufügen</h4>
            <p className="muted-sm">
              Suche über den Apple-Music-Katalog — das Lied erhält automatisch eine 30s-Vorschau,
              Spotify-Link und eine eigene Kartennummer (inkl. Browser-Druck).
            </p>

            <form className="manual-row" onSubmit={runItunesSearch}>
              <input
                type="text"
                className="text-input"
                placeholder="Titel oder Interpret suchen …"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" disabled={searching}>
                {searching ? 'Suche …' : 'Suchen'}
              </button>
            </form>

            <div className="add-options-row">
              <label className="small-field">
                <span>Sprache</span>
                <select
                  value={customLang}
                  onChange={(e) => setCustomLang(e.target.value as SongLanguage)}
                  className="select-input"
                >
                  <option value="de">Deutsch</option>
                  <option value="en">Englisch</option>
                </select>
              </label>
              <label className="small-field">
                <span>Originaljahr (optional)</span>
                <input
                  type="number"
                  placeholder="z. B. 2018"
                  value={customYear}
                  onChange={(e) => setCustomYear(e.target.value)}
                  className="text-input"
                />
              </label>
            </div>

            {customError && <div className="inline-alert error">{customError}</div>}

            {searchResults.length > 0 && (
              <div className="search-results">
                {searchResults.map((r) => (
                  <div key={r.trackId} className="search-result-item">
                    <div>
                      <strong>{r.trackName}</strong>
                      <div className="muted-xs">
                        {r.artistName} · {r.releaseDate?.slice(0, 4) || '—'}
                      </div>
                    </div>
                    <button
                      className="btn btn-gold-outline btn-sm"
                      onClick={() => addFromResult(r)}
                    >
                      <Plus size={14} /> Hinzufügen
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Search & List */}
      <section className="glass-panel section-card">
        <div className="catalog-toolbar">
          <div className="input-with-icon flex-1">
            <Search size={16} />
            <input
              type="text"
              placeholder="Suche nach Titel, Interpret, Jahr oder #Nummer …"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="filter-pills">
            <button className={`pill ${lang === 'all' ? 'active' : ''}`} onClick={() => setLang('all')}>
              Alle
            </button>
            <button className={`pill ${lang === 'de' ? 'active' : ''}`} onClick={() => setLang('de')}>
              DE
            </button>
            <button className={`pill ${lang === 'en' ? 'active' : ''}`} onClick={() => setLang('en')}>
              EN
            </button>
          </div>
        </div>

        <div className="muted-xs" style={{ marginBottom: 8 }}>
          {filtered.length} Treffer angezeigt (Hinweis: Enthält Lösungen — nicht während des Spiels den Ratenden zeigen!)
        </div>

        <div className="song-list">
          {filtered.slice(0, 150).map((song) => {
            const em = ERA_BY_ID[song.era];
            return (
              <div key={song.id} className="song-row">
                <span className="song-num">#{String(song.cardNumber).padStart(3, '0')}</span>
                <div className="song-info">
                  <div className="song-title-line">
                    <strong>{song.title}</strong>
                    {song.isCustom && <span className="custom-tag">Eigen</span>}
                  </div>
                  <div className="muted-xs">
                    {song.artist} · <span className="lang-tag">{song.language.toUpperCase()}</span>
                  </div>
                </div>
                <span className="song-year-pill" style={{ background: em.bgSoft, color: em.color }}>
                  {song.year}
                </span>
                <button
                  className="icon-btn"
                  onClick={() => onPlaySong(song)}
                  title="Im Player laden"
                  aria-label={`${song.title} abspielen`}
                >
                  <Play size={16} />
                </button>
                <button
                  className="icon-btn"
                  onClick={() => onReportSong(song)}
                  title="Fehler melden"
                  aria-label={`Fehler bei ${song.title} melden`}
                >
                  <Flag size={14} />
                </button>
                {song.isCustom && (
                  <button
                    className="icon-btn danger"
                    onClick={() => onDeleteCustomSong(song.id)}
                    title="Eigenes Lied löschen"
                    aria-label="Löschen"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            );
          })}
          {filtered.length > 150 && (
            <p className="muted-xs" style={{ textAlign: 'center', padding: 12 }}>
              … und {filtered.length - 150} weitere Lieder. Nutze die Suche zum Eingrenzen.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
