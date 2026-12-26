import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Hash,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Shuffle,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ERA_BY_ID, ERA_LIST, type AppSettings, type SongEra, type SongLanguage, type WorshipSong } from '../types';
import { previewPlayer, type PreviewState } from '../services/audioPreview';
import { isSpotifyConnected, pauseSpotifyConnect, playOnSpotifyConnect } from '../services/spotify';
import { pauseAppleMusicKit, playWithAppleMusicKit } from '../services/appleMusic';
import { findSongByInput } from '../services/gameEngine';
import { QrScanner } from './QrScanner';

interface PlayViewProps {
  songs: WorshipSong[];
  currentSong: WorshipSong | null;
  onSelectSong: (song: WorshipSong) => void;
  playedIds: string[];
  onResetSession: () => void;
  settings: AppSettings;
  onOpenSettings: () => void;
  onReportSong: (song: WorshipSong) => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function PlayView({
  songs,
  currentSong,
  onSelectSong,
  playedIds,
  onResetSession,
  settings,
  onOpenSettings,
  onReportSong,
}: PlayViewProps) {
  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [langFilter, setLangFilter] = useState<'all' | SongLanguage>('all');
  const [eraFilter, setEraFilter] = useState<'all' | SongEra>('all');
  const [deckFilter, setDeckFilter] = useState<'all' | 'starter'>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewState>({
    isPlaying: false,
    isLoading: false,
    currentTime: 0,
    duration: 30,
    error: null,
  });
  const [externalMsg, setExternalMsg] = useState<string | null>(null);
  const [externalBusy, setExternalBusy] = useState(false);

  useEffect(() => {
    return previewPlayer.subscribe(setPreview);
  }, []);

  useEffect(() => {
    previewPlayer.setLoop(settings.loopPreview);
  }, [settings.loopPreview]);

  // Reset reveal state whenever the selected song changes
  useEffect(() => {
    setRevealed(false);
    setExternalMsg(null);
    setLookupError(null);
    if (!currentSong) return;

    if (settings.autoplayOnScan) {
      if (settings.audioMode === 'spotify' && settings.spotifyClientId && isSpotifyConnected()) {
        void handlePlaySpotify(currentSong);
      } else if (settings.audioMode === 'apple' && settings.appleDeveloperToken) {
        void handlePlayAppleKit(currentSong);
      } else {
        void previewPlayer.playSong(currentSong, false);
      }
    } else {
      previewPlayer.stop();
      previewPlayer.applySpoilerFreeMediaSession(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSong?.id]);

  // Update lock screen metadata when revealed
  useEffect(() => {
    if (currentSong) {
      previewPlayer.applySpoilerFreeMediaSession(revealed ? currentSong : undefined);
    }
  }, [revealed, currentSong]);

  const filteredPool = useMemo(() => {
    return songs.filter((s) => {
      if (langFilter !== 'all' && s.language !== langFilter) return false;
      if (eraFilter !== 'all' && s.era !== eraFilter) return false;
      if (deckFilter === 'starter' && !s.starterDeck) return false;
      return true;
    });
  }, [songs, langFilter, eraFilter, deckFilter]);

  const unplayedPool = useMemo(
    () => filteredPool.filter((s) => !playedIds.includes(s.id)),
    [filteredPool, playedIds]
  );

  const handleScanResult = (raw: string) => {
    setScannerOpen(false);
    const found = findSongByInput(songs, raw);
    if (found) {
      setLookupError(null);
      onSelectSong(found);
    } else {
      setLookupError(`Karte „${raw}“ wurde nicht im Katalog gefunden.`);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = findSongByInput(songs, manualInput);
    if (found) {
      setManualInput('');
      setLookupError(null);
      onSelectSong(found);
    } else {
      setLookupError(`Keine Karte mit Nummer „${manualInput}“ gefunden (1–${songs.length}).`);
    }
  };

  const handleDrawRandom = () => {
    const source = unplayedPool.length > 0 ? unplayedPool : filteredPool;
    if (source.length === 0) {
      setLookupError('Keine Songs passen zum gewählten Filter.');
      return;
    }
    const idx = Math.floor(Math.random() * source.length);
    setLookupError(null);
    onSelectSong(source[idx]);
  };

  const handlePlaySpotify = async (song: WorshipSong) => {
    previewPlayer.stop();
    setExternalBusy(true);
    setExternalMsg(null);
    const res = await playOnSpotifyConnect(settings.spotifyClientId, song);
    setExternalBusy(false);
    if (res.ok) {
      setExternalMsg('Spielt jetzt über Spotify Connect (voller Song).');
    } else {
      setExternalMsg(res.message || 'Spotify Connect nicht verfügbar — starte 30s-Vorschau.');
    }
  };

  const handlePlayAppleKit = async (song: WorshipSong) => {
    previewPlayer.stop();
    setExternalBusy(true);
    setExternalMsg(null);
    const res = await playWithAppleMusicKit(settings.appleDeveloperToken, song);
    setExternalBusy(false);
    if (res.ok) {
      setExternalMsg('Spielt jetzt über Apple Music (voller Song).');
    } else {
      setExternalMsg(res.message || 'Apple MusicKit nicht verfügbar.');
    }
  };

  const handlePauseAll = () => {
    previewPlayer.stop();
    if (settings.spotifyClientId && isSpotifyConnected()) {
      void pauseSpotifyConnect(settings.spotifyClientId);
    }
    if (settings.appleDeveloperToken) {
      void pauseAppleMusicKit(settings.appleDeveloperToken);
    }
  };

  const spotifyReady = Boolean(settings.spotifyClientId && isSpotifyConnected());
  const appleKitReady = Boolean(settings.appleDeveloperToken.trim());
  const eraMeta = currentSong ? ERA_BY_ID[currentSong.era] : null;
  const progressPct = preview.duration > 0 ? Math.min(100, (preview.currentTime / preview.duration) * 100) : 0;

  return (
    <div className="view-stack">
      {/* Compact Session Hero */}
      <section className="hero-actions glass-panel">
        <div className="hero-top">
          <div>
            <h2>Nächste Karte spielen</h2>
            <p className="muted-sm">
              {playedIds.length} gespielt · {unplayedPool.length} noch im Stapel ({filteredPool.length} gefiltert)
            </p>
          </div>
          {playedIds.length > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={onResetSession} title="Stapel zurücksetzen">
              <RotateCcw size={15} />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="action-grid">
          <button className="hero-tile hero-tile-primary" onClick={() => setScannerOpen(true)}>
            <span className="tile-icon"><Camera size={21} /></span>
            <span className="tile-text">
              <strong>QR scannen</strong>
              <small>Gedruckte Karte</small>
            </span>
          </button>
          <button className="hero-tile hero-tile-gold" onClick={handleDrawRandom}>
            <span className="tile-icon"><Shuffle size={21} /></span>
            <span className="tile-text">
              <strong>Digital ziehen</strong>
              <small>{unplayedPool.length} verfügbar</small>
            </span>
          </button>
        </div>

        <form className="manual-row" onSubmit={handleManualSubmit}>
          <div className="input-with-icon">
            <Hash size={16} />
            <input
              type="text"
              inputMode="text"
              placeholder={`Karten-Nr. (z. B. 42 oder WH-042)`}
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-secondary">
            Laden
          </button>
        </form>

        {/* Collapsible filter bar for cleaner mobile start screen */}
        <button
          type="button"
          className={`filter-accordion-btn ${filtersOpen ? 'open' : ''}`}
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((o) => !o)}
        >
          <span className="fab-left">
            <SlidersHorizontal size={15} />
            <span>
              Filter ·{' '}
              <strong>
                {langFilter === 'all' ? 'DE + EN' : langFilter === 'de' ? 'Deutsch' : 'Englisch'}
                {deckFilter === 'starter' ? ' · Starter' : ''}
                {eraFilter !== 'all' ? ` · ${ERA_BY_ID[eraFilter].label}` : ''}
              </strong>{' '}
              <span className="muted-xs">({filteredPool.length} Songs)</span>
            </span>
          </span>
          <ChevronDown size={16} className={`fab-chevron ${filtersOpen ? 'rotated' : ''}`} />
        </button>

        {filtersOpen && (
          <div className="filter-drawer">
            <div className="filter-pills">
              <button
                className={`pill ${langFilter === 'all' ? 'active' : ''}`}
                onClick={() => setLangFilter('all')}
              >
                DE + EN
              </button>
              <button
                className={`pill ${langFilter === 'de' ? 'active' : ''}`}
                onClick={() => setLangFilter('de')}
              >
                Deutsch
              </button>
              <button
                className={`pill ${langFilter === 'en' ? 'active' : ''}`}
                onClick={() => setLangFilter('en')}
              >
                Englisch
              </button>
              <span className="pill-sep" />
              <button
                className={`pill ${deckFilter === 'all' ? 'active' : ''}`}
                onClick={() => setDeckFilter('all')}
              >
                Alle ({songs.length})
              </button>
              <button
                className={`pill ${deckFilter === 'starter' ? 'active' : ''}`}
                onClick={() => setDeckFilter('starter')}
              >
                Starter (120)
              </button>
            </div>

            <div className="filter-pills era-pills">
              <button
                className={`pill ${eraFilter === 'all' ? 'active' : ''}`}
                onClick={() => setEraFilter('all')}
              >
                Alle Epochen
              </button>
              {ERA_LIST.map((era) => (
                <button
                  key={era.id}
                  className={`pill ${eraFilter === era.id ? 'active' : ''}`}
                  style={eraFilter === era.id ? { borderColor: era.color, color: '#fff', background: era.color } : undefined}
                  onClick={() => setEraFilter(era.id)}
                >
                  {era.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {lookupError && <div className="inline-alert error">{lookupError}</div>}
      </section>

      {/* Active Song Card (Spoiler-free Vinyl Player <-> 3D Flip Reveal) */}
      {currentSong ? (
        <section className="stage-section">
          <div className={`flip-card ${revealed ? 'is-revealed' : ''}`}>
            <div className="flip-inner">
              {/* FRONT: 100% Spoiler-Free Player */}
              <div className="flip-face flip-front glass-panel">
                <div className="card-badge-row">
                  <span className="card-num-badge">#{String(currentSong.cardNumber).padStart(3, '0')}</span>
                  <span className="spoiler-badge">
                    <EyeOff size={13} /> Spoilerfrei
                  </span>
                </div>

                <div className="vinyl-wrap">
                  <div className={`vinyl-disc ${preview.isPlaying ? 'spinning' : ''}`}>
                    <div className="vinyl-grooves" />
                    <div className="vinyl-center">
                      <Music2 size={28} />
                    </div>
                  </div>
                </div>

                <h3 className="mystery-title">
                  {preview.isPlaying && (
                    <span className="eq-bars" aria-hidden="true">
                      <i /><i /><i /><i />
                    </span>
                  )}
                  Rate das Erscheinungsjahr!
                </h3>
                <p className="muted-sm mystery-sub">
                  Ordne das Lied in deinen Zeitstrahl ein. Bonus-Token für Titel &amp; Interpret!
                </p>

                {/* Built-in 30s Preview Progress */}
                <div className="progress-wrap">
                  <input
                    type="range"
                    min={0}
                    max={preview.duration || 30}
                    step={0.1}
                    value={Math.min(preview.currentTime, preview.duration || 30)}
                    onChange={(e) => previewPlayer.seek(Number(e.target.value))}
                    className="progress-slider"
                    style={{
                      background: `linear-gradient(to right, #f0b429 ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
                    }}
                    aria-label="Wiedergabeposition"
                  />
                  <div className="time-row">
                    <span>{formatTime(preview.currentTime)}</span>
                    <span>{preview.isLoading ? 'Lädt …' : `Vorschau ${formatTime(preview.duration || 30)}`}</span>
                  </div>
                </div>

                <div className="transport-row">
                  <button
                    className="icon-circle"
                    onClick={() => previewPlayer.restart(currentSong, revealed)}
                    title="Von vorn abspielen"
                    aria-label="Von vorn abspielen"
                  >
                    <RotateCcw size={20} />
                  </button>

                  <button
                    className="play-main-btn"
                    onClick={() => {
                      setExternalMsg(null);
                      previewPlayer.toggle(currentSong, revealed);
                    }}
                    aria-label={preview.isPlaying ? 'Pause' : 'Abspielen'}
                  >
                    {preview.isPlaying ? <Pause size={30} /> : <Play size={30} className="play-nudge" />}
                  </button>

                  <button
                    className={`icon-circle ${settings.loopPreview ? 'active' : ''}`}
                    onClick={() => previewPlayer.setLoop(!settings.loopPreview)}
                    title={settings.loopPreview ? 'Endlosschleife aktiv' : 'Endlosschleife'}
                    aria-label="Endlosschleife"
                  >
                    <Repeat size={20} />
                  </button>
                </div>

                {preview.error && <div className="inline-alert error">{preview.error}</div>}
                {externalMsg && <div className="inline-alert info">{externalMsg}</div>}

                {/* Spotify & Apple Music Integration Bar */}
                <div className="provider-bar">
                  {spotifyReady ? (
                    <button
                      className="btn btn-spotify btn-sm"
                      disabled={externalBusy}
                      onClick={() => void handlePlaySpotify(currentSong)}
                    >
                      <Volume2 size={15} />
                      <span>Spotify (Vollversion)</span>
                    </button>
                  ) : (
                    <button className="btn btn-spotify-ghost btn-sm" onClick={onOpenSettings}>
                      <span>Spotify verbinden</span>
                    </button>
                  )}

                  {appleKitReady ? (
                    <button
                      className="btn btn-apple btn-sm"
                      disabled={externalBusy}
                      onClick={() => void handlePlayAppleKit(currentSong)}
                    >
                      <Volume2 size={15} />
                      <span>Apple Music (Vollversion)</span>
                    </button>
                  ) : (
                    <button className="btn btn-apple-ghost btn-sm" onClick={onOpenSettings}>
                      <span>Apple MusicKit</span>
                    </button>
                  )}
                </div>

                <div className="reveal-cta-row">
                  <button className="btn btn-primary btn-lg reveal-btn" onClick={() => setRevealed(true)}>
                    <Eye size={19} />
                    <span>Karte umdrehen &amp; auflösen</span>
                  </button>
                </div>
              </div>

              {/* BACK: Full Answer Reveal */}
              <div
                className="flip-face flip-back glass-panel"
                style={{ borderColor: eraMeta?.color || '#f0b429' }}
              >
                {currentSong.artworkUrl && (
                  <div
                    className="resolved-backdrop"
                    style={{ backgroundImage: `url(${currentSong.artworkUrl})` }}
                    aria-hidden="true"
                  />
                )}
                <div className="flip-back-inner">
                  <div className="card-badge-row">
                    <span
                      className="era-badge"
                      style={{ background: eraMeta?.color || '#f0b429' }}
                    >
                      {eraMeta?.label} · {currentSong.language.toUpperCase()}
                    </span>
                    <span className="card-num-badge">#{String(currentSong.cardNumber).padStart(3, '0')}</span>
                  </div>

                  <div className="answer-year">{currentSong.year}</div>
                  <div className="answer-divider" style={{ background: eraMeta?.color || '#f0b429' }} />

                  <h3 className="answer-title">{currentSong.title}</h3>
                  <p className="answer-artist">{currentSong.artist}</p>
                  {currentSong.recordingArtist &&
                    !currentSong.artist.toLowerCase().includes(currentSong.recordingArtist.toLowerCase()) && (
                      <p className="muted-xs recording-note">
                        Aufnahme: {currentSong.recordingArtist}
                      </p>
                    )}

                  {/* Playback continues on reveal side too */}
                  <div className="answer-controls">
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => previewPlayer.toggle(currentSong, true)}
                    >
                      {preview.isPlaying ? <Pause size={15} /> : <Play size={15} />}
                      <span>{preview.isPlaying ? 'Pause' : 'Weiterhören'}</span>
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={handlePauseAll}>
                      Stopp
                    </button>
                  </div>

                  {/* Direct Links to Spotify & Apple Music (safe after reveal!) */}
                  <div className="external-links">
                    <a
                      href={currentSong.spotifySearchUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-spotify btn-sm"
                    >
                      <ExternalLink size={14} />
                      <span>In Spotify öffnen</span>
                    </a>
                    {currentSong.appleMusicUrl && (
                      <a
                        href={currentSong.appleMusicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-apple btn-sm"
                      >
                        <ExternalLink size={14} />
                        <span>In Apple Music öffnen</span>
                      </a>
                    )}
                  </div>

                  <div className="reveal-cta-row">
                    <button className="btn btn-ghost" onClick={() => setRevealed(false)}>
                      <EyeOff size={16} />
                      <span>Verdecken</span>
                    </button>
                    <button className="btn btn-primary" onClick={handleDrawRandom}>
                      <SkipForward size={17} />
                      <span>Nächste ziehen</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    className="report-link-btn"
                    onClick={() => onReportSong(currentSong)}
                  >
                    <Flag size={13} />
                    <span>Fehler melden</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="empty-stage glass-panel">
          <div className="empty-icon">
            <Sparkles size={34} />
          </div>
          <h3>Bereit für die erste Runde?</h3>
          <p className="muted-sm">
            Scanne eine gedruckte <strong>65 × 65 mm Karte</strong>, gib eine Kartennummer ein oder
            ziehe direkt digital aus <strong>{songs.length} Worship-Liedern</strong> (1529–2025).
          </p>
          <div className="empty-chips">
            <span><CheckCircle2 size={14} /> 100 % spoilerfrei</span>
            <span><CheckCircle2 size={14} /> DE &amp; EN gemischt</span>
            <span><CheckCircle2 size={14} /> Spotify &amp; Apple Music</span>
          </div>
        </section>
      )}

      {scannerOpen && <QrScanner onScan={handleScanResult} onClose={() => setScannerOpen(false)} />}
    </div>
  );
}
