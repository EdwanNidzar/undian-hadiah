import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { AdminPage } from './components/AdminPage';
import { StageView } from './components/StageView';
import { ParticipantsTab } from './components/tabs/ParticipantsTab';
import { PrizesTab } from './components/tabs/PrizesTab';
import { SettingsTab } from './components/tabs/SettingsTab';
import { WinnersTab } from './components/tabs/WinnersTab';
import {
  DEFAULT_SETTINGS,
  createDefaultState,
  generateDemoParticipants,
} from './data/defaults';
import type {
  AdminRole,
  AppState,
  ControlTab,
  Participant,
  Prize,
  StageSettings,
  WinnerRecord,
} from './types';
import { createId } from './utils/random';
import { clearAppState, loadAppState, saveAppState } from './utils/storage';
import {
  cloudAppendParticipants,
  cloudDeleteParticipant,
  cloudRecordWinner,
  cloudRedrawWinner,
  cloudRenamePrizeInWinners,
  cloudReplaceParticipants,
  cloudResetAllData,
  cloudResetSession,
  cloudSaveConfig,
  cloudUpdateParticipantStatus,
  fetchCloudConfig,
  fetchCloudParticipants,
  fetchCloudWinners,
  fetchFullCloudState,
  isSupabaseConfigured,
  seedCloudState,
  setCloudErrorHandler,
  subscribeCloudSync,
  type CloudStatus,
  type CloudSyncScope,
} from './utils/supabase';
import { broadcastStateUpdate, subscribeStateUpdates } from './utils/sync';

interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'warning' | 'success';
}

const getAdminRole = (path: string): AdminRole | null => {
  if (path === '/superadmin' || path.startsWith('/superadmin/')) return 'superadmin';
  if (path === '/admin' || path.startsWith('/admin/')) return 'admin';
  return null;
};

function normalizeSavedState(saved: Partial<AppState> | null): AppState | null {
  if (!saved || !Array.isArray(saved.prizes)) return null;
  const mergedSettings: StageSettings = {
    ...DEFAULT_SETTINGS,
    ...(saved.settings ?? {}),
  };
  const safePrizes = saved.prizes;
  const safeActiveId = safePrizes.some((p) => p.id === saved.activePrizeId)
    ? (saved.activePrizeId ?? '')
    : (safePrizes[0]?.id ?? '');
  return {
    participants: Array.isArray(saved.participants) ? saved.participants : [],
    prizes: safePrizes,
    winners: Array.isArray(saved.winners) ? saved.winners : [],
    activePrizeId: safeActiveId,
    settings: mergedSettings,
    version: 1,
  };
}

