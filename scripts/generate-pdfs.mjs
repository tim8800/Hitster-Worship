import fs from 'node:fs/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { ERA_DEFINITIONS } from './curated-songs.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SONGS_PATH = path.join(ROOT, 'src', 'data', 'songs.json');
const PRINT_DIR = path.join(ROOT, 'print');

// Exact millimeter to PDF point conversion
const MM = 72 / 25.4;

// A4 Portrait (210 × 297 mm)
const PAGE_W = 210 * MM;
const PAGE_H = 297 * MM;

// Classic square card dimensions: 65 × 65 mm, 3 cols × 4 rows = 12 cards / sheet
const CARD_SIZE = 65 * MM;
const COLS = 3;
const ROWS = 4;
const PER_PAGE = COLS * ROWS;

const GRID_W = COLS * CARD_SIZE; // 195 mm
const GRID_H = ROWS * CARD_SIZE; // 260 mm
const MARGIN_X = (PAGE_W - GRID_W) / 2; // 7.5 mm
const MARGIN_Y = (PAGE_H - GRID_H) / 2; // 18.5 mm

const ERA_MAP = Object.fromEntries(ERA_DEFINITIONS.map((e) => [e.id, e]));

const NAVY = '#101629';
const GOLD = '#c88f18';
const GOLD_LIGHT = '#f2d080';
const CREAM = '#faf8f2';
const INK = '#161b2e';
const MUTED = '#5a6175';
const SITE_URL = 'https://tim8800.github.io/himmelhits/';
const SITE_LABEL = 'tim8800.github.io/himmelhits';

function drawCropMarks(doc, color = '#b8bcc9') {
  doc.save();
  doc.strokeColor(color).lineWidth(0.35);

  const gap = 1.6 * MM;
  const len = 4.2 * MM;

  // Vertical column guides in top & bottom outer margins
  for (let c = 0; c <= COLS; c++) {
    const x = MARGIN_X + c * CARD_SIZE;
    // Top
    doc.moveTo(x, MARGIN_Y - gap - len).lineTo(x, MARGIN_Y - gap).stroke();
    // Bottom
    doc.moveTo(x, MARGIN_Y + GRID_H + gap).lineTo(x, MARGIN_Y + GRID_H + gap + len).stroke();
  }

  // Horizontal row guides in left & right outer margins
  for (let r = 0; r <= ROWS; r++) {
    const y = MARGIN_Y + r * CARD_SIZE;
    // Left
    doc.moveTo(MARGIN_X - gap - len, y).lineTo(MARGIN_X - gap, y).stroke();
    // Right
    doc.moveTo(MARGIN_X + GRID_W + gap, y).lineTo(MARGIN_X + GRID_W + gap + len, y).stroke();
  }

  // Very faint grid cut lines for easy scissor cutting
  doc.strokeColor('#dfe2ea').lineWidth(0.25).dash(2, { space: 2 });
  for (let c = 0; c <= COLS; c++) {
    const x = MARGIN_X + c * CARD_SIZE;
    doc.moveTo(x, MARGIN_Y).lineTo(x, MARGIN_Y + GRID_H).stroke();
  }
  for (let r = 0; r <= ROWS; r++) {
    const y = MARGIN_Y + r * CARD_SIZE;
    doc.moveTo(MARGIN_X, y).lineTo(MARGIN_X + GRID_W, y).stroke();
  }
  doc.undash();
  doc.restore();
}

function drawQrVector(doc, text, cx, cy, size) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const modules = qr.modules.size;
  const quiet = 1; // small clean quiet zone; surrounded by white box
  const total = modules + quiet * 2;
  const cell = size / total;
  const startX = cx - size / 2;
  const startY = cy - size / 2;

  doc.save();
  doc.fillColor('#ffffff').rect(startX, startY, size, size).fill();
  doc.fillColor(NAVY);
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (qr.modules.get(row, col)) {
        doc.rect(
          startX + (col + quiet) * cell,
          startY + (row + quiet) * cell,
          cell + 0.08,
          cell + 0.08
        ).fill();
      }
    }
  }
  doc.restore();
}

function drawSmallCross(doc, x, y, arm, color) {
  doc.save();
  doc.fillColor(color);
  const t = arm * 0.28;
  doc.rect(x - t / 2, y - arm * 0.85, t, arm * 1.9).fill();
  doc.rect(x - arm * 0.65, y - arm * 0.28, arm * 1.3, t).fill();
  doc.restore();
}

function drawFrontCard(doc, song, x, y) {
  const pad = 3.6 * MM;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerS = CARD_SIZE - pad * 2;

  // Tintensparender cremefarbener Kartenhintergrund mit edlem Doppelrahmen (100% spoilerfrei!)
  doc.save();
  doc.fillColor(CREAM).rect(x, y, CARD_SIZE, CARD_SIZE).fill();

  // Outer elegant navy frame
  doc
    .roundedRect(innerX, innerY, innerS, innerS, 3.2 * MM)
    .lineWidth(1.35)
    .strokeColor(NAVY)
    .stroke();

  // Inner subtle gold hairline
  doc
    .roundedRect(innerX + 1.4 * MM, innerY + 1.4 * MM, innerS - 2.8 * MM, innerS - 2.8 * MM, 2.2 * MM)
    .lineWidth(0.55)
    .strokeColor(GOLD)
    .stroke();

  // Subtle top brand bar (identical across ALL eras — zero spoilers!)
  const cx = x + CARD_SIZE / 2;
  drawSmallCross(doc, cx - 18.5 * MM, y + 8.9 * MM, 2.1 * MM, GOLD);
  drawSmallCross(doc, cx + 18.5 * MM, y + 8.9 * MM, 2.1 * MM, GOLD);

  doc
    .font('Helvetica-Bold')
    .fontSize(7.2)
    .fillColor(NAVY)
    .text('HIMMELHITS', x + 4 * MM, y + 7.2 * MM, {
      width: CARD_SIZE - 8 * MM,
      align: 'center',
      characterSpacing: 0.9,
    });

  // Crisp vector QR code containing ONLY the card ID (e.g. "WH-001")
  const qrSize = 35 * MM;
  const qrCy = y + CARD_SIZE / 2 - 0.3 * MM;

  // Thin gold frame around QR container
  doc
    .roundedRect(cx - qrSize / 2 - 1.2 * MM, qrCy - qrSize / 2 - 1.2 * MM, qrSize + 2.4 * MM, qrSize + 2.4 * MM, 1.8 * MM)
    .fillColor('#ffffff')
    .fill()
    .lineWidth(0.6)
    .strokeColor('#dfd5be')
    .stroke();

  drawQrVector(doc, song.id, cx, qrCy, qrSize);

  // Bottom line: Scan hint + card number (never leaks era/year!)
  const cardLabel = `#${String(song.cardNumber).padStart(3, '0')}`;
  doc
    .font('Helvetica')
    .fontSize(6.1)
    .fillColor(MUTED)
    .text('SCANNEN & RATEN', x + 5 * MM, y + CARD_SIZE - 11.4 * MM, {
      width: CARD_SIZE - 10 * MM,
      align: 'center',
      characterSpacing: 0.7,
    });

  doc
    .font('Helvetica-Bold')
    .fontSize(7.8)
    .fillColor(GOLD)
    .text(cardLabel, x + 5 * MM, y + CARD_SIZE - 8.4 * MM, {
      width: CARD_SIZE - 10 * MM,
      align: 'center',
    });

  doc.restore();
}

function fitTextSize(doc, text, maxWidth, startSize, minSize, font = 'Helvetica-Bold', maxLines = 2) {
  let size = startSize;
  doc.font(font);
  while (size > minSize) {
    doc.fontSize(size);
    const h = doc.heightOfString(text, { width: maxWidth, align: 'center', lineGap: 0.6 });
    const lineH = doc.currentLineHeight(false) + 0.6;
    if (h <= lineH * maxLines + 1.5) return size;
    size -= 0.4;
  }
  return minSize;
}

function drawBackCard(doc, song, x, y) {
  const era = ERA_MAP[song.era] || ERA_DEFINITIONS[3];
  const pad = 3.6 * MM;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerS = CARD_SIZE - pad * 2;
  const contentW = innerS - 6 * MM;
  const contentX = innerX + 3 * MM;

  doc.save();
  doc.fillColor('#ffffff').rect(x, y, CARD_SIZE, CARD_SIZE).fill();

  // Subtle era-tinted card body with crisp colored border
  doc
    .roundedRect(innerX, innerY, innerS, innerS, 3.2 * MM)
    .fillColor(era.light)
    .fill()
    .lineWidth(1.45)
    .strokeColor(era.color)
    .stroke();

  // Top colored header band (shows era on answer side!)
  doc.save();
  doc.roundedRect(innerX, innerY, innerS, 9.2 * MM, 3.0 * MM).clip();
  doc.fillColor(era.color).rect(innerX, innerY, innerS, 9.2 * MM).fill();
  doc.restore();
  // Square off lower corners of header band
  doc.fillColor(era.color).rect(innerX, innerY + 5.2 * MM, innerS, 4.0 * MM).fill();

  // Language pill on top-left of header + era label centered/right
  doc
    .font('Helvetica-Bold')
    .fontSize(6.6)
    .fillColor('#ffffff')
    .text(`${era.label.toUpperCase()}  •  ${song.language.toUpperCase()}`, innerX + 2 * MM, innerY + 3.0 * MM, {
      width: innerS - 4 * MM,
      align: 'center',
      characterSpacing: 0.6,
    });

  // Huge, unmistakable YEAR
  doc
    .font('Helvetica-Bold')
    .fontSize(31)
    .fillColor(NAVY)
    .text(String(song.year), contentX, innerY + 13.0 * MM, {
      width: contentW,
      align: 'center',
    });

  // Gold divider under year
  const divY = innerY + 27.6 * MM;
  doc
    .moveTo(x + CARD_SIZE / 2 - 11 * MM, divY)
    .lineTo(x + CARD_SIZE / 2 + 11 * MM, divY)
    .lineWidth(0.9)
    .strokeColor(GOLD)
    .stroke();

  // Song title (auto-sized to fit cleanly up to 3 lines)
  const titleSize = fitTextSize(doc, song.title, contentW, 9.6, 6.8, 'Helvetica-Bold', 3);
  doc
    .font('Helvetica-Bold')
    .fontSize(titleSize)
    .fillColor(INK)
    .text(song.title, contentX, divY + 2.8 * MM, {
      width: contentW,
      align: 'center',
      lineGap: 0.7,
    });

  const afterTitleY = Math.min(doc.y + 1.2 * MM, innerY + innerS - 13.5 * MM);

  // Artist / Composer
  const artistSize = fitTextSize(doc, song.artist, contentW, 7.3, 5.8, 'Helvetica', 2);
  doc
    .font('Helvetica')
    .fontSize(artistSize)
    .fillColor(MUTED)
    .text(song.artist, contentX, afterTitleY, {
      width: contentW,
      align: 'center',
      lineGap: 0.5,
    });

  // Footer: card ID on right, era range on left
  doc
    .font('Helvetica')
    .fontSize(5.7)
    .fillColor('#7c8294')
    .text(era.range, innerX + 3 * MM, innerY + innerS - 5.8 * MM, {
      width: innerS / 2,
      align: 'left',
    });

  doc
    .font('Helvetica-Bold')
    .fontSize(6.2)
    .fillColor(era.color)
    .text(`#${String(song.cardNumber).padStart(3, '0')}`, innerX + innerS / 2 - 3 * MM, innerY + innerS - 6.0 * MM, {
      width: innerS / 2,
      align: 'right',
    });

  doc.restore();
}

