import type { WorshipSong } from '../types';

export interface PreviewState {
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  error: string | null;
}

class AudioPreviewPlayer {
  private audio: HTMLAudioElement;
  private listeners = new Set<(state: PreviewState) => void>();
  private currentSong: WorshipSong | null = null;
  private retriedFreshUrl = false;
  private state: PreviewState = {
    isPlaying: false,
    isLoading: false,
    currentTime: 0,
    duration: 30,
    error: null,
  };

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';

    this.audio.addEventListener('play', () => {
      this.patch({ isPlaying: true, isLoading: false, error: null });
      this.applySpoilerFreeMediaSession();
    });

    this.audio.addEventListener('pause', () => {
      this.patch({ isPlaying: false });
    });

    this.audio.addEventListener('ended', () => {
      this.patch({ isPlaying: false, currentTime: 0 });
    });

    this.audio.addEventListener('timeupdate', () => {
      this.patch({
        currentTime: this.audio.currentTime || 0,
        duration: Number.isFinite(this.audio.duration) && this.audio.duration > 0 ? this.audio.duration : 30,
      });
    });

    this.audio.addEventListener('loadedmetadata', () => {
      this.patch({
        duration: Number.isFinite(this.audio.duration) && this.audio.duration > 0 ? this.audio.duration : 30,
        isLoading: false,
      });
    });

    this.audio.addEventListener('error', () => {
      void this.handlePlaybackError();
    });
  }

  private patch(partial: Partial<PreviewState>) {
    this.state = { ...this.state, ...partial };
    for (const cb of this.listeners) cb(this.state);
  }

  subscribe(cb: (state: PreviewState) => void): () => void {
    this.listeners.add(cb);
    cb(this.state);
    return () => this.listeners.delete(cb);
  }

  setLoop(loop: boolean) {
    this.audio.loop = loop;
  }

  /**
   * Ensures iOS / Android lock screen never leaks song title or artist before reveal!
   */
  applySpoilerFreeMediaSession(revealedSong?: WorshipSong) {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    try {
      if (revealedSong) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: revealedSong.title,
          artist: `${revealedSong.artist} (${revealedSong.year})`,
          album: 'Worship Hitster',
          artwork: revealedSong.artworkUrl
            ? [{ src: revealedSong.artworkUrl, sizes: '300x300', type: 'image/jpeg' }]
            : [],
        });
      } else {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'Worship Hitster',
          artist: 'Rate das Jahr! (Spoilerfrei)',
          album: 'Unbekannte Karte',
        });
      }
    } catch {
      // ignore unsupported environments
    }
  }

  private async fetchFreshPreviewUrl(song: WorshipSong): Promise<string | null> {
    if (!song.appleMusicId) return null;
    try {
      const res = await fetch(`https://itunes.apple.com/lookup?id=${song.appleMusicId}&country=DE`);
      if (!res.ok) return null;
      const data = await res.json();
      const freshUrl = data?.results?.[0]?.previewUrl as string | undefined;
      return freshUrl || null;
    } catch {
      return null;
    }
  }

  private async handlePlaybackError() {
    if (this.currentSong && !this.retriedFreshUrl && this.currentSong.appleMusicId) {
      this.retriedFreshUrl = true;
      this.patch({ isLoading: true, error: null });
      const fresh = await this.fetchFreshPreviewUrl(this.currentSong);
      if (fresh) {
        this.audio.src = fresh;
        try {
          await this.audio.play();
          return;
        } catch {
          // fall through to error state
        }
      }
    }
    this.patch({
      isPlaying: false,
      isLoading: false,
      error: 'Vorschau konnte nicht geladen werden. Tippe erneut auf Play oder nutze Spotify/Apple Music.',
    });
  }

  async playSong(song: WorshipSong, revealed = false): Promise<void> {
    const isSame = this.currentSong?.id === song.id;
    if (!isSame) {
      this.currentSong = song;
      this.retriedFreshUrl = false;
      this.patch({ isLoading: true, error: null, currentTime: 0, duration: 30 });
      let url = song.previewUrl;
      if (!url && song.appleMusicId) {
        url = (await this.fetchFreshPreviewUrl(song)) || undefined;
      }
      if (!url) {
        this.patch({ isLoading: false, isPlaying: false, error: 'Keine 30s-Vorschau verfügbar.' });
        return;
      }
      this.audio.src = url;
    }

    this.applySpoilerFreeMediaSession(revealed ? song : undefined);
    try {
      await this.audio.play();
    } catch {
      this.patch({
        isPlaying: false,
        isLoading: false,
        error: 'Bitte tippe auf Play, um die Wiedergabe zu starten (iOS-Autoplay-Schutz).',
      });
    }
  }

  toggle(song: WorshipSong, revealed = false): void {
    if (this.currentSong?.id === song.id && !this.audio.paused) {
      this.audio.pause();
    } else {
      void this.playSong(song, revealed);
    }
  }

  restart(song: WorshipSong, revealed = false): void {
    if (this.currentSong?.id === song.id) {
      this.audio.currentTime = 0;
    }
    void this.playSong(song, revealed);
  }

  seek(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    this.audio.currentTime = Math.max(0, Math.min(seconds, this.audio.duration || 30));
  }

  stop(): void {
    this.audio.pause();
    this.audio.currentTime = 0;
    this.patch({ isPlaying: false, isLoading: false, currentTime: 0, error: null });
  }
}

export const previewPlayer = new AudioPreviewPlayer();
