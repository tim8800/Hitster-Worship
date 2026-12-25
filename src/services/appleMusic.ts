import type { WorshipSong } from '../types';

declare global {
  interface Window {
    MusicKit?: {
      configure: (config: { developerToken: string; app: { name: string; build: string } }) => Promise<MusicKitInstance>;
      getInstance: () => MusicKitInstance;
    };
  }
}

interface MusicKitInstance {
  isAuthorized: boolean;
  authorize: () => Promise<string>;
  unauthorize: () => Promise<void>;
  setQueue: (options: { song: string; startPlaying?: boolean }) => Promise<void>;
  play: () => Promise<void>;
  pause: () => Promise<void>;
}

let scriptPromise: Promise<void> | null = null;
let configuredToken: string | null = null;

function loadMusicKitScript(): Promise<void> {
  if (window.MusicKit) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Apple MusicKit JS konnte nicht geladen werden.'));
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export async function ensureMusicKit(developerToken: string): Promise<MusicKitInstance> {
  const token = developerToken.trim();
  if (!token) {
    throw new Error('Kein Apple MusicKit Developer-Token eingetragen.');
  }
  await loadMusicKitScript();
  if (!window.MusicKit) {
    throw new Error('MusicKit ist im Browser nicht verfügbar.');
  }
  if (configuredToken !== token) {
    const instance = await window.MusicKit.configure({
      developerToken: token,
      app: { name: 'Worship Hitster', build: '1.0.0' },
    });
    configuredToken = token;
    return instance;
  }
  return window.MusicKit.getInstance();
}

export async function authorizeAppleMusic(developerToken: string): Promise<boolean> {
  const mk = await ensureMusicKit(developerToken);
  if (mk.isAuthorized) return true;
  await mk.authorize();
  return mk.isAuthorized;
}

export async function playWithAppleMusicKit(
  developerToken: string,
  song: WorshipSong
): Promise<{ ok: boolean; message?: string }> {
  if (!song.appleMusicId) {
    return { ok: false, message: 'Keine Apple-Music-ID für dieses Lied hinterlegt.' };
  }
  try {
    const mk = await ensureMusicKit(developerToken);
    if (!mk.isAuthorized) {
      await mk.authorize();
    }
    await mk.setQueue({ song: String(song.appleMusicId), startPlaying: true });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Apple MusicKit Wiedergabe fehlgeschlagen.',
    };
  }
}

export async function pauseAppleMusicKit(developerToken: string): Promise<void> {
  if (!window.MusicKit || !configuredToken || configuredToken !== developerToken.trim()) return;
  try {
    await window.MusicKit.getInstance().pause();
  } catch {
    // ignore
  }
}
