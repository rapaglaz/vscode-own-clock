import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INSERT_FORMATS,
  DEFAULT_PRIORITY,
  isAlignment,
  isClickAction,
  isIconMode,
  isIconPosition,
  normalizeConfig,
  statusBarPriority,
} from './normalize';

describe('normalizeConfig', () => {
  it('returns the defaults for missing values', () => {
    expect(normalizeConfig({})).toEqual({
      format: 'time',
      color: '',
      locale: '',
      timeZone: '',
      workHours: '',
      timeZones: [],
      statusBarTimeZoneSeparator: '',
      statusBarTimeZoneSeparatorColor: '',
      tooltipCalendar: true,
      weekStart: 'default',
      tooltipTodayColor: '',
      tooltipHeaderColor: '',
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
        locale: 'de-DE',
        timeZone: 'Europe/Berlin',
        timeZones: [
          'Europe/London',
          { timeZone: 'Asia/Tokyo', label: 'TYO', color: '#4fc1ff', weekStart: 'mon' },
          { timeZone: 'America/New_York', showInStatusBar: false },
        ],
        statusBarTimeZoneSeparator: '|',
        statusBarTimeZoneSeparatorColor: 'statusBar.foreground',
        tooltipCalendar: false,
        weekStart: 'monday',
        tooltipTodayColor: '#ff0000',
        tooltipHeaderColor: '#4fc1ff',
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
      locale: 'de-DE',
      timeZone: 'Europe/Berlin',
      workHours: '',
      timeZones: [
        {
          timeZone: 'Europe/London',
          label: '',
          format: '',
          copyFormat: '',
          color: '',
          weekStart: 'default',
          showInStatusBar: true,
        },
        {
          timeZone: 'Asia/Tokyo',
          label: 'TYO',
          format: '',
          copyFormat: '',
          color: '#4fc1ff',
          weekStart: 'mon',
          showInStatusBar: true,
        },
        {
          timeZone: 'America/New_York',
          label: '',
          format: '',
          copyFormat: '',
          color: '',
          weekStart: 'default',
          showInStatusBar: false,
        },
      ],
      statusBarTimeZoneSeparator: '|',
      statusBarTimeZoneSeparatorColor: 'statusBar.foreground',
      tooltipCalendar: false,
      weekStart: 'monday',
      tooltipTodayColor: '#ff0000',
      tooltipHeaderColor: '#4fc1ff',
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
        locale: [],
        timeZone: 1,
        timeZones: 'Asia/Tokyo',
        statusBarTimeZoneSeparator: 1,
        statusBarTimeZoneSeparatorColor: 2,
        tooltipCalendar: 'yes',
        weekStart: 'sunday',
        tooltipTodayColor: 5,
        tooltipHeaderColor: false,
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
            format: 'HH:mm',
            copyFormat: false,
            color: false,
            weekStart: 7,
            showInStatusBar: 'no',
          },
        ],
      }).timeZones,
    ).toEqual([
      {
        timeZone: 'Asia/Tokyo',
        label: '',
        format: '',
        copyFormat: '',
        color: '',
        weekStart: 'default',
        showInStatusBar: true,
      },
      {
        timeZone: 'Europe/London',
        label: '',
        format: 'HH:mm',
        copyFormat: '',
        color: '',
        weekStart: 'default',
        showInStatusBar: true,
      },
    ]);
  });

  it('ignores the removed extra time zones', () => {
    const settings = { timeZone: 'UTC', extraTimeZones: ['Europe/Berlin'] };
    expect(normalizeConfig(settings).timeZones).toEqual([]);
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

describe('isAlignment', () => {
  it('accepts only left and right', () => {
    expect(isAlignment('left')).toBe(true);
    expect(isAlignment('right')).toBe(true);
    expect(isAlignment('center')).toBe(false);
    expect(isAlignment(undefined)).toBe(false);
  });
});

describe('isClickAction', () => {
  it('accepts only the values of the setting', () => {
    expect(isClickAction('copy')).toBe(true);
    expect(isClickAction('insert')).toBe(true);
    expect(isClickAction('none')).toBe(true);
    expect(isClickAction('paste')).toBe(false);
    expect(isClickAction(undefined)).toBe(false);
  });
});

describe('isIconMode', () => {
  it('accepts only the values of the setting', () => {
    expect(isIconMode('none')).toBe(true);
    expect(isIconMode('default')).toBe(true);
    expect(isIconMode('custom')).toBe(true);
    expect(isIconMode('clock')).toBe(false);
    expect(isIconMode(undefined)).toBe(false);
  });
});

describe('isIconPosition', () => {
  it('accepts only before and after', () => {
    expect(isIconPosition('before')).toBe(true);
    expect(isIconPosition('after')).toBe(true);
    expect(isIconPosition('left')).toBe(false);
    expect(isIconPosition(undefined)).toBe(false);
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
