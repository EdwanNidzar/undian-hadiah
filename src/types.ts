export type ParticipantStatus = 'eligible' | 'won' | 'disqualified';

export interface Participant {
  id: string;
  nokedatangan: string;
  nama: string;
  nohp: string;
  status: ParticipantStatus;
  wonPrizeId?: string;
  wonAt?: string;
}

export interface Prize {
  id: string;
  name: string;
  quantity: number;
  imageDataUrl?: string;
}

export interface WinnerRecord {
  id: string;
  prizeId: string;
  prizeName: string;
  unitIndex: number;
  participantId: string;
  nokedatangan: string;
  nama: string;
  nohp: string;
  wonAt: string;
  status: 'valid' | 'redrawn';
}

export type ThemePresetId =
  | 'crimson'
  | 'royal'
  | 'obsidian-gold'
  | 'emerald'
  | 'violet'
  | 'custom';

export type StageLayoutMode = 'videotron-4-3' | 'responsive';

export type StageCardStyle = 'solid' | 'glass' | 'none';

export type EventTitleStyle =
  | 'pill-dark'
  | 'pill-accent'
  | 'plain-dark'
  | 'plain-white';

export type AdminRole = 'admin' | 'superadmin';

export interface StageSettings {
  eventTitle: string;
  showEventTitle: boolean;
  eventTitleSize: number;
  eventTitleStyle: EventTitleStyle;
  brandName: string;
  brandLogoDataUrl?: string;
  winnerCountLabel: string;
  winnerNumberLabel: string;
  drawButtonLabel: string;
  themePreset: ThemePresetId;
  customBgFrom: string;
  customBgTo: string;
  customAccent: string;
  customBgImageDataUrl?: string;
  customFrameOverlayDataUrl?: string;
  customBgDimOverlay: boolean;
  stageLayoutMode: StageLayoutMode;
  stageCardStyle: StageCardStyle;
  stageCardScale: number;
  stageCardOffsetY: number;
  stopMode: 'auto' | 'manual';
  spinDurationMs: number;
  phonePrivacy: 'masked' | 'full' | 'hidden';
  redrawReturnsToPool: boolean;
  soundEnabled: boolean;
  adminPin: string;
  superadminPin: string;
}

export interface AppState {
  participants: Participant[];
  prizes: Prize[];
  winners: WinnerRecord[];
  activePrizeId: string;
  settings: StageSettings;
  version: number;
}

export type ControlTab = 'participants' | 'prizes' | 'winners' | 'settings';