export function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [state, setState] = useState<AppState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>(() =>
    isSupabaseConfigured ? 'connecting' : 'disabled'
  );
  const [localMutationSeq, setLocalMutationSeq] = useState(0);
  const [activeTab, setActiveTab] = useState<ControlTab>('participants');
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const configSaveTimerRef = useRef<number | null>(null);
  const hasPendingSaveRef = useRef(false);
  const hasPendingConfigSaveRef = useRef(false);
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const adminRole = getAdminRole(pathname);
  const isSuperadmin = adminRole === 'superadmin';

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
  }, []);

  // Update document title per route
  useEffect(() => {
    document.title =
      adminRole === 'superadmin'
        ? 'Superadmin — Undian Hadiah & Doorprize'
        : adminRole === 'admin'
          ? 'Admin — Undian Hadiah & Doorprize'
          : 'Undian Hadiah & Doorprize — Stage App';
  }, [adminRole]);

  // Helper for local mutations only (triggers IndexedDB persist + tab broadcast)
  const mutateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState(updater);
    hasPendingSaveRef.current = true;
    setLocalMutationSeq((n) => n + 1);
  }, []);

  // Debounced cloud config save (keeps slider drags smooth across multi-laptop)
  const scheduleCloudConfigSave = useCallback(() => {
    if (!isSupabaseConfigured) return;
    hasPendingConfigSaveRef.current = true;
    if (configSaveTimerRef.current) window.clearTimeout(configSaveTimerRef.current);
    configSaveTimerRef.current = window.setTimeout(() => {
      const snapshot = stateRef.current;
      hasPendingConfigSaveRef.current = false;
      cloudSaveConfig(snapshot.prizes, snapshot.activePrizeId, snapshot.settings);
    }, 300);
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastState['tone'] = 'info') => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, tone });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
    },
    []
  );

  // Route Supabase sync errors to toast notifications
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    setCloudErrorHandler((msg) => notify(msg, 'warning'));
    return () => setCloudErrorHandler(null);
  }, [notify]);

  // Apply remote cloud state cleanly (cache locally in IndexedDB, never re-push to cloud)
  const applyRemoteState = useCallback((next: AppState) => {
    stateRef.current = next;
    setState(next);
    saveAppState(next);
    broadcastStateUpdate(next);
  }, []);

  const refreshFromCloud = useCallback(
    async (scope: CloudSyncScope, skipConfigIfPending = false) => {
      if (!isSupabaseConfigured) return;
      try {
        if (scope === 'participants') {
          const participants = await fetchCloudParticipants();
          const next: AppState = { ...stateRef.current, participants };
          applyRemoteState(next);
        } else if (scope === 'draw') {
          const [participants, winners] = await Promise.all([
            fetchCloudParticipants(),
            fetchCloudWinners(),
          ]);
          const next: AppState = { ...stateRef.current, participants, winners };
          applyRemoteState(next);
        } else if (scope === 'config') {
          if (skipConfigIfPending && hasPendingConfigSaveRef.current) return;
          const cfg = await fetchCloudConfig();
          if (!cfg) return;
          const mergedSettings: StageSettings = {
            ...DEFAULT_SETTINGS,
            ...(cfg.settings ?? {}),
          };
          const safePrizes = cfg.prizes;
          const safeActiveId = safePrizes.some((p) => p.id === cfg.activePrizeId)
            ? cfg.activePrizeId
            : (safePrizes[0]?.id ?? '');
          const next: AppState = {
            ...stateRef.current,
            prizes: safePrizes,
            activePrizeId: safeActiveId,
            settings: mergedSettings,
          };
          applyRemoteState(next);
        } else {
          const cloudState = await fetchFullCloudState();
          const normalized = normalizeSavedState(cloudState);
          if (!normalized) return;
          if (skipConfigIfPending && hasPendingConfigSaveRef.current) {
            const next: AppState = {
              ...stateRef.current,
              participants: normalized.participants,
              winners: normalized.winners,
            };
            applyRemoteState(next);
          } else {
            applyRemoteState(normalized);
          }
        }
      } catch (err) {
        console.error(`[Supabase] refresh(${scope}):`, err);
      }
    },
    [applyRemoteState]
  );

  // Load persisted state from IndexedDB first, then sync with Supabase cloud
  useEffect(() => {
    let alive = true;
    loadAppState().then(async (saved) => {
      if (!alive) return;
      const localNormalized = normalizeSavedState(saved);
      if (localNormalized) {
        stateRef.current = localNormalized;
        setState(localNormalized);
      }

      if (isSupabaseConfigured) {
        try {
          const cloudRaw = await fetchFullCloudState();
          if (!alive) return;
          const cloudNormalized = normalizeSavedState(cloudRaw);
          if (cloudNormalized) {
            applyRemoteState(cloudNormalized);
          } else {
            // Cloud DB is empty — seed it from current local state
            await seedCloudState(localNormalized ?? stateRef.current);
          }
        } catch (err) {
          console.error('[Supabase] initial sync error:', err);
          if (alive) setCloudStatus('error');
        }
      }

      if (alive) setHydrated(true);
    });
    return () => {
      alive = false;
    };
  }, [applyRemoteState]);

  // Subscribe to Supabase Realtime Broadcast + safety refresh interval & focus/online
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const unsubscribe = subscribeCloudSync(
      (scope) => {
        refreshFromCloud(scope, true);
      },
      (status) => {
        setCloudStatus(status);
      }
    );

    const intervalId = window.setInterval(() => {
      refreshFromCloud('all', true);
    }, 8000);

    const onFocusOrOnline = () => {
      refreshFromCloud('all', true);
    };
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);

    return () => {
      unsubscribe();
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
      if (configSaveTimerRef.current) window.clearTimeout(configSaveTimerRef.current);
    };
  }, [refreshFromCloud]);

  // Subscribe to real-time updates from other tabs (without triggering re-save/broadcast)
  useEffect(() => {
    let alive = true;
    const unsubscribe = subscribeStateUpdates((remoteState) => {
      if (remoteState) {
        const normalized = normalizeSavedState(remoteState);
        if (normalized) setState(normalized);
      } else {
        loadAppState().then((saved) => {
          if (!alive) return;
          const normalized = normalizeSavedState(saved);
          if (normalized) setState(normalized);
        });
      }
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  // Auto-save and broadcast ONLY on local mutations
  useEffect(() => {
    if (!hydrated || localMutationSeq === 0) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      const snapshot = stateRef.current;
      saveAppState(snapshot).then(() => {
        hasPendingSaveRef.current = false;
        broadcastStateUpdate(snapshot);
      });
    }, 120);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [localMutationSeq, hydrated]);

  // Flush pending local changes on tab unload
  useEffect(() => {
    const flush = () => {
      if (hydrated && hasPendingSaveRef.current) {
        const snapshot = stateRef.current;
        saveAppState(snapshot);
        broadcastStateUpdate(snapshot);
        hasPendingSaveRef.current = false;
      }
      if (isSupabaseConfigured && hasPendingConfigSaveRef.current) {
        const snapshot = stateRef.current;
        hasPendingConfigSaveRef.current = false;
        cloudSaveConfig(snapshot.prizes, snapshot.activePrizeId, snapshot.settings);
      }
    };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, [hydrated]);

  const activePrizeIndex = useMemo(() => {
    const idx = state.prizes.findIndex((p) => p.id === state.activePrizeId);
    return idx >= 0 ? idx : 0;
  }, [state.prizes, state.activePrizeId]);

  const activePrize = state.prizes[activePrizeIndex];

  const adminCounts = useMemo(() => {
    const eligible = state.participants.filter((p) => p.status === 'eligible').length;
    const validWinners = state.winners.filter((w) => w.status === 'valid').length;
    return {
      eligible,
      totalParticipants: state.participants.length,
      prizes: state.prizes.length,
      validWinners,
    };
  }, [state.participants, state.prizes.length, state.winners]);

  const handleSelectPrizeByIndex = useCallback(
    (index: number) => {
      mutateState((prev) => {
        const target = prev.prizes[index];
        if (!target) return prev;
        return { ...prev, activePrizeId: target.id };
      });
      scheduleCloudConfigSave();
    },
    [mutateState, scheduleCloudConfigSave]
  );

  const handleWinnerConfirmed = useCallback(
    (participant: Participant, prize: Prize): WinnerRecord => {
      const nowIso = new Date().toISOString();
      const currentValid = stateRef.current.winners.filter(
        (w) => w.status === 'valid' && w.prizeId === prize.id
      );
      const usedSlots = new Set(currentValid.map((w) => w.unitIndex));
      let unitIndex = 1;
      while (usedSlots.has(unitIndex) && unitIndex <= prize.quantity) {
        unitIndex++;
      }

      const record: WinnerRecord = {
        id: createId('win'),
        prizeId: prize.id,
        prizeName: prize.name,
        unitIndex,
        participantId: participant.id,
        nokedatangan: participant.nokedatangan,
        nama: participant.nama,
        nohp: participant.nohp,
        wonAt: nowIso,
        status: 'valid',
      };

      mutateState((prev) => ({
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === participant.id
            ? { ...p, status: 'won', wonPrizeId: prize.id, wonAt: nowIso }
            : p
        ),
        winners: [...prev.winners, record],
      }));

      cloudRecordWinner(participant, record);
      return record;
    },
    [mutateState]
  );

  const handleRedrawWinner = useCallback(
    (winnerId: string) => {
      const target = stateRef.current.winners.find((w) => w.id === winnerId);
      if (!target || target.status === 'redrawn') return;
      const nextStatus: Participant['status'] = stateRef.current.settings.redrawReturnsToPool
        ? 'eligible'
        : 'disqualified';

      mutateState((prev) => ({
        ...prev,
        winners: prev.winners.map((w) =>
          w.id === winnerId ? { ...w, status: 'redrawn' } : w
        ),
        participants: prev.participants.map((p) =>
          p.id === target.participantId
            ? { ...p, status: nextStatus, wonPrizeId: undefined, wonAt: undefined }
            : p
        ),
      }));

      cloudRedrawWinner(winnerId, target.participantId, nextStatus);
    },
    [mutateState]
  );

  const handleReplaceParticipants = useCallback(
    (next: Participant[]) => {
      mutateState((prev) => ({
        ...prev,
        participants: next,
        winners: [],
      }));
      cloudReplaceParticipants(next);
    },
    [mutateState]
  );

  const handleAppendParticipants = useCallback(
    (extra: Participant[]) => {
      const startOrder = stateRef.current.participants.length;
      mutateState((prev) => ({
        ...prev,
        participants: [...prev.participants, ...extra],
      }));
      cloudAppendParticipants(extra, startOrder);
    },
    [mutateState]
  );

  const handleUpdateParticipantStatus = useCallback(
    (id: string, status: Participant['status']) => {
      const current = stateRef.current.participants.find((p) => p.id === id);
      mutateState((prev) => ({
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === id
            ? {
                ...p,
                status,
                wonPrizeId: status === 'won' ? p.wonPrizeId : undefined,
                wonAt: status === 'won' ? p.wonAt : undefined,
              }
            : p
        ),
      }));
      cloudUpdateParticipantStatus(
        id,
        status,
        status === 'won' ? current?.wonPrizeId : undefined,
        status === 'won' ? current?.wonAt : undefined
      );
    },
    [mutateState]
  );

  const handleDeleteParticipant = useCallback(
    (id: string) => {
      mutateState((prev) => ({
        ...prev,
        participants: prev.participants.filter((p) => p.id !== id),
      }));
      cloudDeleteParticipant(id);
    },
    [mutateState]
  );

  const handleLoadDemo = useCallback(() => {
    const demo = generateDemoParticipants(50);
    mutateState((prev) => ({
      ...prev,
      participants: demo,
      winners: [],
    }));
    cloudReplaceParticipants(demo);
  }, [mutateState]);

  const handleClearAllParticipants = useCallback(() => {
    mutateState((prev) => ({
      ...prev,
      participants: [],
      winners: [],
    }));
    cloudReplaceParticipants([]);
  }, [mutateState]);

  const handleAddPrize = useCallback(
    (prize: Prize) => {
      mutateState((prev) => ({
        ...prev,
        prizes: [...prev.prizes, prize],
        activePrizeId: prev.activePrizeId || prize.id,
      }));
      scheduleCloudConfigSave();
    },
    [mutateState, scheduleCloudConfigSave]
  );

  const handleUpdatePrize = useCallback(
    (updated: Prize) => {
      mutateState((prev) => ({
        ...prev,
        prizes: prev.prizes.map((p) => (p.id === updated.id ? updated : p)),
        winners: prev.winners.map((w) =>
          w.prizeId === updated.id ? { ...w, prizeName: updated.name } : w
        ),
      }));
      scheduleCloudConfigSave();
      cloudRenamePrizeInWinners(updated.id, updated.name);
    },
    [mutateState, scheduleCloudConfigSave]
  );

  const handleDeletePrize = useCallback(
    (id: string) => {
      mutateState((prev) => {
        const nextPrizes = prev.prizes.filter((p) => p.id !== id);
        const nextActiveId =
          prev.activePrizeId === id ? (nextPrizes[0]?.id ?? '') : prev.activePrizeId;
        return {
          ...prev,
          prizes: nextPrizes,
          activePrizeId: nextActiveId,
        };
      });
      scheduleCloudConfigSave();
    },
    [mutateState, scheduleCloudConfigSave]
  );

  const handleReorderPrizes = useCallback(
    (next: Prize[]) => {
      mutateState((prev) => ({ ...prev, prizes: next }));
      scheduleCloudConfigSave();
    },
    [mutateState, scheduleCloudConfigSave]
  );

  const handleSetActivePrize = useCallback(
    (id: string) => {
      mutateState((prev) => ({ ...prev, activePrizeId: id }));
      scheduleCloudConfigSave();
    },
    [mutateState, scheduleCloudConfigSave]
  );

  const handleResetSession = useCallback(() => {
    mutateState((prev) => ({
      ...prev,
      winners: [],
      participants: prev.participants.map((p) => ({
        ...p,
        status: 'eligible',
        wonPrizeId: undefined,
        wonAt: undefined,
      })),
    }));
    cloudResetSession();
  }, [mutateState]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<StageSettings>) => {
      mutateState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      scheduleCloudConfigSave();
    },
    [mutateState, scheduleCloudConfigSave]
  );

  const handleToggleSound = useCallback(() => {
    mutateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
    }));
    scheduleCloudConfigSave();
  }, [mutateState, scheduleCloudConfigSave]);

  const handleResetAllData = useCallback(() => {
    const fresh = createDefaultState();
    clearAppState();
    mutateState(() => fresh);
    cloudResetAllData(fresh);
  }, [mutateState]);

  return (
    <>
      {adminRole ? (
        <AdminPage
          key={adminRole}
          role={adminRole}
          hydrated={hydrated}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          eventTitle={state.settings.eventTitle}
          pin={isSuperadmin ? state.settings.superadminPin : state.settings.adminPin}
          cloudStatus={cloudStatus}
          counts={adminCounts}
          onNavigateToStage={() => navigate('/')}
        >
          {activeTab === 'participants' && (
            <ParticipantsTab
              participants={state.participants}
              prizes={state.prizes}
              isSuperadmin={isSuperadmin}
              onReplaceParticipants={handleReplaceParticipants}
              onAppendParticipants={handleAppendParticipants}
              onUpdateParticipantStatus={handleUpdateParticipantStatus}
              onDeleteParticipant={handleDeleteParticipant}
              onLoadDemo={handleLoadDemo}
              onClearAllParticipants={handleClearAllParticipants}
              onNotify={notify}
            />
          )}

          {activeTab === 'prizes' && (
            <PrizesTab
              prizes={state.prizes}
              winners={state.winners}
              activePrizeId={state.activePrizeId}
              onAddPrize={handleAddPrize}
              onUpdatePrize={handleUpdatePrize}
              onDeletePrize={handleDeletePrize}
              onReorderPrizes={handleReorderPrizes}
              onSetActivePrize={handleSetActivePrize}
              onNotify={notify}
            />
          )}

          {activeTab === 'winners' && (
            <WinnersTab
              winners={state.winners}
              eventTitle={state.settings.eventTitle}
              isSuperadmin={isSuperadmin}
              onRedrawWinner={handleRedrawWinner}
              onResetSession={handleResetSession}
              onNotify={notify}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              settings={state.settings}
              previewPrize={activePrize}
              eligibleCount={adminCounts.eligible}
              isSuperadmin={isSuperadmin}
              onChange={handleUpdateSettings}
              onResetAllData={handleResetAllData}
              onNotify={notify}
            />
          )}
        </AdminPage>
      ) : (
        <StageView
          participants={state.participants}
          prizes={state.prizes}
          winners={state.winners}
          activePrize={activePrize}
          activePrizeIndex={activePrizeIndex}
          settings={state.settings}
          onSelectPrizeByIndex={handleSelectPrizeByIndex}
          onWinnerConfirmed={handleWinnerConfirmed}
          onRedrawWinner={handleRedrawWinner}
          onToggleSound={handleToggleSound}
          onNotify={notify}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          key={toast.id}
          className="animate-slide-up fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-slate-950/90 px-4 py-2.5 text-xs font-bold text-white shadow-xl backdrop-blur-md"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : toast.tone === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-sky-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </>
  );
}

export default App;