function drawSheetMeta(doc, deckTitle, sheetNum, totalSheets, sideLabel) {
  doc.save();
  doc
    .font('Helvetica')
    .fontSize(6.8)
    .fillColor('#8a90a2')
    .text(
      `HimmelHits  •  ${deckTitle}  •  Blatt ${sheetNum}/${totalSheets}  •  ${sideLabel}`,
      MARGIN_X,
      6.2 * MM,
      { width: GRID_W, align: 'center' }
    );

  doc
    .font('Helvetica')
    .fontSize(6.2)
    .fillColor('#9aa0b0')
    .text(
      sideLabel.includes('Vorderseite')
        ? 'Druckeinstellung: 100 % Skalierung (Tatsächliche Größe)  •  Beidseitig über LANGE KANTE wenden'
        : 'Gespiegelte Lösungsseite (Duplex: Lange Kante wenden)  •  65 × 65 mm Kartenformat',
      MARGIN_X,
      PAGE_H - 9.8 * MM,
      { width: GRID_W, align: 'center' }
    );
  doc.restore();
}

async function generateCardDeckPdf(filename, deckTitle, cards) {
  const outPath = path.join(PRINT_DIR, filename);
  const doc = new PDFDocument({
    size: [PAGE_W, PAGE_H],
    margin: 0,
    autoFirstPage: false,
    info: {
      Title: `HimmelHits — ${deckTitle}`,
      Author: 'HimmelHits',
      Subject: 'Druckfertige 65×65 mm A4-Duplex-Spielkarten',
    },
  });

  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const totalSheets = Math.ceil(cards.length / PER_PAGE);

  for (let sheet = 0; sheet < totalSheets; sheet++) {
    const slice = cards.slice(sheet * PER_PAGE, (sheet + 1) * PER_PAGE);

    // ODD PAGE: Front (QR Codes — 100% spoiler-free)
    doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
    drawSheetMeta(doc, deckTitle, sheet + 1, totalSheets, 'Vorderseite (QR)');
    drawCropMarks(doc);

    for (let i = 0; i < slice.length; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const x = MARGIN_X + col * CARD_SIZE;
      const y = MARGIN_Y + row * CARD_SIZE;
      drawFrontCard(doc, slice[i], x, y);
    }

    // EVEN PAGE: Back (Answer — HORIZONTALLY MIRRORED for Duplex "Long-Edge Binding")
    doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
    drawSheetMeta(doc, deckTitle, sheet + 1, totalSheets, 'Rückseite (Lösung)');
    drawCropMarks(doc);

    for (let i = 0; i < slice.length; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const mirroredCol = COLS - 1 - col;
      const x = MARGIN_X + mirroredCol * CARD_SIZE;
      const y = MARGIN_Y + row * CARD_SIZE;
      drawBackCard(doc, slice[i], x, y);
    }
  }

  doc.end();
  const buf = await done;
  await fs.writeFile(outPath, buf);
  console.log(`  [PDF] ${filename} — ${cards.length} Karten, ${totalSheets * 2} Seiten (${(buf.length / 1024).toFixed(0)} KB)`);
}

