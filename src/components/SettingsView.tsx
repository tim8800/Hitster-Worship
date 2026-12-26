import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Lightbulb, ListChecks, LogOut, Monitor, Moon, RefreshCw, Settings, Smartphone, Sun, Volume2 } from 'lucide-react';
import type { AppSettings, AudioProviderMode, ThemeMode } from '../types';
import {
  disconnectSpotify,
  fetchSpotifyDevices,
  getSpotifyRedirectUri,
  isSpotifyConnected,
  startSpotifyLogin,
  type SpotifyDevice,
} from '../services/spotify';
import {
  loadActiveSpotifyDevice,
  saveActiveSpotifyDevice,
} from '../services/storage';
import { authorizeAppleMusic } from '../services/appleMusic';

interface SettingsViewProps {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  feedbackCount: number;
  onSuggestSong: () => void;
  onOpenFeedbackQueue: () => void;
}

export function SettingsView({
  settings,
  onChange,
  feedbackCount,
  onSuggestSong,
  onOpenFeedbackQueue,
}: SettingsViewProps) {
  const [spotifyDevices, setSpotifyDevices] = useState<SpotifyDevice[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState(loadActiveSpotifyDevice());
  const [spotifyStatus, setSpotifyStatus] = useState<string | null>(null);
  const [appleStatus, setAppleStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const connected = isSpotifyConnected();
  const redirectUri = getSpotifyRedirectUri();

  const loadDevices = async () => {
    if (!settings.spotifyClientId || !isSpotifyConnected()) return;
    const devices = await fetchSpotifyDevices(settings.spotifyClientId);
    setSpotifyDevices(devices);
    if (devices.length === 0) {
      setSpotifyStatus('Kein aktives Gerät gefunden — öffne kurz Spotify auf deinem Handy/Laptop.');
    } else {
      setSpotifyStatus(`${devices.length} Gerät(e) gefunden.`);
    }
  };

  useEffect(() => {
    if (connected && settings.spotifyClientId) {
      void loadDevices();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const copyRedirect = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSpotifyConnect = async () => {
    setSpotifyStatus(null);
    try {
      await startSpotifyLogin(settings.spotifyClientId);
    } catch (err) {
      setSpotifyStatus(err instanceof Error ? err.message : 'Login konnte nicht gestartet werden.');
    }
  };

  const handleAppleConnect = async () => {
    setAppleStatus(null);
    try {
      const ok = await authorizeAppleMusic(settings.appleDeveloperToken);
      setAppleStatus(ok ? 'Apple Music erfolgreich verbunden!' : 'Autorisierung abgebrochen.');
    } catch (err) {
      setAppleStatus(err instanceof Error ? err.message : 'Verbindung fehlgeschlagen.');
    }
  };

  return (
    <div className="view-stack">
      {/* General Playback */}
      <section className="glass-panel section-card">
        <h2><Settings size={20} /> Design, Wiedergabe &amp; Setup</h2>

        <div className="setting-group">
          <label className="setting-label">Erscheinungsbild (Light &amp; Dark Mode)</label>
          <div className="theme-picker">
            {([
              { id: 'system', label: 'System', icon: Monitor },
              { id: 'light', label: 'Hell', icon: Sun },
              { id: 'dark', label: 'Dunkel', icon: Moon },
            ] as { id: ThemeMode; label: string; icon: typeof Sun }[]).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`theme-opt ${settings.theme === id ? 'active' : ''}`}
                onClick={() => update('theme', id)}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="setting-group">
          <label className="setting-label">Standard-Audiomodus beim Scannen</label>
          <div className="radio-cards">
            {([
              {
                id: 'preview',
                title: '30s Vorschau (Sofort startklar)',
                desc: 'Kein Login, kein Abo, 100 % spoilerfrei über Apple-Katalogdaten.',
              },
              {
                id: 'spotify',
                title: 'Spotify Connect (Volle Songs)',
                desc: 'Kostenlose Spotify Client-ID + Premium nötig. Steuert dein Spotify-Gerät.',
              },
              {
                id: 'apple',
                title: 'Apple MusicKit (Volle Songs)',
                desc: 'Optional mit Apple Developer Token + Apple-Music-Abo.',
              },
            ] as { id: AudioProviderMode; title: string; desc: string }[]).map((opt) => (
              <button
                key={opt.id}
                className={`radio-card ${settings.audioMode === opt.id ? 'active' : ''}`}
                onClick={() => update('audioMode', opt.id)}
              >
                <div className="radio-title">
                  <Volume2 size={15} />
                  <strong>{opt.title}</strong>
                </div>
                <span className="muted-xs">{opt.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="toggle-row">
          <div>
            <strong>Automatisch abspielen nach Scan</strong>
            <div className="muted-xs">Startet Musik sofort, wenn eine Karte gescannt oder gezogen wird.</div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoplayOnScan}
            onChange={(e) => update('autoplayOnScan', e.target.checked)}
          />
        </label>

        <label className="toggle-row">
          <div>
            <strong>30s-Vorschau in Endlosschleife</strong>
            <div className="muted-xs">Wiederholt die Hörprobe automatisch, solange die Gruppe diskutiert.</div>
          </div>
          <input
            type="checkbox"
            checked={settings.loopPreview}
            onChange={(e) => update('loopPreview', e.target.checked)}
          />
        </label>
      </section>

      {/* Spotify Connect PKCE */}
      <section className="glass-panel section-card">
        <div className="section-header-row">
          <h3>Spotify Connect Integration (kostenlos)</h3>
          {connected && (
            <span className="connected-pill"><CheckCircle2 size={13} /> Verbunden</span>
          )}
        </div>
        <p className="muted-sm">
          Kein Geld nötig! Erstelle bei <strong>developer.spotify.com/dashboard</strong> eine kostenlose App,
          trage die Redirect-URI unten ein und füge die Client-ID hier ein (PKCE-Login direkt im Browser,
          ohne Passwort/Server).
        </p>

        <div className="setting-group">
          <label className="setting-label">Redirect-URI (im Spotify Dashboard eintragen)</label>
          <div className="copy-row">
            <code className="code-box">{redirectUri}</code>
            <button className="btn btn-secondary btn-sm" onClick={() => void copyRedirect()}>
              <Copy size={14} />
              <span>{copied ? 'Kopiert!' : 'Kopieren'}</span>
            </button>
          </div>
        </div>

        <div className="setting-group">
          <label className="setting-label" htmlFor="spotify-client-id">Spotify Client-ID</label>
          <input
            id="spotify-client-id"
            type="text"
            className="text-input"
            placeholder="z. B. a1b2c3d4e5f6…"
            value={settings.spotifyClientId}
            onChange={(e) => update('spotifyClientId', e.target.value)}
          />
        </div>

        <div className="btn-row">
          {!connected ? (
            <button className="btn btn-spotify" onClick={() => void handleSpotifyConnect()}>
              Mit Spotify verbinden
            </button>
          ) : (
            <>
              <button className="btn btn-secondary btn-sm" onClick={() => void loadDevices()}>
                <RefreshCw size={14} /> Geräte aktualisieren
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  disconnectSpotify();
                  setSpotifyDevices([]);
                  setSpotifyStatus('Von Spotify getrennt.');
                }}
              >
                <LogOut size={14} /> Trennen
              </button>
            </>
          )}
        </div>

        {spotifyDevices.length > 0 && (
          <div className="setting-group" style={{ marginTop: 12 }}>
            <label className="setting-label">Ziel-Gerät für Spotify Connect</label>
            <select
              className="select-input"
              value={activeDeviceId}
              onChange={(e) => {
                setActiveDeviceId(e.target.value);
                saveActiveSpotifyDevice(e.target.value);
              }}
            >
              <option value="">Automatisches aktives Gerät</option>
              {spotifyDevices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.type}){d.is_active ? ' • aktiv' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {spotifyStatus && <div className="inline-alert info">{spotifyStatus}</div>}
      </section>

      {/* Apple MusicKit JS */}
      <section className="glass-panel section-card">
        <h3>Apple MusicKit (optional)</h3>
        <p className="muted-sm">
          Die <strong>30-Sekunden-Vorschau von Apple Music</strong> funktioniert bereits komplett ohne
          Token und ohne Login! Für <em>volle Songlängen</em> im Browser brauchst du ein Apple-Developer-Konto
          (99 $/Jahr) und einen MusicKit-Developer-Token (JWT).
        </p>

        <div className="setting-group">
          <label className="setting-label" htmlFor="apple-token">Apple MusicKit Developer-Token (JWT)</label>
          <textarea
            id="apple-token"
            className="text-input"
            rows={3}
            placeholder="eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCIs…"
            value={settings.appleDeveloperToken}
            onChange={(e) => update('appleDeveloperToken', e.target.value)}
          />
        </div>

        <button
          className="btn btn-apple btn-sm"
          disabled={!settings.appleDeveloperToken.trim()}
          onClick={() => void handleAppleConnect()}
        >
          Mit Apple Music autorisieren
        </button>

        {appleStatus && <div className="inline-alert info">{appleStatus}</div>}
      </section>

      {/* Feedback & Song Suggestions (spam-free!) */}
      <section className="glass-panel section-card">
        <h3><Lightbulb size={18} /> Liedvorschläge &amp; Fehler melden</h3>
        <p className="muted-sm">
          Ohne E-Mail-Postfach &amp; spam-frei: Fehler bei einzelnen Liedern und neue Song-Wünsche
          werden lokal gesammelt und können gebündelt in <strong>einem GitHub-Issue</strong> eingereicht
          oder als kurzer Text geteilt werden.
        </p>
        <div className="btn-row" style={{ marginTop: 12 }}>
          <button className="btn btn-primary btn-sm" onClick={onSuggestSong}>
            <Lightbulb size={15} />
            <span>Lied vorschlagen</span>
          </button>
          <button className="btn btn-secondary btn-sm" onClick={onOpenFeedbackQueue}>
            <ListChecks size={15} />
            <span>Sammelliste öffnen ({feedbackCount})</span>
          </button>
        </div>
      </section>

      {/* PWA Install Tip */}
      <section className="glass-panel section-card">
        <h3><Smartphone size={18} /> Auf iPhone &amp; Android als App installieren</h3>
        <p className="muted-sm">
          <strong>iPhone (Safari):</strong> Tippe unten auf <em>Teilen</em> → <em>„Zum Home-Bildschirm“</em>.<br />
          <strong>Android (Chrome):</strong> Tippe auf das <em>⋮ Menü</em> → <em>„App installieren“</em>.<br />
          Danach startet Worship Hitster im Vollbild wie eine echte App — komplett ohne App Store!
        </p>
      </section>
    </div>
  );
}
