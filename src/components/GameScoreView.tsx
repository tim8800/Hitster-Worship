import { useState } from 'react';
import { Award, Layers, Minus, Plus, RotateCcw, Sparkles, Trash2, Trophy, Users } from 'lucide-react';
import type { AppSettings, PlayerTeam, WorshipSong } from '../types';
import { DigitalGameView } from './DigitalGameView';

interface GameScoreViewProps {
  teams: PlayerTeam[];
  onChangeTeams: (teams: PlayerTeam[]) => void;
  songs: WorshipSong[];
  settings: AppSettings;
  onOpenSettings: () => void;
  onReportSong: (song: WorshipSong) => void;
}

const TEAM_COLORS = ['#f0b429', '#3b82f6', '#10b981', '#ec4899', '#8b5cf6', '#f97316', '#14b8a6', '#ef4444'];

export function GameScoreView({
  teams,
  onChangeTeams,
  songs,
  settings,
  onOpenSettings,
  onReportSong,
}: GameScoreViewProps) {
  const [subMode, setSubMode] = useState<'digital' | 'tabletop'>('digital');
  const [newName, setNewName] = useState('');

  const addTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newName.trim() || `Team ${teams.length + 1}`;
    const color = TEAM_COLORS[teams.length % TEAM_COLORS.length];
    onChangeTeams([
      ...teams,
      { id: `team-${Date.now()}`, name: label, cards: 1, tokens: 2, color },
    ]);
    setNewName('');
  };

  const updateTeam = (id: string, field: 'cards' | 'tokens', delta: number) => {
    onChangeTeams(
      teams.map((t) => {
        if (t.id !== id) return t;
        const max = field === 'tokens' ? 5 : 20;
        return { ...t, [field]: Math.max(0, Math.min(max, t[field] + delta)) };
      })
    );
  };

  const renameTeam = (id: string, name: string) => {
    onChangeTeams(teams.map((t) => (t.id === id ? { ...t, name } : t)));
  };

  const removeTeam = (id: string) => {
    onChangeTeams(teams.filter((t) => t.id !== id));
  };

  const resetScores = () => {
    onChangeTeams(teams.map((t) => ({ ...t, cards: 1, tokens: 2 })));
  };

  const leader = [...teams].sort((a, b) => b.cards - a.cards || b.tokens - a.tokens)[0];

  return (
    <div className="view-stack">
      {/* Mode Switcher */}
      <div className="segmented-tabs glass-panel">
        <button
          className={`seg-btn ${subMode === 'digital' ? 'active' : ''}`}
          onClick={() => setSubMode('digital')}
        >
          <Sparkles size={16} />
          <span>Komplett Digital (Zeitstrahl)</span>
        </button>
        <button
          className={`seg-btn ${subMode === 'tabletop' ? 'active' : ''}`}
          onClick={() => setSubMode('tabletop')}
        >
          <Layers size={16} />
          <span>Tisch-Punktezähler</span>
        </button>
      </div>

      {subMode === 'digital' ? (
        <DigitalGameView
          songs={songs}
          settings={settings}
          onOpenSettings={onOpenSettings}
          onReportSong={onReportSong}
        />
      ) : (
        <>
          <section className="glass-panel section-card">
            <div className="section-header-row">
              <div>
                <h2><Users size={20} /> Teams &amp; Spielstand</h2>
                <p className="muted-sm">Für das Spiel mit gedruckten Karten — Ziel: 10 Karten im Zeitstrahl!</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={resetScores}>
                <RotateCcw size={15} />
                <span>Neustart</span>
              </button>
            </div>

            <div className="team-list">
              {teams.map((team) => {
                const isWinner = team.cards >= 10;
                const isLead = leader && leader.id === team.id && team.cards > 1;
                return (
                  <div
                    key={team.id}
                    className={`team-card ${isWinner ? 'is-winner' : ''}`}
                    style={{ borderLeftColor: team.color }}
                  >
                    <div className="team-top">
                      <div className="team-name-wrap">
                        <span className="team-dot" style={{ background: team.color }} />
                        <input
                          className="team-name-input"
                          value={team.name}
                          onChange={(e) => renameTeam(team.id, e.target.value)}
                          aria-label="Teamname"
                        />
                        {isWinner && <span className="win-pill"><Trophy size={12} /> Gewonnen!</span>}
                        {!isWinner && isLead && <span className="lead-pill"><Award size={12} /> Vorne</span>}
                      </div>
                      {teams.length > 1 && (
                        <button
                          className="icon-btn danger"
                          onClick={() => removeTeam(team.id)}
                          aria-label={`${team.name} entfernen`}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>

                    <div className="team-counters">
                      <div className="counter-box">
                        <span className="counter-label">Karten (Ziel 10)</span>
                        <div className="counter-controls">
                          <button className="counter-btn" onClick={() => updateTeam(team.id, 'cards', -1)}>
                            <Minus size={16} />
                          </button>
                          <span className="counter-value">{team.cards}</span>
                          <button className="counter-btn primary" onClick={() => updateTeam(team.id, 'cards', 1)}>
                            <Plus size={16} />
                          </button>
                        </div>
                      </div>

                      <div className="counter-box">
                        <span className="counter-label">Tokens (max 5)</span>
                        <div className="counter-controls">
                          <button className="counter-btn" onClick={() => updateTeam(team.id, 'tokens', -1)}>
                            <Minus size={16} />
                          </button>
                          <span className="counter-value gold">{team.tokens}</span>
                          <button className="counter-btn" onClick={() => updateTeam(team.id, 'tokens', 1)}>
                            <Plus size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <form className="manual-row" onSubmit={addTeam}>
              <input
                type="text"
                placeholder="Neues Team / Spielername …"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="text-input"
              />
              <button type="submit" className="btn btn-primary">
                <Plus size={16} />
                <span>Hinzufügen</span>
              </button>
            </form>
          </section>

          <section className="glass-panel section-card">
            <h3>Kurzregeln — Worship Hitster</h3>
            <div className="rules-grid">
              <div className="rule-item">
                <span className="rule-num">1</span>
                <div>
                  <strong>Start</strong>
                  <p className="muted-sm">Jedes Team bekommt 1 offene Startkarte und 2 Worship-Tokens.</p>
                </div>
              </div>
              <div className="rule-item">
                <span className="rule-num">2</span>
                <div>
                  <strong>Scannen &amp; Einordnen</strong>
                  <p className="muted-sm">Song anhören und zeitlich vor, nach oder zwischen die eigenen Karten legen. Es zählt das originale Entstehungs-/Erscheinungsjahr!</p>
                </div>
              </div>
              <div className="rule-item">
                <span className="rule-num">3</span>
                <div>
                  <strong>Dazwischenrufen (Token)</strong>
                  <p className="muted-sm">Vor dem Auflösen darf ein anderes Team 1 Token setzen und eine andere Position tippen. Stimmt es, bekommt es die Karte!</p>
                </div>
              </div>
              <div className="rule-item">
                <span className="rule-num">4</span>
                <div>
                  <strong>Bonus-Token</strong>
                  <p className="muted-sm">Titel + Interpret / Komponist richtig genannt = +1 Token. Mit 3 Tokens darfst du eine freie Karte kaufen.</p>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