async function generateRulesAndTokensPdf(totalSongs) {
  const outPath = path.join(PRINT_DIR, 'HimmelHits-Regeln-und-Tokens-A4.pdf');
  const doc = new PDFDocument({
    size: [PAGE_W, PAGE_H],
    margin: 0,
    autoFirstPage: false,
    info: {
      Title: 'HimmelHits — Spielregeln, Druckanleitung & Tokens',
      Author: 'HimmelHits',
    },
  });

  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  // PAGE 1: Spielregeln & Druckanleitung
  doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
  const m = 18 * MM;
  const w = PAGE_W - m * 2;

  // Header Banner
  doc.fillColor(NAVY).rect(0, 0, PAGE_W, 40 * MM).fill();
  doc.fillColor(GOLD).rect(0, 38.5 * MM, PAGE_W, 1.5 * MM).fill();

  doc
    .font('Helvetica-Bold')
    .fontSize(26)
    .fillColor('#ffffff')
    .text('HIMMELHITS', m, 11 * MM, { width: w, align: 'center', characterSpacing: 1.5 });
  doc
    .font('Helvetica')
    .fontSize(11)
    .fillColor(GOLD_LIGHT)
    .text(
      `Das christliche Musik-Zeitstrahlspiel  •  ${totalSongs} deutsche & englische Songs (1529–2026)`,
      m,
      23.5 * MM,
      { width: w, align: 'center' }
    );

  let y = 48 * MM;

  const sectionTitle = (title) => {
    doc.font('Helvetica-Bold').fontSize(12.5).fillColor(NAVY).text(title, m, y, { width: w });
    y += 5.8 * MM;
    doc.moveTo(m, y).lineTo(m + 42 * MM, y).lineWidth(1.5).strokeColor(GOLD).stroke();
    y += 3.5 * MM;
  };

  const body = (text, gap = 2.6) => {
    doc.font('Helvetica').fontSize(9.4).fillColor('#262b3b').text(text, m, y, { width: w, lineGap: 1.8 });
    y = doc.y + gap * MM;
  };

  const bullet = (lead, text) => {
    doc.font('Helvetica-Bold').fontSize(9.2).fillColor(NAVY).text(`•  ${lead}: `, m + 2 * MM, y, {
      width: w - 2 * MM,
      continued: true,
      lineGap: 1.6,
    });
    doc.font('Helvetica').fillColor('#262b3b').text(text);
    y = doc.y + 1.8 * MM;
  };

  sectionTitle('1. Vorbereitung');
  body(
    'Druckt das gewünschte Kartendeck (z. B. das Starter-Deck mit 120 ausgewogenen Karten) und schneidet die Karten entlang der Markierungen aus. Öffnet die HimmelHits-Website auf dem Smartphone (am besten mit Bluetooth-Box). Alle Karten liegen mit der QR-Seite nach oben als Nachziehstapel bereit.'
  );
  bullet('Startkarte', 'Jede Person bzw. jedes Team erhält eine zufällige Startkarte (Jahreszahl offen nach oben) als Beginn des eigenen Zeitstrahls.');
  bullet('Tokens', 'Jede Person / jedes Team startet mit 2 Worship-Tokens (aus Seite 2 ausschneidbar).');

  y += 2 * MM;
  sectionTitle('2. Spielablauf (Original-Modus)');
  bullet('QR scannen', 'Ein DJ / eine Spielleitung scannt den QR-Code der obersten Karte mit der HimmelHits-Website und drückt Play — 100 % spoilerfrei!');
  bullet('Einordnen', 'Ordne das Lied zeitlich in deinen eigenen Zeitstrahl ein (links = älter, rechts = neuer, oder dazwischen). Tipp: Es gilt das originale Entstehungs-/Erstveröffentlichungsjahr!');
  bullet('Dazwischenrufen (Token!)', 'Meint ein anderes Team, dass die Karte falsch liegt, kann es 1 Token abgeben und eine alternative Position nennen, bevor aufgelöst wird. Liegt es richtig, bekommt es die Karte!');
  bullet('Auflösen', 'Dreht die Karte um. Liegt sie korrekt zwischen den Nachbarkarten (gleiches Jahr zählt immer als richtig), bleibt sie im Zeitstrahl. Wer zuerst 10 Karten im Zeitstrahl hat, gewinnt!');
  bullet('Bonus-Token', 'Wer zusätzlich Titel UND Interpret / Komponist korrekt nennt, erhält 1 Worship-Token (max. 5). Mit 3 Tokens darf man eine neue Karte kaufen, ohne raten zu müssen.');

  y += 2 * MM;
  sectionTitle('3. Spielvarianten für die Jugendarbeit');
  bullet('Team-Battle', 'Perfekt für 8–30 Leute: Bildet 2–4 Gruppen. Jeder Tisch baut gemeinsam einen Zeitstrahl. Bei Gleichstand gewinnt das Team mit mehr Tokens.');
  bullet('Profi-Modus', 'Titel, Interpret UND exakte Jahreszahl (bzw. ±2 Jahre bei Klassikern) ansagen, bevor die Karte umgedreht wird.');
  bullet('Schnellrunde', 'Ohne Karten spielen: Im Tab „Spielen“ auf „Digital ziehen“ tippen und direkt am Smartphone spielen.');

  y += 2 * MM;
  sectionTitle('4. Epochen-Farbcodierung (nur auf der Lösungsseite)');
  const swatchW = w / ERA_DEFINITIONS.length;
  for (let i = 0; i < ERA_DEFINITIONS.length; i++) {
    const era = ERA_DEFINITIONS[i];
    const sx = m + i * swatchW;
    doc.roundedRect(sx, y, swatchW - 2.5 * MM, 11.5 * MM, 2 * MM).fillColor(era.color).fill();
    doc
      .font('Helvetica-Bold')
      .fontSize(7.6)
      .fillColor('#ffffff')
      .text(era.label.toUpperCase(), sx + 1.5 * MM, y + 2.3 * MM, { width: swatchW - 5.5 * MM, align: 'center' });
    doc
      .font('Helvetica')
      .fontSize(6.6)
      .fillColor('#f8fafc')
      .text(era.range, sx + 1.5 * MM, y + 6.3 * MM, { width: swatchW - 5.5 * MM, align: 'center' });
  }
  y += 16.5 * MM;

  // Print instructions box
  doc.roundedRect(m, y, w, 34 * MM, 3 * MM).fillColor(CREAM).fill().lineWidth(1).strokeColor(GOLD).stroke();
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(NAVY)
    .text('Druckanleitung für perfekte Duplex-Karten (65 × 65 mm)', m + 5 * MM, y + 4 * MM, { width: w - 10 * MM });
  doc
    .font('Helvetica')
    .fontSize(8.8)
    .fillColor('#262b3b')
    .text(
      '1. Papier: Empfohlen sind 200–300 g/m² weißer Karton (oder normales Papier + Laminierfolie).\n' +
        '2. Skalierung: UNBEDINGT auf „100 %“ bzw. „Tatsächliche Größe“ drucken (nicht „An Seite anpassen“!).\n' +
        '3. Beidseitig drucken: Einstellung „Über LANGE KANTE wenden“ wählen — die Lösungsseiten sind bereits passgenau gespiegelt.\n' +
        '4. Testdruck: Druckt zuerst nur Seite 1 & 2 zur Kontrolle. Falls euer Drucker 1–2 mm Versatz hat, sind die 3 mm Innenränder als Puffer eingeplant.',
      m + 5 * MM,
      y + 10.5 * MM,
      { width: w - 10 * MM, lineGap: 2.3 }
    );

  // Bottom bar on rules page: Website QR code (left) + Tim Sound credit logo (right)
  const footQr = 18 * MM;
  const footQrY = PAGE_H - 27 * MM;
  doc
    .roundedRect(m - 1 * MM, footQrY - 1 * MM, footQr + 2 * MM, footQr + 2 * MM, 1.4 * MM)
    .fillColor('#ffffff')
    .fill()
    .lineWidth(0.5)
    .strokeColor('#d5d9e2')
    .stroke();
  drawQrVector(doc, SITE_URL, m + footQr / 2, footQrY + footQr / 2, footQr);
  doc
    .font('Helvetica-Bold')
    .fontSize(7.4)
    .fillColor(NAVY)
    .text('Web-App direkt öffnen', m + footQr + 3.5 * MM, footQrY + 4.8 * MM, { width: 62 * MM });
  doc
    .font('Helvetica')
    .fontSize(6.6)
    .fillColor(MUTED)
    .text(SITE_LABEL, m + footQr + 3.5 * MM, footQrY + 8.6 * MM, { width: 62 * MM });

  try {
    const logoPath = path.join(ROOT, 'public', 'tim-sound-logo.png');
    await fs.access(logoPath);
    const footY = PAGE_H - 21 * MM;
    doc
      .font('Helvetica')
      .fontSize(7.6)
      .fillColor('#6b7280')
      .text('Erstellt für die Jugendarbeit von', m, footY + 3.2 * MM, {
        width: w - 30 * MM,
        align: 'right',
      });
    doc.image(logoPath, PAGE_W - m - 27 * MM, footY - 0.5 * MM, { width: 27 * MM });
  } catch {
    // logo optional
  }

  // PAGE 2: 24 Ausschneidbare Worship-Tokens (Ø 36 mm)
  doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
  doc
    .font('Helvetica-Bold')
    .fontSize(16)
    .fillColor(NAVY)
    .text('HIMMELHITS — TOKENS', m, 13 * MM, { width: w, align: 'center', characterSpacing: 1 });
  doc
    .font('Helvetica')
    .fontSize(8.8)
    .fillColor(MUTED)
    .text('24 ausschneidbare Spiel-Tokens (Ø 36 mm)  •  Auf dickerem Karton drucken oder laminieren', m, 20.5 * MM, {
      width: w,
      align: 'center',
    });

  const tCols = 4;
  const tRows = 6;
  const diameter = 36 * MM;
  const radius = diameter / 2;
  const gapX = 7 * MM;
  const gapY = 5.5 * MM;
  const tGridW = tCols * diameter + (tCols - 1) * gapX;
  const tGridH = tRows * diameter + (tRows - 1) * gapY;
  const tStartX = (PAGE_W - tGridW) / 2;
  const tStartY = 30 * MM + (PAGE_H - 38 * MM - tGridH) / 2;

  for (let r = 0; r < tRows; r++) {
    for (let c = 0; c < tCols; c++) {
      const cx = tStartX + c * (diameter + gapX) + radius;
      const cy = tStartY + r * (diameter + gapY) + radius;

      // Dashed cut circle
      doc
        .circle(cx, cy, radius + 1.2 * MM)
        .lineWidth(0.45)
        .strokeColor('#c3c7d4')
        .dash(2.5, { space: 2 })
        .stroke()
        .undash();

      // Token body
      doc.circle(cx, cy, radius).fillColor(NAVY).fill();
      doc.circle(cx, cy, radius - 2 * MM).lineWidth(1.2).strokeColor(GOLD).stroke();
      doc.circle(cx, cy, radius - 4 * MM).lineWidth(0.4).strokeColor(GOLD_LIGHT).stroke();

      // Cross icon
      drawSmallCross(doc, cx, cy - 3.6 * MM, 4.2 * MM, GOLD);

      doc
        .font('Helvetica-Bold')
        .fontSize(6.8)
        .fillColor(GOLD_LIGHT)
        .text('WORSHIP', cx - radius, cy + 3.2 * MM, { width: diameter, align: 'center', characterSpacing: 0.7 });
      doc
        .font('Helvetica-Bold')
        .fontSize(6.2)
        .fillColor('#ffffff')
        .text('TOKEN', cx - radius, cy + 6.3 * MM, { width: diameter, align: 'center', characterSpacing: 1.0 });
    }
  }

  doc.end();
  const buf = await done;
  await fs.writeFile(outPath, buf);
  console.log(`  [PDF] HimmelHits-Regeln-und-Tokens-A4.pdf — 2 Seiten (${(buf.length / 1024).toFixed(0)} KB)`);
}

async function drawBwCompactFrontCard(doc, song, x, y, size) {
  const pad = 2.0 * MM;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerS = size - pad * 2;
  const cx = x + size / 2;

  doc.save();
  // Pure white background — ultra toner/ink saving!
  doc.fillColor('#ffffff').rect(x, y, size, size).fill();

  // Thin crisp black border (zero solid fill!)
  doc
    .roundedRect(innerX, innerY, innerS, innerS, 2.2 * MM)
    .lineWidth(0.75)
    .strokeColor('#111111')
    .stroke();

  doc
    .font('Helvetica-Bold')
    .fontSize(5.4)
    .fillColor('#111111')
    .text('HIMMELHITS', x + 2.5 * MM, y + 4.3 * MM, {
      width: size - 5 * MM,
      align: 'center',
      characterSpacing: 0.65,
    });

  // Crisp vector QR code containing the EXACT SAME UNCHANGED card ID (e.g. "WH-001")
  const qrSize = 26 * MM;
  const qrCy = y + size / 2 - 0.1 * MM;

  doc
    .roundedRect(cx - qrSize / 2 - 0.9 * MM, qrCy - qrSize / 2 - 0.9 * MM, qrSize + 1.8 * MM, qrSize + 1.8 * MM, 1.2 * MM)
    .lineWidth(0.35)
    .strokeColor('#aaaaaa')
    .stroke();

  drawQrVector(doc, song.id, cx, qrCy, qrSize);

  // Card number bottom (identical across all eras — 100% spoiler-free!)
  doc
    .font('Helvetica-Bold')
    .fontSize(6.6)
    .fillColor('#111111')
    .text(`#${String(song.cardNumber).padStart(3, '0')}`, x + 3 * MM, y + size - 6.9 * MM, {
      width: size - 6 * MM,
      align: 'center',
    });

  doc.restore();
}

