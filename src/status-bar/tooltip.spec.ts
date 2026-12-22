import { describe, expect, it } from 'vitest';
import { normalizeConfig, type RawConfig } from '../config/normalize';
import { createTooltipRenderer, escapeMarkdown, resolveTooltipContext } from './tooltip';
import { zoneLabel } from '../date-time/time-zone';
import { resolveStatusBarZones } from './zones';

const tooltipOnly = (...names: string[]) =>
  names.map(timeZone => ({ timeZone, showInStatusBar: false }));

// vitest.config.mts sets TZ=UTC, so local time is UTC here.
const SATURDAY_EVENING = new Date(2026, 11, 12, 22, 41, 7);

const tooltip = (raw: RawConfig = {}, date = SATURDAY_EVENING): string => {
  const config = normalizeConfig({ locale: 'en-US', ...raw });
  return createTooltipRenderer(date, resolveTooltipContext(config))();
};

const calendarRow = (tag: 'th' | 'td', cells: (string | number)[]) =>
  `<tr>${cells.map(cell => `<${tag} align="center">${cell}</${tag}>`).join('')}</tr>`;
const weekdays = (...names: string[]) =>
  calendarRow(
    'th',
    names.map(name => `&nbsp;&nbsp;${name}&nbsp;&nbsp;`),
  );
const days = (...cells: (string | number)[]) => calendarRow('td', cells);

const HEADER =
  /^### <span style="color:var\(--vscode-ownClock-tooltipHeader\);">Saturday, December 12, 2026<\/span>\n\n/;
const TODAY = '<span style="color:var(--vscode-ownClock-red);"><b>12</b></span>';

