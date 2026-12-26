import { Fragment, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Download, FileText, Printer, Scissors, ShieldCheck } from 'lucide-react';
import { ERA_BY_ID, type SongLanguage, type WorshipSong } from '../types';
import { getMirroredSheetLayout } from '../services/gameEngine';

interface PrintStudioViewProps {
  songs: WorshipSong[];
}

export function PrintStudioView({ songs }: PrintStudioViewProps) {
  const [deckMode, setDeckMode] = useState<'starter' | 'all' | 'custom'>('starter');
  const [langFilter, setLangFilter] = useState<'all' | SongLanguage>('all');
  const [mirrorMode, setMirrorMode] = useState<'long' | 'short'>('long');
  const [printStyle, setPrintStyle] = useState<'color65' | 'bw48' | 'bw37'>('bw37');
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

  const cols = printStyle === 'bw37' ? 5 : printStyle === 'bw48' ? 4 : 3;
  const rows = printStyle === 'bw37' ? 7 : printStyle === 'bw48' ? 5 : 4;
  const perSheet = cols * rows;

  const sheets = useMemo(() => {
    const out: WorshipSong[][] = [];
    for (let i = 0; i < selectedCards.length; i += perSheet) {
      out.push(selectedCards.slice(i, i + perSheet));
    }
    return out;
  }, [selectedCards, perSheet]);

  useEffect(() => {
    let active = true;
    const toGenerate = selectedCards.slice(0, 120);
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

  const customCount = songs.filter((s) => s.isCustom).length;
  const baseCount = songs.length - customCount;
  const deCount = songs.filter((s) => !s.isCustom && s.language === 'de').length;
  const enCount = songs.filter((s) => !s.isCustom && s.language === 'en').length;

  const colorPdfs = [
    {
      name: 'HimmelHits-Starter-Deck-120-A4-Duplex.pdf',
      title: 'Starter-Deck (120 Karten)',
      meta: '10 Blätter / 20 Seiten · Ausgewogener Mix DE & EN',
    },
    {
      name: 'HimmelHits-Komplett-A4-Duplex.pdf',
      title: `Komplett-Deck (${baseCount} Karten)`,
      meta: `${Math.ceil(baseCount / 12)} Blätter · Alle verifizierten Songs (1529–2026)`,
    },
    {
      name: 'HimmelHits-Deutsch-A4-Duplex.pdf',
      title: `Nur Deutsch (${deCount} Karten)`,
      meta: `${Math.ceil(deCount / 12)} Blätter · Kirchenlieder, NGL, Lobpreis & Modern`,
    },
    {
      name: 'HimmelHits-Englisch-A4-Duplex.pdf',
      title: `Nur Englisch (${enCount} Karten)`,
      meta: `${Math.ceil(enCount / 12)} Blätter · Hymns, Praise, Hillsong, Bethel & mehr`,
    },
    {
      name: 'HimmelHits-Regeln-und-Tokens-A4.pdf',
      title: 'Regeln, Druckanleitung & 24 Tokens (Farbe)',
      meta: '2 Seiten · Runde Worship-Tokens (Ø 36 mm)',
    },
  ];

  const bwPdfs = [
    {
      name: 'HimmelHits-SW-Kompakt-Starter-120-A4-Duplex.pdf',
      title: 'S/W Kompakt Starter-Deck (120 Karten)',
      meta: 'Nur 6 Blätter / 12 Seiten! · 48 × 48 mm · ~85 % weniger Toner',
    },
    {
      name: 'HimmelHits-SW-Kompakt-Komplett-A4-Duplex.pdf',
      title: `S/W Kompakt Komplett (${baseCount} Karten)`,
      meta: `Nur ${Math.ceil(baseCount / 20)} Blätter · 20 Karten pro A4-Blatt`,
    },
    {
      name: 'HimmelHits-SW-Kompakt-Deutsch-A4-Duplex.pdf',
      title: `S/W Kompakt Deutsch (${deCount} Karten)`,
      meta: `${Math.ceil(deCount / 20)} Blätter · Druckfreundliche Konturen`,
    },
    {
      name: 'HimmelHits-SW-Kompakt-Englisch-A4-Duplex.pdf',
      title: `S/W Kompakt Englisch (${enCount} Karten)`,
      meta: `${Math.ceil(enCount / 20)} Blätter · Druckfreundliche Konturen`,
    },
    {
      name: 'HimmelHits-SW-Regeln-und-Tokens-A4.pdf',
      title: 'S/W Regeln & 24 Outline-Tokens',
      meta: '2 Seiten · Reines Schwarz-Weiß ohne Vollflächen',
    },
  ];

  const miniPdfs = [
    {
      name: 'HimmelHits-SW-Mini-Starter-120-A4-Duplex.pdf',
      title: 'S/W Mini Starter-Deck (120 Karten)',
      meta: 'Nur 4 Blätter / 8 Seiten! · 37 × 37 mm · 60 % weniger Papier',
    },
    {
      name: 'HimmelHits-SW-Mini-Komplett-A4-Duplex.pdf',
      title: `S/W Mini Komplett (${baseCount} Karten)`,
      meta: `Exakt ${Math.ceil(baseCount / 35)} volle Blätter! · 35 Karten pro A4-Blatt`,
    },
    {
      name: 'HimmelHits-SW-Mini-Deutsch-A4-Duplex.pdf',
      title: `S/W Mini Deutsch (${deCount} Karten)`,
      meta: `${Math.ceil(deCount / 35)} Blätter · Ultra-Spar-Edition`,
    },
    {
      name: 'HimmelHits-SW-Mini-Englisch-A4-Duplex.pdf',
      title: `S/W Mini Englisch (${enCount} Karten)`,
      meta: `${Math.ceil(enCount / 35)} Blätter · Ultra-Spar-Edition`,
    },
  ];

  const getMirroredSheet = (sheet: WorshipSong[]): (WorshipSong | null)[] =>
    getMirroredSheetLayout(sheet, cols, rows, mirrorMode);

  return (
    <div className="view-stack">
      <section className="glass-panel section-card no-print">
        <h2><Printer size={20} /> Druck-Studio (3 Größen: 65 / 48 / 37 mm)</h2>
        <p className="muted-sm">
          Alle <strong>15 fertigen PDFs</strong> liegen sofort druckbereit in <code>./print/</code> — direkt hier herunterladbar.
        </p>

        <div className="compat-banner">
          <ShieldCheck size={18} />
          <div>
            <strong>100 % QR-Code-Kompatibilität garantiert</strong>
            <div className="muted-xs">
              Die QR-Codes (<code>WH-001</code> bis <code>WH-{String(baseCount).padStart(3, '0')}</code>) sind in
              allen 3 Größen (Farbe 65 mm, S/W Kompakt 48 mm &amp; S/W Mini 37 mm) identisch und bleiben auch bei künftigen Updates unverändert.
            </div>
          </div>
        </div>

        <h4 className="pdf-group-title">Erklär- &amp; Startkarten (mit Website-QR-Code)</h4>
        <div className="pdf-list">
          <div className="pdf-item bw-item">
            <FileText size={19} className="pdf-icon" />
            <div className="pdf-info flex-1">
              <strong>Erklärkarten mit Website-QR-Code (alle Größen!)</strong>
              <div className="muted-xs">
                1 Blatt Duplex · 3× 65 mm Farbe, 4× 48 mm S/W, 5× 37 mm S/W Mini &amp; 2× Tischkarten (85×55 mm)
              </div>
              <code className="pdf-filename">print/HimmelHits-Erklaerkarten-A4-Duplex.pdf</code>
            </div>
            <a
              href="./print/HimmelHits-Erklaerkarten-A4-Duplex.pdf"
              download="HimmelHits-Erklaerkarten-A4-Duplex.pdf"
              className="btn btn-primary btn-sm"
            >
              <Download size={14} />
              <span>PDF</span>
            </a>
          </div>
        </div>

        <h4 className="pdf-group-title">S/W Mini Ultra-Spar (37 × 37 mm · 35 Karten/Blatt · Günstigster Druck)</h4>
        <div className="pdf-list">
          {miniPdfs.map((pdf) => (
            <div key={pdf.name} className="pdf-item bw-item">
              <FileText size={19} className="pdf-icon-bw" />
              <div className="pdf-info flex-1">
                <strong>{pdf.title}</strong>
                <div className="muted-xs">{pdf.meta}</div>
                <code className="pdf-filename">print/{pdf.name}</code>
              </div>
              <a
                href={`./print/${pdf.name}`}
                download={pdf.name}
                className="btn btn-primary btn-sm"
              >
                <Download size={14} />
                <span>PDF</span>
              </a>
            </div>
          ))}
        </div>

        <h4 className="pdf-group-title">Schwarz-Weiß Kompakt (48 × 48 mm · 20 Karten/Blatt · Toner-spar)</h4>
        <div className="pdf-list">
          {bwPdfs.map((pdf) => (
            <div key={pdf.name} className="pdf-item bw-item">
              <FileText size={19} className="pdf-icon-bw" />
              <div className="pdf-info flex-1">
                <strong>{pdf.title}</strong>
                <div className="muted-xs">{pdf.meta}</div>
                <code className="pdf-filename">print/{pdf.name}</code>
              </div>
              <a
                href={`./print/${pdf.name}`}
                download={pdf.name}
                className="btn btn-secondary btn-sm"
              >
                <Download size={14} />
                <span>PDF</span>
              </a>
            </div>
          ))}
        </div>

        <h4 className="pdf-group-title">Farb-Edition Klassisch (65 × 65 mm · 12 Karten/Blatt)</h4>
        <div className="pdf-list">
          {colorPdfs.map((pdf) => (
            <div key={pdf.name} className="pdf-item">
              <FileText size={19} className="pdf-icon" />
              <div className="pdf-info flex-1">
                <strong>{pdf.title}</strong>
                <div className="muted-xs">{pdf.meta}</div>
                <code className="pdf-filename">print/{pdf.name}</code>
              </div>
              <a
                href={`./print/${pdf.name}`}
                download={pdf.name}
                className="btn btn-gold-outline btn-sm"
              >
                <Download size={14} />
                <span>PDF</span>
              </a>
            </div>
          ))}
        </div>

        <div className="print-tips-box">
          <h4><Scissors size={16} /> Drucktipps für perfektes Duplex</h4>
          <ul>
            <li><strong>Skalierung:</strong> Unbedingt <strong>100 % / Tatsächliche Größe</strong> wählen (nicht „An Seite anpassen“).</li>
            <li><strong>Beidseitig:</strong> Option <strong>„Über lange Kante wenden“</strong> — alle Rückseiten sind bereits exakt gespiegelt.</li>
            <li><strong>Testdruck:</strong> Erst Seite 1 &amp; 2 drucken und kurz gegen das Licht halten!</li>
          </ul>
        </div>
      </section>

      <section className="glass-panel section-card no-print">
        <div className="section-header-row">
          <div>
            <h3>Direkt im Browser drucken</h3>
            <p className="muted-sm">
              {selectedCards.length} Karten · {sheets.length} A4-Blätter ({sheets.length * 2} Seiten) · {perSheet}/Blatt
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
          <button className={`pill ${printStyle === 'bw37' ? 'active' : ''}`} onClick={() => setPrintStyle('bw37')}>
            S/W Mini (37 mm)
          </button>
          <button className={`pill ${printStyle === 'bw48' ? 'active' : ''}`} onClick={() => setPrintStyle('bw48')}>
            S/W Kompakt (48 mm)
          </button>
          <button className={`pill ${printStyle === 'color65' ? 'active' : ''}`} onClick={() => setPrintStyle('color65')}>
            Farbe (65 mm)
          </button>
          <span className="pill-sep" />
          <button className={`pill ${deckMode === 'starter' ? 'active' : ''}`} onClick={() => setDeckMode('starter')}>
            Starter (120)
          </button>
          <button className={`pill ${deckMode === 'all' ? 'active' : ''}`} onClick={() => setDeckMode('all')}>
            Alle ({songs.length})
          </button>
          <button className={`pill ${deckMode === 'custom' ? 'active' : ''}`} onClick={() => setDeckMode('custom')}>
            Eigene ({customCount})
          </button>
        </div>

        <div className="filter-pills" style={{ marginTop: 6 }}>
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
            <div className={`preview-sample front-sample ${printStyle !== 'color65' ? 'is-bw' : ''} ${printStyle === 'bw37' ? 'is-mini-prev' : ''}`}>
              <div className="p-brand">HIMMELHITS</div>
              {qrMap[selectedCards[0].id] && (
                <img src={qrMap[selectedCards[0].id]} alt="QR Vorschau" className="p-qr" />
              )}
              {printStyle === 'color65' && <div className="p-hint">SCANNEN &amp; RATEN</div>}
              <div className="p-num">#{String(selectedCards[0].cardNumber).padStart(3, '0')}</div>
            </div>

            <div
              className={`preview-sample back-sample ${printStyle !== 'color65' ? 'is-bw' : ''} ${printStyle === 'bw37' ? 'is-mini-prev' : ''}`}
              style={printStyle === 'color65' ? { borderColor: ERA_BY_ID[selectedCards[0].era].color } : undefined}
            >
              <div
                className="p-back-header"
                style={printStyle === 'color65' ? { background: ERA_BY_ID[selectedCards[0].era].color } : undefined}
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

      {/* Print-only A4 duplex sheets */}
      <div className="print-only-sheets">
        {sheets.map((sheet, sIdx) => {
          const padded: (WorshipSong | null)[] = [...sheet];
          while (padded.length < perSheet) padded.push(null);
          const mirrored = getMirroredSheet(sheet);
          const isMini = printStyle === 'bw37';
          const isBw = printStyle === 'bw48' || isMini;
          const gridClass = isMini ? 'a4-grid-mini' : isBw ? 'a4-grid-bw' : 'a4-grid';
          const cardSizeClass = isMini ? 'is-bw37' : isBw ? 'is-bw48' : '';

          return (
            <Fragment key={sIdx}>
              <div className={`a4-sheet ${isMini ? 'is-mini' : ''}`}>
                <div className={gridClass}>
                  {padded.map((song, i) => (
                    <div key={i} className={`print-card ${cardSizeClass}`}>
                      {song && (
                        <div className={isMini ? 'pc-inner-front-mini' : isBw ? 'pc-inner-front-bw' : 'pc-inner-front'}>
                          <div className={isMini ? 'pc-brand-mini' : 'pc-brand'}>HIMMELHITS</div>
                          {qrMap[song.id] && <img src={qrMap[song.id]} alt={song.id} className={isMini ? 'pc-qr-mini' : isBw ? 'pc-qr-bw' : 'pc-qr'} />}
                          {!isBw && <div className="pc-sub">SCANNEN &amp; RATEN</div>}
                          <div className={isMini ? 'pc-num-mini' : isBw ? 'pc-num-bw' : 'pc-num'}>#{String(song.cardNumber).padStart(3, '0')}</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className={`a4-sheet ${isMini ? 'is-mini' : ''}`}>
                <div className={gridClass}>
                  {mirrored.map((song, i) => {
                    const em = song ? ERA_BY_ID[song.era] : null;
                    return (
                      <div key={i} className={`print-card ${cardSizeClass}`}>
                        {song && em && (
                          <div
                            className={isMini ? 'pc-inner-back-mini' : isBw ? 'pc-inner-back-bw' : 'pc-inner-back'}
                            style={!isBw ? { borderColor: em.color } : undefined}
                          >
                            <div
                              className={isMini ? 'pc-back-top-mini' : isBw ? 'pc-back-top-bw' : 'pc-back-top'}
                              style={!isBw ? { background: em.color } : undefined}
                            >
                              {em.label.toUpperCase()} · {song.language.toUpperCase()}
                            </div>
                            <div className={isMini ? 'pc-year-mini' : isBw ? 'pc-year-bw' : 'pc-year'}>{song.year}</div>
                            <div className={isMini ? 'pc-divider-mini' : isBw ? 'pc-divider-bw' : 'pc-divider'} />
                            <div className={isMini ? 'pc-title-mini' : isBw ? 'pc-title-bw' : 'pc-title'}>{song.title}</div>
                            <div className={isMini ? 'pc-artist-mini' : isBw ? 'pc-artist-bw' : 'pc-artist'}>{song.artist}</div>
                            <div className={isMini ? 'pc-foot-mini' : 'pc-foot'}>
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
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