function drawBwCompactBackCard(doc, song, x, y, size) {
  const era = ERA_MAP[song.era] || ERA_DEFINITIONS[3];
  const pad = 2.0 * MM;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerS = size - pad * 2;
  const contentW = innerS - 4.2 * MM;
  const contentX = innerX + 2.1 * MM;

  doc.save();
  // Pure white background — zero solid dark fills!
  doc.fillColor('#ffffff').rect(x, y, size, size).fill();

  doc
    .roundedRect(innerX, innerY, innerS, innerS, 2.2 * MM)
    .lineWidth(0.8)
    .strokeColor('#111111')
    .stroke();

  // Thin top underline bar (outline style, saves toner!)
  doc
    .font('Helvetica-Bold')
    .fontSize(5.0)
    .fillColor('#222222')
    .text(`${era.label.toUpperCase()}  •  ${song.language.toUpperCase()}`, innerX + 1.5 * MM, innerY + 2.4 * MM, {
      width: innerS - 3 * MM,
      align: 'center',
      characterSpacing: 0.45,
    });

  doc
    .moveTo(innerX + 3 * MM, innerY + 6.4 * MM)
    .lineTo(innerX + innerS - 3 * MM, innerY + 6.4 * MM)
    .lineWidth(0.5)
    .strokeColor('#444444')
    .stroke();

  // Large bold black YEAR
  doc
    .font('Helvetica-Bold')
    .fontSize(23)
    .fillColor('#000000')
    .text(String(song.year), contentX, innerY + 8.6 * MM, {
      width: contentW,
      align: 'center',
    });

  const divY = innerY + 19.6 * MM;
  doc
    .moveTo(x + size / 2 - 8 * MM, divY)
    .lineTo(x + size / 2 + 8 * MM, divY)
    .lineWidth(0.6)
    .strokeColor('#000000')
    .stroke();

  const titleSize = fitTextSize(doc, song.title, contentW, 7.6, 5.4, 'Helvetica-Bold', 3);
  doc
    .font('Helvetica-Bold')
    .fontSize(titleSize)
    .fillColor('#111111')
    .text(song.title, contentX, divY + 2.0 * MM, {
      width: contentW,
      align: 'center',
      lineGap: 0.45,
    });

  const afterTitleY = Math.min(doc.y + 0.9 * MM, innerY + innerS - 10.2 * MM);
  const artistSize = fitTextSize(doc, song.artist, contentW, 5.8, 4.6, 'Helvetica', 2);
  doc
    .font('Helvetica')
    .fontSize(artistSize)
    .fillColor('#444444')
    .text(song.artist, contentX, afterTitleY, {
      width: contentW,
      align: 'center',
      lineGap: 0.35,
    });

  // Footer
  doc
    .font('Helvetica')
    .fontSize(4.7)
    .fillColor('#555555')
    .text(era.range, innerX + 2.2 * MM, innerY + innerS - 4.7 * MM, {
      width: innerS / 2,
      align: 'left',
    });

  doc
    .font('Helvetica-Bold')
    .fontSize(5.0)
    .fillColor('#111111')
    .text(`#${String(song.cardNumber).padStart(3, '0')}`, innerX + innerS / 2 - 2.2 * MM, innerY + innerS - 4.8 * MM, {
      width: innerS / 2,
      align: 'right',
    });

  doc.restore();
}

function drawGridCropMarks(doc, marginX, marginY, cols, rows, cardSize) {
  const gridW = cols * cardSize;
  const gridH = rows * cardSize;
  const gap = 1.6 * MM;
  const len = 4.2 * MM;

  doc.save();
  doc.strokeColor('#888888').lineWidth(0.35);

  for (let c = 0; c <= cols; c++) {
    const x = marginX + c * cardSize;
    doc.moveTo(x, marginY - gap - len).lineTo(x, marginY - gap).stroke();
    doc.moveTo(x, marginY + gridH + gap).lineTo(x, marginY + gridH + gap + len).stroke();
  }
  for (let r = 0; r <= rows; r++) {
    const y = marginY + r * cardSize;
    doc.moveTo(marginX - gap - len, y).lineTo(marginX - gap, y).stroke();
    doc.moveTo(marginX + gridW + gap, y).lineTo(marginX + gridW + gap + len, y).stroke();
  }

  doc.strokeColor('#cccccc').lineWidth(0.22).dash(1.8, { space: 2 });
  for (let c = 0; c <= cols; c++) {
    const x = marginX + c * cardSize;
    doc.moveTo(x, marginY).lineTo(x, marginY + gridH).stroke();
  }
  for (let r = 0; r <= rows; r++) {
    const y = marginY + r * cardSize;
    doc.moveTo(marginX, y).lineTo(marginX + gridW, y).stroke();
  }
  doc.undash();
  doc.restore();
}

async function generateBwCompactDeckPdf(filename, deckTitle, cards) {
  const outPath = path.join(PRINT_DIR, filename);
  const bwCard = 48 * MM;
  const bwCols = 4;
  const bwRows = 5;
  const bwPerPage = bwCols * bwRows; // 20 cards per sheet!
  const bwGridW = bwCols * bwCard; // 192 mm
  const bwGridH = bwRows * bwCard; // 240 mm
  const bwMarginX = (PAGE_W - bwGridW) / 2; // 9 mm
  const bwMarginY = (PAGE_H - bwGridH) / 2; // 28.5 mm

  const doc = new PDFDocument({
    size: [PAGE_W, PAGE_H],
    margin: 0,
    autoFirstPage: false,
    info: {
      Title: `HimmelHits (S/W Kompakt) — ${deckTitle}`,
      Author: 'HimmelHits',
      Subject: 'Druckfreundliche 48×48 mm S/W A4-Duplex-Spielkarten (20 Karten pro Blatt)',
    },
  });

  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const totalSheets = Math.ceil(cards.length / bwPerPage);

  for (let sheet = 0; sheet < totalSheets; sheet++) {
    const slice = cards.slice(sheet * bwPerPage, (sheet + 1) * bwPerPage);

    // ODD PAGE: Front (QR Codes — identical IDs WH-001..WH-315!)
    doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
    doc
      .font('Helvetica')
      .fontSize(6.6)
      .fillColor('#555555')
      .text(
        `HimmelHits (S/W Kompakt 48×48 mm)  •  ${deckTitle}  •  Blatt ${sheet + 1}/${totalSheets}  •  Vorderseite (QR)`,
        bwMarginX,
        11 * MM,
        { width: bwGridW, align: 'center' }
      );
    doc
      .font('Helvetica')
      .fontSize(6.0)
      .fillColor('#666666')
      .text(
        'Druckeinstellung: 100 % Skalierung (Tatsächliche Größe)  •  Beidseitig über LANGE KANTE wenden  •  Kompatibel mit allen Decks',
        bwMarginX,
        PAGE_H - 15 * MM,
        { width: bwGridW, align: 'center' }
      );
    drawGridCropMarks(doc, bwMarginX, bwMarginY, bwCols, bwRows, bwCard);

    for (let i = 0; i < slice.length; i++) {
      const col = i % bwCols;
      const row = Math.floor(i / bwCols);
      await drawBwCompactFrontCard(doc, slice[i], bwMarginX + col * bwCard, bwMarginY + row * bwCard, bwCard);
    }

    // EVEN PAGE: Back (Mirrored horizontally: col -> 3 - col for Long-Edge Duplex!)
    doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
    doc
      .font('Helvetica')
      .fontSize(6.6)
      .fillColor('#555555')
      .text(
        `HimmelHits (S/W Kompakt 48×48 mm)  •  ${deckTitle}  •  Blatt ${sheet + 1}/${totalSheets}  •  Rückseite (Lösung)`,
        bwMarginX,
        11 * MM,
        { width: bwGridW, align: 'center' }
      );
    doc
      .font('Helvetica')
      .fontSize(6.0)
      .fillColor('#666666')
      .text(
        'Gespiegelte Lösungsseite (Duplex: Lange Kante wenden)  •  20 Karten pro A4-Blatt  •  Toner-/Tintenspar-Edition',
        bwMarginX,
        PAGE_H - 15 * MM,
        { width: bwGridW, align: 'center' }
      );
    drawGridCropMarks(doc, bwMarginX, bwMarginY, bwCols, bwRows, bwCard);

    for (let i = 0; i < slice.length; i++) {
      const col = i % bwCols;
      const row = Math.floor(i / bwCols);
      const mirroredCol = bwCols - 1 - col;
      drawBwCompactBackCard(doc, slice[i], bwMarginX + mirroredCol * bwCard, bwMarginY + row * bwCard, bwCard);
    }
  }

  doc.end();
  const buf = await done;
  await fs.writeFile(outPath, buf);
  console.log(`  [PDF S/W] ${filename} — ${cards.length} Karten, ${totalSheets * 2} Seiten (${(buf.length / 1024).toFixed(0)} KB)`);
}