describe('createTooltipRenderer', () => {
  it('keeps the header and month title aligned with the Gregorian grid', () => {
    const text = tooltip({ locale: 'en-US-u-ca-islamic' });
    expect(text).toContain('Saturday, December 12, 2026');
    expect(text).toContain('**December 2026**');
    expect(text).toContain('<b>12</b>');
  });

  it('starts with the long date, the week and the time zone with its offset', () => {
    const text = tooltip({ timeZone: 'Europe/Berlin' });
    expect(text).toMatch(HEADER);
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
    const tokyo = render({
      timeZone: 'Asia/Tokyo',
      firstDay: 1,
      configuredName: 'Asia/Tokyo',
      color: '',
    });
    expect(tokyo).toContain('">Kyiv</a></td>');
    expect(tokyo).not.toContain('">Kiev');
  });

  it('shows the calendar of the month with today in the red of the palette', () => {
    const text = tooltip({ weekStart: 'monday' });
    expect(text).toContain('**December 2026**');
    expect(text).toContain(weekdays('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'));
    expect(text).toContain('**December 2026**\n\n<table width="100%">');
    expect(text).toContain(days('', 1, 2, 3, 4, 5, 6));
    expect(text).toContain(days(7, 8, 9, 10, 11, TODAY, 13));
    expect(text).not.toContain('`12`');
  });

  it('shows today in the hex color of a CSS color name', () => {
    expect(tooltip({ tooltipTodayColor: 'red' })).toContain(
      '<span style="color:#ff0000;"><b>12</b></span>',
    );
  });

  it('accepts a theme color id for today', () => {
    expect(tooltip({ tooltipTodayColor: 'editorWarning.foreground' })).toContain(
      '<span style="color:var(--vscode-editorWarning-foreground);"><b>12</b></span>',
    );
  });

  it('never uses the color of the clock', () => {
    expect(tooltip({ color: '#9cdcfe' })).toBe(tooltip());
  });

  it('keeps the header and today independent of each other', () => {
    const header = tooltip({ tooltipHeaderColor: 'ownClock.cyan' });
    expect(header).toMatch(/^### <span style="color:var\(--vscode-ownClock-cyan\);">Saturday/);
    expect(header).toContain(TODAY);
    const today = tooltip({ tooltipTodayColor: '#00ff00' });
    expect(today).toMatch(HEADER);
    expect(today).toContain('<span style="color:#00ff00;"><b>12</b></span>');
  });

  it('keeps malformed theme ids out of the header and calendar HTML', () => {
    const invalid = { tooltipHeaderColor: 'bad"id', tooltipTodayColor: 'bad);' };
    expect(tooltip(invalid)).toBe(tooltip());
  });

  it.each([
    ['the zone color by default', '', 'ownClock.pink', 'var(--vscode-ownClock-pink)'],
    ['the header color before the zone color', '#4fc1ff', 'ownClock.pink', '#4fc1ff'],
    ['the default without a zone color', '', '', 'var(--vscode-ownClock-tooltipHeader)'],
    ['the zone color for an invalid header color', 'bad"id', '#ff8000', '#ff8000'],
    ['the default for an invalid zone color', '', 'bad"id', 'var(--vscode-ownClock-tooltipHeader)'],
  ])('uses %s in the header of a zone', (_, tooltipHeaderColor, color, expected) => {
    const raw = { tooltipHeaderColor, timeZones: [{ timeZone: 'Europe/London', color }] };
    const config = normalizeConfig({ locale: 'en-US', ...raw });
    const render = createTooltipRenderer(SATURDAY_EVENING, resolveTooltipContext(config));
    const [zone] = resolveStatusBarZones(config.timeZones);
    const text = render(zone);
    expect(text.startsWith(`### <span style="color:${expected};">Saturday`)).toBe(true);
    expect(text).toContain(TODAY);
    // The main clock never takes the color of a zone.
    const withoutColor = { ...raw, timeZones: ['Europe/London'] };
    expect(render()).toBe(tooltip(withoutColor));
  });

  it('has no column of week numbers', () => {
    expect(tooltip()).not.toContain('Wk');
  });

  it('starts the weeks on the first day of the locale', () => {
    const text = tooltip();
    expect(text).toContain(weekdays('Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'));
    expect(text).toContain(days('', '', 1, 2, 3, 4, 5));
    expect(tooltip({ locale: 'de-DE' })).toContain(days('', 1, 2, 3, 4, 5, 6));
  });

  it('starts the weeks on Monday with monday, also for a locale with weeks from Sunday', () => {
    const text = tooltip({ weekStart: 'monday' });
    expect(text).toContain(weekdays('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'));
    expect(text).toContain(days('', 1, 2, 3, 4, 5, 6));
  });

  it('takes today from the time zone of the clock', () => {
    const text = tooltip({ timeZone: 'Asia/Tokyo', weekStart: 'monday' });
    expect(text).toContain(
      days(7, 8, 9, 10, 11, 12, '<span style="color:var(--vscode-ownClock-red);"><b>13</b></span>'),
    );
  });

  it('leaves out the calendar when it is turned off', () => {
    expect(tooltip()).toContain('December 2026**');
    expect(tooltip({ tooltipCalendar: false })).not.toContain('December 2026**');
  });

  it('ends every tooltip with an empty paragraph as bottom margin', () => {
    expect(tooltip().endsWith('\n\n<p></p>')).toBe(true);
    expect(tooltip({ tooltipCalendar: false }).endsWith('\n\n<p></p>')).toBe(true);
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
      '">New York</a></td><td>&nbsp;&nbsp;Sat 17:41</td><td>&nbsp;&nbsp;-5 h</td>',
    );
    expect(text).toContain(
      '">Tokyo</a></td><td>&nbsp;&nbsp;Sun 07:41</td><td>&nbsp;&nbsp;+9 h</td>',
    );
    expect(text).toContain(
      '">Broken Hill</a></td><td>&nbsp;&nbsp;Sun 09:11</td><td>&nbsp;&nbsp;+10 h 30 min</td>',
    );
  });

  it('leaves out the table with only one distinct time zone', () => {
    expect(tooltip()).not.toContain('Time zone');
  });

  it('uses the same separator between the header, calendar and comparison', () => {
    const sections = tooltip({ timeZones: tooltipOnly('Asia/Tokyo') }).split('\n\n---\n\n');
    expect(sections).toEqual([
      expect.stringMatching(/^### /),
      expect.stringMatching(/^\*\*December 2026\*\*/),
      expect.stringMatching(/^<p><\/p>\n\n<table width="100%">/),
    ]);
  });

  it('separates the comparison from the date header with a rule when the calendar is hidden', () => {
    const text = tooltip({ timeZones: tooltipOnly('Asia/Tokyo'), tooltipCalendar: false });
    expect(text).toContain('\n\n---\n\n<p></p>\n\n<table width="100%">');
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
      color: '',
    });

    expect(text).toContain('Sunday, 13 December 2026');
    expect(text).toContain('Asia/Tokyo \\(UTC\\+9\\)');
    expect(text).toContain('<b>13</b>');
    expect(text).toContain(
      '">London</a></td><td>&nbsp;&nbsp;Sat 22:41</td><td>&nbsp;&nbsp;-9 h</td>',
    );
    expect(text).not.toContain('">Tokyo');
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

const IN_HOURS = '<span style="color:var(--vscode-charts-green);">$(circle-large-filled)</span>';
const OUTSIDE_HOURS =
  '<span style="color:var(--vscode-descriptionForeground);">$(circle-large-outline)</span>';
const hoursIcon = (status: string) => (status === 'In hours' ? IN_HOURS : OUTSIDE_HOURS);
const hoursLink = (status: string, label: string) =>
  `title="Copy time · ${status}">${hoursIcon(status)}&nbsp;&nbsp; ${label}</a>`;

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
    expect(html).toContain(hoursLink(status, zoneLabel(zone)));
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
    ).toContain(hoursLink(status, 'UTC'));
  });
  it.each([
    ['2026-03-09T07:10Z', 'In hours'],
    ['2026-03-09T06:59Z', 'Outside hours'],
  ])('shows the status of the main zone in the header at %s', (instant, status) => {
    const raw = { timeZone: 'Europe/Berlin', workHours: '08:00-17:00' };
    const line = `\n\n<span title="${status}">${hoursIcon(status)}</span>&nbsp;&nbsp; Week 11 · Europe/Berlin`;
    const text = tooltip({ ...raw, timeZones: tooltipOnly('UTC') }, new Date(instant));
    expect(text).toContain(line);
    expect(text).toContain(hoursLink('Outside hours', 'UTC'));
    // The header does not depend on additional zones.
    expect(tooltip(raw, new Date(instant))).toContain(line);
  });
  it('shows the status of the hovered zone in its own header', () => {
    const config = normalizeConfig({
      locale: 'en-US',
      timeZone: 'Europe/Berlin',
      workHours: '08:00-17:00',
      timeZones: ['UTC'],
    });
    const render = createTooltipRenderer(
      new Date('2026-03-09T07:10Z'),
      resolveTooltipContext(config),
    );
    const [header] = render({
      timeZone: 'UTC',
      configuredName: 'UTC',
      firstDay: 1,
      color: '',
    }).split('---');
    expect(header).toContain(
      `<span title="Outside hours">${OUTSIDE_HOURS}</span>&nbsp;&nbsp; Week 11 · UTC`,
    );
  });
  it('shows no icons in the table and the header without work hours', () => {
    const text = tooltip({ timeZones: tooltipOnly('Asia/Tokyo') });
    expect(text).toContain('title="Copy time">Tokyo</a>');
    expect(text).toContain('\n\nWeek 50 · ');
    expect(text).not.toMatch(/In hours|Outside hours|circle-/);
  });
  it('applies one range to every zone and adds no column', () => {
    const html = tooltip(
      {
        timeZones: [{ timeZone: 'Europe/Berlin' }, ...tooltipOnly('Asia/Tokyo')],
        workHours: '09:00-17:00',
      },
      new Date('2026-03-09T10:00Z'),
    );
    expect(html).toContain(hoursLink('In hours', 'Berlin'));
    expect(html).toContain(hoursLink('Outside hours', 'Tokyo'));
    expect(html.match(/<th align="left">/g)).toHaveLength(3);
  });
});

