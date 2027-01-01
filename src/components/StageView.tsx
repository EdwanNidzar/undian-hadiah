import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ChevronLeft,
  ChevronRight,
  Gift,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Trophy,
  Volume2,
  VolumeX,
  AlertTriangle,
  X,
} from 'lucide-react';
import type {
  Participant,
  Prize,
  StageSettings,
  WinnerRecord,
} from '../types';
import { maskPhone, pickFairRandomIndex } from '../utils/random';
import { playRedrawSound, playTick, playWinnerFanfare, unlockAudio } from '../utils/sound';
import { resolveTheme } from '../utils/themes';
import type { CloudStatus } from '../utils/cloudSync';

interface StageViewProps {
  participants: Participant[];
  prizes: Prize[];
  winners: WinnerRecord[];
  activePrize: Prize | undefined;
  activePrizeIndex: number;
  settings: StageSettings;
  cloudStatus?: CloudStatus;
  onManualSync?: () => void;
  onSelectPrizeByIndex: (index: number) => void;
  onWinnerConfirmed: (participant: Participant, prize: Prize) => WinnerRecord;
  onRedrawWinner: (winnerId: string) => void;
  onToggleSound: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

type DrawPhase = 'idle' | 'spinning' | 'stopping' | 'revealed';

export function StageView({
  participants,
  prizes,
  winners,
  activePrize,
  activePrizeIndex,
  settings,
  cloudStatus = 'disabled',
  onManualSync,
  onSelectPrizeByIndex,
  onWinnerConfirmed,
  onRedrawWinner,
  onToggleSound,
  onNotify,
}: StageViewProps) {
  const theme = useMemo(() => resolveTheme(settings), [settings]);

  const eligibleParticipants = useMemo(
    () => participants.filter((p) => p.status === 'eligible'),
    [participants]
  );

  const validWinnersAll = useMemo(
    () => winners.filter((w) => w.status === 'valid'),
    [winners]
  );

  const prizeWinners = useMemo(
    () =>
      activePrize
        ? validWinnersAll
            .filter((w) => w.prizeId === activePrize.id)
            .sort((a, b) => a.unitIndex - b.unitIndex)
        : [],
    [validWinnersAll, activePrize]
  );

  const remainingUnits = activePrize
    ? Math.max(0, activePrize.quantity - prizeWinners.length)
    : 0;
  const isPrizeComplete = activePrize ? remainingUnits === 0 : false;

  const [phase, setPhase] = useState<DrawPhase>('idle');
  const [displayNumber, setDisplayNumber] = useState<string>('000');
  const [displayName, setDisplayName] = useState<string>('');
  const [latestWinner, setLatestWinner] = useState<WinnerRecord | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [toolbarIdle, setToolbarIdle] = useState<boolean>(false);
  const [confirmRedrawTarget, setConfirmRedrawTarget] = useState<WinnerRecord | null>(null);
  const [popKey, setPopKey] = useState<number>(0);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1920,
    h: typeof window !== 'undefined' ? window.innerHeight : 1440,
  }));

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<DrawPhase>('idle');
  const stopRequestedRef = useRef<boolean>(false);
  const lastShownRef = useRef<string>('');
  const idleTimerRef = useRef<number | null>(null);

  phaseRef.current = phase;

  // Reset stage display when switching prize while not actively spinning
  useEffect(() => {
    if (phaseRef.current === 'spinning' || phaseRef.current === 'stopping') return;
    const latestForPrize = prizeWinners[prizeWinners.length - 1] ?? null;
    if (latestForPrize && isPrizeComplete) {
      setLatestWinner(latestForPrize);
      setDisplayNumber(latestForPrize.nokedatangan);
      setDisplayName(latestForPrize.nama);
      setPhase('revealed');
    } else if (latestWinner && activePrize && latestWinner.prizeId !== activePrize.id) {
      setLatestWinner(null);
      setDisplayNumber(getPlaceholderNumber(participants));
      setDisplayName('');
      setPhase('idle');
    } else if (!latestWinner) {
      setDisplayNumber(getPlaceholderNumber(participants));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePrize?.id]);

  // Keep placeholder synced if participant list updates while idle
  useEffect(() => {
    if (phase === 'idle') {
      setDisplayNumber(getPlaceholderNumber(participants));
    }
  }, [participants, phase]);

  // Reset revealed winner if it was redrawn or session reset from /admin tab
  useEffect(() => {
    if (phase !== 'revealed' || !latestWinner) return;
    const stillValid = winners.some(
      (w) => w.id === latestWinner.id && w.status === 'valid'
    );
    if (!stillValid) {
      setLatestWinner(null);
      setDisplayNumber(getPlaceholderNumber(participants));
      setDisplayName('');
      setPhase('idle');
    }
  }, [winners, latestWinner, phase, participants]);

  // Fullscreen state listener
  useEffect(() => {
    const handleFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (!fs) setToolbarIdle(false);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Gentle auto-fade toolbar in fullscreen when mouse stops moving
  useEffect(() => {
    if (!isFullscreen) {
      setToolbarIdle(false);
      return;
    }
    const bump = () => {
      setToolbarIdle(false);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        if (!confirmRedrawTarget) {
          setToolbarIdle(true);
        }
      }, 2800);
    };
    bump();
    window.addEventListener('mousemove', bump);
    window.addEventListener('touchstart', bump);
    return () => {
      window.removeEventListener('mousemove', bump);
      window.removeEventListener('touchstart', bump);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [isFullscreen, confirmRedrawTarget]);

  // Cancel RAF on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const fireConfetti = useCallback(() => {
    const colors = [theme.accent, '#facc15', '#ffffff', '#38bdf8', '#fb7185'];
    confetti({
      particleCount: 85,
      angle: 60,
      spread: 68,
      origin: { x: 0.08, y: 0.65 },
      colors,
      ticks: 240,
      scalar: 1.05,
    });
    confetti({
      particleCount: 85,
      angle: 120,
      spread: 68,
      origin: { x: 0.92, y: 0.65 },
      colors,
      ticks: 240,
      scalar: 1.05,
    });
    window.setTimeout(() => {
      confetti({
        particleCount: 60,
        spread: 95,
        origin: { x: 0.5, y: 0.32 },
        colors,
        ticks: 210,
      });
    }, 260);
  }, [theme.accent]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      onNotify('Browser membatasi mode fullscreen otomatis.', 'warning');
    }
  }, [onNotify]);

  const pickRandomDisplay = (pool: Participant[]): Participant => {
    if (pool.length <= 1) return pool[0];
    let candidate = pool[pickFairRandomIndex(pool.length)];
    let tries = 0;
    while (candidate.nokedatangan === lastShownRef.current && tries < 6) {
      candidate = pool[pickFairRandomIndex(pool.length)];
      tries++;
    }
    return candidate;
  };

  const commitWinner = useCallback(
    (chosen: Participant, prize: Prize) => {
      setDisplayNumber(chosen.nokedatangan);
      setDisplayName(chosen.nama);
      lastShownRef.current = chosen.nokedatangan;

      const record = onWinnerConfirmed(chosen, prize);
      setLatestWinner(record);
      setPhase('revealed');
      setPopKey((k) => k + 1);

      if (settings.soundEnabled) playWinnerFanfare();
      fireConfetti();
    },
    [fireConfetti, onWinnerConfirmed, settings.soundEnabled]
  );

  const runDeceleratingRoll = useCallback(
    (pool: Participant[], chosen: Participant, prize: Prize, durationMs: number) => {
      const startTime = performance.now();
      let lastTickTime = 0;

      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);

        // Interval smoothly expands from ~32ms (fast blur) to ~420ms (dramatic final ticks)
        const eased = Math.pow(t, 2.8);
        const interval = 32 + eased * 390;

        if (now - lastTickTime >= interval && t < 1) {
          const fake = pickRandomDisplay(pool);
          setDisplayNumber(fake.nokedatangan);
          setDisplayName(fake.nama);
          lastShownRef.current = fake.nokedatangan;
          if (settings.soundEnabled) playTick(t);
          lastTickTime = now;
        }

        if (t >= 1) {
          rafRef.current = null;
          commitWinner(chosen, prize);
          return;
        }

        rafRef.current = requestAnimationFrame(step);
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [commitWinner, settings.soundEnabled]
  );

  const requestManualStop = useCallback(() => {
    if (phaseRef.current !== 'spinning') return;
    stopRequestedRef.current = true;
  }, []);

  const startDraw = useCallback(() => {
    if (!activePrize) {
      onNotify('Tambahkan unit hadiah terlebih dahulu di halaman /admin.', 'warning');
      return;
    }
    if (isPrizeComplete) {
      onNotify(`Semua ${activePrize.quantity} unit "${activePrize.name}" sudah selesai diundi.`, 'info');
      return;
    }
    if (eligibleParticipants.length === 0) {
      onNotify('Tidak ada peserta tersisa. Tambah manual di /admin atau import Excel di /superadmin.', 'warning');
      return;
    }
    if (phaseRef.current === 'spinning' || phaseRef.current === 'stopping') return;

    unlockAudio();
    setLatestWinner(null);
    stopRequestedRef.current = false;

    const poolSnapshot = [...eligibleParticipants];
    const prizeSnapshot = activePrize;

    if (settings.stopMode === 'auto') {
      const winnerIndex = pickFairRandomIndex(poolSnapshot.length);
      const chosen = poolSnapshot[winnerIndex];
      setPhase('stopping');
      runDeceleratingRoll(poolSnapshot, chosen, prizeSnapshot, settings.spinDurationMs);
    } else {
      setPhase('spinning');
      let lastTickTime = 0;

      const spinLoop = (now: number) => {
        if (stopRequestedRef.current) {
          const winnerIndex = pickFairRandomIndex(poolSnapshot.length);
          const chosen = poolSnapshot[winnerIndex];
          setPhase('stopping');
          runDeceleratingRoll(poolSnapshot, chosen, prizeSnapshot, 2200);
          return;
        }

        if (now - lastTickTime >= 38) {
          const fake = pickRandomDisplay(poolSnapshot);
          setDisplayNumber(fake.nokedatangan);
          setDisplayName(fake.nama);
          lastShownRef.current = fake.nokedatangan;
          if (settings.soundEnabled) playTick(0.15);
          lastTickTime = now;
        }

        rafRef.current = requestAnimationFrame(spinLoop);
      };

      rafRef.current = requestAnimationFrame(spinLoop);
    }
  }, [
    activePrize,
    eligibleParticipants,
    isPrizeComplete,
    onNotify,
    runDeceleratingRoll,
    settings.soundEnabled,
    settings.spinDurationMs,
    settings.stopMode,
  ]);

  const handlePrimaryAction = useCallback(() => {
    if (phase === 'spinning') {
      requestManualStop();
      return;
    }
    if (phase === 'stopping') return;
    startDraw();
  }, [phase, requestManualStop, startDraw]);

  const handleConfirmRedraw = useCallback(() => {
    if (!confirmRedrawTarget) return;
    unlockAudio();
    onRedrawWinner(confirmRedrawTarget.id);
    if (settings.soundEnabled) playRedrawSound();
    if (latestWinner?.id === confirmRedrawTarget.id) {
      setLatestWinner(null);
      setDisplayNumber(getPlaceholderNumber(participants));
      setDisplayName('');
      setPhase('idle');
    }
    setConfirmRedrawTarget(null);
    onNotify(
      `Pemenang #${confirmRedrawTarget.nokedatangan} dibatalkan. Unit siap diundi ulang.`,
      'info'
    );
  }, [confirmRedrawTarget, latestWinner?.id, onNotify, onRedrawWinner, participants, settings.soundEnabled]);

  const canNavigatePrizes = prizes.length > 1 && phase !== 'spinning' && phase !== 'stopping';

  const handlePrevPrize = useCallback(() => {
    if (!canNavigatePrizes) return;
    const prevIdx = (activePrizeIndex - 1 + prizes.length) % prizes.length;
    onSelectPrizeByIndex(prevIdx);
  }, [activePrizeIndex, canNavigatePrizes, onSelectPrizeByIndex, prizes.length]);

  const handleNextPrize = useCallback(() => {
    if (!canNavigatePrizes) return;
    const nextIdx = (activePrizeIndex + 1) % prizes.length;
    onSelectPrizeByIndex(nextIdx);
  }, [activePrizeIndex, canNavigatePrizes, onSelectPrizeByIndex, prizes.length]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmRedrawTarget) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handlePrimaryAction();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handlePrevPrize();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleNextPrize();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmRedrawTarget,
    handleNextPrize,
    handlePrevPrize,
    handlePrimaryAction,
    toggleFullscreen,
  ]);

  const isVideotron = settings.stageLayoutMode === 'videotron-4-3';
  const canvasScale = isVideotron
    ? Math.min(viewport.w / 1920, viewport.h / 1440)
    : 1;

  const bgStyle: React.CSSProperties = settings.customBgImageDataUrl
    ? {
        backgroundColor: '#ffffff',
        backgroundImage: settings.customBgDimOverlay
          ? `linear-gradient(135deg, rgba(0,0,0,0.28), rgba(0,0,0,0.45)), url(${settings.customBgImageDataUrl})`
          : `url(${settings.customBgImageDataUrl})`,
        backgroundSize: isVideotron ? '100% 100%' : 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }
    : {
        backgroundImage: `radial-gradient(ellipse 85% 75% at 50% 42%, ${theme.bgFrom} 0%, ${theme.bgTo} 100%)`,
      };

  const formattedPhone = latestWinner
    ? maskPhone(latestWinner.nohp, settings.phonePrivacy)
    : '';

  const isBusy = phase === 'spinning' || phase === 'stopping';

  // Determine number font sizing gracefully based on digit length (e.g., "001" vs "UND-1024")
  const digitLength = displayNumber.length;
  const numberSizeClass = isVideotron
    ? digitLength <= 3
      ? 'text-[13rem]'
      : digitLength <= 5
        ? 'text-[9.5rem]'
        : digitLength <= 8
          ? 'text-[6.8rem]'
          : 'text-[4.8rem]'
    : digitLength <= 3
      ? 'text-[clamp(4rem,10.5vw,9.5rem)]'
      : digitLength <= 5
        ? 'text-[clamp(3.2rem,8vw,7rem)]'
        : digitLength <= 8
          ? 'text-[clamp(2.4rem,5.5vw,5rem)]'
          : 'text-[clamp(1.8rem,4vw,3.6rem)]';

  const cardStyleType = settings.stageCardStyle ?? 'solid';
  const cardScaleFactor = (settings.stageCardScale ?? 100) / 100;
  const cardOffsetY = settings.stageCardOffsetY ?? 0;
  const hasFrameOverlay = Boolean(settings.customFrameOverlayDataUrl);
  const titleSize = settings.eventTitleSize || 44;
  const titleStyle = settings.eventTitleStyle ?? 'pill-dark';

  const titleWrapperClass =
    titleStyle === 'pill-dark'
      ? `rounded-full border border-slate-900/15 bg-slate-900 text-white shadow-md ${
          isVideotron ? 'gap-5 px-10 py-3.5' : 'gap-2.5 px-5 py-1.5'
        }`
      : titleStyle === 'pill-accent'
        ? `rounded-full text-white shadow-md ${
            isVideotron ? 'gap-5 px-10 py-3.5' : 'gap-2.5 px-5 py-1.5'
          }`
        : titleStyle === 'plain-dark'
          ? `bg-transparent border-transparent text-slate-900 ${
              isVideotron ? 'gap-5 px-4 py-1' : 'gap-2.5 px-2 py-0.5'
            }`
          : `bg-transparent border-transparent text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${
              isVideotron ? 'gap-5 px-4 py-1' : 'gap-2.5 px-2 py-0.5'
            }`;

  const sparkleColorStyle: React.CSSProperties =
    titleStyle === 'plain-dark'
      ? { color: theme.accent }
      : titleStyle === 'pill-accent'
        ? { color: '#fde68a' }
        : { color: '#fcd34d' };

  const sparklePx = Math.round(titleSize * 0.62);

  const mainCardClass = isVideotron
    ? `relative z-10 flex flex-row overflow-hidden ${hasFrameOverlay ? 'rounded-none' : 'rounded-[36px]'}`
    : `relative z-10 flex w-[94vw] max-w-[1520px] flex-col overflow-hidden lg:flex-row ${hasFrameOverlay ? 'rounded-none' : 'rounded-[28px]'}`;

  const mainCardSurfaceClass =
    cardStyleType === 'solid'
      ? hasFrameOverlay
        ? 'shadow-none ring-0'
        : 'shadow-[0_28px_80px_rgba(0,0,0,0.42)] ring-1 ring-white/40'
      : cardStyleType === 'glass'
        ? 'shadow-[0_24px_70px_rgba(0,0,0,0.28)] ring-1 ring-white/65'
        : 'shadow-none ring-0';

  const mainCardStyle: React.CSSProperties = {
    ...(isVideotron
      ? hasFrameOverlay
        ? {
            width: '1644px',
            height: '1024px',
          }
        : {
            width: '1640px',
            height: '1020px',
          }
      : {
          height: settings.showEventTitle
            ? 'min(860px, calc(100vh - 108px))'
            : 'min(920px, calc(100vh - 68px))',
          minHeight: '500px',
        }),
    ...(cardStyleType === 'solid'
      ? { backgroundColor: theme.cardBg }
      : cardStyleType === 'glass'
        ? {
            backgroundColor: 'rgba(255, 255, 255, 0.78)',
            backdropFilter: 'blur(18px)',
          }
        : { backgroundColor: 'transparent' }),
    transform: `translateY(${cardOffsetY}px) scale(${cardScaleFactor})`,
    transformOrigin: 'center center',
  };

  return (
    <div
      className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-black select-none"
      style={
        {
          '--accent-color': theme.accent,
          '--glow-color': theme.glow,
        } as React.CSSProperties
      }
    >
      {/* Floating Top-Right Toolbar (Sync, Sound & Fullscreen — unscaled) */}
      <div
        className={`fixed top-3 right-3 z-40 flex items-center gap-1.5 transition-opacity duration-300 md:top-4 md:right-4 ${
          toolbarIdle ? 'opacity-15 hover:opacity-100' : 'opacity-100'
        }`}
      >
        {cloudStatus !== 'disabled' && onManualSync && (
          <button
            type="button"
            onClick={onManualSync}
            title="Sinkronkan data dari server"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition hover:bg-black/55"
          >
            <RefreshCw
              className={`h-4 w-4 ${cloudStatus === 'connecting' ? 'animate-spin' : ''}`}
            />
            <span
              className={`absolute right-1.5 bottom-1.5 h-2 w-2 rounded-full ring-1 ring-black/60 ${
                cloudStatus === 'connected'
                  ? 'bg-emerald-400'
                  : cloudStatus === 'error'
                    ? 'bg-rose-400'
                    : 'bg-sky-400'
              }`}
            />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            unlockAudio();
            onToggleSound();
          }}
          title={settings.soundEnabled ? 'Matikan Suara' : 'Aktifkan Suara'}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition hover:bg-black/55"
        >
          {settings.soundEnabled ? (
            <Volume2 className="h-4 w-4" />
          ) : (
            <VolumeX className="h-4 w-4 text-white/60" />
          )}
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Keluar Fullscreen (F)' : 'Mode Fullscreen (F)'}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition hover:bg-black/55"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Inner Stage Surface (1920x1440 exact canvas or full responsive viewport) */}
      <div
        className={
          isVideotron
            ? 'relative flex flex-col items-center justify-center overflow-hidden'
            : 'relative flex h-full w-full flex-col items-center justify-center overflow-hidden'
        }
        style={
          isVideotron
            ? {
                ...bgStyle,
                width: '1920px',
                height: '1440px',
                flexShrink: 0,
                transform: `scale(${canvasScale})`,
                transformOrigin: 'center center',
              }
            : bgStyle
        }
      >
        {/* Subtle animated stage spotlights */}
        {!settings.customBgImageDataUrl && (
          <>
            <div
              className="animate-spotlight pointer-events-none absolute -top-32 left-1/4 h-[38rem] w-[38rem] rounded-full blur-[120px]"
              style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
            />
            <div
              className="animate-spotlight pointer-events-none absolute -bottom-40 right-1/4 h-[34rem] w-[34rem] rounded-full blur-[130px]"
              style={{ backgroundColor: 'rgba(255,255,255,0.1)', animationDelay: '3s' }}
            />
          </>
        )}

        {/* Custom Transparent Frame Overlay PNG (Front Layer) */}
        {settings.customFrameOverlayDataUrl && (
          <img
            src={settings.customFrameOverlayDataUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 h-full w-full object-fill"
          />
        )}

        {/* Optional Event Title Header */}
        {settings.showEventTitle && settings.eventTitle.trim() && (
          <div
            className={
              isVideotron
                ? 'pointer-events-none absolute top-[22px] right-0 left-0 z-30 flex h-[188px] items-center justify-center px-16'
                : 'relative z-30 mb-3 flex w-full max-w-[1520px] items-center justify-center px-6 md:mb-4'
            }
          >
            <div
              className={`inline-flex max-w-full items-center text-center ${titleWrapperClass}`}
              style={
                titleStyle === 'pill-accent'
                  ? { backgroundColor: theme.accent }
                  : undefined
              }
            >
              <Sparkles
                className="shrink-0"
                style={
                  isVideotron
                    ? { ...sparkleColorStyle, width: sparklePx, height: sparklePx }
                    : { ...sparkleColorStyle, width: 16, height: 16 }
                }
              />
              <span
                className="font-stage truncate font-normal tracking-[0.08em] uppercase"
                style={
                  isVideotron
                    ? { fontSize: `${titleSize}px`, lineHeight: 1.15 }
                    : {
                        fontSize: `clamp(0.95rem, 2.2vw, ${Math.round(titleSize * 0.72)}px)`,
                        lineHeight: 1.15,
                      }
                }
              >
                {settings.eventTitle}
              </span>
              <Sparkles
                className="shrink-0"
                style={
                  isVideotron
                    ? { ...sparkleColorStyle, width: sparklePx, height: sparklePx }
                    : { ...sparkleColorStyle, width: 16, height: 16 }
                }
              />
            </div>
          </div>
        )}

        {/* Main 2-Column Stage Display Card */}
        <main className={`${mainCardClass} ${mainCardSurfaceClass}`} style={mainCardStyle}>
          {/* Subtle decorative outer frame highlight matching stage LED */}
          {cardStyleType === 'solid' && !hasFrameOverlay && (
            <div
              className={`pointer-events-none absolute inset-0 ${
                isVideotron ? 'rounded-[36px]' : 'rounded-[28px]'
              }`}
              style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.9)' }}
            />
          )}

          {/* LEFT PANEL: Brand, Prize Title, Prize Photo & Action Button */}
          <section
            className={`relative flex flex-col items-center justify-between ${
              isVideotron
                ? 'w-[41%] px-12 py-10'
                : 'px-6 py-5 sm:px-8 sm:py-6 lg:w-[40%] lg:px-9 lg:py-7'
            }`}
          >
            {/* Top Brand Logo / Badge */}
            <div
              className={`flex w-full items-center justify-center ${
                isVideotron ? 'h-20' : 'h-12'
              }`}
            >
              {settings.brandLogoDataUrl ? (
                <img
                  src={settings.brandLogoDataUrl}
                  alt={settings.brandName || 'Logo Acara'}
                  className={
                    isVideotron
                      ? 'max-h-20 max-w-[320px] object-contain'
                      : 'max-h-11 max-w-[200px] object-contain'
                  }
                />
              ) : (
                <div
                  className={`inline-flex items-center rounded-full bg-slate-900/6 ${
                    isVideotron ? 'gap-3 px-6 py-2' : 'gap-2 px-4 py-1.5'
                  }`}
                >
                  <span
                    className={`rounded-full ${isVideotron ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'}`}
                    style={{ backgroundColor: theme.accent }}
                  />
                  <span
                    className={`font-stage font-normal tracking-[0.1em] text-slate-700 uppercase ${
                      isVideotron ? 'text-lg' : 'text-xs'
                    }`}
                  >
                    {settings.brandName || 'GRAND PRIZE'}
                  </span>
                </div>
              )}
            </div>

            {/* Prize Name & Unit Status */}
            <div className="mt-1 flex w-full flex-col items-center text-center">
              <h1
                className={`font-stage line-clamp-2 leading-tight font-normal tracking-tight text-slate-900 ${
                  isVideotron
                    ? 'text-[2.65rem]'
                    : 'text-xl sm:text-2xl lg:text-[1.85rem]'
                }`}
              >
                {activePrize ? activePrize.name : 'Belum Ada Hadiah'}
              </h1>
              {activePrize && (
                <div className={`inline-flex items-center gap-2 ${isVideotron ? 'mt-3' : 'mt-2'}`}>
                  <span
                    className={`rounded-full font-bold tracking-wide uppercase ${
                      isVideotron ? 'px-5 py-1.5 text-base' : 'px-3 py-0.5 text-[11px]'
                    } ${
                      isPrizeComplete
                        ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300'
                        : 'bg-white text-slate-700 ring-1 ring-slate-300/80'
                    }`}
                  >
                    {isPrizeComplete
                      ? `Selesai • ${activePrize.quantity}/${activePrize.quantity} Unit`
                      : `Sisa ${remainingUnits} dari ${activePrize.quantity} Unit`}
                  </span>
                </div>
              )}
            </div>

            {/* Prize Image + Carousel Arrows */}
            <div
              className={`relative flex min-h-0 w-full flex-1 items-center justify-center ${
                isVideotron ? 'my-5' : 'my-3'
              }`}
            >
              {canNavigatePrizes && (
                <button
                  type="button"
                  onClick={handlePrevPrize}
                  title="Hadiah Sebelumnya (Panah Kiri)"
                  className={`absolute left-0 z-10 flex cursor-pointer items-center justify-center rounded-full border border-slate-300/80 bg-white/85 text-slate-700 shadow-sm backdrop-blur transition hover:scale-105 hover:bg-white hover:text-slate-900 ${
                    isVideotron ? 'h-14 w-14' : 'h-9 w-9'
                  }`}
                >
                  <ChevronLeft className={isVideotron ? 'h-7 w-7' : 'h-5 w-5'} />
                </button>
              )}

              <div
                className={`flex h-full w-full items-center justify-center ${
                  isVideotron ? 'px-16' : 'px-8'
                }`}
              >
                {activePrize?.imageDataUrl ? (
                  <img
                    key={activePrize.id}
                    src={activePrize.imageDataUrl}
                    alt={activePrize.name}
                    className={`max-h-full max-w-full object-contain drop-shadow-[0_14px_24px_rgba(15,23,42,0.16)] transition-transform duration-500 ${
                      isBusy ? 'scale-[1.03]' : 'animate-float-slow'
                    }`}
                  />
                ) : (
                  <div
                    className={`flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/60 text-slate-400 ${
                      isVideotron ? 'h-64 w-64' : 'h-44 w-44'
                    }`}
                  >
                    <Gift className={`stroke-[1.5] ${isVideotron ? 'h-24 w-24' : 'h-16 w-16'}`} />
                    <span className={`mt-2 font-semibold ${isVideotron ? 'text-base' : 'text-xs'}`}>
                      Tanpa Foto
                    </span>
                  </div>
                )}
              </div>

              {canNavigatePrizes && (
                <button
                  type="button"
                  onClick={handleNextPrize}
                  title="Hadiah Berikutnya (Panah Kanan)"
                  className={`absolute right-0 z-10 flex cursor-pointer items-center justify-center rounded-full border border-slate-300/80 bg-white/85 text-slate-700 shadow-sm backdrop-blur transition hover:scale-105 hover:bg-white hover:text-slate-900 ${
                    isVideotron ? 'h-14 w-14' : 'h-9 w-9'
                  }`}
                >
                  <ChevronRight className={isVideotron ? 'h-7 w-7' : 'h-5 w-5'} />
                </button>
              )}
            </div>

            {/* Prize Indicator Dots */}
            {prizes.length > 1 && (
              <div
                className={`flex items-center justify-center ${
                  isVideotron ? 'mb-5 gap-2.5' : 'mb-3 gap-1.5'
                }`}
              >
                {prizes.map((p, idx) => {
                  const count = validWinnersAll.filter((w) => w.prizeId === p.id).length;
                  const done = count >= p.quantity;
                  const active = idx === activePrizeIndex;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!canNavigatePrizes}
                      onClick={() => onSelectPrizeByIndex(idx)}
                      title={`${p.name} (${count}/${p.quantity})`}
                      className={`rounded-full transition-all ${
                        isVideotron
                          ? active
                            ? 'h-3 w-11 cursor-default'
                            : 'h-3 w-3 cursor-pointer opacity-45 hover:opacity-80'
                          : active
                            ? 'h-2 w-7 cursor-default'
                            : 'h-2 w-2 cursor-pointer opacity-45 hover:opacity-80'
                      }`}
                      style={{
                        backgroundColor: done ? '#10b981' : active ? theme.accent : '#64748b',
                      }}
                    />
                  );
                })}
              </div>
            )}

            {/* Action Buttons */}
            <div
              className={`flex w-full flex-col items-center ${
                isVideotron ? 'max-w-[420px] gap-3' : 'max-w-[300px] gap-2'
              }`}
            >
              {phase === 'spinning' ? (
                <button
                  type="button"
                  onClick={requestManualStop}
                  className={`font-stage flex w-full cursor-pointer items-center justify-center rounded-full bg-slate-900 px-6 font-normal tracking-wider text-white uppercase shadow-lg transition hover:scale-[1.02] hover:bg-slate-800 active:scale-[0.98] ${
                    isVideotron ? 'h-16 gap-3 text-xl' : 'h-12 gap-2.5 text-sm'
                  }`}
                >
                  <Square className={`fill-current ${isVideotron ? 'h-5 w-5' : 'h-4 w-4'}`} />
                  BERHENTI
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  disabled={phase === 'stopping' || isPrizeComplete || !activePrize}
                  className={`font-stage relative flex w-full cursor-pointer items-center justify-center overflow-hidden rounded-full px-6 font-normal tracking-wider text-white uppercase shadow-lg transition hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:scale-100 ${
                    isVideotron ? 'h-16 gap-3 text-xl' : 'h-12 gap-2.5 text-sm'
                  }`}
                  style={{ backgroundColor: theme.accent }}
                >
                  {phase === 'stopping' ? (
                    <>
                      <span
                        className={`animate-spin rounded-full border-2 border-white/40 border-t-white ${
                          isVideotron ? 'h-5 w-5' : 'h-4 w-4'
                        }`}
                      />
                      MENGUNDI...
                    </>
                  ) : isPrizeComplete ? (
                    <>
                      <Trophy className={isVideotron ? 'h-5 w-5' : 'h-4 w-4'} />
                      HADIAH SELESAI
                    </>
                  ) : (
                    <>
                      <Play className={`fill-current ${isVideotron ? 'h-5 w-5' : 'h-4 w-4'}`} />
                      {phase === 'revealed'
                        ? 'UNDI BERIKUTNYA'
                        : settings.drawButtonLabel || 'MULAI UNDI'}
                    </>
                  )}
                </button>
              )}

              {/* Secondary Redraw Button after a winner is revealed */}
              {phase === 'revealed' && latestWinner && (
                <button
                  type="button"
                  onClick={() => setConfirmRedrawTarget(latestWinner)}
                  className={`flex w-full cursor-pointer items-center justify-center rounded-full border border-slate-300 bg-white/90 px-4 font-bold tracking-wide text-slate-700 uppercase transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 ${
                    isVideotron ? 'h-12 gap-2 text-base' : 'h-9 gap-1.5 text-xs'
                  }`}
                >
                  <RotateCcw className={isVideotron ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
                  UNDI ULANG (#{latestWinner.nokedatangan})
                </button>
              )}
            </div>
          </section>

          {/* Vertical Hairline Divider */}
          <div
            className={`${isVideotron ? 'block w-px self-stretch' : 'hidden lg:block lg:w-px lg:self-stretch'} ${
              cardStyleType === 'none' ? 'opacity-25' : ''
            }`}
            style={{ backgroundColor: theme.cardBorder }}
          />
          {!isVideotron && (
            <div
              className={`block h-px w-full lg:hidden ${
                cardStyleType === 'none' ? 'opacity-25' : ''
              }`}
              style={{ backgroundColor: theme.cardBorder }}
            />
          )}

          {/* RIGHT PANEL: Winner Count, Pill Header, Giant Rolling Box & Winner Strip */}
          <section
            className={`flex min-h-0 flex-1 flex-col justify-between ${
              isVideotron
                ? 'w-[59%] px-12 py-10'
                : 'px-6 py-5 sm:px-8 sm:py-6 lg:w-[60%] lg:px-10 lg:py-7'
            }`}
          >
            {/* Top Header Area matching reference */}
            <div className="flex flex-col items-center text-center">
              <div className={`flex items-center ${isVideotron ? 'gap-3.5' : 'gap-2.5'}`}>
                <span
                  className={`font-stage font-normal tracking-[0.08em] text-slate-800 uppercase ${
                    isVideotron ? 'text-2xl' : 'text-sm sm:text-base'
                  }`}
                >
                  {settings.winnerCountLabel || 'JUMLAH PEMENANG'}
                </span>
                {activePrize && (
                  <span
                    className={`font-mono-num rounded-md font-extrabold text-white shadow-sm ${
                      isVideotron ? 'px-4 py-1 text-2xl' : 'px-2.5 py-0.5 text-sm'
                    }`}
                    style={{ backgroundColor: theme.accent }}
                  >
                    {prizeWinners.length} / {activePrize.quantity}
                  </span>
                )}
              </div>

              <div
                className={`font-stage inline-flex items-center rounded-full font-normal tracking-[0.08em] uppercase shadow-sm ${
                  isVideotron
                    ? 'mt-4 px-8 py-2.5 text-lg'
                    : 'mt-2.5 px-5 py-1.5 text-[11px] sm:text-xs'
                }`}
                style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
              >
                {settings.winnerNumberLabel || 'NOMOR PESERTA PEMENANG:'}
              </div>
            </div>

            {/* Main Bordered Rolling Number Display Box */}
            <div
              className={`relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden border-[1.5px] text-center transition-all duration-300 ${
                isVideotron ? 'my-6 rounded-[30px] px-8 py-8' : 'my-4 rounded-[22px] px-6 py-6'
              } ${
                phase === 'revealed'
                  ? 'animate-winner-glow border-transparent bg-white/95'
                  : isBusy
                    ? 'animate-pulse-border bg-white/90'
                    : cardStyleType === 'none'
                      ? 'bg-white/85'
                      : 'bg-white/55'
              }`}
              style={{
                borderColor: phase === 'revealed' ? theme.accent : theme.cardBorder,
              }}
            >
              {/* Subtle top status indicator */}
              {phase === 'revealed' && latestWinner && (
                <div
                  className={`font-stage animate-slide-up absolute inline-flex items-center rounded-full font-normal tracking-[0.08em] uppercase shadow-sm ${
                    isVideotron
                      ? 'top-6 gap-2 px-6 py-2 text-base'
                      : 'top-4 gap-1.5 px-4 py-1 text-[11px]'
                  }`}
                  style={{
                    backgroundColor: `${theme.accent}15`,
                    color: theme.accent,
                  }}
                >
                  <Trophy className={isVideotron ? 'h-5 w-5' : 'h-3.5 w-3.5'} />
                  SELAMAT KEPADA PEMENANG!
                </div>
              )}

              {/* Giant Rolling / Winner Number */}
              <div
                key={phase === 'revealed' ? `win_${popKey}` : 'rolling'}
                className={`font-number leading-none font-normal tracking-tight text-slate-900 ${numberSizeClass} ${
                  phase === 'revealed' ? 'animate-winner-pop' : ''
                } ${phase === 'idle' ? 'opacity-28' : 'opacity-100'}`}
              >
                {displayNumber}
              </div>

              {/* Bottom Info Area Inside Display Box */}
              <div
                className={`mt-4 flex w-full flex-col items-center justify-center ${
                  isVideotron ? 'min-h-[6.5rem]' : 'min-h-[4.2rem]'
                }`}
              >
                {phase === 'idle' && (
                  <div className={`flex flex-col items-center ${isVideotron ? 'gap-2.5' : 'gap-1.5'}`}>
                    <p
                      className={`font-semibold text-slate-600 ${
                        isVideotron ? 'text-xl' : 'text-sm sm:text-base'
                      }`}
                    >
                      {eligibleParticipants.length > 0
                        ? 'Siap mengundi nomor peserta'
                        : 'Belum ada peserta tersedia'}
                    </p>
                    <div
                      className={`inline-flex flex-wrap items-center justify-center gap-2 font-medium text-slate-500 ${
                        isVideotron ? 'text-base' : 'text-xs'
                      }`}
                    >
                      <span>
                        <strong className="text-slate-700">
                          {eligibleParticipants.length}
                        </strong>{' '}
                        peserta tersedia
                      </span>
                      <span className="text-slate-300">•</span>
                      <span>
                        Tekan{' '}
                        <kbd
                          className={`rounded border border-slate-300 bg-white font-mono font-bold text-slate-700 shadow-xs ${
                            isVideotron ? 'px-2 py-0.5 text-sm' : 'px-1.5 py-0.5 text-[10px]'
                          }`}
                        >
                          Spasi
                        </kbd>{' '}
                        untuk mulai
                      </span>
                    </div>
                  </div>
                )}

                {isBusy && (
                  <div className={`flex flex-col items-center ${isVideotron ? 'gap-2' : 'gap-1'}`}>
                    <div
                      className={`inline-flex items-center gap-2 font-extrabold tracking-[0.18em] text-slate-500 uppercase ${
                        isVideotron ? 'text-base' : 'text-xs'
                      }`}
                    >
                      <span
                        className={`animate-ping rounded-full ${isVideotron ? 'h-3 w-3' : 'h-2 w-2'}`}
                        style={{ backgroundColor: theme.accent }}
                      />
                      {phase === 'spinning'
                        ? 'Tekan Berhenti / Spasi untuk mengunci'
                        : 'Mengacak peserta...'}
                    </div>
                    <p
                      className={`font-stage max-w-xl truncate font-normal text-slate-700/80 ${
                        isVideotron ? 'text-2xl' : 'max-w-md text-base sm:text-lg'
                      }`}
                    >
                      {displayName}
                    </p>
                  </div>
                )}

                {phase === 'revealed' && latestWinner && (
                  <div key={`info_${popKey}`} className="animate-slide-up flex flex-col items-center">
                    <p
                      className={`font-stage max-w-full leading-tight font-normal tracking-tight text-slate-900 ${
                        isVideotron ? 'text-[2.7rem]' : 'text-xl sm:text-2xl lg:text-[1.85rem]'
                      }`}
                    >
                      {latestWinner.nama}
                    </p>
                    {formattedPhone && (
                      <p
                        className={`font-mono-num inline-flex items-center gap-1.5 rounded-full bg-slate-100 font-bold text-slate-600 ring-1 ring-slate-200/80 ${
                          isVideotron
                            ? 'mt-3 px-6 py-2 text-2xl'
                            : 'mt-1.5 px-3.5 py-1 text-sm sm:text-base'
                        }`}
                      >
                        {formattedPhone}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Strip: Previous Valid Winners for Current Prize */}
            <div
              className={`flex w-full flex-col justify-end ${
                isVideotron ? 'min-h-[56px] px-14' : 'min-h-[42px]'
              }`}
            >
              {prizeWinners.length > 0 ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span
                    className={`font-extrabold tracking-wider text-slate-500 uppercase ${
                      isVideotron ? 'text-sm' : 'text-[10px]'
                    }`}
                  >
                    Pemenang:
                  </span>
                  {prizeWinners.map((w) => (
                    <div
                      key={w.id}
                      className={`inline-flex items-center rounded-full border font-bold shadow-xs transition ${
                        isVideotron ? 'gap-2 px-4 py-1.5 text-base' : 'gap-1.5 px-3 py-1 text-xs'
                      } ${
                        latestWinner?.id === w.id
                          ? 'border-transparent text-white'
                          : 'border-slate-300/90 bg-white/90 text-slate-700'
                      }`}
                      style={
                        latestWinner?.id === w.id
                          ? { backgroundColor: theme.accent }
                          : undefined
                      }
                    >
                      <span className="font-mono-num">#{w.nokedatangan}</span>
                      <span className={`truncate ${isVideotron ? 'max-w-[220px]' : 'max-w-[140px]'}`}>
                        {w.nama}
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmRedrawTarget(w)}
                        title={`Undi ulang #${w.nokedatangan} (${w.nama})`}
                        className={`ml-0.5 cursor-pointer rounded-full p-0.5 transition ${
                          latestWinner?.id === w.id
                            ? 'hover:bg-white/25'
                            : 'text-slate-400 hover:bg-red-100 hover:text-red-600'
                        }`}
                      >
                        <RotateCcw className={isVideotron ? 'h-4 w-4' : 'h-3 w-3'} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  className={`text-center font-medium text-slate-400 ${
                    isVideotron ? 'text-sm' : 'text-[11px]'
                  }`}
                >
                  Belum ada pemenang untuk hadiah ini
                </div>
              )}
            </div>
          </section>
        </main>
      </div>

      {/* Redraw Confirmation Modal */}
      {confirmRedrawTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="animate-slide-up w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Konfirmasi Undi Ulang
                  </h3>
                  <p className="text-xs font-medium text-slate-500">
                    Unit ke-{confirmRedrawTarget.unitIndex} • {confirmRedrawTarget.prizeName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmRedrawTarget(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="font-mono-num text-2xl font-black text-slate-900">
                #{confirmRedrawTarget.nokedatangan}
              </div>
              <div className="text-base font-bold text-slate-800">
                {confirmRedrawTarget.nama}
              </div>
              {maskPhone(confirmRedrawTarget.nohp, settings.phonePrivacy) && (
                <div className="font-mono-num text-xs font-medium text-slate-500">
                  {maskPhone(confirmRedrawTarget.nohp, settings.phonePrivacy)}
                </div>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {settings.redrawReturnsToPool ? (
                <>
                  Peserta ini akan ditandai <strong>Diundi Ulang</strong> di riwayat dan{' '}
                  <strong>dikembalikan ke daftar peserta</strong> agar bisa ikut diundi lagi.
                </>
              ) : (
                <>
                  Peserta ini akan ditandai <strong>Diundi Ulang</strong> di riwayat dan{' '}
                  <strong>didiskualifikasi</strong> (tidak ikut diundi lagi). Anda bisa
                  mengubah aturan ini di halaman <em>/admin</em> (tab <em>Tampilan</em>).
                </>
              )}
            </p>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmRedrawTarget(null)}
                className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmRedraw}
                className="cursor-pointer rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-red-700"
              >
                Ya, Undi Ulang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getPlaceholderNumber(participants: Participant[]): string {
  if (participants.length === 0) return '000';
  const maxLen = participants.reduce(
    (max, p) => Math.max(max, p.nokedatangan.length),
    3
  );
  return '0'.repeat(Math.min(maxLen, 6));
}