async function generateBwRulesAndTokensPdf(totalSongs) {
  const outPath = path.join(PRINT_DIR, 'HimmelHits-SW-Regeln-und-Tokens-A4.pdf');
  const doc = new PDFDocument({
    size: [PAGE_W, PAGE_H],
    margin: 0,
    autoFirstPage: false,
    info: {
      Title: 'HimmelHits (S/W) — Spielregeln, Druckanleitung & Tokens',
      Author: 'HimmelHits',
    },
  });

  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  // PAGE 1: Pure Black & White rules (zero heavy fills!)
  doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
  const m = 18 * MM;
  const w = PAGE_W - m * 2;

  doc.roundedRect(m, 14 * MM, w, 24 * MM, 2.5 * MM).lineWidth(1.5).strokeColor('#111111').stroke();
  doc
    .font('Helvetica-Bold')
    .fontSize(24)
    .fillColor('#000000')
    .text('HIMMELHITS', m, 18.5 * MM, { width: w, align: 'center', characterSpacing: 1.4 });
  doc
    .font('Helvetica')
    .fontSize(9.6)
    .fillColor('#333333')
    .text(
      `Druckfreundliche S/W-Edition  •  ${totalSongs} deutsche & englische Songs (1529–2026)`,
      m,
      29.5 * MM,
      { width: w, align: 'center' }
    );

  let y = 46 * MM;
  const section = (title) => {
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#000000').text(title, m, y, { width: w });
    y += 5.4 * MM;
    doc.moveTo(m, y).lineTo(m + w, y).lineWidth(0.75).strokeColor('#222222').stroke();
    y += 3.2 * MM;
  };
  const bullet = (lead, text) => {
    doc.font('Helvetica-Bold').fontSize(9.2).fillColor('#000000').text(`•  ${lead}: `, m + 2 * MM, y, {
      width: w - 2 * MM,
      continued: true,
      lineGap: 1.6,
    });
    doc.font('Helvetica').fillColor('#222222').text(text);
    y = doc.y + 2.0 * MM;
  };

  section('1. Vorbereitung');
  bullet('Kartendeck drucken', 'Starter-Deck (120 Karten = nur 6 Blätter Duplex!) oder Komplett-Deck ausdrucken und entlang der Markierungen ausschneiden.');
  bullet('Kompatibilität', 'Alle QR-Codes (WH-001 bis WH-315) sind 100 % identisch zur Farb-Edition und bleiben bei allen künftigen Updates unverändert gültig.');
  bullet('Start', 'Jedes Team / jede Person erhält 1 offene Startkarte und 2 Worship-Tokens (Seite 2).');

  y += 2 * MM;
  section('2. Spielablauf');
  bullet('QR scannen', 'In der Website (Tab „Spielen“) den QR-Code scannen — die Musik läuft 100 % spoilerfrei.');
  bullet('Einordnen', 'Lied zeitlich in den eigenen Zeitstrahl einordnen (links = älter, rechts = neuer; es zählt das originale Erscheinungsjahr).');
  bullet('Dazwischenrufen (Token!)', 'Vor dem Auflösen kann ein anderes Team 1 Token abgeben und eine alternative Position nennen. Liegt es richtig, stiehlt es die Karte!');
  bullet('Auflösen & Bonus', 'Gleiches Jahr zählt immer als richtig. Titel + Interpret korrekt = +1 Token (max. 5). Mit 3 Tokens darf man eine freie Karte kaufen. Ziel: 10 Karten!');
  bullet('Komplett digital', 'Alternativ ohne Karten direkt im Tab „Digital“ spielen — mit interaktivem Zeitstrahl, Token-Steal, Song-Tausch und Kauf-Funktion.');

  y += 2 * MM;
  section('3. Druckanleitung (S/W Kompakt — 48 × 48 mm, 20 Karten/Blatt)');
  doc.roundedRect(m, y, w, 30 * MM, 2.5 * MM).lineWidth(0.9).strokeColor('#111111').stroke();
  doc
    .font('Helvetica')
    .fontSize(8.9)
    .fillColor('#111111')
    .text(
      '1. Skalierung: UNBEDINGT „100 % / Tatsächliche Größe“ drucken (nicht „An Seite anpassen“).\n' +
        '2. Beidseitig drucken: „Über LANGE KANTE wenden“ — alle Rückseiten sind exakt gespiegelt.\n' +
        '3. Spart ~85 % Tinte/Toner: reiner Weiß-Hintergrund, nur feine schwarze Konturen.\n' +
        '4. Papier: 160–250 g/m² Karton oder normales Papier + Laminierfolie.',
      m + 5 * MM,
      y + 4.5 * MM,
      { width: w - 10 * MM, lineGap: 2.5 }
    );

  // Bottom bar on S/W rules page: Website QR code (left) + Tim Sound credit logo (right)
  const swFootQr = 18 * MM;
  const swFootQrY = PAGE_H - 27 * MM;
  doc
    .roundedRect(m - 1 * MM, swFootQrY - 1 * MM, swFootQr + 2 * MM, swFootQr + 2 * MM, 1.4 * MM)
    .lineWidth(0.5)
    .strokeColor('#555555')
    .stroke();
  drawQrVector(doc, SITE_URL, m + swFootQr / 2, swFootQrY + swFootQr / 2, swFootQr);
  doc
    .font('Helvetica-Bold')
    .fontSize(7.4)
    .fillColor('#111111')
    .text('Web-App direkt öffnen', m + swFootQr + 3.5 * MM, swFootQrY + 4.8 * MM, { width: 62 * MM });
  doc
    .font('Helvetica')
    .fontSize(6.6)
    .fillColor('#444444')
    .text(SITE_LABEL, m + swFootQr + 3.5 * MM, swFootQrY + 8.6 * MM, { width: 62 * MM });

  try {
    const logoPath = path.join(ROOT, 'public', 'tim-sound-logo.png');
    await fs.access(logoPath);
    const footY = PAGE_H - 21 * MM;
    doc
      .font('Helvetica')
      .fontSize(7.6)
      .fillColor('#444444')
      .text('Erstellt für die Jugendarbeit von', m, footY + 3.2 * MM, {
        width: w - 30 * MM,
        align: 'right',
      });
    doc.image(logoPath, PAGE_W - m - 27 * MM, footY - 0.5 * MM, { width: 27 * MM });
  } catch {
    // logo optional
  }

  // PAGE 2: 24 Toner-saving Outline Tokens (Ø 36 mm)
  doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
  doc
    .font('Helvetica-Bold')
    .fontSize(15)
    .fillColor('#000000')
    .text('HIMMELHITS — S/W TOKENS', m, 13 * MM, { width: w, align: 'center', characterSpacing: 0.9 });
  doc
    .font('Helvetica')
    .fontSize(8.6)
    .fillColor('#444444')
    .text('24 druckfreundliche Spiel-Tokens (Ø 36 mm)  •  Null Vollflächen, spart Tinte & Toner', m, 20.5 * MM, {
      width: w,
      align: 'center',
    });

  const tCols = 4;
  const tRows = 6;
  const diameter = 36 * MM;
  const radius = diameter / 2;
  const gapX = 7 * MM;
  const gapY = 5.5 * MM;
  const tGridW = tCols * diameter + (tCols - 1) * gapX;
  const tGridH = tRows * diameter + (tRows - 1) * gapY;
  const tStartX = (PAGE_W - tGridW) / 2;
  const tStartY = 30 * MM + (PAGE_H - 38 * MM - tGridH) / 2;

  for (let r = 0; r < tRows; r++) {
    for (let c = 0; c < tCols; c++) {
      const cx = tStartX + c * (diameter + gapX) + radius;
      const cy = tStartY + r * (diameter + gapY) + radius;

      doc.circle(cx, cy, radius + 1.1 * MM).lineWidth(0.35).strokeColor('#aaaaaa').dash(2.2, { space: 2 }).stroke().undash();
      doc.circle(cx, cy, radius).lineWidth(1.3).strokeColor('#111111').stroke();
      doc.circle(cx, cy, radius - 2.3 * MM).lineWidth(0.45).strokeColor('#444444').stroke();
      drawSmallCross(doc, cx, cy - 3.6 * MM, 4.1 * MM, '#111111');
      doc
        .font('Helvetica-Bold')
        .fontSize(6.6)
        .fillColor('#111111')
        .text('WORSHIP', cx - radius, cy + 3.2 * MM, { width: diameter, align: 'center', characterSpacing: 0.7 });
      doc
        .font('Helvetica-Bold')
        .fontSize(6.0)
        .fillColor('#333333')
        .text('TOKEN', cx - radius, cy + 6.3 * MM, { width: diameter, align: 'center', characterSpacing: 0.9 });
    }
  }

  doc.end();
  const buf = await done;
  await fs.writeFile(outPath, buf);
  console.log(`  [PDF S/W] HimmelHits-SW-Regeln-und-Tokens-A4.pdf — 2 Seiten (${(buf.length / 1024).toFixed(0)} KB)`);
}

function drawBwMiniFrontCard(doc, song, x, y, size) {
  const pad = 1.4 * MM;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerS = size - pad * 2;
  const cx = x + size / 2;

  doc.save();
  // Pure white background — ultra toner/ink saving!
  doc.fillColor('#ffffff').rect(x, y, size, size).fill();

  // Crisp thin black border (zero solid fill!)
  doc
    .roundedRect(innerX, innerY, innerS, innerS, 1.8 * MM)
    .lineWidth(0.6)
    .strokeColor('#111111')
    .stroke();

  doc
    .font('Helvetica-Bold')
    .fontSize(4.2)
    .fillColor('#111111')
    .text('HIMMELHITS', x + 1.8 * MM, y + 3.0 * MM, {
      width: size - 3.6 * MM,
      align: 'center',
      characterSpacing: 0.4,
    });

  // Crisp vector QR code containing the EXACT SAME UNCHANGED card ID (e.g. "WH-001")
  const qrSize = 20.5 * MM;
  const qrCy = y + size / 2 - 0.1 * MM;

  doc
    .roundedRect(cx - qrSize / 2 - 0.7 * MM, qrCy - qrSize / 2 - 0.7 * MM, qrSize + 1.4 * MM, qrSize + 1.4 * MM, 0.9 * MM)
    .lineWidth(0.3)
    .strokeColor('#b0b0b0')
    .stroke();

  drawQrVector(doc, song.id, cx, qrCy, qrSize);

  doc
    .font('Helvetica-Bold')
    .fontSize(5.4)
    .fillColor('#111111')
    .text(`#${String(song.cardNumber).padStart(3, '0')}`, x + 2 * MM, y + size - 5.4 * MM, {
      width: size - 4 * MM,
      align: 'center',
    });

  doc.restore();
}

function drawBwMiniBackCard(doc, song, x, y, size) {
  const era = ERA_MAP[song.era] || ERA_DEFINITIONS[3];
  const pad = 1.4 * MM;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerS = size - pad * 2;
  const contentW = innerS - 3.2 * MM;
  const contentX = innerX + 1.6 * MM;

  doc.save();
  doc.fillColor('#ffffff').rect(x, y, size, size).fill();

  doc
    .roundedRect(innerX, innerY, innerS, innerS, 1.8 * MM)
    .lineWidth(0.65)
    .strokeColor('#111111')
    .stroke();

  doc
    .font('Helvetica-Bold')
    .fontSize(4.0)
    .fillColor('#222222')
    .text(`${era.label.toUpperCase()} • ${song.language.toUpperCase()}`, innerX + 1 * MM, innerY + 1.8 * MM, {
      width: innerS - 2 * MM,
      align: 'center',
      characterSpacing: 0.3,
    });

  doc
    .moveTo(innerX + 2.2 * MM, innerY + 4.9 * MM)
    .lineTo(innerX + innerS - 2.2 * MM, innerY + 4.9 * MM)
    .lineWidth(0.4)
    .strokeColor('#555555')
    .stroke();

  // Prominent readable YEAR even at 37×37 mm
  doc
    .font('Helvetica-Bold')
    .fontSize(18.5)
    .fillColor('#000000')
    .text(String(song.year), contentX, innerY + 6.4 * MM, {
      width: contentW,
      align: 'center',
    });

  const divY = innerY + 15.2 * MM;
  doc
    .moveTo(x + size / 2 - 6 * MM, divY)
    .lineTo(x + size / 2 + 6 * MM, divY)
    .lineWidth(0.5)
    .strokeColor('#000000')
    .stroke();

  const titleSize = fitTextSize(doc, song.title, contentW, 6.2, 4.4, 'Helvetica-Bold', 3);
  doc
    .font('Helvetica-Bold')
    .fontSize(titleSize)
    .fillColor('#111111')
    .text(song.title, contentX, divY + 1.5 * MM, {
      width: contentW,
      align: 'center',
      lineGap: 0.35,
    });

  const afterTitleY = Math.min(doc.y + 0.6 * MM, innerY + innerS - 8.2 * MM);
  const artistSize = fitTextSize(doc, song.artist, contentW, 4.8, 3.9, 'Helvetica', 2);
  doc
    .font('Helvetica')
    .fontSize(artistSize)
    .fillColor('#444444')
    .text(song.artist, contentX, afterTitleY, {
      width: contentW,
      align: 'center',
      lineGap: 0.25,
    });

  doc
    .font('Helvetica')
    .fontSize(3.9)
    .fillColor('#666666')
    .text(era.range, innerX + 1.7 * MM, innerY + innerS - 3.8 * MM, {
      width: innerS / 2,
      align: 'left',
    });

  doc
    .font('Helvetica-Bold')
    .fontSize(4.1)
    .fillColor('#111111')
    .text(`#${String(song.cardNumber).padStart(3, '0')}`, innerX + innerS / 2 - 1.7 * MM, innerY + innerS - 3.9 * MM, {
      width: innerS / 2,
      align: 'right',
    });

  doc.restore();
}

