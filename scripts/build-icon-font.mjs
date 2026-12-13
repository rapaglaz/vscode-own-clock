// Builds images/clock.ttf: the font of the built-in icon, with only the Lucide glyph clock-3.
// The output is committed, so that the normal build needs neither this script nor lucide-static.
// Run it again after an update of lucide-static: pnpm build:icon-font
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import svg2ttf from 'svg2ttf';

const ICON = 'clock-3';
const OUTPUT = new URL('../images/clock.ttf', import.meta.url);

// Lucide fills almost the whole em box, so the glyph looks too big in the status bar. Codicons
// use 873.3 per 1000 units (`error`, `info`, `circle-slash` in codicon.ttf of VS Code 1.150), but
// the stroke of Lucide is heavier and the icon stands next to the small digits of the clock, so
// 700 was chosen after a check in the status bar (800 was still too big).
const TARGET_SIZE = 700;
// clock-3 on the 24 grid: circle with r=10 plus half of the stroke of 2 on each side.
const LUCIDE_CONTENT_SIZE = (1000 * 22) / 24;
const CENTER = 500;
const SCALE = TARGET_SIZE / LUCIDE_CONTENT_SIZE;

const require = createRequire(import.meta.url);

// The SVG font is the source and not lucide.ttf, because harfbuzz (subset-font) rejects
// lucide.ttf. A new SVG font with one glyph also drops the ligatures of all other icons.
const svgFont = await readFile(require.resolve('lucide-static/font/lucide.svg'), 'utf8');
const glyph = svgFont.match(new RegExp(`<glyph\\s+glyph-name="${ICON}"[^>]*/>`))?.[0];
if (glyph === undefined) {
  throw new Error(`lucide-static has no glyph ${ICON}.`);
}
const codepoint = glyph.match(/unicode="&#x([0-9A-Fa-f]+);"/)?.[1];
if (codepoint === undefined) {
  throw new Error(`The glyph ${ICON} has no single code point.`);
}

/**
 * Scales the path around the center of the em box. Every number can get the same formula,
 * because the center is the same on both axes and absolute M, L and C commands have only
 * coordinates. Other commands, for example relative ones, would need other math.
 */
function scalePath(path) {
  const commands = new Set(path.match(/[A-Za-z]/g));
  const unsupported = [...commands].filter(command => !'MLCZ'.includes(command));
  if (unsupported.length > 0) {
    throw new Error(`The glyph ${ICON} has unsupported path commands: ${unsupported.join(' ')}.`);
  }
  return path.replace(/-?\d+(\.\d+)?/g, number =>
    String(Math.round((CENTER + (Number(number) - CENTER) * SCALE) * 100) / 100),
  );
}

const scaledGlyph = glyph.replace(/ d="([^"]*)"/, (_, path) => ` d="${scalePath(path)}"`);

// Metrics as in lucide.svg: 1000 units per em, the glyph is between the baseline and 1000.
const singleGlyphFont = `<svg xmlns="http://www.w3.org/2000/svg"><defs>
<font id="own-clock" horiz-adv-x="1000">
<font-face font-family="own-clock" units-per-em="1000" ascent="1000" descent="0" />
<missing-glyph horiz-adv-x="0" />
${scaledGlyph}
</font></defs></svg>`;

// A fixed timestamp instead of the current time, so that the same input gives the same file and
// a new run of the script does not change the committed font.
const ttf = Buffer.from(svg2ttf(singleGlyphFont, { version: 'Version 1.0', ts: 0 }).buffer);
await writeFile(OUTPUT, ttf);

// package.json references the glyph by this code point in contributes.icons.
console.log(`${ICON}: U+${codepoint.toUpperCase()}, ${ttf.length} bytes`);