describe('shared work hours', () => {
  const raw: RawConfig = {
    locale: 'en-GB',
    timeZone: 'Europe/Berlin',
    workHours: '09:00-17:00',
    timeZones: ['Europe/London', ...tooltipOnly('America/New_York')],
  };
  const TUESDAY = new Date('2026-12-22T10:00Z');
  const line = (html: string) =>
    html
      .match(/<tr><td>&nbsp;&nbsp;Shared work hours: (.+?)<\/td><\/tr>/)?.[1]
      // Invisible direction isolates, see formatTimeRange.
      ?.replace(/[\u2068\u2069]/g, '');

  it('shows the range in the local time of the hovered clock', () => {
    const config = normalizeConfig(raw);
    const render = createTooltipRenderer(TUESDAY, resolveTooltipContext(config));
    expect(line(render())).toBe('15:00-17:00 (2 h)');
    expect(line(render(resolveStatusBarZones(config.timeZones)[0]))).toBe('14:00-16:00 (2 h)');
  });

  it('counts tooltip-only zones and shows none without shared hours', () => {
    const timeZones = ['Europe/London', ...tooltipOnly('Asia/Tokyo')];
    expect(line(tooltip({ ...raw, timeZones }, TUESDAY))).toBe('none');
  });

  it.each([
    ['without work hours', { workHours: '' }],
    ['without additional zones', { timeZones: [] }],
    ['when the only entry is the main zone', { timeZones: ['Europe/Berlin'] }],
  ])('shows no line %s', (_, override) => {
    expect(tooltip({ ...raw, ...override }, TUESDAY)).not.toContain('Shared work hours');
  });

  it('keeps the range until it ends and follows a clock that is set back', () => {
    const context = resolveTooltipContext(normalizeConfig(raw));
    const at = (instant: string) => line(createTooltipRenderer(new Date(instant), context)());
    expect(at('2026-12-22T10:00Z')).toBe('15:00-17:00 (2 h)');
    const { sharedHours } = context;
    expect(at('2026-12-22T15:59Z')).toBe('15:00-17:00 (2 h)');
    expect(context.sharedHours).toBe(sharedHours);
    expect(at('2026-12-22T16:00Z')).toBe('Wed 15:00-17:00 (2 h)');
    expect(at('2026-12-22T23:00Z')).toBe('15:00-17:00 (2 h)');
    expect(at('2026-12-22T10:00Z')).toBe('15:00-17:00 (2 h)');
  });

  it('shows no weekday for a night shift that started yesterday and still runs', () => {
    const night = { ...raw, timeZones: ['Europe/London'], workHours: '22:00-06:00' };
    const at = (instant: string) => line(tooltip(night, new Date(instant)));
    // Tuesday 02:00 in Berlin, the shift started on Monday.
    expect(at('2026-12-22T01:00Z')).toBe('23:00-06:00 (7 h)');
    // Saturday 12:00 in Berlin, the next shift starts on Monday.
    expect(at('2026-12-26T11:00Z')).toBe('Mon 23:00-06:00 (7 h)');
  });

  it('shows the end before a rollback and the next range after it', () => {
    const context = resolveTooltipContext(
      normalizeConfig({
        ...raw,
        timeZone: 'Asia/Jerusalem',
        timeZones: ['Asia/Riyadh'],
        workHours: '01:30-04:00',
      }),
    );
    const at = (instant: string) => line(createTooltipRenderer(new Date(instant), context)());
    expect(at('2026-10-24T22:59Z')).toBe('01:30-02:00 (30 min)');
    expect(at('2026-10-24T23:00Z')).toBe('01:30-03:00 (1 h 30 min)');
  });

  it('shows the actual clock time after a forward jump', () => {
    const config = {
      ...raw,
      timeZone: 'Asia/Jerusalem',
      timeZones: ['Africa/Khartoum'],
      workHours: '22:00-02:30',
    };
    expect(line(tooltip(config, new Date('2026-03-26T23:59Z')))).toBe('22:00-03:00 (4 h)');
  });

  it('rechecks empty results at local midnight in each zone, including tooltip-only zones', () => {
    const context = resolveTooltipContext(
      normalizeConfig({ ...raw, timeZones: tooltipOnly('Asia/Tokyo') }),
    );
    const at = (instant: string) => line(createTooltipRenderer(new Date(instant), context)());
    // Summer time in Berlin starts on 29 March, so Monday the 30th has the first shared hour.
    expect(at('2026-03-23T14:59Z')).toBe('none');
    const beforeTokyoMidnight = context.sharedHours;
    expect(at('2026-03-23T15:00Z')).toBe('none');
    expect(context.sharedHours).not.toBe(beforeTokyoMidnight);
    const beforeBerlinMidnight = context.sharedHours;
    expect(at('2026-03-23T22:59Z')).toBe('none');
    expect(context.sharedHours).toBe(beforeBerlinMidnight);
    expect(at('2026-03-23T23:00Z')).toBe('Mon 09:00-10:00 (1 h)');
  });
});
