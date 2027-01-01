import type {
  AppState,
  Participant,
  Prize,
  StageSettings,
  WinnerRecord,
} from '../types';

export type CloudStatus = 'disabled' | 'connecting' | 'connected' | 'error';

const RAW_API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';
const API_URL = RAW_API_URL.replace(/\/+$/, '');

export const isCloudConfigured = Boolean(API_URL);

interface CloudVersions {
  configVersion: number;
  participantsVersion: number;
  winnersVersion: number;
}

export interface VersionsCheckResult extends CloudVersions {
  exists: boolean;
  configChanged: boolean;
  participantsChanged: boolean;
  winnersChanged: boolean;
}

const knownVersions: CloudVersions = {
  configVersion: 0,
  participantsVersion: 0,
  winnersVersion: 0,
};

let errorCallback: ((message: string) => void) | null = null;

export function setCloudErrorHandler(handler: ((message: string) => void) | null): void {
  errorCallback = handler;
}

function reportError(context: string, err: unknown): void {
  console.error(`[Hostinger API] ${context}:`, err);
  if (errorCallback) {
    errorCallback(`Gagal sinkron ke server (${context}). Cek koneksi internet.`);
  }
}

function updateKnownVersions(patch: Partial<CloudVersions>): void {
  if (typeof patch.configVersion === 'number' && patch.configVersion > knownVersions.configVersion) {
    knownVersions.configVersion = patch.configVersion;
  }
  if (
    typeof patch.participantsVersion === 'number' &&
    patch.participantsVersion > knownVersions.participantsVersion
  ) {
    knownVersions.participantsVersion = patch.participantsVersion;
  }
  if (
    typeof patch.winnersVersion === 'number' &&
    patch.winnersVersion > knownVersions.winnersVersion
  ) {
    knownVersions.winnersVersion = patch.winnersVersion;
  }
}

const LAST_POLL_LS_KEY = 'undian_last_cloud_poll_at';

export function getLastCloudPollAt(): number {
  try {
    const raw = localStorage.getItem(LAST_POLL_LS_KEY);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

export function markCloudPollNow(): void {
  try {
    localStorage.setItem(LAST_POLL_LS_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('429');
}

function buildUrl(action: string): string {
  const sep = API_URL.includes('?') ? '&' : '?';
  return `${API_URL}${sep}action=${encodeURIComponent(action)}`;
}

async function parseApiResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let json: (T & { ok?: boolean; error?: string }) | null = null;
  try {
    json = text ? (JSON.parse(text) as T & { ok?: boolean; error?: string }) : null;
  } catch {
    // Non-JSON response (e.g. Hostinger 429 HTML page)
  }
  if (!res.ok || (json && json.ok === false)) {
    throw new Error(json?.error || `HTTP ${res.status}`);
  }
  if (!json) {
    throw new Error(`Invalid response (HTTP ${res.status})`);
  }
  return json;
}

async function apiGet<T>(action: string): Promise<T> {
  // No custom headers -> CORS simple request (zero OPTIONS preflight)
  const res = await fetch(buildUrl(action), {
    method: 'GET',
    cache: 'no-store',
  });
  return parseApiResponse<T>(res);
}

async function apiPost<T>(action: string, body: Record<string, unknown>): Promise<T> {
  // text/plain keeps POST as a CORS simple request (api.php reads raw php://input JSON)
  const res = await fetch(buildUrl(action), {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'text/plain;charset=UTF-8',
    },
    body: JSON.stringify(body),
  });
  return parseApiResponse<T>(res);
}

export async function fetchCloudVersions(): Promise<VersionsCheckResult> {
  const data = await apiGet<{
    exists: boolean;
    configVersion: number;
    participantsVersion: number;
    winnersVersion: number;
  }>('versions');

  const configVersion = Number(data.configVersion || 0);
  const participantsVersion = Number(data.participantsVersion || 0);
  const winnersVersion = Number(data.winnersVersion || 0);

  return {
    exists: Boolean(data.exists),
    configVersion,
    participantsVersion,
    winnersVersion,
    configChanged: data.exists && configVersion !== knownVersions.configVersion,
    participantsChanged:
      data.exists && participantsVersion !== knownVersions.participantsVersion,
    winnersChanged: data.exists && winnersVersion !== knownVersions.winnersVersion,
  };
}

export async function fetchFullCloudState(): Promise<Partial<AppState> | null> {
  if (!isCloudConfigured) return null;
  const data = await apiGet<{
    exists: boolean;
    configVersion: number;
    participantsVersion: number;
    winnersVersion: number;
    prizes?: Prize[];
    activePrizeId?: string;
    settings?: Partial<StageSettings>;
    participants?: Participant[];
    winners?: WinnerRecord[];
  }>('full');

  if (!data.exists) return null;

  updateKnownVersions({
    configVersion: data.configVersion,
    participantsVersion: data.participantsVersion,
    winnersVersion: data.winnersVersion,
  });

  return {
    prizes: Array.isArray(data.prizes) ? data.prizes : [],
    activePrizeId: data.activePrizeId ?? '',
    settings: (data.settings ?? {}) as StageSettings,
    participants: Array.isArray(data.participants) ? data.participants : [],
    winners: Array.isArray(data.winners) ? data.winners : [],
    version: 1,
  };
}

export async function fetchCloudConfig(): Promise<{
  prizes: Prize[];
  activePrizeId: string;
  settings: Partial<StageSettings>;
} | null> {
  if (!isCloudConfigured) return null;
  const data = await apiGet<{
    exists: boolean;
    configVersion: number;
    prizes?: Prize[];
    activePrizeId?: string;
    settings?: Partial<StageSettings>;
  }>('config');

  if (!data.exists) return null;
  updateKnownVersions({ configVersion: data.configVersion });

  return {
    prizes: Array.isArray(data.prizes) ? data.prizes : [],
    activePrizeId: data.activePrizeId ?? '',
    settings: data.settings ?? {},
  };
}

export async function fetchCloudParticipants(): Promise<Participant[]> {
  if (!isCloudConfigured) return [];
  const data = await apiGet<{
    participantsVersion: number;
    participants?: Participant[];
  }>('participants');
  updateKnownVersions({ participantsVersion: data.participantsVersion });
  return Array.isArray(data.participants) ? data.participants : [];
}

export async function fetchCloudWinners(): Promise<WinnerRecord[]> {
  if (!isCloudConfigured) return [];
  const data = await apiGet<{
    winnersVersion: number;
    winners?: WinnerRecord[];
  }>('winners');
  updateKnownVersions({ winnersVersion: data.winnersVersion });
  return Array.isArray(data.winners) ? data.winners : [];
}

export async function seedCloudState(state: AppState): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('seed', {
      prizes: state.prizes,
      activePrizeId: state.activePrizeId,
      settings: state.settings,
      participants: state.participants,
      winners: state.winners,
    });
    updateKnownVersions(res);
  } catch (err) {
    reportError('seed data awal', err);
  }
}