async function generateBwMiniDeckPdf(filename, deckTitle, cards) {
  const outPath = path.join(PRINT_DIR, filename);
  const miniCard = 37 * MM;
  const miniCols = 5;
  const miniRows = 7;
  const miniPerPage = miniCols * miniRows; // 35 cards per sheet!
  const miniGridW = miniCols * miniCard; // 185 mm
  const miniGridH = miniRows * miniCard; // 259 mm
  const miniMarginX = (PAGE_W - miniGridW) / 2; // 12.5 mm
  const miniMarginY = (PAGE_H - miniGridH) / 2; // 19 mm

  const doc = new PDFDocument({
    size: [PAGE_W, PAGE_H],
    margin: 0,
    autoFirstPage: false,
    info: {
      Title: `HimmelHits (S/W Mini 37×37 mm) — ${deckTitle}`,
      Author: 'HimmelHits',
      Subject: 'Ultra-sparsame 37×37 mm S/W A4-Duplex-Spielkarten (35 Karten pro Blatt)',
    },
  });

  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const totalSheets = Math.ceil(cards.length / miniPerPage);

  for (let sheet = 0; sheet < totalSheets; sheet++) {
    const slice = cards.slice(sheet * miniPerPage, (sheet + 1) * miniPerPage);

    // ODD PAGE: Front (QR Codes — IDENTICAL IDs WH-001..WH-315!)
    doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
    doc
      .font('Helvetica')
      .fontSize(6.4)
      .fillColor('#555555')
      .text(
        `HimmelHits (S/W Mini 37×37 mm)  •  ${deckTitle}  •  Blatt ${sheet + 1}/${totalSheets}  •  Vorderseite (QR)`,
        miniMarginX,
        7.2 * MM,
        { width: miniGridW, align: 'center' }
      );
    doc
      .font('Helvetica')
      .fontSize(5.8)
      .fillColor('#666666')
      .text(
        'Druckeinstellung: 100 % Skalierung (Tatsächliche Größe)  •  Beidseitig über LANGE KANTE wenden  •  35 Karten/Blatt',
        miniMarginX,
        PAGE_H - 10.5 * MM,
        { width: miniGridW, align: 'center' }
      );
    drawGridCropMarks(doc, miniMarginX, miniMarginY, miniCols, miniRows, miniCard);

    for (let i = 0; i < slice.length; i++) {
      const col = i % miniCols;
      const row = Math.floor(i / miniCols);
      drawBwMiniFrontCard(doc, slice[i], miniMarginX + col * miniCard, miniMarginY + row * miniCard, miniCard);
    }

    // EVEN PAGE: Back (Mirrored horizontally: col -> 4 - col for Long-Edge Duplex!)
    doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
    doc
      .font('Helvetica')
      .fontSize(6.4)
      .fillColor('#555555')
      .text(
        `HimmelHits (S/W Mini 37×37 mm)  •  ${deckTitle}  •  Blatt ${sheet + 1}/${totalSheets}  •  Rückseite (Lösung)`,
        miniMarginX,
        7.2 * MM,
        { width: miniGridW, align: 'center' }
      );
    doc
      .font('Helvetica')
      .fontSize(5.8)
      .fillColor('#666666')
      .text(
        'Gespiegelte Lösungsseite (Duplex: Lange Kante wenden)  •  35 Karten/Blatt  •  Ultra-Spar-Edition',
        miniMarginX,
        PAGE_H - 10.5 * MM,
        { width: miniGridW, align: 'center' }
      );
    drawGridCropMarks(doc, miniMarginX, miniMarginY, miniCols, miniRows, miniCard);

    for (let i = 0; i < slice.length; i++) {
      const col = i % miniCols;
      const row = Math.floor(i / miniCols);
      const mirroredCol = miniCols - 1 - col;
      drawBwMiniBackCard(doc, slice[i], miniMarginX + mirroredCol * miniCard, miniMarginY + row * miniCard, miniCard);
    }
  }

  doc.end();
  const buf = await done;
  await fs.writeFile(outPath, buf);
  console.log(`  [PDF MINI] ${filename} — ${cards.length} Karten, ${totalSheets * 2} Seiten (${(buf.length / 1024).toFixed(0)} KB)`);
}

