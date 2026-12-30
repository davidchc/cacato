import { createDefaultSave } from './config';
import type { SaveData } from './types';

const STORAGE_KEY = 'cacato_chuva_bananas_v1';

export function loadSaveData(): SaveData {
  const defaults = createDefaultSave();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return defaults;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...defaults,
      ...parsed,
      phases: { ...defaults.phases, ...(parsed.phases ?? {}) },
      stats: { ...defaults.stats, ...(parsed.stats ?? {}) },
      achievements: Array.isArray(parsed.achievements)
        ? parsed.achievements.filter((a): a is string => typeof a === 'string')
        : [],
      customization: {
        ...defaults.customization,
        ...(parsed.customization ?? {}),
      },
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota or privacy mode fallback — ignore silently
  }
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSave();
  persistSaveData(fresh);
  return fresh;
}
