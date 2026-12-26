import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../src/App';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = 'dark';
});

describe('HimmelHits UI', () => {
  it('toggles Light and Dark Mode via the header button and persists it', () => {
    render(<App />);
    const toggle = screen.getByRole('button', { name: /design wechseln/i });
    expect(document.documentElement.dataset.theme).toBe('dark');

    fireEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(JSON.parse(localStorage.getItem('wh_settings_v1') || '{}').theme).toBe('light');

    fireEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(JSON.parse(localStorage.getItem('wh_settings_v1') || '{}').theme).toBe('dark');
  });

  it('keeps loaded card WH-001 spoiler-free until reveal is clicked', () => {
    render(<App />);
    const input = screen.getByPlaceholderText(/Karten-Nr/i);
    fireEvent.change(input, { target: { value: 'WH-001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Laden' }));

    // Front face visible, mystery prompt shown
    expect(screen.getByText('Rate das Erscheinungsjahr!')).toBeInTheDocument();
    expect(screen.getAllByText('#001').length).toBeGreaterThanOrEqual(1);

    // Flip card to reveal
    fireEvent.click(screen.getByRole('button', { name: /Karte umdrehen & auflösen/i }));
    expect(screen.getByText('1981')).toBeInTheDocument();
    expect(screen.getByText('Meine Zeit steht in deinen Händen')).toBeInTheDocument();
  });

  it('switches tabs and shows all 15 PDF download links in Print Studio', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Drucken' }));

    const downloads = screen.getAllByRole('link', { name: /PDF/i });
    expect(downloads).toHaveLength(15);
    expect(
      downloads.some((l) => l.getAttribute('href') === './print/HimmelHits-Erklaerkarten-A4-Duplex.pdf')
    ).toBe(true);
    for (const link of downloads) {
      expect(link.getAttribute('href')).toMatch(/^\.\/print\/.*\.pdf$/);
    }
  });

  it('runs a complete digital timeline turn: start -> draw -> place -> lock -> resolve -> next', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Digital' }));

    // Start game in lobby
    fireEvent.click(screen.getByRole('button', { name: /Digitales Spiel starten/i }));
    expect(screen.getByText(/Team 1 ist am Zug/i)).toBeInTheDocument();

    // Draw a secret card
    fireEvent.click(screen.getByRole('button', { name: /Karte ziehen & abspielen/i }));
    expect(screen.getByText(/Hörprobe läuft/i)).toBeInTheDocument();

    // Select first placement slot in timeline
    const slots = screen.getAllByTitle('Karte hier einordnen');
    expect(slots.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(slots[0]);

    // Lock position -> moves to bidding phase
    fireEvent.click(screen.getByRole('button', { name: /Position festlegen/i }));
    expect(screen.getByText(/Position festgelegt! Dazwischenrufen\?/i)).toBeInTheDocument();

    // Resolve turn
    fireEvent.click(screen.getByRole('button', { name: /Jetzt auflösen/i }));
    expect(screen.getByRole('button', { name: /Nächster Zug/i })).toBeInTheDocument();

    // Advance to Team 2
    fireEvent.click(screen.getByRole('button', { name: /Nächster Zug/i }));
    expect(screen.getByText(/Team 2 ist am Zug/i)).toBeInTheDocument();
  });

  it('lets players report a wrong song and stores it in local feedback queue', () => {
    render(<App />);
    const input = screen.getByPlaceholderText(/Karten-Nr/i);
    fireEvent.change(input, { target: { value: 'WH-001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Laden' }));
    fireEvent.click(screen.getByRole('button', { name: /Karte umdrehen & auflösen/i }));

    fireEvent.click(screen.getByRole('button', { name: /Fehler melden/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Falsches Erscheinungsjahr' }));
    fireEvent.change(screen.getByPlaceholderText(/Originalaufnahme/i), {
      target: { value: 'Test-Hinweis' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Für später merken/i }));

    const stored = JSON.parse(localStorage.getItem('wh_feedback_queue_v1') || '[]');
    expect(stored).toHaveLength(1);
    expect(stored[0].kind).toBe('report');
    expect(stored[0].songId).toBe('WH-001');
    expect(stored[0].reason).toBe('wrong_year');
  });

  it('lets players suggest a new song and view the batched GitHub issue link', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Lieder' }));

    const main = screen.getByRole('main');
    fireEvent.click(within(main).getByRole('button', { name: /Lied vorschlagen/i }));
    fireEvent.change(screen.getByPlaceholderText(/Goodness of God/i), {
      target: { value: 'Neues Lied' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Bethel Music/i), {
      target: { value: 'Gemeinde Band' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Für später merken/i }));

    // Open Sammelliste button now visible in catalog header
    fireEvent.click(within(main).getByRole('button', { name: /Sammelliste \(1\)/i }));
    const ghLink = screen.getByRole('link', { name: /Gesammelt auf GitHub/i });
    expect(ghLink.getAttribute('href')).toContain('github.com/tim8800/himmelhits/issues/new');
    expect(ghLink.getAttribute('href')).toContain('Neues+Lied');
  });

  it('shows Tim Sound logo in footer and expands collapsible play filters', () => {
    render(<App />);
    const logo = screen.getByAltText('Tim Sound');
    expect(logo).toBeInTheDocument();
    expect(logo.getAttribute('src')).toBe('./tim-sound-logo.png');
    expect(screen.getByText(/Nicht-kommerzielles Jugendarbeit-Projekt/i)).toBeInTheDocument();

    // Filters collapsed by default on start screen
    expect(screen.queryByRole('button', { name: 'Alle Epochen' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Filter ·/i }));
    expect(screen.getByRole('button', { name: 'Alle Epochen' })).toBeInTheDocument();
  });
});
