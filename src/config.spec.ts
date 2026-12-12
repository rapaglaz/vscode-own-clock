import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIORITY, normalizeConfig } from './config';

describe('normalizeConfig', () => {
  it('returns the defaults for missing values', () => {
    expect(normalizeConfig({})).toEqual({
      format: 'time',
      color: '',
      fontStyle: 'normal',
      locale: '',
      hourCycle: 'auto',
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
        priority: 50,
      }),
    ).toEqual({
      format: 'HH:mm:ss',
      color: '#9cdcfe',
      fontStyle: 'bold',
      locale: 'de-DE',
      hourCycle: '24h',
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
        priority: '1',
      }),
    ).toEqual(normalizeConfig({}));
  });

  it('rejects priorities which are not finite', () => {
    expect(normalizeConfig({ priority: Number.NaN }).priority).toBe(DEFAULT_PRIORITY);
    expect(normalizeConfig({ priority: Number.POSITIVE_INFINITY }).priority).toBe(DEFAULT_PRIORITY);
  });
});
