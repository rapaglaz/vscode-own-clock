import { describe, expect, it } from 'vitest';
import { compileFormat } from '../date-time/format';
import { normalizeConfig, type RawConfig } from '../config/normalize';
import {
  resolveStatusBarZones,
  separatorColor,
  separatorPriority,
  zoneColor,
  zonePriority,
  zoneText,
  type ResolvedZone,
} from './zones';

// vitest.config.mts sets TZ=UTC, so local time is UTC here.
const SATURDAY_EVENING = new Date(2026, 11, 12, 22, 41, 7);

const config = (raw: RawConfig = {}) =>
  normalizeConfig({ locale: 'en-GB', hourCycle: '24h', timeZone: 'Europe/Berlin', ...raw });

const zone = (timeZone: string, label = '', format = '', color = '') => ({
  timeZone,
  label,
  format,
  color,
  weekStart: 'default' as const,
  showInStatusBar: true,
});

const resolved = (raw: ReturnType<typeof zone>): ResolvedZone => {
  const [result] = resolveStatusBarZones([raw]);
  if (result === undefined) {
    throw new Error(`Unknown time zone ${raw.timeZone}`);
  }
  return result;
};

describe('resolveStatusBarZones', () => {
  it('uses the city of the IANA name, the time preset and no own color as defaults', () => {
    // ICU can return an alias as the canonical name, here "America/Buenos_Aires"; the label is equal.
    expect(resolveStatusBarZones([zone('America/Argentina/Buenos_Aires')])).toEqual([
      expect.objectContaining({ label: 'Buenos Aires', format: compileFormat('time'), color: '' }),
    ]);
  });

  it.each([
    ['Europe/Kyiv', 'Kyiv'],
    ['Asia/Kolkata', 'Kolkata'],
    ['Asia/Kathmandu', 'Kathmandu'],
    [' america/montreal ', 'Montreal'],
    ['US/Eastern', 'Eastern'],
  ])(
    'keeps the configured label for %s while using the Intl zone for formatting',
    (name, label) => {
      const timeZone = new Intl.DateTimeFormat('en-US', { timeZone: name.trim() }).resolvedOptions()
        .timeZone;
      expect(resolved(zone(name))).toMatchObject({ timeZone, label });
    },
  );

  it('prefers a custom label over the configured city', () => {
    expect(resolved(zone('America/Montreal', ' YUL ')).label).toBe('YUL');
  });

  it('keeps label, format and color, trimmed', () => {
    expect(resolveStatusBarZones([zone('Asia/Tokyo', ' TYO ', ' HH:mm ', ' #4fc1ff ')])).toEqual([
      {
        timeZone: 'Asia/Tokyo',
        configuredName: 'Asia/Tokyo',
        label: 'TYO',
        format: compileFormat('HH:mm'),
        color: '#4fc1ff',
        firstDay: 7,
      },
    ]);
  });

  it('returns the canonical name for any letter case', () => {
    expect(resolveStatusBarZones([zone('europe/london')])[0]?.timeZone).toBe('Europe/London');
  });

  it('leaves out unknown and empty names and keeps the order of the others', () => {
    const zones = resolveStatusBarZones([
      zone('Asia/Tokyo'),
      zone('Mars/Olympus'),
      zone(''),
      zone('Europe/London'),
    ]);
    expect(zones.map(item => item.label)).toEqual(['Tokyo', 'London']);
  });

  it('keeps the time zone of the clock and duplicates, because the user lists them', () => {
    expect(resolveStatusBarZones([zone('UTC'), zone('UTC', 'Z')])).toHaveLength(2);
  });

  it.each([
    [' US/Eastern ', 7],
    ['Africa/Cairo', 6],
    ['Africa/Asmera', 1],
    ['Iceland', 7],
    ['UTC', 1],
  ])('uses the territory of %s for the first day of the week', (name, firstDay) => {
    expect(resolved(zone(name)).firstDay).toBe(firstDay);
  });
});

describe('zoneText', () => {
  it('returns label and time of the zone', () => {
    expect(zoneText(SATURDAY_EVENING, config(), resolved(zone('Europe/London')))).toBe(
      'London 22:41',
    );
    expect(zoneText(SATURDAY_EVENING, config(), resolved(zone('Asia/Tokyo', 'TYO')))).toBe(
      'TYO 07:41',
    );
  });

  it('uses the format of the zone, with names of the locale of the clock', () => {
    const tokyo = resolved(zone('Asia/Tokyo', '', 'ddd HH:mm'));
    expect(zoneText(SATURDAY_EVENING, config({ locale: 'de-DE' }), tokyo)).toBe('Tokyo So 07:41');
  });

  it('applies the hour cycle of the clock', () => {
    const newYork = resolved(zone('America/New_York', 'NY'));
    expect(
      zoneText(SATURDAY_EVENING, config({ locale: 'en-US', hourCycle: '12h' }), newYork),
    ).toMatch(/^NY 05:41\sPM$/);
  });
});

describe('zonePriority', () => {
  it('puts the zones right after the clock in the order of the setting', () => {
    const priorities = [0, 1, 2].map(index => zonePriority(-10_000, index));
    expect(priorities).toEqual([...priorities].sort((a, b) => b - a));
    expect(priorities[0]).toBeLessThan(-10_000);
  });

  it('stays above the next integer priority, so that other items do not come between', () => {
    expect(zonePriority(-10_000, 998)).toBeGreaterThan(-10_001);
    expect(zonePriority(10_000, 0)).toBeGreaterThan(9_999);
  });
});

describe('separatorPriority', () => {
  it('puts every separator between its zone and the item before it', () => {
    for (const index of [0, 1, 998]) {
      const separator = separatorPriority(-10_000, index);
      expect(separator).toBeLessThan(index === 0 ? -10_000 : zonePriority(-10_000, index - 1));
      expect(separator).toBeGreaterThan(zonePriority(-10_000, index));
    }
  });
});

describe('separatorColor', () => {
  const tokyo = resolved(zone('Asia/Tokyo', '', '', '#4fc1ff'));

  it('uses one color for every separator, also as a theme color id', () => {
    expect(separatorColor('#808080', tokyo, '#fff')).toBe('#808080');
    expect(separatorColor('statusBar.foreground', tokyo, '#fff')).toBe('statusBar.foreground');
  });

  it('keeps the color of the zone for an empty or invalid color', () => {
    expect(separatorColor('', tokyo, '#fff')).toBe('#4fc1ff');
    expect(separatorColor('#12', tokyo, '#fff')).toBe('#4fc1ff');
    expect(separatorColor('', resolved(zone('UTC')), '#9cdcfe')).toBe('#9cdcfe');
  });
});

describe('zoneColor', () => {
  it('prefers the color of the zone, also as a theme color id', () => {
    expect(zoneColor(resolved(zone('UTC', '', '', '#4fc1ff')), '#fff')).toBe('#4fc1ff');
    expect(zoneColor(resolved(zone('UTC', '', '', 'charts.blue')), '#fff')).toBe('charts.blue');
  });

  it('uses the color of the clock for an empty or invalid color', () => {
    expect(zoneColor(resolved(zone('UTC')), '#9cdcfe')).toBe('#9cdcfe');
    expect(zoneColor(resolved(zone('UTC', '', '', '#12')), '#9cdcfe')).toBe('#9cdcfe');
  });

  it('returns the empty color of the clock, so that the zone has the theme default', () => {
    expect(zoneColor(resolved(zone('UTC')), '')).toBe('');
  });
});
