import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Coins,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Heart,
  HelpCircle,
  Music2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  ERA_BY_ID,
  ERA_LIST,
  type AppSettings,
  type DigitalGameMode,
  type DigitalGameState,
  type DigitalPlayer,
  type SongEra,
  type SongLanguage,
  type WorshipSong,
} from '../types';
import { previewPlayer, type PreviewState } from '../services/audioPreview';
import { isSpotifyConnected, pauseSpotifyConnect, playOnSpotifyConnect } from '../services/spotify';
import { pauseAppleMusicKit, playWithAppleMusicKit } from '../services/appleMusic';
import { loadDigitalGame, saveDigitalGame } from '../services/storage';

interface DigitalGameViewProps {
  songs: WorshipSong[];
  settings: AppSettings;
  onOpenSettings: () => void;
}

const PLAYER_COLORS = ['#f0b429', '#3b82f6', '#10b981', '#ec4899', '#8b5cf6', '#f97316'];

function isSlotCorrect(year: number, sortedYears: number[], slotIndex: number): boolean {
  const left = slotIndex > 0 ? sortedYears[slotIndex - 1] : -Infinity;
  const right = slotIndex < sortedYears.length ? sortedYears[slotIndex] : Infinity;
  // Equal year ALWAYS counts as correct in Hitster!
  return year >= left && year <= right;
}

function insertSortedByYear(ids: string[], newId: string, songById: Map<string, WorshipSong>): string[] {
  return [...ids, newId].sort((a, b) => {
    const ya = songById.get(a)?.year ?? 0;
    const yb = songById.get(b)?.year ?? 0;
    return ya - yb || a.localeCompare(b);
  });
}

function formatSlotHint(sortedYears: number[], year: number): string {
  if (sortedYears.length === 0) return `Jahr ${year}`;
  if (year < sortedYears[0]) return `vor ${sortedYears[0]}`;
  if (year > sortedYears[sortedYears.length - 1]) return `nach ${sortedYears[sortedYears.length - 1]}`;
  for (let i = 0; i < sortedYears.length; i++) {
    if (year === sortedYears[i]) return `gleiches Jahr (${sortedYears[i]})`;
    if (i < sortedYears.length - 1 && year > sortedYears[i] && year < sortedYears[i + 1]) {
      return `zwischen ${sortedYears[i]} und ${sortedYears[i + 1]}`;
    }
  }
  return `Jahr ${year}`;
}

