import { readFile } from 'node:fs/promises';
import { TIME_ZONE_TERRITORIES } from '../src/date-time/time-zone-territories.ts';

export async function createExtensionManifest() {
  const [packageJson, settingsJson] = await Promise.all([
    readFile(new URL('../package.json', import.meta.url), 'utf8'),
    readFile(new URL('../manifest/settings.json', import.meta.url), 'utf8'),
  ]);
  const { scripts, devDependencies, packageManager, ...manifest } = JSON.parse(packageJson);
  const configuration = JSON.parse(settingsJson);
  const settings = configuration.properties;
  const timeZones = ['UTC', ...Object.keys(TIME_ZONE_TERRITORIES)];

  settings['ownClock.timeZone'].enum = ['', ...timeZones];
  settings['ownClock.extraTimeZones'].items.enum = timeZones;
  const [zoneName, zoneObject] = settings['ownClock.statusBarTimeZones'].items.anyOf;
  zoneName.enum = timeZones;
  zoneObject.properties.timeZone.enum = timeZones;

  manifest.contributes.configuration = configuration;
  return manifest;
}
