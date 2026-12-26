import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../src/App';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = 'dark';
});

describe('Worship Hitster UI', () => {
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

  it('switches tabs and shows all 10 PDF download links in Print Studio', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Drucken' }));

    const downloads = screen.getAllByRole('link', { name: /PDF/i });
    expect(downloads).toHaveLength(10);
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
});
