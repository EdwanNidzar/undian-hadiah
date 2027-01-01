import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AppState,
  Participant,
  Prize,
  StageSettings,
  WinnerRecord,
} from '../types';
import { createId } from './random';

export type CloudSyncScope = 'participants' | 'draw' | 'config' | 'all';
export type CloudStatus = 'disabled' | 'connecting' | 'connected' | 'error';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const SUPABASE_ANON_KEY =
  (
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
    (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)
  )?.trim() ?? '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const CLIENT_ID = createId('client');
const CHANNEL_NAME = 'undian-live-sync';
const CONFIG_ROW_ID = 'main';
const READ_PAGE_SIZE = 1000;
const WRITE_BATCH_SIZE = 500;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

interface DbConfigRow {
  id: string;
  prizes: Prize[] | null;
  active_prize_id: string | null;
  settings: Partial<StageSettings> | null;
  updated_at?: string;
}

interface DbParticipantRow {
  id: string;
  nokedatangan: string;
  nama: string;
  nohp: string | null;
  status: Participant['status'];
  won_prize_id: string | null;
  won_at: string | null;
  sort_order: number;
  created_at?: string;
}

interface DbWinnerRow {
  id: string;
  prize_id: string;
  prize_name: string;
  unit_index: number;
  participant_id: string;
  nokedatangan: string;
  nama: string;
  nohp: string | null;
  won_at: string;
  status: WinnerRecord['status'];
}

let activeChannel: RealtimeChannel | null = null;
let errorCallback: ((message: string) => void) | null = null;

export function setCloudErrorHandler(handler: ((message: string) => void) | null): void {
  errorCallback = handler;
}

function reportError(context: string, err: unknown): void {
  console.error(`[Supabase] ${context}:`, err);
  if (errorCallback) {
    errorCallback(`Gagal sinkron ke cloud (${context}). Cek koneksi internet.`);
  }
}

function mapRowToParticipant(row: DbParticipantRow): Participant {
  return {
    id: row.id,
    nokedatangan: row.nokedatangan,
    nama: row.nama,
    nohp: row.nohp ?? '',
    status: row.status,
    wonPrizeId: row.won_prize_id ?? undefined,
    wonAt: row.won_at ?? undefined,
  };
}

function mapParticipantToRow(p: Participant, sortOrder: number): DbParticipantRow {
  return {
    id: p.id,
    nokedatangan: p.nokedatangan,
    nama: p.nama,
    nohp: p.nohp ?? '',
    status: p.status,
    won_prize_id: p.wonPrizeId ?? null,
    won_at: p.wonAt ?? null,
    sort_order: sortOrder,
  };
}

function mapRowToWinner(row: DbWinnerRow): WinnerRecord {
  return {
    id: row.id,
    prizeId: row.prize_id,
    prizeName: row.prize_name,
    unitIndex: row.unit_index,
    participantId: row.participant_id,
    nokedatangan: row.nokedatangan,
    nama: row.nama,
    nohp: row.nohp ?? '',
    wonAt: row.won_at,
    status: row.status,
  };
}

function mapWinnerToRow(w: WinnerRecord): DbWinnerRow {
  return {
    id: w.id,
    prize_id: w.prizeId,
    prize_name: w.prizeName,
    unit_index: w.unitIndex,
    participant_id: w.participantId,
    nokedatangan: w.nokedatangan,
    nama: w.nama,
    nohp: w.nohp ?? '',
    won_at: w.wonAt,
    status: w.status,
  };
}

function sendBroadcast(scope: CloudSyncScope): void {
  if (!activeChannel) return;
  try {
    activeChannel.send({
      type: 'broadcast',
      event: 'sync',
      payload: {
        senderId: CLIENT_ID,
        scope,
        ts: Date.now(),
      },
    });
  } catch {
    // Safety polling fallback catches any missed broadcast
  }
}

async function insertParticipantsBatched(
  participants: Participant[],
  startOrder = 0
): Promise<void> {
  if (!supabase || participants.length === 0) return;
  for (let i = 0; i < participants.length; i += WRITE_BATCH_SIZE) {
    const chunk = participants
      .slice(i, i + WRITE_BATCH_SIZE)
      .map((p, idx) => mapParticipantToRow(p, startOrder + i + idx));
    const { error } = await supabase.from('undian_participants').upsert(chunk, {
      onConflict: 'id',
    });
    if (error) throw error;
  }
}

