import { useEffect, useMemo, useState } from 'react';
import { Disc3, PlayCircle, Printer, Settings, Trophy } from 'lucide-react';
import baseSongsRaw from './data/songs.json';
import type { AppSettings, AppTab, PlayerTeam, WorshipSong } from './types';
import {
  loadCustomSongs,
  loadPlayedIds,
  loadSettings,
  loadTeams,
  saveCustomSongs,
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
  const [currentSong, setCurrentSong] = useState<WorshipSong | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const allSongs = useMemo(() => [...BASE_SONGS, ...customSongs], [customSongs]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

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
      </header>

      <main className="app-main">
        {toast && <div className="toast no-print">{toast}</div>}

        {tab === 'play' && (
          <PlayView
            songs={allSongs}
            currentSong={currentSong}
            onSelectSong={handleSelectSong}
            playedIds={playedIds}
            onResetSession={handleResetSession}
            settings={settings}
            onOpenSettings={() => setTab('settings')}
          />
        )}

        {tab === 'score' && (
          <GameScoreView
            teams={teams}
            onChangeTeams={setTeams}
            songs={allSongs}
            settings={settings}
            onOpenSettings={() => setTab('settings')}
          />
        )}

        {tab === 'catalog' && (
          <CatalogView
            songs={allSongs}
            onPlaySong={handleSelectSong}
            onAddCustomSong={handleAddCustomSong}
            onDeleteCustomSong={handleDeleteCustomSong}
          />
        )}

        {tab === 'print' && <PrintStudioView songs={allSongs} />}

        {tab === 'settings' && <SettingsView settings={settings} onChange={setSettings} />}
      </main>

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