function pickRandomSong(pool: WorshipSong[], usedIds: string[]): WorshipSong | null {
  const used = new Set(usedIds);
  const available = pool.filter((s) => !used.has(s.id));
  const source = available.length > 0 ? available : pool;
  if (source.length === 0) return null;
  return source[Math.floor(Math.random() * source.length)];
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function DigitalGameView({ songs, settings, onOpenSettings }: DigitalGameViewProps) {
  const songById = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);

  // Lobby setup state (only used when game is null or phase === 'setup')
  const [setupNames, setSetupNames] = useState<{ name: string; color: string }[]>([
    { name: 'Team 1', color: PLAYER_COLORS[0] },
    { name: 'Team 2', color: PLAYER_COLORS[1] },
  ]);
  const [setupMode, setSetupMode] = useState<DigitalGameMode>('original');
  const [setupTarget, setSetupTarget] = useState<number>(10);
  const [setupLang, setSetupLang] = useState<'all' | SongLanguage>('all');
  const [setupDeck, setSetupDeck] = useState<'all' | 'starter'>('all');
  const [setupEra, setSetupEra] = useState<'all' | SongEra>('all');

  const [game, setGame] = useState<DigitalGameState | null>(() => loadDigitalGame());
  const [viewingPlayerId, setViewingPlayerId] = useState<string | null>(null);
  const [biddingPlayerId, setBiddingPlayerId] = useState<string | null>(null);
  const [externalMsg, setExternalMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState>({
    isPlaying: false,
    isLoading: false,
    currentTime: 0,
    duration: 30,
    error: null,
  });

  useEffect(() => {
    return previewPlayer.subscribe(setPreview);
  }, []);

  useEffect(() => {
    saveDigitalGame(game);
  }, [game]);

  const activePlayer = game ? game.players[game.activePlayerIndex] || game.players[0] : null;
  const currentSong = game?.currentSongId ? songById.get(game.currentSongId) || null : null;

  const getFilteredPool = (lang: 'all' | SongLanguage, deck: 'all' | 'starter', era: 'all' | SongEra) =>
    songs.filter((s) => {
      if (lang !== 'all' && s.language !== lang) return false;
      if (deck === 'starter' && !s.starterDeck) return false;
      if (era !== 'all' && s.era !== era) return false;
      return true;
    });

  const setupPool = useMemo(
    () => getFilteredPool(setupLang, setupDeck, setupEra),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [songs, setupLang, setupDeck, setupEra]
  );

  // Stop audio when leaving active song phases
  const stopAllAudio = () => {
    previewPlayer.stop();
    if (settings.spotifyClientId && isSpotifyConnected()) {
      void pauseSpotifyConnect(settings.spotifyClientId);
    }
    if (settings.appleDeveloperToken) {
      void pauseAppleMusicKit(settings.appleDeveloperToken);
    }
  };

  const playSongAudio = async (song: WorshipSong, revealed = false) => {
    setExternalMsg(null);
    if (settings.audioMode === 'spotify' && settings.spotifyClientId && isSpotifyConnected()) {
      previewPlayer.stop();
      const res = await playOnSpotifyConnect(settings.spotifyClientId, song);
      if (res.ok) {
        setExternalMsg('Spielt über Spotify Connect (voller Song).');
      } else {
        setExternalMsg(res.message || 'Spotify nicht verfügbar — spiele 30s-Vorschau.');
        await previewPlayer.playSong(song, revealed);
      }
      return;
    }
    if (settings.audioMode === 'apple' && settings.appleDeveloperToken.trim()) {
      previewPlayer.stop();
      const res = await playWithAppleMusicKit(settings.appleDeveloperToken, song);
      if (res.ok) {
        setExternalMsg('Spielt über Apple Music (voller Song).');
      } else {
        setExternalMsg(res.message || 'Apple MusicKit nicht verfügbar — spiele 30s-Vorschau.');
        await previewPlayer.playSong(song, revealed);
      }
      return;
    }
    await previewPlayer.playSong(song, revealed);
  };

  const startNewGame = () => {
    if (setupPool.length < setupNames.length + 2) return;
    const used: string[] = [];
    const players: DigitalPlayer[] =
      setupMode === 'coop'
        ? (() => {
            const starter = pickRandomSong(setupPool, used)!;
            used.push(starter.id);
            return [
              {
                id: 'coop-team',
                name: setupNames[0]?.name.trim() || 'Gemeinsames Team',
                color: '#f0b429',
                tokens: 3,
                timelineIds: [starter.id],
              },
            ];
          })()
        : setupNames.map((p, i) => {
            const starter = pickRandomSong(setupPool, used)!;
            used.push(starter.id);
            return {
              id: `dp-${i + 1}`,
              name: p.name.trim() || `Team ${i + 1}`,
              color: p.color,
              tokens: 2,
              timelineIds: [starter.id],
            };
          });

    setViewingPlayerId(null);
    setBiddingPlayerId(null);
    setExternalMsg(null);
    stopAllAudio();
    setGame({
      phase: 'ready',
      mode: setupMode,
      targetCards: setupTarget,
      langFilter: setupLang,
      deckFilter: setupDeck,
      eraFilter: setupEra,
      players,
      activePlayerIndex: 0,
      currentSongId: null,
      selectedSlotIndex: null,
      stealBids: [],
      usedSongIds: used,
      coopLives: 5,
      resolution: null,
      winnerPlayerId: null,
      turnCount: 1,
      lastEventMessage: null,
    });
  };

  const handleDrawCard = () => {
    if (!game || !activePlayer) return;
    const pool = getFilteredPool(game.langFilter, game.deckFilter, game.eraFilter);
    const next = pickRandomSong(pool, game.usedSongIds);
    if (!next) return;

    setViewingPlayerId(activePlayer.id);
    setBiddingPlayerId(null);
    setGame({
      ...game,
      phase: 'listening',
      currentSongId: next.id,
      selectedSlotIndex: null,
      stealBids: [],
      usedSongIds: [...game.usedSongIds, next.id],
      resolution: null,
      lastEventMessage: null,
    });
    void playSongAudio(next, false);
  };

  const handleSwapSong = () => {
    if (!game || !activePlayer || activePlayer.tokens < 1) return;
    const pool = getFilteredPool(game.langFilter, game.deckFilter, game.eraFilter);
    const next = pickRandomSong(pool, game.usedSongIds);
    if (!next) return;

    const updatedPlayers = game.players.map((p) =>
      p.id === activePlayer.id ? { ...p, tokens: p.tokens - 1 } : p
    );
    setGame({
      ...game,
      players: updatedPlayers,
      currentSongId: next.id,
      selectedSlotIndex: null,
      usedSongIds: [...game.usedSongIds, next.id],
      lastEventMessage: `${activePlayer.name} hat 1 Token zum Tauschen eingesetzt.`,
    });
    void playSongAudio(next, false);
  };

  const handleBuyFreeCard = () => {
    if (!game || !activePlayer || activePlayer.tokens < 3) return;
    const pool = getFilteredPool(game.langFilter, game.deckFilter, game.eraFilter);
    const gift = pickRandomSong(pool, game.usedSongIds);
    if (!gift) return;

    const updatedTimeline = insertSortedByYear(activePlayer.timelineIds, gift.id, songById);
    const updatedPlayers = game.players.map((p) =>
      p.id === activePlayer.id
        ? { ...p, tokens: p.tokens - 3, timelineIds: updatedTimeline }
        : p
    );
    const won = updatedTimeline.length >= game.targetCards;
    stopAllAudio();
    setGame({
      ...game,
      phase: won ? 'gameover' : 'ready',
      players: updatedPlayers,
      usedSongIds: [...game.usedSongIds, gift.id],
      winnerPlayerId: won ? activePlayer.id : null,
      lastEventMessage: `${activePlayer.name} hat 3 Tokens eingelöst und „${gift.title}“ (${gift.year}) direkt erhalten!`,
    });
  };

  const handleLockPosition = () => {
    if (!game || game.selectedSlotIndex === null) return;
    if (game.players.length <= 1 || game.mode === 'coop') {
      resolveTurn(game.selectedSlotIndex, []);
      return;
    }
    setBiddingPlayerId(null);
    setGame({ ...game, phase: 'bidding' });
  };

  const handlePlaceStealBid = (slotIndex: number) => {
    if (!game || !biddingPlayerId || !activePlayer) return;
    if (slotIndex === game.selectedSlotIndex) return;
    if (game.stealBids.some((b) => b.slotIndex === slotIndex)) return;

    const bidder = game.players.find((p) => p.id === biddingPlayerId);
    if (!bidder || bidder.tokens < 1) return;

    const nextBids = [...game.stealBids.filter((b) => b.playerId !== biddingPlayerId), { playerId: biddingPlayerId, slotIndex }];
    setBiddingPlayerId(null);
    setGame({
      ...game,
      stealBids: nextBids,
      lastEventMessage: `${bidder.name} ruft dazwischen (1 Token gesetzt)!`,
    });
  };

  const resolveTurn = (placedSlot: number, bids: DigitalGameState['stealBids']) => {
    if (!game || !activePlayer || !currentSong) return;

    const sortedYears = activePlayer.timelineIds.map((id) => songById.get(id)?.year ?? 0);
    const placedCorrectly = isSlotCorrect(currentSong.year, sortedYears, placedSlot);
    const hint = formatSlotHint(sortedYears, currentSong.year);

    // Deduct 1 token from every player who actually made a steal bid
    const bidPlayerIds = new Set(bids.map((b) => b.playerId));
    let stolenBy: string | null = null;
    if (!placedCorrectly && bids.length > 0) {
      const winnerBid = bids.find((b) => isSlotCorrect(currentSong.year, sortedYears, b.slotIndex));
      if (winnerBid) stolenBy = winnerBid.playerId;
    }

    const awardedTo = placedCorrectly ? activePlayer.id : stolenBy;
    let nextCoopLives = game.coopLives;

    const updatedPlayers = game.players.map((p) => {
      let tokens = p.tokens - (bidPlayerIds.has(p.id) ? 1 : 0);
      let timelineIds = p.timelineIds;
      if (p.id === awardedTo) {
        timelineIds = insertSortedByYear(p.timelineIds, currentSong.id, songById);
      }
      return { ...p, tokens: Math.max(0, tokens), timelineIds };
    });

    if (game.mode === 'coop' && !placedCorrectly) {
      nextCoopLives = Math.max(0, game.coopLives - 1);
    }

    previewPlayer.applySpoilerFreeMediaSession(currentSong);

    setGame({
      ...game,
      phase: 'resolved',
      players: updatedPlayers,
      coopLives: nextCoopLives,
      stealBids: bids,
      resolution: {
        songId: currentSong.id,
        placedCorrectly,
        stolenByPlayerId: stolenBy,
        awardedToPlayerId: awardedTo,
        correctSlotHint: hint,
        bonusClaimed: false,
      },
      lastEventMessage: null,
    });
  };

  const handleToggleBonus = () => {
    if (!game || !activePlayer || !game.resolution) return;
    const nextVal = !game.resolution.bonusClaimed;
    const delta = nextVal ? 1 : -1;

    const updatedPlayers = game.players.map((p) =>
      p.id === activePlayer.id
        ? { ...p, tokens: Math.max(0, Math.min(5, p.tokens + delta)) }
        : p
    );
    setGame({
      ...game,
      players: updatedPlayers,
      resolution: { ...game.resolution, bonusClaimed: nextVal },
    });
  };

  const handleToggleProDiscard = () => {
    if (!game || !activePlayer || !game.resolution || !currentSong) return;
    const nextFail = !game.resolution.proFailedRecall;
    const updatedPlayers = game.players.map((p) => {
      if (p.id !== activePlayer.id) return p;
      const without = p.timelineIds.filter((id) => id !== currentSong.id);
      return {
        ...p,
        timelineIds: nextFail ? without : insertSortedByYear(without, currentSong.id, songById),
      };
    });
    setGame({
      ...game,
      players: updatedPlayers,
      resolution: {
        ...game.resolution,
        proFailedRecall: nextFail,
        awardedToPlayerId: nextFail ? null : activePlayer.id,
      },
    });
  };

  const handleNextTurn = () => {
    if (!game) return;
    stopAllAudio();
    previewPlayer.applySpoilerFreeMediaSession(undefined);

    // Check win or coop loss
    const winner = game.players.find((p) => p.timelineIds.length >= game.targetCards);
    if (winner) {
      setGame({ ...game, phase: 'gameover', winnerPlayerId: winner.id });
      return;
    }
    if (game.mode === 'coop' && game.coopLives <= 0) {
      setGame({ ...game, phase: 'gameover', winnerPlayerId: null });
      return;
    }

    const nextIdx = (game.activePlayerIndex + 1) % game.players.length;
    setViewingPlayerId(null);
    setBiddingPlayerId(null);
    setExternalMsg(null);
    setGame({
      ...game,
      phase: 'ready',
      activePlayerIndex: nextIdx,
      currentSongId: null,
      selectedSlotIndex: null,
      stealBids: [],
      resolution: null,
      turnCount: game.turnCount + 1,
      lastEventMessage: null,
    });
  };

  const resetToSetup = () => {
    stopAllAudio();
    setGame(null);
    setViewingPlayerId(null);
    setBiddingPlayerId(null);
  };

  // =========================================================================
  // LOBBY / SETUP VIEW
  // =========================================================================
  if (!game || game.phase === 'setup') {
    return (
      <section className="glass-panel section-card digital-lobby">
        <div className="lobby-hero">
          <div className="empty-icon"><Sparkles size={28} /></div>
          <div>
            <h2>Komplett Digital spielen</h2>
            <p className="muted-sm">
              Kein Drucker nötig! Jedes Team hat seinen eigenen interaktiven Zeitstrahl inkl. aller
              Hitster-Regeln: Einordnen, Dazwischenrufen (Token-Steal), Song tauschen &amp; Karten kaufen.
            </p>
          </div>
        </div>

        <div className="setting-group">
          <label className="setting-label">Spielmodus</label>
          <div className="mode-grid">
            {([
              { id: 'original', title: 'Original', desc: 'Jahr richtig einordnen; Titel + Interpret = +1 Token.' },
              { id: 'pro', title: 'Profi', desc: 'Zusätzlich Titel & Interpret ansagen, um die Karte zu behalten.' },
              { id: 'coop', title: 'Kooperativ', desc: 'Ein gemeinsamer Zeitstrahl gegen den Stapel (5 Leben).' },
            ] as { id: DigitalGameMode; title: string; desc: string }[]).map((m) => (
              <button
                key={m.id}
                className={`radio-card ${setupMode === m.id ? 'active' : ''}`}
                onClick={() => setSetupMode(m.id)}
              >
                <strong>{m.title}</strong>
                <div className="muted-xs" style={{ marginTop: 3 }}>{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="setting-group">
          <label className="setting-label">Ziel-Kartenanzahl</label>
          <div className="filter-pills">
            {[7, 10, 12].map((n) => (
              <button
                key={n}
                className={`pill ${setupTarget === n ? 'active' : ''}`}
                onClick={() => setSetupTarget(n)}
              >
                {n} Karten {n === 7 ? '(Kurz)' : n === 10 ? '(Original)' : '(Lang)'}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-group">
          <label className="setting-label">
            Song-Auswahl ({setupPool.length} Lieder verfügbar)
          </label>
          <div className="filter-pills">
            <button className={`pill ${setupLang === 'all' ? 'active' : ''}`} onClick={() => setSetupLang('all')}>DE + EN</button>
            <button className={`pill ${setupLang === 'de' ? 'active' : ''}`} onClick={() => setSetupLang('de')}>Deutsch</button>
            <button className={`pill ${setupLang === 'en' ? 'active' : ''}`} onClick={() => setSetupLang('en')}>Englisch</button>
            <span className="pill-sep" />
            <button className={`pill ${setupDeck === 'all' ? 'active' : ''}`} onClick={() => setSetupDeck('all')}>Alle</button>
            <button className={`pill ${setupDeck === 'starter' ? 'active' : ''}`} onClick={() => setSetupDeck('starter')}>Starter (120)</button>
          </div>
          <div className="filter-pills" style={{ marginTop: 6 }}>
            <button className={`pill ${setupEra === 'all' ? 'active' : ''}`} onClick={() => setSetupEra('all')}>Alle Epochen</button>
            {ERA_LIST.map((era) => (
              <button
                key={era.id}
                className={`pill ${setupEra === era.id ? 'active' : ''}`}
                style={setupEra === era.id ? { background: era.color, borderColor: era.color, color: '#fff' } : undefined}
                onClick={() => setSetupEra(era.id)}
              >
                {era.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-group">
          <label className="setting-label">
            {setupMode === 'coop' ? 'Teamname' : `Spieler / Teams (${setupNames.length}/6)`}
          </label>
          <div className="setup-players">
            {(setupMode === 'coop' ? setupNames.slice(0, 1) : setupNames).map((p, i) => (
              <div key={i} className="setup-player-row">
                <span className="team-dot" style={{ background: p.color }} />
                <input
                  className="text-input"
                  value={p.name}
                  placeholder={`Team ${i + 1}`}
                  onChange={(e) => {
                    const next = [...setupNames];
                    next[i] = { ...next[i], name: e.target.value };
                    setSetupNames(next);
                  }}
                />
                {setupMode !== 'coop' && setupNames.length > 1 && (
                  <button
                    className="icon-btn danger"
                    onClick={() => setSetupNames(setupNames.filter((_, idx) => idx !== i))}
                    aria-label="Team entfernen"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {setupMode !== 'coop' && setupNames.length < 6 && (
            <button
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 8 }}
              onClick={() =>
                setSetupNames([
                  ...setupNames,
                  { name: `Team ${setupNames.length + 1}`, color: PLAYER_COLORS[setupNames.length % PLAYER_COLORS.length] },
                ])
              }
            >
              <Plus size={14} /> Weiteres Team
            </button>
          )}
        </div>

        <button
          className="btn btn-primary btn-lg"
          style={{ width: '100%', marginTop: 6 }}
          disabled={setupPool.length < setupNames.length + 2}
          onClick={startNewGame}
        >
          <Play size={18} />
          <span>Digitales Spiel starten</span>
        </button>
      </section>
    );
  }

  // =========================================================================
  // GAME OVER SCREEN
  // =========================================================================
  if (game.phase === 'gameover') {
    const winner = game.players.find((p) => p.id === game.winnerPlayerId) || null;
    const coopWon = game.mode === 'coop' && Boolean(winner);
    const ranked = [...game.players].sort((a, b) => b.timelineIds.length - a.timelineIds.length || b.tokens - a.tokens);

    return (
      <section className="glass-panel section-card gameover-card">
        <div className="empty-icon trophy-glow">
          <Trophy size={36} />
        </div>
        <h2>
          {game.mode === 'coop'
            ? coopWon
              ? 'Geschafft! Gemeinsam gewonnen!'
              : 'Knapp daneben — alle Leben aufgebraucht!'
            : `${winner?.name || 'Sieger'} hat gewonnen!`}
        </h2>
        <p className="muted-sm">
          Nach {game.turnCount} Runden · Ziel: {game.targetCards} Karten im Zeitstrahl
        </p>

        <div className="podium-list">
          {ranked.map((p, idx) => (
            <div key={p.id} className="podium-row" style={{ borderLeftColor: p.color }}>
              <span className="podium-rank">#{idx + 1}</span>
              <div className="flex-1">
                <strong>{p.name}</strong>
                <div className="muted-xs">
                  {p.timelineIds.length} Karten · {p.tokens} Tokens
                </div>
              </div>
              <div className="mini-years">
                {p.timelineIds.map((id) => songById.get(id)?.year).join(' · ')}
              </div>
            </div>
          ))}
        </div>

        <div className="btn-row" style={{ justifyContent: 'center', marginTop: 16 }}>
          <button className="btn btn-primary btn-lg" onClick={resetToSetup}>
            <RotateCcw size={17} />
            <span>Neue Runde</span>
          </button>
        </div>
      </section>
    );
  }

  // =========================================================================
  // ACTIVE GAMEPLAY
  // =========================================================================
  const displayedPlayer =
    (viewingPlayerId ? game.players.find((p) => p.id === viewingPlayerId) : activePlayer) ||
    activePlayer!;
  const isViewingActive = displayedPlayer.id === activePlayer!.id;
  const displayedTimeline = displayedPlayer.timelineIds
    .map((id) => songById.get(id))
    .filter((s): s is WorshipSong => Boolean(s));

  const eligibleBidders = game.players.filter(
    (p) =>
      p.id !== activePlayer!.id &&
      p.tokens >= 1 &&
      !game.stealBids.some((b) => b.playerId === p.id)
  );

  const progressPct = preview.duration > 0 ? Math.min(100, (preview.currentTime / preview.duration) * 100) : 0;
  const currentEra = currentSong ? ERA_BY_ID[currentSong.era] : null;
  const stolenByPlayer = game.resolution?.stolenByPlayerId
    ? game.players.find((p) => p.id === game.resolution!.stolenByPlayerId)
    : null;

  return (
    <div className="view-stack">
      {/* Scoreboard Strip */}
      <section className="glass-panel scoreboard-strip">
        <div className="strip-top">
          <div className="strip-meta">
            <span className="round-pill">Runde {game.turnCount}</span>
            <span className="muted-xs">
              Ziel: {game.targetCards} Karten · {game.mode === 'original' ? 'Original' : game.mode === 'pro' ? 'Profi' : 'Kooperativ'}
            </span>
            {game.mode === 'coop' && (
              <span className="lives-pill">
                <Heart size={12} fill="currentColor" /> {game.coopLives} Leben
              </span>
            )}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={resetToSetup}>
            <RotateCcw size={13} /> Beenden
          </button>
        </div>

        <div className="player-tabs">
          {game.players.map((p) => {
            const isActive = p.id === activePlayer!.id;
            const isViewed = p.id === displayedPlayer.id;
            return (
              <button
                key={p.id}
                className={`player-tab ${isActive ? 'is-turn' : ''} ${isViewed ? 'is-viewed' : ''}`}
                style={{ '--pcolor': p.color } as React.CSSProperties}
                onClick={() => setViewingPlayerId(p.id)}
              >
                <div className="pt-head">
                  <span className="team-dot" style={{ background: p.color }} />
                  <span className="pt-name">{p.name}</span>
                  {isActive && <span className="turn-tag">Dran</span>}
                </div>
                <div className="pt-stats">
                  <span><strong>{p.timelineIds.length}</strong>/{game.targetCards}</span>
                  <span className="pt-tokens"><Coins size={11} /> {p.tokens}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {game.lastEventMessage && (
        <div className="inline-alert info" style={{ marginTop: 0 }}>{game.lastEventMessage}</div>
      )}

      {/* Phase Card: Ready / Listening / Bidding / Resolved */}
      <section className="glass-panel section-card digital-stage">
        {game.phase === 'ready' && activePlayer && (
          <div className="ready-box">
            <div className="turn-banner" style={{ borderColor: activePlayer.color }}>
              <span className="team-dot" style={{ background: activePlayer.color }} />
              <strong>{activePlayer.name} ist am Zug!</strong>
            </div>
            <p className="muted-sm">
              Ziehe eine geheime Karte — die Musik startet sofort spoilerfrei.
            </p>
            <div className="btn-row" style={{ justifyContent: 'center', marginTop: 8 }}>
              <button className="btn btn-primary btn-lg" onClick={handleDrawCard}>
                <Music2 size={19} />
                <span>Karte ziehen &amp; abspielen</span>
              </button>
              {activePlayer.tokens >= 3 && (
                <button className="btn btn-gold-outline btn-lg" onClick={handleBuyFreeCard}>
                  <ShoppingBag size={18} />
                  <span>Karte kaufen (-3 Tokens)</span>
                </button>
              )}
            </div>
          </div>
        )}

        {(game.phase === 'listening' || game.phase === 'bidding') && currentSong && activePlayer && (
          <div className="mini-player-box">
            <div className="card-badge-row">
              <span className="card-num-badge">#{String(currentSong.cardNumber).padStart(3, '0')}</span>
              <span className="spoiler-badge"><EyeOff size={13} /> Spoilerfrei</span>
            </div>

            <div className="compact-player-row">
              <button
                className="play-main-btn compact-play"
                onClick={() => previewPlayer.toggle(currentSong, false)}
                aria-label={preview.isPlaying ? 'Pause' : 'Abspielen'}
              >
                {preview.isPlaying ? <Pause size={24} /> : <Play size={24} className="play-nudge" />}
              </button>

              <div className="compact-player-meta">
                <div className="eq-heading">
                  {preview.isPlaying && (
                    <span className="eq-bars" aria-hidden="true">
                      <i /><i /><i /><i />
                    </span>
                  )}
                  <strong>{game.phase === 'listening' ? 'Hörprobe läuft — ordne die Karte ein!' : 'Position festgelegt! Dazwischenrufen?'}</strong>
                </div>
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
                />
                <div className="time-row">
                  <span>{formatTime(preview.currentTime)}</span>
                  <span>{preview.isLoading ? 'Lädt …' : formatTime(preview.duration || 30)}</span>
                </div>
              </div>

              <button
                className="icon-circle"
                onClick={() => previewPlayer.restart(currentSong, false)}
                title="Neu starten"
                aria-label="Neu starten"
              >
                <Repeat size={17} />
              </button>
            </div>

            {preview.error && <div className="inline-alert error">{preview.error}</div>}
            {externalMsg && <div className="inline-alert info">{externalMsg}</div>}

            {game.phase === 'listening' && (
              <div className="listen-actions">
                {activePlayer.tokens >= 1 && (
                  <button className="btn btn-ghost btn-sm" onClick={handleSwapSong}>
                    <RefreshCw size={14} /> Song tauschen (-1 Token)
                  </button>
                )}
                <button
                  className="btn btn-primary"
                  disabled={game.selectedSlotIndex === null}
                  onClick={handleLockPosition}
                >
                  <Check size={17} />
                  <span>
                    {game.selectedSlotIndex === null
                      ? 'Erst Lücke im Zeitstrahl wählen'
                      : 'Position festlegen'}
                  </span>
                </button>
              </div>
            )}

            {game.phase === 'bidding' && (
              <div className="bidding-panel">
                <div className="bidding-header">
                  <strong><Flag size={15} /> Dazwischenrufen (optional, -1 Token)</strong>
                  <span className="muted-xs">
                    Glaubt ein anderes Team, die Karte liegt falsch?
                  </span>
                </div>

                {eligibleBidders.length > 0 ? (
                  <div className="bidder-chips">
                    {eligibleBidders.map((b) => (
                      <button
                        key={b.id}
                        className={`bidder-chip ${biddingPlayerId === b.id ? 'active' : ''}`}
                        style={{ '--pcolor': b.color } as React.CSSProperties}
                        onClick={() => {
                          setViewingPlayerId(activePlayer.id);
                          setBiddingPlayerId(biddingPlayerId === b.id ? null : b.id);
                        }}
                      >
                        <span className="team-dot" style={{ background: b.color }} />
                        <span>{b.name} ruft dazwischen ({b.tokens} Tokens)</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="muted-xs">Keine weiteren Teams können aktuell dazwischenrufen.</p>
                )}

                {biddingPlayerId && (
                  <div className="inline-alert info">
                    Tippe jetzt unten auf eine <strong>freie Lücke</strong> im Zeitstrahl von {activePlayer.name}, um den Tipp abzugeben!
                  </div>
                )}

                <div className="btn-row" style={{ justifyContent: 'center', marginTop: 10 }}>
                  <button
                    className="btn btn-primary btn-lg"
                    onClick={() => resolveTurn(game.selectedSlotIndex ?? 0, game.stealBids)}
                  >
                    <Eye size={18} />
                    <span>Jetzt auflösen!</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {game.phase === 'resolved' && currentSong && game.resolution && currentEra && activePlayer && (
          <div className="resolved-card">
            {currentSong.artworkUrl && (
              <div
                className="resolved-backdrop"
                style={{ backgroundImage: `url(${currentSong.artworkUrl})` }}
                aria-hidden="true"
              />
            )}
            <div className="resolved-content">
              <div className={`result-banner ${game.resolution.placedCorrectly ? 'correct' : stolenByPlayer ? 'stolen' : 'wrong'}`}>
                {game.resolution.placedCorrectly ? (
                  <><CheckCircle2 size={20} /> Richtig eingeordnet! Karte bleibt bei {activePlayer.name}.</>
                ) : stolenByPlayer ? (
                  <><Award size={20} /> {stolenByPlayer.name} hat dazwischengerufen und die Karte gestohlen!</>
                ) : (
                  <><XCircle size={20} /> Leider falsch — richtig wäre: <strong>{game.resolution.correctSlotHint}</strong>.</>
                )}
              </div>

              <div className="resolved-main">
                <span className="era-badge" style={{ background: currentEra.color }}>
                  {currentEra.label} · {currentSong.language.toUpperCase()}
                </span>
                <div className="answer-year">{currentSong.year}</div>
                <h3 className="answer-title">{currentSong.title}</h3>
                <p className="answer-artist">{currentSong.artist}</p>
              </div>

              <div className="external-links">
                <button className="btn btn-secondary btn-sm" onClick={() => previewPlayer.toggle(currentSong, true)}>
                  {preview.isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  <span>{preview.isPlaying ? 'Pause' : 'Weiterhören'}</span>
                </button>
                <a href={currentSong.spotifySearchUrl} target="_blank" rel="noreferrer" className="btn btn-spotify btn-sm">
                  <ExternalLink size={13} /> Spotify
                </a>
                {currentSong.appleMusicUrl && (
                  <a href={currentSong.appleMusicUrl} target="_blank" rel="noreferrer" className="btn btn-apple btn-sm">
                    <ExternalLink size={13} /> Apple Music
                  </a>
                )}
              </div>

              {/* Bonus Token & Pro Mode Toggle */}
              <div className="bonus-toggles">
                {game.resolution.placedCorrectly && game.mode !== 'pro' && (
                  <button
                    className={`bonus-btn ${game.resolution.bonusClaimed ? 'active' : ''}`}
                    onClick={handleToggleBonus}
                  >
                    <Coins size={15} />
                    <span>
                      {game.resolution.bonusClaimed
                        ? 'Bonus vergeben (+1 Token für Titel & Interpret)'
                        : 'Titel & Interpret richtig? → +1 Bonus-Token'}
                    </span>
                  </button>
                )}

                {game.resolution.placedCorrectly && game.mode === 'pro' && (
                  <button
                    className={`bonus-btn ${game.resolution.proFailedRecall ? 'danger' : 'active'}`}
                    onClick={handleToggleProDiscard}
                  >
                    <span>
                      {game.resolution.proFailedRecall
                        ? 'Profi-Modus: Titel/Interpret falsch → Karte verworfen'
                        : 'Profi-Modus: Titel & Interpret richtig? (Tippen falls falsch)'}
                    </span>
                  </button>
                )}
              </div>

              <button className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: 12 }} onClick={handleNextTurn}>
                <span>
                  {game.players.some((p) => p.timelineIds.length >= game.targetCards) ||
                  (game.mode === 'coop' && game.coopLives <= 0)
                    ? 'Endergebnis anzeigen'
                    : 'Nächster Zug'}
                </span>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Interactive Timeline */}
      <section className="glass-panel section-card timeline-section">
        <div className="section-header-row" style={{ marginBottom: 8 }}>
          <div>
            <h3>
              <Users size={17} /> Zeitstrahl von{' '}
              <span style={{ color: displayedPlayer.color }}>{displayedPlayer.name}</span>
            </h3>
            <p className="muted-xs">
              {game.phase === 'listening' && isViewingActive
                ? 'Tippe auf eine Lücke (+), um die aktuelle Karte einzuordnen!'
                : game.phase === 'bidding' && biddingPlayerId && isViewingActive
                ? 'Tippe auf eine freie Lücke für den Dazwischenruf!'
                : `${displayedTimeline.length} Karten · chronologisch sortiert (links = älter, rechts = neuer)`}
            </p>
          </div>
          {!isViewingActive && (
            <button
              className="btn btn-gold-outline btn-sm"
              onClick={() => setViewingPlayerId(activePlayer!.id)}
            >
              Zurück zu {activePlayer!.name}
            </button>
          )}
        </div>

        <div className="timeline-scroll">
          <div className="timeline-track">
            <div className="timeline-axis" aria-hidden="true" />
            {Array.from({ length: displayedTimeline.length + 1 }).map((_, slotIdx) => {
              const cardAfter = displayedTimeline[slotIdx];
              const isSelectedByActive =
                isViewingActive &&
                (game.phase === 'listening' || game.phase === 'bidding' || game.phase === 'resolved') &&
                game.selectedSlotIndex === slotIdx;
              const bidHere = isViewingActive ? game.stealBids.find((b) => b.slotIndex === slotIdx) : undefined;
              const bidderMeta = bidHere ? game.players.find((p) => p.id === bidHere.playerId) : null;

              const canSelectActive = game.phase === 'listening' && isViewingActive;
              const canSelectBid =
                game.phase === 'bidding' &&
                Boolean(biddingPlayerId) &&
                isViewingActive &&
                slotIdx !== game.selectedSlotIndex &&
                !bidHere;

              const slotLabel =
                displayedTimeline.length === 0
                  ? 'Start'
                  : slotIdx === 0
                  ? `< ${displayedTimeline[0].year}`
                  : slotIdx === displayedTimeline.length
                  ? `> ${displayedTimeline[displayedTimeline.length - 1].year}`
                  : '+';

              return (
                <div key={slotIdx} className="timeline-segment">
                  {/* Placement Slot */}
                  <button
                    className={`tl-slot ${isSelectedByActive ? 'selected' : ''} ${bidHere ? 'has-bid' : ''} ${
                      canSelectActive || canSelectBid ? 'interactive' : ''
                    }`}
                    disabled={!canSelectActive && !canSelectBid}
                    style={bidderMeta ? ({ '--pcolor': bidderMeta.color } as React.CSSProperties) : undefined}
                    onClick={() => {
                      if (canSelectActive) {
                        setGame({ ...game, selectedSlotIndex: slotIdx });
                      } else if (canSelectBid) {
                        handlePlaceStealBid(slotIdx);
                      }
                    }}
                    title={canSelectActive ? 'Karte hier einordnen' : canSelectBid ? 'Hier dazwischenrufen' : undefined}
                  >
                    {isSelectedByActive ? (
                      <div className="tl-mystery-card">
                        <HelpCircle size={20} />
                        <span>?</span>
                      </div>
                    ) : bidderMeta ? (
                      <div className="tl-bid-badge" style={{ background: bidderMeta.color }}>
                        <Flag size={11} />
                        <span>{bidderMeta.name}</span>
                      </div>
                    ) : (
                      <span className="tl-slot-pill">{slotLabel}</span>
                    )}
                  </button>

                  {/* Timeline Card */}
                  {cardAfter && (() => {
                    const em = ERA_BY_ID[cardAfter.era];
                    const isJustAdded = game.phase === 'resolved' && cardAfter.id === game.currentSongId;
                    return (
                      <div
                        className={`tl-card ${isJustAdded ? 'just-added' : ''}`}
                        style={{ borderColor: em.color }}
                      >
                        <div className="tl-card-top" style={{ background: em.color }}>
                          {em.label} · {cardAfter.language.toUpperCase()}
                        </div>
                        <div className="tl-card-year">{cardAfter.year}</div>
                        <div className="tl-card-title">{cardAfter.title}</div>
                        <div className="tl-card-artist">{cardAfter.artist}</div>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Hint to connect Spotify / Apple Music if user wants full songs */}
      {settings.audioMode === 'preview' && !isSpotifyConnected() && (
        <div className="subtle-tip">
          <Volume2 size={14} />
          <span>Spielt gerade die spoilerfreie 30s-Vorschau.</span>
          <button className="text-link-btn" onClick={onOpenSettings}>
            Spotify Connect einrichten
          </button>
        </div>
      )}
    </div>
  );
}
