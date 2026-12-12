import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIORITY, isAlignment, normalizeConfig, statusBarPriority } from './config';

describe('normalizeConfig', () => {
  it('returns the defaults for missing values', () => {
    expect(normalizeConfig({})).toEqual({
      format: 'time',
      color: '',
      fontStyle: 'normal',
      locale: '',
      hourCycle: 'auto',
      alignment: 'right',
      priority: DEFAULT_PRIORITY,
    });
  });

  it('keeps valid values', () => {
    expect(
      normalizeConfig({
        format: 'HH:mm:ss',
        color: '#9cdcfe',
        fontStyle: 'bold',
        locale: 'de-DE',
        hourCycle: '24h',
        alignment: 'left',
        priority: 50,
      }),
    ).toEqual({
      format: 'HH:mm:ss',
      color: '#9cdcfe',
      fontStyle: 'bold',
      locale: 'de-DE',
      hourCycle: '24h',
      alignment: 'left',
      priority: 50,
    });
  });

  it('replaces values of a wrong type with the defaults', () => {
    expect(
      normalizeConfig({
        format: 42,
        color: null,
        fontStyle: 'monospace',
        locale: [],
        hourCycle: 'h23',
        alignment: 'center',
        priority: '1',
      }),
    ).toEqual(normalizeConfig({}));
  });

  it('rejects priorities which are not finite', () => {
    expect(normalizeConfig({ priority: Number.NaN }).priority).toBe(DEFAULT_PRIORITY);
    expect(normalizeConfig({ priority: Number.POSITIVE_INFINITY }).priority).toBe(DEFAULT_PRIORITY);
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
