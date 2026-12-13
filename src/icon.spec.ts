import { describe, expect, it } from 'vitest';
import { DEFAULT_ICON, resolveIcon, withIcon } from './icon';

describe('resolveIcon', () => {
  it('returns no icon for none, also with a custom value', () => {
    expect(resolveIcon('none', 'watch')).toBe('');
  });

  it('returns the built-in icon for default and ignores the custom value', () => {
    expect(resolveIcon('default', 'watch')).toBe(DEFAULT_ICON);
    expect(DEFAULT_ICON).toBe('$(own-clock-clock)');
  });

  it('wraps a bare icon id in the icon syntax', () => {
    expect(resolveIcon('custom', 'watch')).toBe('$(watch)');
    expect(resolveIcon('custom', 'calendar-clock')).toBe('$(calendar-clock)');
  });

  it('keeps a modifier of an icon id', () => {
    expect(resolveIcon('custom', 'sync~spin')).toBe('$(sync~spin)');
    expect(resolveIcon('custom', '$(sync~spin)')).toBe('$(sync~spin)');
  });

  it('keeps an id which already has the icon syntax', () => {
    expect(resolveIcon('custom', '$(bell)')).toBe('$(bell)');
  });

  it('accepts upper case letters, like VS Code', () => {
    expect(resolveIcon('custom', 'myIcon')).toBe('$(myIcon)');
  });

  it('trims the custom value', () => {
    expect(resolveIcon('custom', '  watch  ')).toBe('$(watch)');
    expect(resolveIcon('custom', ' $(bell) ')).toBe('$(bell)');
  });

  it('falls back to the built-in icon for an empty custom value', () => {
    expect(resolveIcon('custom', '')).toBe(DEFAULT_ICON);
    expect(resolveIcon('custom', '   ')).toBe(DEFAULT_ICON);
  });

  it('falls back to the built-in icon for text, emoji and glyphs of icon fonts', () => {
    expect(resolveIcon('custom', '⏰')).toBe(DEFAULT_ICON);
    expect(resolveIcon('custom', 'Uhr:')).toBe(DEFAULT_ICON);
    expect(resolveIcon('custom', '\uE641')).toBe(DEFAULT_ICON);
    expect(resolveIcon('custom', '$(bell')).toBe(DEFAULT_ICON);
    expect(resolveIcon('custom', '$(bell) $(watch)')).toBe(DEFAULT_ICON);
  });
});

describe('withIcon', () => {
  it('returns the text unchanged without an icon', () => {
    expect(withIcon('22:41', '', 'before')).toBe('22:41');
    expect(withIcon('22:41', '', 'after')).toBe('22:41');
  });

  it('puts the icon before the text', () => {
    expect(withIcon('22:41', '$(clock)', 'before')).toBe('$(clock)  22:41');
  });

  it('puts the icon after the text', () => {
    expect(withIcon('22:41', '$(clock)', 'after')).toBe('22:41  $(clock)');
  });
});
