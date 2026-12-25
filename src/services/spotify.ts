import type { WorshipSong } from '../types';
import {
  getPkceVerifier,
  loadActiveSpotifyDevice,
  loadSpotifyTokens,
  loadSpotifyUriCache,
  saveActiveSpotifyDevice,
  saveSpotifyTokens,
  saveSpotifyUriCache,
  setPkceVerifier,
} from './storage';

const AUTH_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const API_BASE = 'https://api.spotify.com/v1';

const SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
].join(' ');

export interface SpotifyDevice {
  id: string;
  name: string;
  type: string;
  is_active: boolean;
}

export function getSpotifyRedirectUri(): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  return url.toString();
}

function generateRandomString(length = 64): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => chars[b % chars.length]).join('');
}

async function sha256(plain: string): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  return crypto.subtle.digest('SHA-256', encoder.encode(plain));
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function startSpotifyLogin(clientId: string): Promise<void> {
  const trimmed = clientId.trim();
  if (!trimmed) throw new Error('Bitte zuerst deine Spotify Client-ID eintragen.');

  const verifier = generateRandomString(64);
  const challenge = base64UrlEncode(await sha256(verifier));
  setPkceVerifier(verifier);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: trimmed,
    scope: SCOPES,
    redirect_uri: getSpotifyRedirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
  });

  window.location.href = `${AUTH_URL}?${params.toString()}`;
}

export async function handleSpotifyCallback(clientId: string): Promise<boolean> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');

  if (error) {
    url.searchParams.delete('error');
    window.history.replaceState({}, document.title, url.toString());
    return false;
  }
  if (!code) return false;

  const verifier = getPkceVerifier();
  if (!verifier || !clientId.trim()) {
    return false;
  }

  try {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: getSpotifyRedirectUri(),
      client_id: clientId.trim(),
      code_verifier: verifier,
    });

    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    if (!res.ok) return false;
    const data = await res.json();
    saveSpotifyTokens({
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + (data.expires_in - 60) * 1000,
    });
    setPkceVerifier(null);

    url.searchParams.delete('code');
    url.searchParams.delete('state');
    window.history.replaceState({}, document.title, url.toString());
    return true;
  } catch {
    return false;
  }
}

export function isSpotifyConnected(): boolean {
  const tokens = loadSpotifyTokens();
  return Boolean(tokens && (tokens.accessToken && (tokens.expiresAt > Date.now() || tokens.refreshToken)));
}

export function disconnectSpotify(): void {
  saveSpotifyTokens(null);
  setPkceVerifier(null);
}

async function getValidAccessToken(clientId: string): Promise<string | null> {
  const tokens = loadSpotifyTokens();
  if (!tokens) return null;

  if (tokens.expiresAt > Date.now() && tokens.accessToken) {
    return tokens.accessToken;
  }

  if (!tokens.refreshToken || !clientId.trim()) return null;

  try {
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken,
      client_id: clientId.trim(),
    });
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) {
      saveSpotifyTokens(null);
      return null;
    }
    const data = await res.json();
    const updated = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || tokens.refreshToken,
      expiresAt: Date.now() + (data.expires_in - 60) * 1000,
    };
    saveSpotifyTokens(updated);
    return updated.accessToken;
  } catch {
    return null;
  }
}

export async function fetchSpotifyDevices(clientId: string): Promise<SpotifyDevice[]> {
  const token = await getValidAccessToken(clientId);
  if (!token) return [];
  const res = await fetch(`${API_BASE}/me/player/devices`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data.devices) ? data.devices : [];
}

export async function resolveSpotifyTrackUri(
  clientId: string,
  song: WorshipSong
): Promise<string | null> {
  if (song.spotifyUri) return song.spotifyUri;
  const cache = loadSpotifyUriCache();
  if (cache[song.id]) return cache[song.id];

  const token = await getValidAccessToken(clientId);
  if (!token) return null;

  const q = song.spotifyQuery || `${song.title} ${song.artist}`;
  const res = await fetch(
    `${API_BASE}/search?q=${encodeURIComponent(q)}&type=track&limit=5&market=DE`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return null;
  const data = await res.json();
  const uri = data?.tracks?.items?.[0]?.uri as string | undefined;
  if (uri) {
    cache[song.id] = uri;
    saveSpotifyUriCache(cache);
    return uri;
  }
  return null;
}

export async function playOnSpotifyConnect(
  clientId: string,
  song: WorshipSong,
  preferredDeviceId?: string
): Promise<{ ok: boolean; message?: string }> {
  const token = await getValidAccessToken(clientId);
  if (!token) {
    return { ok: false, message: 'Bitte zuerst im Setup mit Spotify verbinden.' };
  }

  const uri = await resolveSpotifyTrackUri(clientId, song);
  if (!uri) {
    return { ok: false, message: 'Song wurde über die Spotify-Suche nicht gefunden.' };
  }

  let deviceId = preferredDeviceId || loadActiveSpotifyDevice();
  if (!deviceId) {
    const devices = await fetchSpotifyDevices(clientId);
    const active = devices.find((d) => d.is_active) || devices[0];
    if (active) {
      deviceId = active.id;
      saveActiveSpotifyDevice(active.id);
    }
  }

  const endpoint = deviceId
    ? `${API_BASE}/me/player/play?device_id=${encodeURIComponent(deviceId)}`
    : `${API_BASE}/me/player/play`;

  const res = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ uris: [uri], position_ms: 0 }),
  });

  if (res.status === 204 || res.ok) {
    return { ok: true };
  }
  if (res.status === 404) {
    return {
      ok: false,
      message: 'Kein aktives Spotify-Gerät gefunden. Öffne kurz die Spotify-App auf Handy oder Laptop und spiele 1 Sekunde an.',
    };
  }
  if (res.status === 403) {
    return {
      ok: false,
      message: 'Spotify Connect benötigt Spotify Premium.',
    };
  }
  return { ok: false, message: `Spotify-Wiedergabe fehlgeschlagen (Status ${res.status}).` };
}

export async function pauseSpotifyConnect(clientId: string): Promise<void> {
  const token = await getValidAccessToken(clientId);
  if (!token) return;
  await fetch(`${API_BASE}/me/player/pause`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}
