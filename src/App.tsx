import { useEffect, useMemo, useState } from 'react';
import { Disc3, Moon, PlayCircle, Printer, Settings, Sun, Trophy } from 'lucide-react';
import baseSongsRaw from './data/songs.json';
import type {
  AppSettings,
  AppTab,
  FeedbackItem,
  FeedbackModalState,
  PlayerTeam,
  ThemeMode,
  WorshipSong,
} from './types';
import {
  loadCustomSongs,
  loadFeedbackQueue,
  loadPlayedIds,
  loadSettings,
  loadTeams,
  saveCustomSongs,
  saveFeedbackQueue,
  savePlayedIds,
  saveSettings,
  saveTeams,
} from './services/storage';
import { handleSpotifyCallback } from './services/spotify';
import { PlayView } from './components/PlayView';
import { GameScoreView } from './components/GameScoreView';
import { CatalogView } from './components/CatalogView';
import { PrintStudioView } from './components/PrintStudioView';
import { SettingsView } from './components/SettingsView';
import { FeedbackModal } from './components/FeedbackModal';

const BASE_SONGS = baseSongsRaw as WorshipSong[];

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof PlayCircle }[] = [
  { id: 'play', label: 'Spielen', icon: PlayCircle },
  { id: 'score', label: 'Digital', icon: Trophy },
  { id: 'catalog', label: 'Lieder', icon: Disc3 },
  { id: 'print', label: 'Drucken', icon: Printer },
  { id: 'settings', label: 'Setup', icon: Settings },
];

