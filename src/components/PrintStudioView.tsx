import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { FileText, Printer, Scissors } from 'lucide-react';
import { ERA_BY_ID, type SongLanguage, type WorshipSong } from '../types';

interface PrintStudioViewProps {
  songs: WorshipSong[];
}

export function PrintStudioView({ songs }: PrintStudioViewProps) {
  const [deckMode, setDeckMode] = useState<'starter' | 'all' | 'custom'>('starter');
  const [langFilter, setLangFilter] = useState<'all' | SongLanguage>('all');
  const [mirrorMode, setMirrorMode] = useState<'long' | 'short'>('long');
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  const selectedCards = useMemo(() => {
    return songs
      .filter((s) => {
        if (deckMode === 'starter' && !s.starterDeck) return false;
        if (deckMode === 'custom' && !s.isCustom) return false;
        if (langFilter !== 'all' && s.language !== langFilter) return false;
        return true;
      })
      .sort((a, b) => a.cardNumber - b.cardNumber);
  }, [songs, deckMode, langFilter]);

  // Split into 12-card sheets (3 × 4 cards per A4 sheet, 65 × 65 mm)
  const sheets = useMemo(() => {
    const out: WorshipSong[][] = [];
    for (let i = 0; i < selectedCards.length; i += 12) {
      out.push(selectedCards.slice(i, i + 12));
    }
    return out;
  }, [selectedCards]);

  // Generate QR data URLs only for preview/browser printing
  useEffect(() => {
    let active = true;
    const toGenerate = selectedCards.slice(0, 120); // cap in-browser QR burst for snappy UI
    async function gen() {
      const next: Record<string, string> = {};
      for (const s of toGenerate) {
        if (!active) return;
        if (qrMap[s.id]) {
          next[s.id] = qrMap[s.id];
        } else {
          next[s.id] = await QRCode.toDataURL(s.id, {
            errorCorrectionLevel: 'M',
            margin: 1,
            width: 240,
            color: { dark: '#101629', light: '#ffffff' },
          });
        }
      }
      if (active) setQrMap((prev) => ({ ...prev, ...next }));
    }
    void gen();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCards.map((s) => s.id).join(',')]);

  const deCount = songs.filter((s) => s.language === 'de').length;
  const enCount = songs.filter((s) => s.language === 'en').length;
  const customCount = songs.filter((s) => s.isCustom).length;

  const printPdfs = [
    {
      name: 'Worship-Hitster-Starter-Deck-120-A4-Duplex.pdf',
      title: 'Starter-Deck (120 Karten)',
      meta: '10 Blätter / 20 Seiten · Ausgewogener Mix aus DE & EN und allen Epochen',
    },
    {
      name: 'Worship-Hitster-Komplett-A4-Duplex.pdf',
      title: `Komplett-Deck (${songs.length - customCount} Karten)`,
      meta: `${Math.ceil((songs.length - customCount) / 12)} Blätter · Alle verifizierten Lieder von 1529–2025`,
    },
    {
      name: 'Worship-Hitster-Deutsch-A4-Duplex.pdf',
      title: `Nur Deutsch (${deCount - songs.filter((s) => s.isCustom && s.language === 'de').length} Karten)`,
      meta: 'Kirchenlieder, NGL, Feiert Jesus, Outbreakband, Urban Life & mehr',
    },
    {
      name: 'Worship-Hitster-Englisch-A4-Duplex.pdf',
      title: `Nur Englisch (${enCount - songs.filter((s) => s.isCustom && s.language === 'en').length} Karten)`,
      meta: 'Hymns, Praise-Klassiker, Hillsong, Bethel, Elevation, Brandon Lake & mehr',
    },
    {
      name: 'Worship-Hitster-Regeln-und-Tokens-A4.pdf',
      title: 'Spielregeln, Druckanleitung & 24 Tokens',
      meta: '2 Seiten · Inkl. runder Worship-Tokens (Ø 36 mm) zum Ausschneiden',
    },
  ];

  const getMirroredSheet = (sheet: WorshipSong[]): (WorshipSong | null)[] => {
    const padded: (WorshipSong | null)[] = [...sheet];
    while (padded.length < 12) padded.push(null);

    if (mirrorMode === 'long') {
      // Mirror horizontally per row (3 cols) for long-edge duplex flipping
      const out: (WorshipSong | null)[] = [];
      for (let r = 0; r < 4; r++) {
        out.push(padded[r * 3 + 2], padded[r * 3 + 1], padded[r * 3]);
      }
      return out;
    } else {
      // Mirror vertically per col (4 rows) for short-edge duplex flipping
      const out: (WorshipSong | null)[] = [];
      for (let r = 3; r >= 0; r--) {
        out.push(padded[r * 3], padded[r * 3 + 1], padded[r * 3 + 2]);
      }
      return out;
    }
  };

  return (
    <div className="view-stack">
      {/* Screen-only control panel */}
      <section className="glass-panel section-card no-print">
        <h2><Printer size={20} /> Druck-Studio (65 × 65 mm Hitster-Format)</h2>
        <p className="muted-sm">
          Alle fertigen, hochauflösenden Vektor-PDFs liegen sofort druckbereit im Projektordner{' '}
          <code>./print/</code> — perfekt für 200–300 g/m² Karton oder Laminierfolie.
        </p>

        <div className="pdf-list">
          {printPdfs.map((pdf) => (
            <div key={pdf.name} className="pdf-item">
              <FileText size={20} className="pdf-icon" />
              <div className="pdf-info">
                <strong>{pdf.title}</strong>
                <div className="muted-xs">{pdf.meta}</div>
                <code className="pdf-filename">print/{pdf.name}</code>
              </div>
            </div>
          ))}
        </div>

        <div className="print-tips-box">
          <h4><Scissors size={16} /> Drucktipps für perfektes Duplex</h4>
          <ul>
            <li><strong>Skalierung:</strong> Unbedingt <strong>100 % / Tatsächliche Größe</strong> wählen (nicht „An Seite anpassen“).</li>
            <li><strong>Beidseitig:</strong> Option <strong>„Über lange Kante wenden“</strong> — die Lösungsseiten sind bereits exakt gespiegelt.</li>
            <li><strong>Format:</strong> 3 × 4 = 12 Karten pro A4-Blatt, exakt <strong>65 × 65 mm</strong> mit äußeren Schnittmarken.</li>
            <li><strong>Testdruck:</strong> Erst Seite 1 &amp; 2 drucken und kurz gegen das Licht halten!</li>
          </ul>
        </div>
      </section>

      <section className="glass-panel section-card no-print">
        <div className="section-header-row">
          <div>
            <h3>Direkt im Browser drucken (z. B. eigene Lieder)</h3>
            <p className="muted-sm">
              {selectedCards.length} Karten · {sheets.length} A4-Blätter ({sheets.length * 2} Seiten)
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => window.print()}
            disabled={selectedCards.length === 0}
          >
            <Printer size={16} />
            <span>Drucken</span>
          </button>
        </div>

        <div className="filter-pills">
          <button className={`pill ${deckMode === 'starter' ? 'active' : ''}`} onClick={() => setDeckMode('starter')}>
            Starter (120)
          </button>
          <button className={`pill ${deckMode === 'all' ? 'active' : ''}`} onClick={() => setDeckMode('all')}>
            Alle ({songs.length})
          </button>
          <button className={`pill ${deckMode === 'custom' ? 'active' : ''}`} onClick={() => setDeckMode('custom')}>
            Eigene ({customCount})
          </button>
          <span className="pill-sep" />
          <button className={`pill ${langFilter === 'all' ? 'active' : ''}`} onClick={() => setLangFilter('all')}>
            DE + EN
          </button>
          <button className={`pill ${langFilter === 'de' ? 'active' : ''}`} onClick={() => setLangFilter('de')}>
            DE
          </button>
          <button className={`pill ${langFilter === 'en' ? 'active' : ''}`} onClick={() => setLangFilter('en')}>
            EN
          </button>
          <span className="pill-sep" />
          <button className={`pill ${mirrorMode === 'long' ? 'active' : ''}`} onClick={() => setMirrorMode('long')}>
            Lange Kante
          </button>
          <button className={`pill ${mirrorMode === 'short' ? 'active' : ''}`} onClick={() => setMirrorMode('short')}>
            Kurze Kante
          </button>
        </div>

        {selectedCards.length > 0 && (
          <div className="mini-card-preview">
            <div className="preview-sample front-sample">
              <div className="p-brand">WORSHIP HITSTER</div>
              {qrMap[selectedCards[0].id] && (
                <img src={qrMap[selectedCards[0].id]} alt="QR Vorschau" className="p-qr" />
              )}
              <div className="p-hint">SCANNEN &amp; RATEN</div>
              <div className="p-num">#{String(selectedCards[0].cardNumber).padStart(3, '0')}</div>
            </div>

            <div
              className="preview-sample back-sample"
              style={{ borderColor: ERA_BY_ID[selectedCards[0].era].color }}
            >
              <div
                className="p-back-header"
                style={{ background: ERA_BY_ID[selectedCards[0].era].color }}
              >
                {ERA_BY_ID[selectedCards[0].era].label.toUpperCase()} · {selectedCards[0].language.toUpperCase()}
              </div>
              <div className="p-year">{selectedCards[0].year}</div>
              <div className="p-title">{selectedCards[0].title}</div>
              <div className="p-artist">{selectedCards[0].artist}</div>
            </div>
          </div>
        )}
      </section>

      {/* Print-only A4 duplex sheets (65×65 mm exact grid) */}
      <div className="print-only-sheets">
        {sheets.map((sheet, sIdx) => {
          const padded: (WorshipSong | null)[] = [...sheet];
          while (padded.length < 12) padded.push(null);
          const mirrored = getMirroredSheet(sheet);

          return (
            <div key={sIdx}>
              {/* Front Sheet */}
              <div className="a4-sheet">
                <div className="a4-grid">
                  {padded.map((song, i) => (
                    <div key={i} className="print-card print-card-front">
                      {song && (
                        <div className="pc-inner-front">
                          <div className="pc-brand">WORSHIP HITSTER</div>
                          {qrMap[song.id] && <img src={qrMap[song.id]} alt={song.id} className="pc-qr" />}
                          <div className="pc-sub">SCANNEN &amp; RATEN</div>
                          <div className="pc-num">#{String(song.cardNumber).padStart(3, '0')}</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Back Sheet (Mirrored) */}
              <div className="a4-sheet">
                <div className="a4-grid">
                  {mirrored.map((song, i) => {
                    const em = song ? ERA_BY_ID[song.era] : null;
                    return (
                      <div key={i} className="print-card print-card-back">
                        {song && em && (
                          <div className="pc-inner-back" style={{ borderColor: em.color }}>
                            <div className="pc-back-top" style={{ background: em.color }}>
                              {em.label.toUpperCase()} · {song.language.toUpperCase()}
                            </div>
                            <div className="pc-year">{song.year}</div>
                            <div className="pc-divider" />
                            <div className="pc-title">{song.title}</div>
                            <div className="pc-artist">{song.artist}</div>
                            <div className="pc-foot">
                              <span>{em.range}</span>
                              <span>#{String(song.cardNumber).padStart(3, '0')}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