async function generateInfoCardsPdf() {
  const outPath = path.join(PRINT_DIR, 'HimmelHits-Erklaerkarten-A4-Duplex.pdf');
  const doc = new PDFDocument({
    size: [PAGE_W, PAGE_H],
    margin: 0,
    autoFirstPage: false,
    info: {
      Title: 'HimmelHits — Erklär- & Startkarten mit Website-QR-Code',
      Author: 'HimmelHits / Tim Sound',
      Subject: 'Passend zu 65×65 mm, 48×48 mm, 37×37 mm & Tischkarten (85×55 mm)',
    },
  });

  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  let hasLogo = false;
  const logoPath = path.join(ROOT, 'public', 'tim-sound-logo.png');
  try {
    await fs.access(logoPath);
    hasLogo = true;
  } catch {
    hasLogo = false;
  }

  const drawCutBox = (x, y, w, h) => {
    doc.save();
    doc.strokeColor('#c5c9d4').lineWidth(0.25).dash(2, { space: 2 }).rect(x, y, w, h).stroke().undash();
    doc.restore();
  };

  // Row specs (all horizontally centered on A4; back mirrors x -> PAGE_W - x - w!)
  const rows = [
    { kind: 'color65', count: 3, w: 65 * MM, h: 65 * MM, y: 24 * MM, label: 'Farbe Klassisch (3 × 65×65 mm)' },
    { kind: 'bw48', count: 4, w: 48 * MM, h: 48 * MM, y: 100 * MM, label: 'S/W Kompakt (4 × 48×48 mm)' },
    { kind: 'bw37', count: 5, w: 37 * MM, h: 37 * MM, y: 160 * MM, label: 'S/W Mini (5 × 37×37 mm)' },
    { kind: 'table', count: 2, w: 85 * MM, h: 55 * MM, y: 210 * MM, label: 'Tisch- / Box-Karten (2 × 85×55 mm)' },
  ];

  // PAGE 1: FRONTS (Website QR Code!)
  doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
  doc
    .font('Helvetica')
    .fontSize(7)
    .fillColor('#6b7280')
    .text(
      'HimmelHits  •  Erklär- & Startkarten mit Website-QR-Code  •  Vorderseite (QR)',
      10 * MM,
      8 * MM,
      { width: PAGE_W - 20 * MM, align: 'center' }
    );
  doc
    .font('Helvetica')
    .fontSize(6.2)
    .fillColor('#8a90a2')
    .text(
      'Druckeinstellung: 100 % Skalierung (Tatsächliche Größe)  •  Beidseitig über LANGE KANTE wenden  •  Passt zu allen 3 Kartendecks',
      10 * MM,
      PAGE_H - 12 * MM,
      { width: PAGE_W - 20 * MM, align: 'center' }
    );

  for (const row of rows) {
    const totalW = row.count * row.w;
    const startX = (PAGE_W - totalW) / 2;

    doc
      .font('Helvetica-Bold')
      .fontSize(6.2)
      .fillColor('#7c8294')
      .text(row.label, startX, row.y - 4.2 * MM, { width: totalW, align: 'left' });

    for (let i = 0; i < row.count; i++) {
      const x = startX + i * row.w;
      const y = row.y;
      drawCutBox(x, y, row.w, row.h);

      if (row.kind === 'color65') {
        const pad = 3.2 * MM;
        const innerS = row.w - pad * 2;
        const cx = x + row.w / 2;
        doc.fillColor(CREAM).rect(x, y, row.w, row.h).fill();
        doc.roundedRect(x + pad, y + pad, innerS, innerS, 3 * MM).lineWidth(1.3).strokeColor(NAVY).stroke();
        doc.roundedRect(x + pad + 1.3 * MM, y + pad + 1.3 * MM, innerS - 2.6 * MM, innerS - 2.6 * MM, 2.2 * MM).lineWidth(0.55).strokeColor(GOLD).stroke();
        doc.font('Helvetica-Bold').fontSize(7.4).fillColor(NAVY).text('HIMMELHITS', x + 4 * MM, y + 6.4 * MM, { width: row.w - 8 * MM, align: 'center', characterSpacing: 1.0 });
        doc.font('Helvetica-Bold').fontSize(5.4).fillColor(GOLD).text('APP & QR-SCANNER STARTEN', x + 4 * MM, y + 10.1 * MM, { width: row.w - 8 * MM, align: 'center', characterSpacing: 0.4 });
        const qrS = 31 * MM;
        const qrCy = y + 30.2 * MM;
        doc.roundedRect(cx - qrS / 2 - 1 * MM, qrCy - qrS / 2 - 1 * MM, qrS + 2 * MM, qrS + 2 * MM, 1.5 * MM).fillColor('#ffffff').fill().lineWidth(0.55).strokeColor('#dfd5be').stroke();
        drawQrVector(doc, SITE_URL, cx, qrCy, qrS);
        doc.font('Helvetica-Bold').fontSize(5.0).fillColor(NAVY).text(SITE_LABEL, x + 4 * MM, y + 48.2 * MM, { width: row.w - 8 * MM, align: 'center' });
        if (hasLogo) {
          doc.image(logoPath, cx - 8.5 * MM, y + 51.8 * MM, { width: 17 * MM });
        }
      } else if (row.kind === 'bw48') {
        const pad = 2.0 * MM;
        const innerS = row.w - pad * 2;
        const cx = x + row.w / 2;
        doc.fillColor('#ffffff').rect(x, y, row.w, row.h).fill();
        doc.roundedRect(x + pad, y + pad, innerS, innerS, 2.1 * MM).lineWidth(0.8).strokeColor('#111111').stroke();
        doc.font('Helvetica-Bold').fontSize(5.6).fillColor('#111111').text('HIMMELHITS', x + 2 * MM, y + 4.0 * MM, { width: row.w - 4 * MM, align: 'center', characterSpacing: 0.7 });
        doc.font('Helvetica-Bold').fontSize(4.2).fillColor('#444444').text('APP STARTEN', x + 2 * MM, y + 6.9 * MM, { width: row.w - 4 * MM, align: 'center', characterSpacing: 0.4 });
        const qrS = 23.5 * MM;
        const qrCy = y + 22.8 * MM;
        doc.roundedRect(cx - qrS / 2 - 0.8 * MM, qrCy - qrS / 2 - 0.8 * MM, qrS + 1.6 * MM, qrS + 1.6 * MM, 1.0 * MM).lineWidth(0.35).strokeColor('#aaaaaa').stroke();
        drawQrVector(doc, SITE_URL, cx, qrCy, qrS);
        doc.font('Helvetica').fontSize(3.9).fillColor('#333333').text(SITE_LABEL, x + 2 * MM, y + 36.8 * MM, { width: row.w - 4 * MM, align: 'center' });
        if (hasLogo) {
          doc.image(logoPath, cx - 6.2 * MM, y + 39.2 * MM, { width: 12.4 * MM });
        }
      } else if (row.kind === 'bw37') {
        const pad = 1.4 * MM;
        const innerS = row.w - pad * 2;
        const cx = x + row.w / 2;
        doc.fillColor('#ffffff').rect(x, y, row.w, row.h).fill();
        doc.roundedRect(x + pad, y + pad, innerS, innerS, 1.7 * MM).lineWidth(0.65).strokeColor('#111111').stroke();
        doc.font('Helvetica-Bold').fontSize(4.3).fillColor('#111111').text('HIMMELHITS', x + 1.5 * MM, y + 2.8 * MM, { width: row.w - 3 * MM, align: 'center', characterSpacing: 0.4 });
        doc.font('Helvetica-Bold').fontSize(3.4).fillColor('#444444').text('APP STARTEN', x + 1.5 * MM, y + 5.0 * MM, { width: row.w - 3 * MM, align: 'center' });
        const qrS = 19.2 * MM;
        const qrCy = y + 17.6 * MM;
        doc.roundedRect(cx - qrS / 2 - 0.6 * MM, qrCy - qrS / 2 - 0.6 * MM, qrS + 1.2 * MM, qrS + 1.2 * MM, 0.8 * MM).lineWidth(0.3).strokeColor('#aaaaaa').stroke();
        drawQrVector(doc, SITE_URL, cx, qrCy, qrS);
        doc.font('Helvetica-Bold').fontSize(3.2).fillColor('#222222').text(SITE_LABEL, x + 1.2 * MM, y + 29.0 * MM, { width: row.w - 2.4 * MM, align: 'center' });
        doc.font('Helvetica').fontSize(3.1).fillColor('#555555').text('Rückseite: Kurzregeln', x + 1.2 * MM, y + 31.8 * MM, { width: row.w - 2.4 * MM, align: 'center' });
      } else if (row.kind === 'table') {
        const pad = 2.6 * MM;
        const innerW = row.w - pad * 2;
        const innerH = row.h - pad * 2;
        doc.fillColor(CREAM).rect(x, y, row.w, row.h).fill();
        doc.roundedRect(x + pad, y + pad, innerW, innerH, 2.8 * MM).lineWidth(1.25).strokeColor(NAVY).stroke();
        doc.roundedRect(x + pad + 1.1 * MM, y + pad + 1.1 * MM, innerW - 2.2 * MM, innerH - 2.2 * MM, 2.1 * MM).lineWidth(0.5).strokeColor(GOLD).stroke();
        const qrS = 35 * MM;
        const qrX = x + 6.5 * MM;
        const qrY = y + (row.h - qrS) / 2;
        doc.roundedRect(qrX - 1 * MM, qrY - 1 * MM, qrS + 2 * MM, qrS + 2 * MM, 1.5 * MM).fillColor('#ffffff').fill().lineWidth(0.5).strokeColor('#dfd5be').stroke();
        drawQrVector(doc, SITE_URL, qrX + qrS / 2, qrY + qrS / 2, qrS);

        const tx = qrX + qrS + 4.5 * MM;
        const tw = x + row.w - pad - 3 * MM - tx;
        doc.font('Helvetica-Bold').fontSize(11.5).fillColor(NAVY).text('HIMMELHITS', tx, y + 9.5 * MM, { width: tw, characterSpacing: 0.6 });
        doc.font('Helvetica-Bold').fontSize(6.2).fillColor(GOLD).text('CHRISTLICHES WORSHIP-SPIEL', tx, y + 16.0 * MM, { width: tw });
        doc.moveTo(tx, y + 20.5 * MM).lineTo(tx + 20 * MM, y + 20.5 * MM).lineWidth(0.8).strokeColor(GOLD).stroke();
        doc.font('Helvetica').fontSize(6.6).fillColor(INK).text('1. Handy-Kamera öffnen\n2. QR-Code scannen\n3. Sofort spoilerfrei spielen!', tx, y + 23.0 * MM, { width: tw, lineGap: 2.2 });
        doc.font('Helvetica-Bold').fontSize(5.0).fillColor(MUTED).text(SITE_LABEL, tx, y + 38.2 * MM, { width: tw });
        if (hasLogo) {
          doc.image(logoPath, tx, y + 41.2 * MM, { width: 17 * MM });
        }
      }
    }
  }

  // PAGE 2: BACKS (Short Rules — EXACTLY MIRRORED for Long-Edge Duplex!)
  doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
  doc
    .font('Helvetica')
    .fontSize(7)
    .fillColor('#6b7280')
    .text(
      'HimmelHits  •  Erklär- & Startkarten  •  Rückseite (Kurzregeln, gespiegelt)',
      10 * MM,
      8 * MM,
      { width: PAGE_W - 20 * MM, align: 'center' }
    );
  doc
    .font('Helvetica')
    .fontSize(6.2)
    .fillColor('#8a90a2')
    .text(
      'Gespiegelte Rückseite (Duplex: Lange Kante wenden)  •  Passt zu Farbe 65 mm, S/W 48 mm & S/W Mini 37 mm',
      10 * MM,
      PAGE_H - 12 * MM,
      { width: PAGE_W - 20 * MM, align: 'center' }
    );

  for (const row of rows) {
    const totalW = row.count * row.w;
    const startX = (PAGE_W - totalW) / 2;

    doc
      .font('Helvetica-Bold')
      .fontSize(6.2)
      .fillColor('#7c8294')
      .text(row.label, startX, row.y - 4.2 * MM, { width: totalW, align: 'left' });

    for (let i = 0; i < row.count; i++) {
      const frontX = startX + i * row.w;
      const x = PAGE_W - frontX - row.w; // Exact horizontal mirror across A4 sheet!
      const y = row.y;
      drawCutBox(x, y, row.w, row.h);

      if (row.kind === 'color65') {
        const pad = 3.2 * MM;
        const innerS = row.w - pad * 2;
        doc.fillColor('#ffffff').rect(x, y, row.w, row.h).fill();
        doc.roundedRect(x + pad, y + pad, innerS, innerS, 3 * MM).fillColor(CREAM).fill().lineWidth(1.3).strokeColor(NAVY).stroke();
        doc.save();
        doc.roundedRect(x + pad, y + pad, innerS, 8.8 * MM, 2.8 * MM).clip();
        doc.fillColor(NAVY).rect(x + pad, y + pad, innerS, 8.8 * MM).fill();
        doc.restore();
        doc.fillColor(NAVY).rect(x + pad, y + pad + 5.2 * MM, innerS, 3.6 * MM).fill();
        doc.font('Helvetica-Bold').fontSize(6.8).fillColor(GOLD_LIGHT).text("SO GEHT'S — REGELN", x + pad + 1 * MM, y + pad + 2.7 * MM, { width: innerS - 2 * MM, align: 'center', characterSpacing: 0.6 });

        doc.font('Helvetica').fontSize(6.1).fillColor(INK).text(
          '1. Start: 1 offene Karte + 2 Tokens pro Team.\n\n' +
            '2. Scannen: Song-QR mit der Web-App scannen & Play.\n\n' +
            '3. Einordnen: Vor, nach oder zwischen eigene Karten (Originaljahr!).\n\n' +
            '4. Token-Steal: Vor dem Auflösen 1 Token setzen & andere Lücke tippen.\n\n' +
            '5. Bonus & Sieg: Titel + Interpret = +1 Token. Ziel: 10 Karten!',
          x + pad + 3.2 * MM,
          y + pad + 11.8 * MM,
          { width: innerS - 6.4 * MM, lineGap: 0.85 }
        );
        doc.font('Helvetica-Bold').fontSize(4.7).fillColor(GOLD).text(SITE_LABEL, x + pad, y + row.h - pad - 4.8 * MM, { width: innerS, align: 'center' });
      } else if (row.kind === 'bw48') {
        const pad = 2.0 * MM;
        const innerS = row.w - pad * 2;
        doc.fillColor('#ffffff').rect(x, y, row.w, row.h).fill();
        doc.roundedRect(x + pad, y + pad, innerS, innerS, 2.1 * MM).lineWidth(0.8).strokeColor('#111111').stroke();
        doc.font('Helvetica-Bold').fontSize(5.0).fillColor('#000000').text("SO GEHT'S", x + pad + 1 * MM, y + pad + 2.2 * MM, { width: innerS - 2 * MM, align: 'center', characterSpacing: 0.5 });
        doc.moveTo(x + pad + 2.8 * MM, y + pad + 6.0 * MM).lineTo(x + row.w - pad - 2.8 * MM, y + pad + 6.0 * MM).lineWidth(0.5).strokeColor('#333333').stroke();
        doc.font('Helvetica').fontSize(4.9).fillColor('#111111').text(
          '1. Start: 1 Karte + 2 Tokens\n' +
            '2. Song-QR scannen & hören\n' +
            '3. Zeitlich einordnen (Jahr!)\n' +
            '4. Dazwischenrufen: 1 Token\n' +
            '5. Titel + Interpret = +1 Token\n' +
            '• Gleiches Jahr = richtig\n' +
            '• 3 Tokens = freie Karte\n' +
            '• Ziel: 10 Karten im Strahl!',
          x + pad + 2.6 * MM,
          y + pad + 8.3 * MM,
          { width: innerS - 5.2 * MM, lineGap: 1.55 }
        );
        doc.font('Helvetica-Bold').fontSize(3.9).fillColor('#444444').text(SITE_LABEL, x + pad, y + row.h - pad - 4.0 * MM, { width: innerS, align: 'center' });
      } else if (row.kind === 'bw37') {
        const pad = 1.4 * MM;
        const innerS = row.w - pad * 2;
        doc.fillColor('#ffffff').rect(x, y, row.w, row.h).fill();
        doc.roundedRect(x + pad, y + pad, innerS, innerS, 1.7 * MM).lineWidth(0.65).strokeColor('#111111').stroke();
        doc.font('Helvetica-Bold').fontSize(4.2).fillColor('#000000').text("SO GEHT'S", x + pad + 1 * MM, y + pad + 1.8 * MM, { width: innerS - 2 * MM, align: 'center', characterSpacing: 0.4 });
        doc.moveTo(x + pad + 2 * MM, y + pad + 4.8 * MM).lineTo(x + row.w - pad - 2 * MM, y + pad + 4.8 * MM).lineWidth(0.4).strokeColor('#444444').stroke();
        doc.font('Helvetica').fontSize(4.0).fillColor('#111111').text(
          '1. 1 Karte + 2 Tokens\n' +
            '2. QR scannen & hören\n' +
            '3. Jahr einordnen\n' +
            '4. Steal: 1 Token setzen\n' +
            '5. Titel+Artist = +1 Token\n' +
            '• 3 Tokens = 1 Karte\n' +
            '• Ziel: 10 Karten!',
          x + pad + 2.0 * MM,
          y + pad + 6.4 * MM,
          { width: innerS - 4.0 * MM, lineGap: 1.35 }
        );
        doc.font('Helvetica-Bold').fontSize(3.1).fillColor('#444444').text(SITE_LABEL, x + pad, y + row.h - pad - 3.3 * MM, { width: innerS, align: 'center' });
      } else if (row.kind === 'table') {
        const pad = 2.6 * MM;
        const innerW = row.w - pad * 2;
        const innerH = row.h - pad * 2;
        doc.fillColor('#ffffff').rect(x, y, row.w, row.h).fill();
        doc.roundedRect(x + pad, y + pad, innerW, innerH, 2.8 * MM).fillColor(CREAM).fill().lineWidth(1.25).strokeColor(NAVY).stroke();
        doc.save();
        doc.roundedRect(x + pad, y + pad, innerW, 9.0 * MM, 2.6 * MM).clip();
        doc.fillColor(NAVY).rect(x + pad, y + pad, innerW, 9.0 * MM).fill();
        doc.restore();
        doc.fillColor(NAVY).rect(x + pad, y + pad + 5.2 * MM, innerW, 3.8 * MM).fill();
        doc.font('Helvetica-Bold').fontSize(7.4).fillColor(GOLD_LIGHT).text('HIMMELHITS  •  KURZREGELN', x + pad, y + pad + 2.7 * MM, { width: innerW, align: 'center', characterSpacing: 0.7 });
        doc.font('Helvetica').fontSize(6.5).fillColor(INK).text(
          '• Start: Jedes Team startet mit 1 offenen Startkarte und 2 Tokens.\n' +
            '• Zug: QR-Code der obersten Karte scannen & spoilerfrei anhören.\n' +
            '• Einordnen: Links = älter, rechts = neuer (es zählt das Originaljahr; gleiches Jahr ist immer richtig!).\n' +
            '• Dazwischenrufen: Vor dem Auflösen 1 Token setzen & eine andere Lücke tippen. Stimmt sie, wird die Karte gestohlen!\n' +
            '• Bonus: Titel & Interpret korrekt = +1 Token (max. 5). Mit 3 Tokens eine freie Karte kaufen. Ziel: 10 Karten im Zeitstrahl!',
          x + pad + 4.0 * MM,
          y + pad + 11.8 * MM,
          { width: innerW - 8.0 * MM, lineGap: 1.6 }
        );
        doc.font('Helvetica-Bold').fontSize(5.0).fillColor(GOLD).text(`${SITE_LABEL}  •  Auch komplett digital spielbar!`, x + pad, y + row.h - pad - 4.8 * MM, { width: innerW, align: 'center' });
      }
    }
  }

  doc.end();
  const buf = await done;
  await fs.writeFile(outPath, buf);
  console.log(`  [PDF INFO] HimmelHits-Erklaerkarten-A4-Duplex.pdf — 14 Erklär-/Startkarten, 2 Seiten (${(buf.length / 1024).toFixed(0)} KB)`);
}

