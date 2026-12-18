import type { EnrichedSong, LayoutConfig } from '../types.js';
import { qrPathFragment } from './qr.js';

const PAGE_SIZES_IN: Record<LayoutConfig['pageSize'], { width: number; height: number }> = {
  letter: { width: 8.5, height: 11 },
  a4: { width: 210 / 25.4, height: 297 / 25.4 },
};

const DPI = 96; // SVG user units -> px, matches typical browser print scaling

interface Geometry {
  pageWidthPx: number;
  pageHeightPx: number;
  cardWidthPx: number;
  cardHeightPx: number;
  marginPx: number;
  gutterPx: number;
  columns: number;
  rows: number;
  perPage: number;
}

function computeGeometry(layout: LayoutConfig): Geometry {
  const page = PAGE_SIZES_IN[layout.pageSize];
  const pageWidthPx = page.width * DPI;
  const pageHeightPx = page.height * DPI;
  const marginPx = layout.marginIn * DPI;
  const gutterPx = layout.gutterIn * DPI;
  const { columns, rows } = layout;

  const cardWidthPx = (pageWidthPx - 2 * marginPx - (columns - 1) * gutterPx) / columns;
  const cardHeightPx = (pageHeightPx - 2 * marginPx - (rows - 1) * gutterPx) / rows;

  return {
    pageWidthPx,
    pageHeightPx,
    cardWidthPx,
    cardHeightPx,
    marginPx,
    gutterPx,
    columns,
    rows,
    perPage: columns * rows,
  };
}

function cardOrigin(geo: Geometry, row: number, col: number): { x: number; y: number } {
  return {
    x: geo.marginPx + col * (geo.cardWidthPx + geo.gutterPx),
    y: geo.marginPx + row * (geo.cardHeightPx + geo.gutterPx),
  };
}

function mirroredPosition(
  row: number,
  col: number,
  geo: Geometry,
  flipAxis: LayoutConfig['flipAxis'],
): { row: number; col: number } {
  if (flipAxis === 'long-edge') {
    return { row, col: geo.columns - 1 - col };
  }
  return { row: geo.rows - 1 - row, col };
}

// Rough per-character width heuristic (fraction of font size) — good enough for
// print layout without a real text-measurement engine.
const CHAR_WIDTH_FACTOR = 0.55;

