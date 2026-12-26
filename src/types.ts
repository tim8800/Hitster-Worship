export type SongLanguage = 'de' | 'en';

export type SongEra = 'klassiker' | '70er-80er' | '90er-2000er' | '2010er' | '2020er';

export interface WorshipSong {
  id: string;
  cardNumber: number;
  title: string;
  artist: string;
  year: number;
  language: SongLanguage;
  era: SongEra;
  starterDeck: boolean;
  appleMusicId?: number;
  appleMusicUrl?: string;
  previewUrl?: string;
  artworkUrl?: string;
  recordingArtist?: string;
  spotifyQuery: string;
  spotifySearchUrl: string;
  spotifyUri?: string;
  isCustom?: boolean;
}

export type AudioProviderMode = 'preview' | 'spotify' | 'apple';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppSettings {
  audioMode: AudioProviderMode;
  loopPreview: boolean;
  autoplayOnScan: boolean;
  spotifyClientId: string;
  appleDeveloperToken: string;
  spoilerFreeMode: boolean;
  theme: ThemeMode;
}

export interface PlayerTeam {
  id: string;
  name: string;
  cards: number;
  tokens: number;
  color: string;
}

export interface EraMeta {
  id: SongEra;
  label: string;
  range: string;
  color: string;
  bgSoft: string;
}

export const ERA_LIST: EraMeta[] = [
  { id: 'klassiker', label: 'Klassiker', range: 'bis 1969', color: '#c0393b', bgSoft: 'rgba(192, 57, 59, 0.16)' },
  { id: '70er-80er', label: '70er–80er', range: '1970–1989', color: '#dd6b20', bgSoft: 'rgba(221, 107, 32, 0.16)' },
  { id: '90er-2000er', label: '90er–2000er', range: '1990–2009', color: '#0d9488', bgSoft: 'rgba(13, 148, 136, 0.16)' },
  { id: '2010er', label: '2010er', range: '2010–2019', color: '#3b82f6', bgSoft: 'rgba(59, 130, 246, 0.16)' },
  { id: '2020er', label: '2020er', range: 'ab 2020', color: '#8b5cf6', bgSoft: 'rgba(139, 92, 246, 0.16)' },
];

export const ERA_BY_ID: Record<SongEra, EraMeta> = Object.fromEntries(
  ERA_LIST.map((e) => [e.id, e])
) as Record<SongEra, EraMeta>;

export function getEraForYear(year: number): SongEra {
  if (year <= 1969) return 'klassiker';
  if (year <= 1989) return '70er-80er';
  if (year <= 2009) return '90er-2000er';
  if (year <= 2019) return '2010er';
  return '2020er';
}

export type AppTab = 'play' | 'score' | 'catalog' | 'print' | 'settings';

export type DigitalGameMode = 'original' | 'pro' | 'coop';

export interface DigitalPlayer {
  id: string;
  name: string;
  color: string;
  tokens: number;
  timelineIds: string[]; // song IDs sorted chronologically
}

export interface DigitalStealBid {
  playerId: string;
  slotIndex: number;
}

export interface DigitalResolution {
  songId: string;
  placedCorrectly: boolean;
  stolenByPlayerId: string | null;
  awardedToPlayerId: string | null;
  correctSlotHint: string;
  bonusClaimed: boolean;
  proFailedRecall?: boolean;
}

export interface DigitalGameState {
  phase: 'setup' | 'ready' | 'listening' | 'bidding' | 'resolved' | 'gameover';
  mode: DigitalGameMode;
  targetCards: number;
  langFilter: 'all' | SongLanguage;
  deckFilter: 'all' | 'starter';
  eraFilter: 'all' | SongEra;
  players: DigitalPlayer[];
  activePlayerIndex: number;
  currentSongId: string | null;
  selectedSlotIndex: number | null;
  stealBids: DigitalStealBid[];
  usedSongIds: string[];
  coopLives: number;
  resolution: DigitalResolution | null;
  winnerPlayerId: string | null;
  turnCount: number;
  lastEventMessage: string | null;
}

export type ReportReason =
  | 'wrong_recording'
  | 'wrong_year'
  | 'audio_broken'
  | 'wrong_language'
  | 'typo_other';

export const REPORT_REASONS: { id: ReportReason; label: string }[] = [
  { id: 'wrong_recording', label: 'Falsche Aufnahme / Cover' },
  { id: 'wrong_year', label: 'Falsches Erscheinungsjahr' },
  { id: 'audio_broken', label: 'Audio spielt nicht / kaputt' },
  { id: 'wrong_language', label: 'Falsche Sprache' },
  { id: 'typo_other', label: 'Tippfehler / Sonstiges' },
];

export interface SongReportFeedback {
  id: string;
  kind: 'report';
  createdAt: string;
  songId: string;
  cardNumber: number;
  songTitle: string;
  songArtist: string;
  songYear: number;
  recordingArtist?: string;
  reason: ReportReason;
  note: string;
}

export interface SongSuggestionFeedback {
  id: string;
  kind: 'suggestion';
  createdAt: string;
  title: string;
  artist: string;
  year?: number;
  language: SongLanguage;
  appleMusicId?: number;
  appleMusicUrl?: string;
  note: string;
}

export type FeedbackItem = SongReportFeedback | SongSuggestionFeedback;

export type FeedbackModalState =
  | { mode: 'report'; song: WorshipSong }
  | { mode: 'suggest' }
  | { mode: 'queue' }
  | null;