async function main() {
  await fs.mkdir(PRINT_DIR, { recursive: true });
  const raw = await fs.readFile(SONGS_PATH, 'utf8');
  const songs = JSON.parse(raw);

  console.log(`Generating print-ready PDFs (Color 65 mm, B/W Kompakt 48 mm & B/W Mini 37 mm) from ${songs.length} verified songs...`);

  const starter = songs.filter((s) => s.starterDeck);
  const deSongs = songs.filter((s) => s.language === 'de');
  const enSongs = songs.filter((s) => s.language === 'en');

  // Classic 65×65 mm Color Editions
  await generateCardDeckPdf('HimmelHits-Starter-Deck-120-A4-Duplex.pdf', 'Starter-Deck (120 Karten)', starter);
  await generateCardDeckPdf('HimmelHits-Komplett-A4-Duplex.pdf', `Komplett-Deck (${songs.length} Karten)`, songs);
  await generateCardDeckPdf('HimmelHits-Deutsch-A4-Duplex.pdf', `Deutsch (${deSongs.length} Karten)`, deSongs);
  await generateCardDeckPdf('HimmelHits-Englisch-A4-Duplex.pdf', `Englisch (${enSongs.length} Karten)`, enSongs);
  await generateRulesAndTokensPdf(songs.length);

  // Toner-saving 48×48 mm Black & White Compact Editions (IDENTICAL QR codes!)
  await generateBwCompactDeckPdf('HimmelHits-SW-Kompakt-Starter-120-A4-Duplex.pdf', 'Starter-Deck (120 Karten)', starter);
  await generateBwCompactDeckPdf('HimmelHits-SW-Kompakt-Komplett-A4-Duplex.pdf', `Komplett-Deck (${songs.length} Karten)`, songs);
  await generateBwCompactDeckPdf('HimmelHits-SW-Kompakt-Deutsch-A4-Duplex.pdf', `Deutsch (${deSongs.length} Karten)`, deSongs);
  await generateBwCompactDeckPdf('HimmelHits-SW-Kompakt-Englisch-A4-Duplex.pdf', `Englisch (${enSongs.length} Karten)`, enSongs);
  await generateBwRulesAndTokensPdf(songs.length);

  // Ultra-saving 37×37 mm Black & White Mini Editions (35 cards/sheet, IDENTICAL QR codes!)
  await generateBwMiniDeckPdf('HimmelHits-SW-Mini-Starter-120-A4-Duplex.pdf', 'Starter-Deck (120 Karten)', starter);
  await generateBwMiniDeckPdf('HimmelHits-SW-Mini-Komplett-A4-Duplex.pdf', `Komplett-Deck (${songs.length} Karten)`, songs);
  await generateBwMiniDeckPdf('HimmelHits-SW-Mini-Deutsch-A4-Duplex.pdf', `Deutsch (${deSongs.length} Karten)`, deSongs);
  await generateBwMiniDeckPdf('HimmelHits-SW-Mini-Englisch-A4-Duplex.pdf', `Englisch (${enSongs.length} Karten)`, enSongs);

  // Info & Start Cards with Website QR Code (matching ALL 3 sizes + table cards!)
  await generateInfoCardsPdf();

  console.log('\nAll 15 PDFs generated in ./print/');

  // Sync generated PDFs into public/print/ so the hosted website offers direct PDF downloads
  const publicPrintDir = path.join(ROOT, 'public', 'print');
  await fs.mkdir(publicPrintDir, { recursive: true });
  const files = await fs.readdir(PRINT_DIR);
  for (const f of files) {
    if (f.endsWith('.pdf')) {
      await fs.copyFile(path.join(PRINT_DIR, f), path.join(publicPrintDir, f));
    }
  }
  console.log('Synced 15 PDFs to ./public/print/ for direct website downloads.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
