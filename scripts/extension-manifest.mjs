import { readFile, stat } from 'node:fs/promises';

async function loadTerritories() {
  // Node caches imports by URL. Reload the table only when its source changes during watch.
  const source = new URL('../src/date-time/time-zone-territories.ts', import.meta.url);
  source.searchParams.set('mtime', String((await stat(source)).mtimeMs));
  return (await import(source.href)).TIME_ZONE_TERRITORIES;
}

export async function createExtensionManifest() {
  const [packageJson, contributesJson, settingsJson, territories] = await Promise.all([
    readFile(new URL('../package.json', import.meta.url), 'utf8'),
    readFile(new URL('../manifest/contributes.json', import.meta.url), 'utf8'),
    readFile(new URL('../manifest/settings.json', import.meta.url), 'utf8'),
    loadTerritories(),
  ]);
  const { scripts, devDependencies, packageManager, ...manifest } = JSON.parse(packageJson);
  const configuration = JSON.parse(settingsJson);
  const settings = configuration.properties;
  const timeZones = ['UTC', ...Object.keys(territories)];

  settings['ownClock.timeZone'].enum = ['', ...timeZones];
  const [zoneName, zoneObject] = settings['ownClock.timeZones'].items.anyOf;
  zoneName.enum = timeZones;
  zoneObject.properties.timeZone.enum = timeZones;

  manifest.contributes = { ...JSON.parse(contributesJson), configuration };
  return manifest;
}
