import { describe, expect, it } from 'vitest';
import { normalizeConfig, type RawConfig } from '../config/normalize';
import { createTooltipRenderer, escapeMarkdown, resolveTooltipContext } from './tooltip';

const tooltipOnly = (...names: string[]) =>
  names.map(timeZone => ({ timeZone, showInStatusBar: false }));

// vitest.config.mts sets TZ=UTC, so local time is UTC here.
const SATURDAY_EVENING = new Date(2026, 11, 12, 22, 41, 7);

const tooltip = (raw: RawConfig = {}, date = SATURDAY_EVENING): string => {
  const config = normalizeConfig({ locale: 'en-US', ...raw });
  return createTooltipRenderer(date, resolveTooltipContext(config))();
};

describe('createTooltipRenderer', () => {
  it('keeps the header and month title aligned with the Gregorian grid', () => {
    const text = tooltip({ locale: 'en-US-u-ca-islamic' });
    expect(text).toContain('Saturday, December 12, 2026');
    expect(text).toContain('**December 2026**');
    expect(text).toContain('<b>12</b>');
  });

  it('starts with the long date, the week and the time zone with its offset', () => {
    const text = tooltip({ timeZone: 'Europe/Berlin' });
    expect(text).toMatch(
      /^#### <span style="color:var\(--vscode-charts-red\);">Saturday, December 12, 2026<\/span>\n\n/,
    );
    expect(text).toContain('Week 50 · Europe/Berlin \\(UTC\\+1\\)');
  });

  it('names the fallback zone when the configured zone is not in effect', () => {
    const config = normalizeConfig({ locale: 'en-US', timeZone: 'Europe/Kyiv' });
    const text = createTooltipRenderer(
      SATURDAY_EVENING,
      resolveTooltipContext(config, 'Asia/Tokyo'),
    )();
    expect(text).toContain('Week 50 · Asia/Tokyo \\(UTC\\+9\\)');
    expect(text).not.toContain('Kyiv');
  });

  it('names a renamed system zone with its current IANA name, not the name of ICU', () => {
    const config = normalizeConfig({ locale: 'en-US', timeZones: ['Asia/Tokyo'] });
    const render = createTooltipRenderer(
      SATURDAY_EVENING,
      resolveTooltipContext(config, 'Europe/Kiev'),
    );
    expect(render()).toContain('Week 50 · Europe/Kyiv \\(UTC\\+2\\)');
    const tokyo = render({ timeZone: 'Asia/Tokyo', firstDay: 1, configuredName: 'Asia/Tokyo' });
    expect(tokyo).toContain('$(globe) Kyiv</td>');
    expect(tokyo).not.toContain('Kiev');
  });

  it('shows the calendar of the month with today in the red of the theme', () => {
    const text = tooltip({ weekStart: 'monday' });
    expect(text).toContain('**December 2026**');
    const pad = (name: string): string => `&nbsp;&nbsp;${name}&nbsp;&nbsp;`;
    expect(text).toContain(
      `| ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(pad).join(' | ')} |`,
    );
    expect(text).toContain('| :---: | :---: | :---: | :---: | :---: | :---: | :---: |');
    expect(text).toContain('|  | 1 | 2 | 3 | 4 | 5 | 6 |');
    expect(text).toContain(
      '| 7 | 8 | 9 | 10 | 11 | <span style="color:var(--vscode-charts-red);"><b>12</b></span> | 13 |',
    );
    expect(text).not.toContain('`12`');
  });

  it('shows today in the hex color of a CSS color name', () => {
    expect(tooltip({ tooltipTodayColor: 'red' })).toContain(
      '<span style="color:#ff0000;"><b>12</b></span>',
    );
  });

  it('uses the color of the clock for today', () => {
    expect(tooltip({ color: '#9cdcfe' })).toContain(
      '<span style="color:#9cdcfe;"><b>12</b></span>',
    );
  });

  it('prefers the today color setting, also as a theme color id', () => {
    expect(tooltip({ color: '#9cdcfe', tooltipTodayColor: 'editorWarning.foreground' })).toContain(
      '<span style="color:var(--vscode-editorWarning-foreground);"><b>12</b></span>',
    );
  });

  it('uses the header color setting only for the header', () => {
    const text = tooltip({ tooltipHeaderColor: 'editorHoverWidget.foreground' });
    expect(text).toMatch(
      /^#### <span style="color:var\(--vscode-editorHoverWidget-foreground\);">Saturday/,
    );
    expect(text).toContain('<span style="color:var(--vscode-charts-red);"><b>12</b></span>');
  });

  it('falls back to the clock color, then red, for the header, independent of today', () => {
    expect(tooltip({ tooltipTodayColor: '#00ff00', tooltipHeaderColor: '#12' })).toMatch(
      /^#### <span style="color:var\(--vscode-charts-red\);">/,
    );
    expect(tooltip({ color: '#9cdcfe', tooltipTodayColor: '#00ff00' })).toMatch(
      /^#### <span style="color:#9cdcfe;">/,
    );
  });

  it('falls back to the clock color for an invalid today color', () => {
    expect(tooltip({ color: '#9cdcfe', tooltipTodayColor: '#12' })).toContain('color:#9cdcfe;');
  });

  it('keeps malformed theme ids out of the header and calendar HTML', () => {
    const invalid = { tooltipHeaderColor: 'bad"id', tooltipTodayColor: 'bad);' };
    expect(tooltip({ ...invalid, color: '#abc' })).toBe(tooltip({ color: '#abc' }));
    expect(tooltip({ ...invalid, color: '<invalid>' })).toBe(tooltip());
  });

  it('has no column of week numbers', () => {
    expect(tooltip()).not.toContain('| Wk |');
  });

  it('starts the weeks on the first day of the locale', () => {
    const pad = (name: string): string => `&nbsp;&nbsp;${name}&nbsp;&nbsp;`;
    const text = tooltip();
    expect(text).toContain(
      `| ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(pad).join(' | ')} |`,
    );
    expect(text).toContain('|  |  | 1 | 2 | 3 | 4 | 5 |');
    expect(tooltip({ locale: 'de-DE' })).toContain('|  | 1 | 2 | 3 | 4 | 5 | 6 |');
  });

  it('starts the weeks on Monday with monday, also for a locale with weeks from Sunday', () => {
    const text = tooltip({ weekStart: 'monday' });
    expect(text).toContain('&nbsp;&nbsp;Mon&nbsp;&nbsp; | &nbsp;&nbsp;Tue');
    expect(text).toContain('|  | 1 | 2 | 3 | 4 | 5 | 6 |');
  });

  it('takes today from the time zone of the clock', () => {
    const text = tooltip({ timeZone: 'Asia/Tokyo', weekStart: 'monday' });
    expect(text).toContain(
      '| 7 | 8 | 9 | 10 | 11 | 12 | <span style="color:var(--vscode-charts-red);"><b>13</b></span> |',
    );
  });

  it('leaves out the calendar when it is turned off', () => {
    expect(tooltip()).toContain(':---:');
    expect(tooltip({ tooltipCalendar: false })).not.toContain(':---:');
  });

  it('shows extra time zones in a full-width table with icons', () => {
    const text = tooltip({
      locale: 'en-GB',
      hourCycle: '24h',
      timeZones: tooltipOnly('America/New_York', 'Asia/Tokyo', 'Australia/Broken_Hill'),
    });
    expect(text).toContain('<table width="100%">');
    expect(text).toContain('<th align="left">&nbsp;&nbsp;Time zone</th>');
    expect(text).toContain('<th align="left">&nbsp;&nbsp;Time</th>');
    expect(text).toContain('<th align="left">&nbsp;&nbsp;Difference</th>');
    expect(text).toContain(
      '<td>&nbsp;&nbsp;$(globe) New York</td><td>&nbsp;&nbsp;Sat 17:41</td><td>&nbsp;&nbsp;-5 h</td>',
    );
    expect(text).toContain(
      '<td>&nbsp;&nbsp;$(globe) Tokyo</td><td>&nbsp;&nbsp;Sun 07:41</td><td>&nbsp;&nbsp;+9 h</td>',
    );
    expect(text).toContain(
      '<td>&nbsp;&nbsp;$(globe) Broken Hill</td><td>&nbsp;&nbsp;Sun 09:11</td><td>&nbsp;&nbsp;+10 h 30 min</td>',
    );
  });

  it('leaves out the table with only one distinct time zone', () => {
    expect(tooltip()).not.toContain('Time zone');
  });

  it('uses the same separator between the header, calendar and comparison', () => {
    const sections = tooltip({ timeZones: tooltipOnly('Asia/Tokyo') }).split('\n\n---\n\n');
    expect(sections).toEqual([
      expect.stringMatching(/^#### /),
      expect.stringMatching(/^\*\*December 2026\*\*/),
      expect.stringMatching(/^<p><\/p>\n\n<table width="100%">/),
      '_Click to copy_',
    ]);
  });

  it('separates the comparison from the date header with a rule when the calendar is hidden', () => {
    const text = tooltip({ timeZones: tooltipOnly('Asia/Tokyo'), tooltipCalendar: false });
    expect(text).toContain('\n\n---\n\n<p></p>\n\n<table width="100%">');
  });

  it('shows the hint of the click action', () => {
    expect(tooltip().endsWith('_Click to copy_')).toBe(true);
    expect(tooltip({ clickAction: 'insert' }).endsWith('_Click to insert_')).toBe(true);
    expect(tooltip({ clickAction: 'none' })).not.toContain('Click');
  });

  it('uses the status bar zone for the date, calendar and offset comparisons', () => {
    const config = normalizeConfig({
      locale: 'en-GB',
      timeZone: 'Europe/Berlin',
      weekStart: 'monday',
      timeZones: tooltipOnly('Europe/London', 'Asia/Tokyo'),
    });
    const text = createTooltipRenderer(
      SATURDAY_EVENING,
      resolveTooltipContext(config),
    )({
      timeZone: 'Asia/Tokyo',
      configuredName: 'Asia/Tokyo',
      firstDay: 7,
    });

    expect(text).toContain('Sunday, 13 December 2026');
    expect(text).toContain('Asia/Tokyo \\(UTC\\+9\\)');
    expect(text).toContain('<b>13</b>');
    expect(text).toContain(
      '<td>&nbsp;&nbsp;$(globe) London</td><td>&nbsp;&nbsp;Sat 22:41</td><td>&nbsp;&nbsp;-9 h</td>',
    );
    expect(text).not.toContain('$(globe) Tokyo');
    expect(text).toMatch(/_Click to copy in this time zone_$/);
  });
});

describe('escapeMarkdown', () => {
  it('escapes characters of Markdown, tables and theme icons', () => {
    expect(escapeMarkdown('a|b*c_d')).toBe('a\\|b\\*c\\_d');
    expect(escapeMarkdown('$(globe)')).toBe('\\$\\(globe\\)');
  });

  it('keeps letters, digits and spaces', () => {
    expect(escapeMarkdown('grudzień 2026')).toBe('grudzień 2026');
  });
});

describe('work hours', () => {
  it.each([
    ['Asia/Kolkata', '2026-03-09T03:29Z', 'Outside hours'],
    ['Asia/Kolkata', '2026-03-09T03:30Z', 'In hours'],
    ['Asia/Kathmandu', '2026-03-09T03:15Z', 'In hours'],
    ['Asia/Kathmandu', '2026-03-09T11:15Z', 'Outside hours'],
    ['America/New_York', '2026-03-06T13:00Z', 'Outside hours'],
    ['America/New_York', '2026-03-09T13:00Z', 'In hours'],
    ['Asia/Riyadh', '2026-03-06T10:00Z', 'Outside hours'],
    ['Asia/Riyadh', '2026-03-08T10:00Z', 'In hours'],
  ])('uses %s local time and weekend at %s', (zone, instant, status) => {
    const html = tooltip(
      { workHours: '09:00-17:00', timeZones: tooltipOnly(zone) },
      new Date(instant),
    );
    expect(html).toContain('Work hours');
    expect(html).toContain(status);
  });
  it.each([
    ['2026-03-06T22:00Z', 'In hours'],
    ['2026-03-07T05:59Z', 'In hours'],
    ['2026-03-07T06:00Z', 'Outside hours'],
    ['2026-03-09T01:00Z', 'Outside hours'],
  ])('uses the weekend of the starting day for an overnight range at %s', (instant, status) => {
    expect(
      tooltip(
        { timeZone: 'Europe/London', workHours: '22:00-06:00', timeZones: tooltipOnly('UTC') },
        new Date(instant),
      ),
    ).toMatch(new RegExp('UTC.*' + status));
  });
  it('keeps the original table by default and applies one range to every zone', () => {
    const zones = {
      timeZones: [{ timeZone: 'Europe/Berlin' }, ...tooltipOnly('Asia/Tokyo')],
    };
    expect(tooltip(zones)).not.toContain('Work hours');
    const html = tooltip({ ...zones, workHours: '09:00-17:00' }, new Date('2026-03-09T10:00Z'));
    expect(html).toMatch(/Berlin.*In hours/);
    expect(html).toMatch(/Tokyo.*Outside hours/);
  });
});
