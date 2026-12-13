import * as vscode from 'vscode';
import { normalizeConfig } from './normalize';
import type { ClockConfig } from './types';

export const CONFIG_SECTION = 'ownClock';

export function readConfig(): ClockConfig {
  const section = vscode.workspace.getConfiguration(CONFIG_SECTION);
  return normalizeConfig({
    format: section.get('format'),
    color: section.get('color'),
    locale: section.get('locale'),
    timeZone: section.get('timeZone'),
    extraTimeZones: section.get('extraTimeZones'),
    statusBarTimeZones: section.get('statusBarTimeZones'),
    statusBarTimeZoneSeparator: section.get('statusBarTimeZoneSeparator'),
    statusBarTimeZoneSeparatorColor: section.get('statusBarTimeZoneSeparatorColor'),
    tooltipCalendar: section.get('tooltipCalendar'),
    weekStart: section.get('weekStart'),
    tooltipTodayColor: section.get('tooltipTodayColor'),
    tooltipHeaderColor: section.get('tooltipHeaderColor'),
    hourCycle: section.get('hourCycle'),
    icon: section.get('icon'),
    customIcon: section.get('customIcon'),
    iconPosition: section.get('iconPosition'),
    alignment: section.get('alignment'),
    clickAction: section.get('clickAction'),
    copyFormat: section.get('copyFormat'),
    priority: section.get('priority'),
    insertFormats: section.get('insertFormats'),
  });
}
