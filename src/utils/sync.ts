import type { AppState } from '../types';
import { createId } from './random';

const TAB_ID = createId('tab');
const CHANNEL_NAME = 'undian-hadiah-sync';
const LS_PING_KEY = 'undian_hadiah_sync_ping';

interface SyncMessage {
  type: 'state-updated';
  senderId: string;
  timestamp: number;
  state: AppState;
}

interface StoragePing {
  senderId: string;
  timestamp: number;
}

let sharedChannel: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

export function broadcastStateUpdate(state: AppState): void {
  const timestamp = Date.now();
  const channel = getBroadcastChannel();
  if (channel) {
    try {
      const msg: SyncMessage = {
        type: 'state-updated',
        senderId: TAB_ID,
        timestamp,
        state,
      };
      channel.postMessage(msg);
    } catch {
      // Fallback ping below still notifies other tabs
    }
  }

  try {
    const ping: StoragePing = { senderId: TAB_ID, timestamp };
    localStorage.setItem(LS_PING_KEY, JSON.stringify(ping));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function subscribeStateUpdates(
  onRemoteState: (state: AppState | null) => void
): () => void {
  const handledTimestamps = new Set<number>();

  const markHandled = (ts: number): boolean => {
    if (handledTimestamps.has(ts)) return false;
    handledTimestamps.add(ts);
    if (handledTimestamps.size > 50) {
      const oldest = handledTimestamps.values().next().value;
      if (oldest !== undefined) handledTimestamps.delete(oldest);
    }
    return true;
  };

  let listenerChannel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      listenerChannel = new BroadcastChannel(CHANNEL_NAME);
      listenerChannel.onmessage = (event: MessageEvent<SyncMessage>) => {
        const data = event.data;
        if (!data || data.type !== 'state-updated' || data.senderId === TAB_ID) {
          return;
        }
        if (!markHandled(data.timestamp)) return;
        onRemoteState(data.state);
      };
    } catch {
      listenerChannel = null;
    }
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== LS_PING_KEY || !event.newValue) return;
    try {
      const ping = JSON.parse(event.newValue) as StoragePing;
      if (!ping || ping.senderId === TAB_ID) return;
      if (!markHandled(ping.timestamp)) return;
      onRemoteState(null);
    } catch {
      // Ignore malformed payload
    }
  };

  window.addEventListener('storage', handleStorage);

  return () => {
    if (listenerChannel) {
      try {
        listenerChannel.close();
      } catch {
        // Ignore close error
      }
    }
    window.removeEventListener('storage', handleStorage);
  };
}