export async function cloudSaveConfig(
  prizes: Prize[],
  activePrizeId: string,
  settings: StageSettings
): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('save_config', {
      prizes,
      activePrizeId,
      settings,
    });
    updateKnownVersions(res);
  } catch (err) {
    reportError('simpan pengaturan', err);
  }
}

export async function cloudAppendParticipants(
  extra: Participant[],
  startOrder: number
): Promise<void> {
  if (!isCloudConfigured || extra.length === 0) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('append_participants', {
      participants: extra,
      startOrder,
    });
    updateKnownVersions(res);
  } catch (err) {
    reportError('tambah peserta', err);
  }
}

export async function cloudReplaceParticipants(next: Participant[]): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('replace_participants', {
      participants: next,
    });
    updateKnownVersions(res);
  } catch (err) {
    reportError('ganti daftar peserta', err);
  }
}

export async function cloudUpdateParticipantStatus(
  id: string,
  status: Participant['status'],
  wonPrizeId?: string,
  wonAt?: string
): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('update_participant_status', {
      id,
      status,
      wonPrizeId,
      wonAt,
    });
    updateKnownVersions(res);
  } catch (err) {
    reportError('ubah status peserta', err);
  }
}

export async function cloudDeleteParticipant(id: string): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('delete_participant', { id });
    updateKnownVersions(res);
  } catch (err) {
    reportError('hapus peserta', err);
  }
}

export async function cloudRecordWinner(
  participant: Participant,
  record: WinnerRecord
): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('record_winner', {
      participantId: participant.id,
      record,
    });
    updateKnownVersions(res);
  } catch (err) {
    reportError('simpan pemenang', err);
  }
}

export async function cloudRedrawWinner(
  winnerId: string,
  participantId: string,
  nextStatus: Participant['status']
): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('redraw_winner', {
      winnerId,
      participantId,
      nextStatus,
    });
    updateKnownVersions(res);
  } catch (err) {
    reportError('undi ulang', err);
  }
}

export async function cloudRenamePrizeInWinners(
  prizeId: string,
  prizeName: string
): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('rename_prize_winners', {
      prizeId,
      prizeName,
    });
    updateKnownVersions(res);
  } catch (err) {
    reportError('ubah nama hadiah pemenang', err);
  }
}

export async function cloudResetSession(): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('reset_session', {});
    updateKnownVersions(res);
  } catch (err) {
    reportError('reset sesi undian', err);
  }
}

export async function cloudResetAllData(fresh: AppState): Promise<void> {
  if (!isCloudConfigured) return;
  try {
    const res = await apiPost<Partial<CloudVersions>>('reset_all', {
      prizes: fresh.prizes,
      activePrizeId: fresh.activePrizeId,
      settings: fresh.settings,
      participants: fresh.participants,
      winners: fresh.winners,
    });
    updateKnownVersions(res);
  } catch (err) {
    reportError('reset semua data', err);
  }
}
