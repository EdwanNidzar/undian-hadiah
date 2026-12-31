import type { StageSettings, ThemePresetId } from '../types';

export interface ThemePalette {
  id: Exclude<ThemePresetId, 'custom'>;
  name: string;
  description: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  accentHover: string;
  pillBg: string;
  pillText: string;
  glow: string;
  cardBg: string;
  cardBorder: string;
}

export const THEME_PRESETS: ThemePalette[] = [
  {
    id: 'crimson',
    name: 'Crimson Stage',
    description: 'Merah panggung ikonik & kartu putih bersih',
    bgFrom: '#e11d2e',
    bgTo: '#7f1d1d',
    accent: '#dc2626',
    accentHover: '#b91c1c',
    pillBg: '#272b36',
    pillText: '#ffffff',
    glow: 'rgba(220, 38, 38, 0.34)',
    cardBg: '#edf0f7',
    cardBorder: '#c5cede',
  },
  {
    id: 'royal',
    name: 'Royal Blue',
    description: 'Biru panggung korporat & modern',
    bgFrom: '#2563eb',
    bgTo: '#172554',
    accent: '#1d4ed8',
    accentHover: '#1e40af',
    pillBg: '#1e293b',
    pillText: '#ffffff',
    glow: 'rgba(37, 99, 235, 0.34)',
    cardBg: '#eef2fb',
    cardBorder: '#c7d2e8',
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    description: 'Hitam elegan & aksen emas gala',
    bgFrom: '#262626',
    bgTo: '#09090b',
    accent: '#b45309',
    accentHover: '#92400e',
    pillBg: '#18181b',
    pillText: '#fcd34d',
    glow: 'rgba(217, 119, 6, 0.36)',
    cardBg: '#f5f3ef',
    cardBorder: '#d6cfc2',
  },
  {
    id: 'emerald',
    name: 'Emerald Gala',
    description: 'Hijau zamrud segar & mewah',
    bgFrom: '#059669',
    bgTo: '#064e3b',
    accent: '#047857',
    accentHover: '#065f46',
    pillBg: '#1f2937',
    pillText: '#ffffff',
    glow: 'rgba(5, 150, 105, 0.34)',
    cardBg: '#edf4f2',
    cardBorder: '#c3d5cf',
  },
  {
    id: 'violet',
    name: 'Electric Violet',
    description: 'Ungu futuristik ala festival',
    bgFrom: '#7c3aed',
    bgTo: '#2e1065',
    accent: '#6d28d9',
    accentHover: '#5b21b6',
    pillBg: '#1e1b4b',
    pillText: '#ffffff',
    glow: 'rgba(124, 58, 237, 0.34)',
    cardBg: '#f1effa',
    cardBorder: '#cfc8e6',
  },
];

function darkenHex(hex: string, factor = 0.82): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(220, 38, 38, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveTheme(settings: StageSettings): Omit<ThemePalette, 'id' | 'name' | 'description'> {
  if (settings.themePreset === 'custom') {
    return {
      bgFrom: settings.customBgFrom || '#e11d2e',
      bgTo: settings.customBgTo || '#7f1d1d',
      accent: settings.customAccent || '#dc2626',
      accentHover: darkenHex(settings.customAccent || '#dc2626'),
      pillBg: '#272b36',
      pillText: '#ffffff',
      glow: hexToRgba(settings.customAccent || '#dc2626', 0.34),
      cardBg: '#edf0f7',
      cardBorder: '#c5cede',
    };
  }
  const preset = THEME_PRESETS.find((t) => t.id === settings.themePreset) ?? THEME_PRESETS[0];
  return preset;
}
