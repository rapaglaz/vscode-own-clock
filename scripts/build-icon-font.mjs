// Builds images/clock.ttf: the font of the built-in icon, with only the Lucide glyph clock-3.
// The output is committed, so that the normal build needs neither this script nor lucide-static.
// Run it again after an update of lucide-static: pnpm build:icon-font
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import svg2ttf from 'svg2ttf';

const ICON = 'clock-3';
const OUTPUT = new URL('../images/clock.ttf', import.meta.url);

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

// Metrics as in lucide.svg: 1000 units per em, the glyph is between the baseline and 1000.
const singleGlyphFont = `<svg xmlns="http://www.w3.org/2000/svg"><defs>
<font id="own-clock" horiz-adv-x="1000">
<font-face font-family="own-clock" units-per-em="1000" ascent="1000" descent="0" />
<missing-glyph horiz-adv-x="0" />
${glyph}
</font></defs></svg>`;

// A fixed timestamp instead of the current time, so that the same input gives the same file and
// a new run of the script does not change the committed font.
const ttf = Buffer.from(svg2ttf(singleGlyphFont, { version: 'Version 1.0', ts: 0 }).buffer);
await writeFile(OUTPUT, ttf);

// manifest/contributes.json references the glyph by this code point in icons.
console.log(`${ICON}: U+${codepoint.toUpperCase()}, ${ttf.length} bytes`);
