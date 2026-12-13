import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { TIME_ZONE_TERRITORIES } from '../src/date-time/time-zone-territories.ts';

const manifestPath = fileURLToPath(new URL('../package.json', import.meta.url));
const currentManifest = await readFile(manifestPath, 'utf8');
const manifest = JSON.parse(currentManifest);
const settings = manifest.contributes.configuration.properties;
const timeZones = ['UTC', ...Object.keys(TIME_ZONE_TERRITORIES)];

const mainClock = settings['ownClock.timeZone'];
mainClock.enum = ['', ...timeZones];
mainClock.enumItemLabels = ['System time zone'];

settings['ownClock.extraTimeZones'].items.enum = timeZones;
const [statusBarName, statusBarObject] = settings['ownClock.statusBarTimeZones'].items.anyOf;
statusBarName.enum = timeZones;
statusBarObject.properties.timeZone.enum = timeZones;

const prettierConfig = await resolveConfig(manifestPath);
const updatedManifest = await format(JSON.stringify(manifest), {
  ...prettierConfig,
  filepath: manifestPath,
});

if (currentManifest !== updatedManifest) {
  if (process.argv.includes('--check')) {
    process.exitCode = 1;
    console.error('Time zone settings are out of sync. Run pnpm run sync:time-zones.');
  } else {
    await writeFile(manifestPath, updatedManifest);
  }
}