export function App() {
  const [tab, setTab] = useState<AppTab>('play');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [customSongs, setCustomSongs] = useState<WorshipSong[]>(() => loadCustomSongs());
  const [playedIds, setPlayedIds] = useState<string[]>(() => loadPlayedIds());
  const [teams, setTeams] = useState<PlayerTeam[]>(() => loadTeams());
  const [feedbackQueue, setFeedbackQueue] = useState<FeedbackItem[]>(() => loadFeedbackQueue());
  const [feedbackModal, setFeedbackModal] = useState<FeedbackModalState>(null);
  const [currentSong, setCurrentSong] = useState<WorshipSong | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('dark');

  const allSongs = useMemo(() => [...BASE_SONGS, ...customSongs], [customSongs]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveFeedbackQueue(feedbackQueue);
  }, [feedbackQueue]);

  // Apply light / dark / system theme dynamically & update theme-color meta tag
  useEffect(() => {
    const applyTheme = () => {
      const mode: ThemeMode = settings.theme || 'system';
      const prefersLight =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: light)').matches;
      const next: 'light' | 'dark' =
        mode === 'light' || mode === 'dark' ? mode : prefersLight ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      setResolvedTheme(next);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'light' ? '#f6f3eb' : '#080c17');
    };

    applyTheme();
    if (settings.theme !== 'system' || typeof window.matchMedia !== 'function') return;

    const mq = window.matchMedia('(prefers-color-scheme: light)');
    mq.addEventListener?.('change', applyTheme);
    return () => mq.removeEventListener?.('change', applyTheme);
  }, [settings.theme]);

  const toggleQuickTheme = () => {
    const next: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    setSettings((prev) => ({ ...prev, theme: next }));
  };

  useEffect(() => {
    saveCustomSongs(customSongs);
  }, [customSongs]);

  useEffect(() => {
    savePlayedIds(playedIds);
  }, [playedIds]);

  useEffect(() => {
    saveTeams(teams);
  }, [teams]);

  // Handle Spotify PKCE OAuth redirect & optional ?card=WH-001 deep-link
  useEffect(() => {
    const init = async () => {
      const ok = await handleSpotifyCallback(settings.spotifyClientId);
      if (ok) {
        setToast('Spotify erfolgreich verbunden!');
        setTab('settings');
      }

      const params = new URLSearchParams(window.location.search);
      const cardParam = params.get('card');
      if (cardParam) {
        const upper = cardParam.toUpperCase();
        const found = allSongs.find((s) => s.id.toUpperCase() === upper);
        if (found) {
          setCurrentSong(found);
          setTab('play');
        }
      }
    };
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const handleSelectSong = (song: WorshipSong) => {
    setCurrentSong(song);
    setPlayedIds((prev) => (prev.includes(song.id) ? prev : [...prev, song.id]));
    setTab('play');
  };

  const handleAddCustomSong = (song: WorshipSong) => {
    setCustomSongs((prev) => [...prev, song]);
    setToast(`„${song.title}“ (#${song.cardNumber}) hinzugefügt!`);
  };

  const handleDeleteCustomSong = (id: string) => {
    setCustomSongs((prev) => prev.filter((s) => s.id !== id));
    if (currentSong?.id === id) setCurrentSong(null);
  };

  const handleResetSession = () => {
    setPlayedIds([]);
    setCurrentSong(null);
    setToast('Kartenstapel wurde zurückgesetzt.');
  };

  return (
    <div className="app-shell">
      <header className="app-header no-print">
        <div className="brand-lockup">
          <img src="./icon.svg" alt="" className="brand-logo" />
          <div>
            <h1>WORSHIP HITSTER</h1>
            <span className="brand-sub">{allSongs.length} Songs · Deutsch &amp; Englisch</span>
          </div>
        </div>

        <div className="header-actions">
          <nav className="desktop-nav" aria-label="Hauptnavigation">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`nav-btn ${tab === id ? 'active' : ''}`}
                onClick={() => setTab(id)}
              >
                <Icon size={17} />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <button
            className="theme-toggle-btn"
            onClick={toggleQuickTheme}
            aria-label={resolvedTheme === 'dark' ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'}
            title={resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          >
            {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <main className="app-main">
        {toast && <div className="toast no-print">{toast}</div>}

        <div key={tab} className="tab-panel-anim">
          {tab === 'play' && (
            <PlayView
              songs={allSongs}
              currentSong={currentSong}
              onSelectSong={handleSelectSong}
              playedIds={playedIds}
              onResetSession={handleResetSession}
              settings={settings}
              onOpenSettings={() => setTab('settings')}
              onReportSong={(song) => setFeedbackModal({ mode: 'report', song })}
            />
          )}

          {tab === 'score' && (
            <GameScoreView
              teams={teams}
              onChangeTeams={setTeams}
              songs={allSongs}
              settings={settings}
              onOpenSettings={() => setTab('settings')}
              onReportSong={(song) => setFeedbackModal({ mode: 'report', song })}
            />
          )}

          {tab === 'catalog' && (
            <CatalogView
              songs={allSongs}
              onPlaySong={handleSelectSong}
              onAddCustomSong={handleAddCustomSong}
              onDeleteCustomSong={handleDeleteCustomSong}
              onReportSong={(song) => setFeedbackModal({ mode: 'report', song })}
              onSuggestSong={() => setFeedbackModal({ mode: 'suggest' })}
              feedbackCount={feedbackQueue.length}
              onOpenFeedbackQueue={() => setFeedbackModal({ mode: 'queue' })}
            />
          )}

          {tab === 'print' && <PrintStudioView songs={allSongs} />}

          {tab === 'settings' && (
            <SettingsView
              settings={settings}
              onChange={setSettings}
              feedbackCount={feedbackQueue.length}
              onSuggestSong={() => setFeedbackModal({ mode: 'suggest' })}
              onOpenFeedbackQueue={() => setFeedbackModal({ mode: 'queue' })}
            />
          )}
        </div>
      </main>

      <footer className="app-footer no-print">
        <div className="footer-brand">
          <span>Erstellt für die Jugendarbeit von</span>
          <img
            src="./tim-sound-logo.png"
            alt="Tim Sound"
            className="tim-sound-logo"
          />
        </div>
        <div className="footer-links">
          <button
            type="button"
            className="footer-link-btn"
            onClick={() => setFeedbackModal({ mode: 'suggest' })}
          >
            Lied vorschlagen
          </button>
          {feedbackQueue.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => setFeedbackModal({ mode: 'queue' })}
              >
                Sammelliste ({feedbackQueue.length})
              </button>
            </>
          )}
        </div>
        <p className="footer-note">
          Nicht-kommerzielles Jugendarbeit-Projekt · Hörproben via Apple Music &amp; Spotify · Alle QR-Codes dauerhaft kompatibel.
        </p>
      </footer>

      {feedbackModal && (
        <FeedbackModal
          modal={feedbackModal}
          queue={feedbackQueue}
          onClose={() => setFeedbackModal(null)}
          onAddItem={(item) => setFeedbackQueue((prev) => [item, ...prev])}
          onRemoveItem={(id) => setFeedbackQueue((prev) => prev.filter((i) => i.id !== id))}
          onClearQueue={() => {
            setFeedbackQueue([]);
            setToast('Sammelliste geleert.');
          }}
          onNotify={(msg) => setToast(msg)}
        />
      )}

      <nav className="mobile-nav no-print" aria-label="Mobile Navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`mobile-nav-btn ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
export default App;