async function insertWinnersBatched(winners: WinnerRecord[]): Promise<void> {
  if (!supabase || winners.length === 0) return;
  for (let i = 0; i < winners.length; i += WRITE_BATCH_SIZE) {
    const chunk = winners.slice(i, i + WRITE_BATCH_SIZE).map(mapWinnerToRow);
    const { error } = await supabase.from('undian_winners').upsert(chunk, {
      onConflict: 'id',
    });
    if (error) throw error;
  }
}

export async function fetchCloudConfig(): Promise<{
  prizes: Prize[];
  activePrizeId: string;
  settings: Partial<StageSettings>;
} | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('undian_config')
    .select('id, prizes, active_prize_id, settings')
    .eq('id', CONFIG_ROW_ID)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const row = data as DbConfigRow;
  return {
    prizes: Array.isArray(row.prizes) ? row.prizes : [],
    activePrizeId: row.active_prize_id ?? '',
    settings: row.settings ?? {},
  };
}

export async function fetchCloudParticipants(): Promise<Participant[]> {
  if (!supabase) return [];
  const all: Participant[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('undian_participants')
      .select('id, nokedatangan, nama, nohp, status, won_prize_id, won_at, sort_order, created_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .range(from, from + READ_PAGE_SIZE - 1);

    if (error) throw error;
    const rows = (data ?? []) as DbParticipantRow[];
    for (const row of rows) {
      all.push(mapRowToParticipant(row));
    }
    if (rows.length < READ_PAGE_SIZE) break;
    from += READ_PAGE_SIZE;
  }

  return all;
}

export async function fetchCloudWinners(): Promise<WinnerRecord[]> {
  if (!supabase) return [];
  const all: WinnerRecord[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('undian_winners')
      .select('id, prize_id, prize_name, unit_index, participant_id, nokedatangan, nama, nohp, won_at, status')
      .order('won_at', { ascending: true })
      .range(from, from + READ_PAGE_SIZE - 1);

    if (error) throw error;
    const rows = (data ?? []) as DbWinnerRow[];
    for (const row of rows) {
      all.push(mapRowToWinner(row));
    }
    if (rows.length < READ_PAGE_SIZE) break;
    from += READ_PAGE_SIZE;
  }

  return all;
}

export async function fetchFullCloudState(): Promise<Partial<AppState> | null> {
  if (!supabase) return null;
  const config = await fetchCloudConfig();
  if (!config) return null;

  const [participants, winners] = await Promise.all([
    fetchCloudParticipants(),
    fetchCloudWinners(),
  ]);

  return {
    prizes: config.prizes,
    activePrizeId: config.activePrizeId,
    settings: config.settings as StageSettings,
    participants,
    winners,
    version: 1,
  };
}

export async function seedCloudState(state: AppState): Promise<void> {
  if (!supabase) return;
  try {
    const { error: cfgError } = await supabase.from('undian_config').upsert(
      {
        id: CONFIG_ROW_ID,
        prizes: state.prizes,
        active_prize_id: state.activePrizeId,
        settings: state.settings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (cfgError) throw cfgError;

    await insertParticipantsBatched(state.participants, 0);
    await insertWinnersBatched(state.winners);
    sendBroadcast('all');
  } catch (err) {
    reportError('seed data awal', err);
  }
}

export async function cloudSaveConfig(
  prizes: Prize[],
  activePrizeId: string,
  settings: StageSettings
): Promise<void> {
  if (!supabase) return;
  try {
    const { error } = await supabase.from('undian_config').upsert(
      {
        id: CONFIG_ROW_ID,
        prizes,
        active_prize_id: activePrizeId,
        settings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (error) throw error;
    sendBroadcast('config');
  } catch (err) {
    reportError('simpan pengaturan', err);
  }
}

export async function cloudAppendParticipants(
  extra: Participant[],
  startOrder: number
): Promise<void> {
  if (!supabase || extra.length === 0) return;
  try {
    await insertParticipantsBatched(extra, startOrder);
    sendBroadcast('participants');
  } catch (err) {
    reportError('tambah peserta', err);
  }
}

export async function cloudReplaceParticipants(next: Participant[]): Promise<void> {
  if (!supabase) return;
  try {
    const { error: delWinErr } = await supabase
      .from('undian_winners')
      .delete()
      .not('id', 'is', null);
    if (delWinErr) throw delWinErr;

    const { error: delPartErr } = await supabase
      .from('undian_participants')
      .delete()
      .not('id', 'is', null);
    if (delPartErr) throw delPartErr;

    await insertParticipantsBatched(next, 0);
    sendBroadcast('all');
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
  if (!supabase) return;
  try {
    const { error } = await supabase
      .from('undian_participants')
      .update({
        status,
        won_prize_id: status === 'won' ? (wonPrizeId ?? null) : null,
        won_at: status === 'won' ? (wonAt ?? null) : null,
      })
      .eq('id', id);
    if (error) throw error;
    sendBroadcast('participants');
  } catch (err) {
    reportError('ubah status peserta', err);
  }
}

export async function cloudDeleteParticipant(id: string): Promise<void> {
  if (!supabase) return;
  try {
    const { error } = await supabase
      .from('undian_participants')
      .delete()
      .eq('id', id);
    if (error) throw error;
    sendBroadcast('participants');
  } catch (err) {
    reportError('hapus peserta', err);
  }
}

export async function cloudRecordWinner(
  participant: Participant,
  record: WinnerRecord
): Promise<void> {
  if (!supabase) return;
  try {
    const { error: partErr } = await supabase
      .from('undian_participants')
      .update({
        status: 'won',
        won_prize_id: record.prizeId,
        won_at: record.wonAt,
      })
      .eq('id', participant.id);
    if (partErr) throw partErr;

    const { error: winErr } = await supabase
      .from('undian_winners')
      .upsert(mapWinnerToRow(record), { onConflict: 'id' });
    if (winErr) throw winErr;

    sendBroadcast('draw');
  } catch (err) {
    reportError('simpan pemenang', err);
  }
}

export async function cloudRedrawWinner(
  winnerId: string,
  participantId: string,
  nextStatus: Participant['status']
): Promise<void> {
  if (!supabase) return;
  try {
    const { error: winErr } = await supabase
      .from('undian_winners')
      .update({ status: 'redrawn' })
      .eq('id', winnerId);
    if (winErr) throw winErr;

    const { error: partErr } = await supabase
      .from('undian_participants')
      .update({
        status: nextStatus,
        won_prize_id: null,
        won_at: null,
      })
      .eq('id', participantId);
    if (partErr) throw partErr;

    sendBroadcast('draw');
  } catch (err) {
    reportError('undi ulang', err);
  }
}

export async function cloudResetSession(): Promise<void> {
  if (!supabase) return;
  try {
    const { error: delWinErr } = await supabase
      .from('undian_winners')
      .delete()
      .not('id', 'is', null);
    if (delWinErr) throw delWinErr;

    const { error: updPartErr } = await supabase
      .from('undian_participants')
      .update({
        status: 'eligible',
        won_prize_id: null,
        won_at: null,
      })
      .not('id', 'is', null);
    if (updPartErr) throw updPartErr;

    sendBroadcast('draw');
  } catch (err) {
    reportError('reset sesi undian', err);
  }
}

export async function cloudRenamePrizeInWinners(
  prizeId: string,
  prizeName: string
): Promise<void> {
  if (!supabase) return;
  try {
    const { error } = await supabase
      .from('undian_winners')
      .update({ prize_name: prizeName })
      .eq('prize_id', prizeId);
    if (error) throw error;
    sendBroadcast('draw');
  } catch (err) {
    reportError('ubah nama hadiah pemenang', err);
  }
}

export async function cloudResetAllData(fresh: AppState): Promise<void> {
  if (!supabase) return;
  try {
    const { error: delWinErr } = await supabase
      .from('undian_winners')
      .delete()
      .not('id', 'is', null);
    if (delWinErr) throw delWinErr;

    const { error: delPartErr } = await supabase
      .from('undian_participants')
      .delete()
      .not('id', 'is', null);
    if (delPartErr) throw delPartErr;

    await seedCloudState(fresh);
  } catch (err) {
    reportError('reset semua data', err);
  }
}

export function subscribeCloudSync(
  onSync: (scope: CloudSyncScope) => void,
  onStatus: (status: CloudStatus) => void
): () => void {
  if (!supabase) {
    onStatus('disabled');
    return () => {};
  }

  onStatus('connecting');

  const channel = supabase
    .channel(CHANNEL_NAME, {
      config: {
        broadcast: { self: false },
      },
    })
    .on('broadcast', { event: 'sync' }, (message) => {
      const payload = message.payload as
        | { senderId?: string; scope?: CloudSyncScope }
        | undefined;
      if (!payload || payload.senderId === CLIENT_ID) return;
      onSync(payload.scope ?? 'all');
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        onStatus('connected');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        onStatus('error');
      } else if (status === 'CLOSED') {
        onStatus('error');
      }
    });

  activeChannel = channel;

  return () => {
    if (activeChannel === channel) {
      activeChannel = null;
    }
    supabase?.removeChannel(channel);
  };
}
