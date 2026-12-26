import type { AppSettings, DigitalGameState, FeedbackItem, PlayerTeam, WorshipSong } from '../types';

const KEYS = {
  settings: 'wh_settings_v1',
  customSongs: 'wh_custom_songs_v1',
  playedIds: 'wh_played_ids_v1',
  teams: 'wh_teams_v1',
  digitalGame: 'wh_digital_game_v1',
  feedbackQueue: 'wh_feedback_queue_v1',
  spotifyTokens: 'wh_spotify_tokens_v1',
  spotifyUriCache: 'wh_spotify_uri_cache_v1',
  spotifyPkceVerifier: 'wh_spotify_pkce_verifier_v1',
  activeSpotifyDevice: 'wh_spotify_device_id_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  audioMode: 'preview',
  loopPreview: false,
  autoplayOnScan: true,
  spotifyClientId: '',
  appleDeveloperToken: '',
  spoilerFreeMode: true,
  theme: 'system',
};

export const DEFAULT_TEAMS: PlayerTeam[] = [
  { id: 'team-1', name: 'Team 1', cards: 1, tokens: 2, color: '#f0b429' },
  { id: 'team-2', name: 'Team 2', cards: 1, tokens: 2, color: '#3b82f6' },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export const loadSettings = (): AppSettings => ({
  ...DEFAULT_SETTINGS,
  ...safeRead<Partial<AppSettings>>(KEYS.settings, {}),
});

export const saveSettings = (settings: AppSettings): void => safeWrite(KEYS.settings, settings);

export const loadCustomSongs = (): WorshipSong[] => safeRead<WorshipSong[]>(KEYS.customSongs, []);
export const saveCustomSongs = (songs: WorshipSong[]): void => safeWrite(KEYS.customSongs, songs);

export const loadPlayedIds = (): string[] => safeRead<string[]>(KEYS.playedIds, []);
export const savePlayedIds = (ids: string[]): void => safeWrite(KEYS.playedIds, ids);

export const loadTeams = (): PlayerTeam[] => safeRead<PlayerTeam[]>(KEYS.teams, DEFAULT_TEAMS);
export const saveTeams = (teams: PlayerTeam[]): void => safeWrite(KEYS.teams, teams);

export const loadDigitalGame = (): DigitalGameState | null =>
  safeRead<DigitalGameState | null>(KEYS.digitalGame, null);
export const saveDigitalGame = (state: DigitalGameState | null): void => {
  if (!state) localStorage.removeItem(KEYS.digitalGame);
  else safeWrite(KEYS.digitalGame, state);
};

export const loadFeedbackQueue = (): FeedbackItem[] =>
  safeRead<FeedbackItem[]>(KEYS.feedbackQueue, []);
export const saveFeedbackQueue = (items: FeedbackItem[]): void =>
  safeWrite(KEYS.feedbackQueue, items.slice(0, 50));

export interface SpotifyTokenData {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

export const loadSpotifyTokens = (): SpotifyTokenData | null =>
  safeRead<SpotifyTokenData | null>(KEYS.spotifyTokens, null);

export const saveSpotifyTokens = (data: SpotifyTokenData | null): void => {
  if (!data) {
    localStorage.removeItem(KEYS.spotifyTokens);
  } else {
    safeWrite(KEYS.spotifyTokens, data);
  }
};

export const loadSpotifyUriCache = (): Record<string, string> =>
  safeRead<Record<string, string>>(KEYS.spotifyUriCache, {});

export const saveSpotifyUriCache = (cache: Record<string, string>): void =>
  safeWrite(KEYS.spotifyUriCache, cache);

export const getPkceVerifier = (): string | null => localStorage.getItem(KEYS.spotifyPkceVerifier);
export const setPkceVerifier = (val: string | null): void => {
  if (!val) localStorage.removeItem(KEYS.spotifyPkceVerifier);
  else localStorage.setItem(KEYS.spotifyPkceVerifier, val);
};

export const loadActiveSpotifyDevice = (): string =>
  localStorage.getItem(KEYS.activeSpotifyDevice) || '';
export const saveActiveSpotifyDevice = (id: string): void =>
  localStorage.setItem(KEYS.activeSpotifyDevice, id);
