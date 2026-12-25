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

export interface AppSettings {
  audioMode: AudioProviderMode;
  loopPreview: boolean;
  autoplayOnScan: boolean;
  spotifyClientId: string;
  appleDeveloperToken: string;
  spoilerFreeMode: boolean;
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
