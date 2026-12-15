import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INSERT_FORMATS,
  DEFAULT_PRIORITY,
  normalizeConfig,
  statusBarPriority,
} from './normalize';

describe('normalizeConfig', () => {
  it('returns the defaults for missing values', () => {
    expect(normalizeConfig({})).toEqual({
      format: 'time',
      color: '',
      colorLight: '',
      locale: '',
      timeZone: '',
      workHours: '',
      timeZones: [],
      statusBarTimeZoneSeparator: '|',
      statusBarTimeZoneSeparatorColor: '',
      statusBarTimeZoneSeparatorColorLight: '',
      tooltipCalendar: true,
      weekStart: 'default',
      tooltipTodayColor: '',
      tooltipTodayColorLight: '',
      tooltipHeaderColor: '',
      tooltipHeaderColorLight: '',
      hourCycle: 'auto',
      icon: 'none',
      customIcon: '',
      iconPosition: 'before',
      alignment: 'right',
      clickAction: 'copy',
      copyFormat: '',
      priority: DEFAULT_PRIORITY,
      insertFormats: [...DEFAULT_INSERT_FORMATS],
    });
  });

  it('keeps valid values', () => {
    expect(
      normalizeConfig({
        format: 'HH:mm:ss',
        color: '#9cdcfe',
        colorLight: '#115e59',
        locale: 'de-DE',
        timeZone: 'Europe/Berlin',
        timeZones: [
          'Europe/London',
          {
            timeZone: 'Asia/Tokyo',
            label: 'TYO',
            color: '#4fc1ff',
            colorLight: 'teal',
            weekStart: 'mon',
          },
          { timeZone: 'America/New_York', showInStatusBar: false },
        ],
        statusBarTimeZoneSeparator: '·',
        statusBarTimeZoneSeparatorColor: 'statusBar.foreground',
        statusBarTimeZoneSeparatorColorLight: '#808080',
        tooltipCalendar: false,
        weekStart: 'monday',
        tooltipTodayColor: '#ff0000',
        tooltipTodayColorLight: '#b91c1c',
        tooltipHeaderColor: '#4fc1ff',
        tooltipHeaderColorLight: 'teal',
        hourCycle: '24h',
        icon: 'custom',
        customIcon: 'watch',
        iconPosition: 'after',
        alignment: 'left',
        clickAction: 'insert',
        copyFormat: 'rfc3339',
        priority: 50,
        insertFormats: ['YYYY-MM-DD'],
      }),
    ).toEqual({
      format: 'HH:mm:ss',
      color: '#9cdcfe',
      colorLight: '#115e59',
      locale: 'de-DE',
      timeZone: 'Europe/Berlin',
      workHours: '',
      timeZones: [
        {
          timeZone: 'Europe/London',
          label: '',
          showLabel: true,
          format: '',
          copyFormat: '',
          color: '',
          colorLight: '',
          weekStart: 'default',
          showInStatusBar: true,
        },
        {
          timeZone: 'Asia/Tokyo',
          label: 'TYO',
          showLabel: true,
          format: '',
          copyFormat: '',
          color: '#4fc1ff',
          colorLight: 'teal',
          weekStart: 'mon',
          showInStatusBar: true,
        },
        {
          timeZone: 'America/New_York',
          label: '',
          showLabel: true,
          format: '',
          copyFormat: '',
          color: '',
          colorLight: '',
          weekStart: 'default',
          showInStatusBar: false,
        },
      ],
      statusBarTimeZoneSeparator: '·',
      statusBarTimeZoneSeparatorColor: 'statusBar.foreground',
      statusBarTimeZoneSeparatorColorLight: '#808080',
      tooltipCalendar: false,
      weekStart: 'monday',
      tooltipTodayColor: '#ff0000',
      tooltipTodayColorLight: '#b91c1c',
      tooltipHeaderColor: '#4fc1ff',
      tooltipHeaderColorLight: 'teal',
      hourCycle: '24h',
      icon: 'custom',
      customIcon: 'watch',
      iconPosition: 'after',
      alignment: 'left',
      clickAction: 'insert',
      copyFormat: 'rfc3339',
      priority: 50,
      insertFormats: ['YYYY-MM-DD'],
    });
  });

  it('replaces values of a wrong type with the defaults', () => {
    expect(
      normalizeConfig({
        format: 42,
        color: null,
        colorLight: 7,
        locale: [],
        timeZone: 1,
        timeZones: 'Asia/Tokyo',
        statusBarTimeZoneSeparator: 1,
        statusBarTimeZoneSeparatorColor: 2,
        statusBarTimeZoneSeparatorColorLight: 9,
        tooltipCalendar: 'yes',
        weekStart: 'sunday',
        tooltipTodayColor: 5,
        tooltipTodayColorLight: 9,
        tooltipHeaderColor: false,
        tooltipHeaderColorLight: 9,
        hourCycle: 'h23',
        icon: 'clock',
        customIcon: 3,
        iconPosition: 'left',
        alignment: 'center',
        clickAction: 'paste',
        copyFormat: 7,
        priority: '1',
        insertFormats: 42,
      }),
    ).toEqual(normalizeConfig({}));
  });

  it('rejects priorities which are not finite', () => {
    expect(normalizeConfig({ priority: Number.NaN }).priority).toBe(DEFAULT_PRIORITY);
    expect(normalizeConfig({ priority: Number.POSITIVE_INFINITY }).priority).toBe(DEFAULT_PRIORITY);
  });

  it('drops wrong time zone entries and keeps the others', () => {
    expect(
      normalizeConfig({
        timeZones: [
          'Asia/Tokyo',
          42,
          null,
          { label: 'no zone' },
          { timeZone: 7 },
          {
            timeZone: 'Europe/London',
            label: 3,
            showLabel: 'no',
            format: 'HH:mm',
            copyFormat: false,
            color: false,
            colorLight: 1,
            weekStart: 7,
            showInStatusBar: 'no',
          },
        ],
      }).timeZones,
    ).toEqual([
      {
        timeZone: 'Asia/Tokyo',
        label: '',
        showLabel: true,
        format: '',
        copyFormat: '',
        color: '',
        colorLight: '',
        weekStart: 'default',
        showInStatusBar: true,
      },
      {
        timeZone: 'Europe/London',
        label: '',
        showLabel: true,
        format: 'HH:mm',
        copyFormat: '',
        color: '',
        colorLight: '',
        weekStart: 'default',
        showInStatusBar: true,
      },
    ]);
  });

  it.each([
    [undefined, true],
    [true, true],
    [false, false],
    ['false', true],
    [0, true],
    [null, true],
  ])('reads showLabel %o as %s', (showLabel, expected) => {
    const { timeZones } = normalizeConfig({ timeZones: [{ timeZone: 'Asia/Tokyo', showLabel }] });
    expect(timeZones[0]?.showLabel).toBe(expected);
  });

  it('keeps only the first entry for each zone, also for aliases', () => {
    const { timeZones } = normalizeConfig({
      timeZones: [{ timeZone: 'US/Eastern', showInStatusBar: false }, 'America/New_York'],
    });
    expect(timeZones.map(zone => zone.timeZone)).toEqual(['US/Eastern']);
  });

  it('keeps an empty list of insert formats', () => {
    expect(normalizeConfig({ insertFormats: [] }).insertFormats).toEqual([]);
  });

  it('drops insert formats which are not strings and keeps the others', () => {
    expect(normalizeConfig({ insertFormats: ['iso', 1, null, 'HH:mm'] }).insertFormats).toEqual([
      'iso',
      'HH:mm',
    ]);
  });

  it('returns a copy of the default insert formats', () => {
    expect(normalizeConfig({}).insertFormats).not.toBe(DEFAULT_INSERT_FORMATS);
  });
});

describe('statusBarPriority', () => {
  it('keeps the priority on the right side', () => {
    expect(statusBarPriority('right', DEFAULT_PRIORITY)).toBe(-10_000);
    expect(statusBarPriority('right', 50)).toBe(50);
  });

  it('inverts the priority on the left side, so that a low value is at the left edge', () => {
    expect(statusBarPriority('left', DEFAULT_PRIORITY)).toBe(10_000);
    expect(statusBarPriority('left', 50)).toBe(-50);
  });

  it('keeps 0 as 0 and never returns -0', () => {
    expect(statusBarPriority('left', 0)).toBe(0);
  });
});