function wrapText(text: string, maxWidthPx: number, fontSizePx: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    const widthPx = candidate.length * fontSizePx * CHAR_WIDTH_FACTOR;
    if (widthPx > maxWidthPx && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);

  if (lines.length <= maxLines) return lines;

  const truncated = lines.slice(0, maxLines);
  const last = truncated[maxLines - 1];
  truncated[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1)}…` : `${last}…`;
  return truncated;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Approximate Helvetica ascent as a fraction of font-size, used to convert a
// box's top edge into a first-line baseline for <text y="...">.
const ASCENT_FACTOR = 0.8;
const LINE_HEIGHT_FACTOR = 1.25;

interface TextBlock {
  top: number;
  bottom: number;
  firstBaseline: number;
  lineHeight: number;
}

function stackBlock(top: number, fontSize: number, lineCount: number): TextBlock {
  const lineHeight = fontSize * LINE_HEIGHT_FACTOR;
  return {
    top,
    bottom: top + lineHeight * lineCount,
    firstBaseline: top + fontSize * ASCENT_FACTOR,
    lineHeight,
  };
}

// Short L-shaped ticks at each card corner, offset by a small gap so they
// never touch the card's own content -- a standard print crop-mark, and a
// cleaner cut guide than a dashed box drawn around every single card.
function cornerTicks(x0: number, y0: number, w: number, h: number): string {
  const gap = 3;
  const len = 10;
  const corners: { cx: number; cy: number; dx: 1 | -1; dy: 1 | -1 }[] = [
    { cx: x0, cy: y0, dx: -1, dy: -1 },
    { cx: x0 + w, cy: y0, dx: 1, dy: -1 },
    { cx: x0, cy: y0 + h, dx: -1, dy: 1 },
    { cx: x0 + w, cy: y0 + h, dx: 1, dy: 1 },
  ];

  const lines = corners.flatMap(({ cx, cy, dx, dy }) => [
    `<line x1="${cx + dx * gap}" y1="${cy}" x2="${cx + dx * (gap + len)}" y2="${cy}" />`,
    `<line x1="${cx}" y1="${cy + dy * gap}" x2="${cx}" y2="${cy + dy * (gap + len)}" />`,
  ]);

  return `<g stroke="#555" stroke-width="1" stroke-linecap="square">${lines.join('')}</g>`;
}

function renderInfoCard(song: EnrichedSong, geo: Geometry): string {
  const w = geo.cardWidthPx;
  const h = geo.cardHeightPx;
  const padding = w * 0.1;
  const baseTitleSize = h * 0.13;
  const baseArtistSize = h * 0.1;
  const baseYearSize = h * 0.17;
  // Ring must fit the year's text width, not just a fixed fraction of card
  // height, or 4-digit years collide with the stroke (bold digits run wide).
  const baseYearRingDiameter = Math.max(h * 0.3, baseYearSize * (String(song.year).length * 0.62 + 0.7));
  const baseGapAfterArtist = h * 0.03;
  const baseGapBeforeYear = h * 0.06;
  const availableHeight = h - 2 * padding;

  const titleLines = wrapText(song.title, w - 2 * padding, baseTitleSize, 2);
  const artistLines = wrapText(song.artist, w - 2 * padding, baseArtistSize, 2);

  // Stack every block at the base sizes first to see how tall the group
  // would be, then scale everything down together if it wouldn't fit --
  // otherwise cards with a 2-line title AND a 2-line artist overflow past
  // the card boundary into the row below instead of shrinking to fit.
  const unscaledHeight =
    stackBlock(0, baseTitleSize, titleLines.length).lineHeight * titleLines.length +
    baseGapAfterArtist +
    stackBlock(0, baseArtistSize, artistLines.length).lineHeight * artistLines.length +
    baseGapBeforeYear +
    baseYearRingDiameter;
  const scale = Math.min(1, availableHeight / unscaledHeight);

  const titleSize = baseTitleSize * scale;
  const artistSize = baseArtistSize * scale;
  const yearSize = baseYearSize * scale;
  const yearRingDiameter = baseYearRingDiameter * scale;
  const gapAfterArtist = baseGapAfterArtist * scale;
  const gapBeforeYear = baseGapBeforeYear * scale;

  const titleBlock = stackBlock(0, titleSize, titleLines.length);
  const artistBlock = stackBlock(titleBlock.bottom + gapAfterArtist, artistSize, artistLines.length);
  const yearRingTop = artistBlock.bottom + gapBeforeYear;
  const groupHeight = yearRingTop + yearRingDiameter;

  const offsetY = padding + Math.max(0, (availableHeight - groupHeight) / 2);

  const titleTspans = titleLines
    .map((line, i) => `<tspan x="${w / 2}" dy="${i === 0 ? 0 : titleBlock.lineHeight}">${escapeXml(line)}</tspan>`)
    .join('');
  const artistTspans = artistLines
    .map((line, i) => `<tspan x="${w / 2}" dy="${i === 0 ? 0 : artistBlock.lineHeight}">${escapeXml(line)}</tspan>`)
    .join('');

  const yearCenterY = offsetY + yearRingTop + yearRingDiameter / 2;

  return `
    ${cornerTicks(0, 0, w, h)}
    <text x="${w / 2}" y="${offsetY + titleBlock.firstBaseline}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${titleSize}" fill="#111">${titleTspans}</text>
    <text x="${w / 2}" y="${offsetY + artistBlock.firstBaseline}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="400" font-size="${artistSize}" fill="#444">${artistTspans}</text>
    <circle cx="${w / 2}" cy="${yearCenterY}" r="${yearRingDiameter / 2}" fill="none" stroke="#111" stroke-width="2.5" />
    <text x="${w / 2}" y="${yearCenterY}" text-anchor="middle" dominant-baseline="central" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="${yearSize}" fill="#111">${song.year}</text>
  `;
}

async function renderQrCard(song: EnrichedSong, geo: Geometry, redirectBaseUrl: string | undefined): Promise<string> {
  const w = geo.cardWidthPx;
  const h = geo.cardHeightPx;
  const side = Math.min(w, h) * 0.8;
  const offsetX = (w - side) / 2;
  const offsetY = (h - side) / 2;
  const framePad = side * 0.06;

  if (!song.url) {
    return `
      ${cornerTicks(0, 0, w, h)}
      <text x="${w / 2}" y="${h / 2}" text-anchor="middle" dominant-baseline="central" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${h * 0.08}" fill="#c00">NO LINK FOUND</text>
    `;
  }

  const qrTarget = redirectBaseUrl ? `${redirectBaseUrl.replace(/\/$/, '')}/r/${song.id}` : song.url;
  const { path, size } = await qrPathFragment(qrTarget);
  const scale = side / size;

  return `
    ${cornerTicks(0, 0, w, h)}
    <rect x="${offsetX - framePad}" y="${offsetY - framePad}" width="${side + 2 * framePad}" height="${side + 2 * framePad}" fill="none" stroke="#111" stroke-width="2.5" />
    <g transform="translate(${offsetX}, ${offsetY}) scale(${scale})">
      <rect x="0" y="0" width="${size}" height="${size}" fill="white" />
      <path d="${path}" fill="black" />
    </g>
  `;
}

function svgWrapper(geo: Geometry, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${geo.pageWidthPx / DPI}in" height="${geo.pageHeightPx / DPI}in" viewBox="0 0 ${geo.pageWidthPx} ${geo.pageHeightPx}">
  <rect x="0" y="0" width="${geo.pageWidthPx}" height="${geo.pageHeightPx}" fill="white" />
${body}
</svg>`;
}

export interface PageSheets {
  pageIndex: number;
  infoSvg: string;
  qrSvg: string;
}

export async function buildSheets(
  songs: EnrichedSong[],
  layout: LayoutConfig,
  redirectBaseUrl?: string,
): Promise<PageSheets[]> {
  const geo = computeGeometry(layout);
  const pages: PageSheets[] = [];

  for (let pageStart = 0; pageStart < songs.length; pageStart += geo.perPage) {
    const pageSongs = songs.slice(pageStart, pageStart + geo.perPage);
    const infoParts: string[] = [];
    const qrParts: string[] = [];

    for (let i = 0; i < pageSongs.length; i++) {
      const song = pageSongs[i];
      const row = Math.floor(i / geo.columns);
      const col = i % geo.columns;
      const { x, y } = cardOrigin(geo, row, col);

      infoParts.push(`<g transform="translate(${x}, ${y})">${renderInfoCard(song, geo)}</g>`);

      const backPos = mirroredPosition(row, col, geo, layout.flipAxis);
      const backOrigin = cardOrigin(geo, backPos.row, backPos.col);
      const qrBody = await renderQrCard(song, geo, redirectBaseUrl);
      qrParts.push(`<g transform="translate(${backOrigin.x}, ${backOrigin.y})">${qrBody}</g>`);
    }

    pages.push({
      pageIndex: pageStart / geo.perPage,
      infoSvg: svgWrapper(geo, infoParts.join('\n')),
      qrSvg: svgWrapper(geo, qrParts.join('\n')),
    });
  }

  return pages;
}
