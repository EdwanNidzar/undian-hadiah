import { useEffect, useMemo, useRef, useState } from 'react';
import { Gift, Play, Sparkles } from 'lucide-react';
import type { Prize, StageSettings } from '../types';
import { resolveTheme } from '../utils/themes';

interface StageMiniPreviewProps {
  settings: StageSettings;
  activePrize?: Prize;
  eligibleCount: number;
}

export function StageMiniPreview({
  settings,
  activePrize,
  eligibleCount,
}: StageMiniPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(360);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width;
      if (w > 0) setContainerWidth(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const theme = useMemo(() => resolveTheme(settings), [settings]);
  const scale = containerWidth / 1920;

  const hasFrameOverlay = Boolean(settings.customFrameOverlayDataUrl);
  const cardStyleType = settings.stageCardStyle ?? 'solid';
  const cardScaleFactor = (settings.stageCardScale ?? 100) / 100;
  const cardOffsetY = settings.stageCardOffsetY ?? 0;
  const titleSize = settings.eventTitleSize || 44;
  const titleStyle = settings.eventTitleStyle ?? 'pill-dark';

  const bgStyle: React.CSSProperties = settings.customBgImageDataUrl
    ? {
        backgroundColor: '#ffffff',
        backgroundImage: settings.customBgDimOverlay
          ? `linear-gradient(135deg, rgba(0,0,0,0.28), rgba(0,0,0,0.45)), url(${settings.customBgImageDataUrl})`
          : `url(${settings.customBgImageDataUrl})`,
        backgroundSize: '100% 100%',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }
    : {
        backgroundImage: `radial-gradient(ellipse 85% 75% at 50% 42%, ${theme.bgFrom} 0%, ${theme.bgTo} 100%)`,
      };

  const titleWrapperClass =
    titleStyle === 'pill-dark'
      ? 'rounded-full border border-slate-900/15 bg-slate-900 text-white shadow-md px-10 py-3.5'
      : titleStyle === 'pill-accent'
        ? 'rounded-full text-white shadow-md px-10 py-3.5'
        : titleStyle === 'plain-dark'
          ? 'bg-transparent border-transparent text-slate-900 px-4 py-1'
          : 'bg-transparent border-transparent text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] px-4 py-1';

  const sparkleColorStyle: React.CSSProperties =
    titleStyle === 'plain-dark'
      ? { color: theme.accent }
      : titleStyle === 'pill-accent'
        ? { color: '#fde68a' }
        : { color: '#fcd34d' };

  const sparklePx = Math.round(titleSize * 0.62);

  const mainCardStyle: React.CSSProperties = {
    width: hasFrameOverlay ? '1644px' : '1640px',
    height: hasFrameOverlay ? '1024px' : '1020px',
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

  const cardSurfaceClass =
    cardStyleType === 'solid'
      ? hasFrameOverlay
        ? 'shadow-none ring-0'
        : 'shadow-[0_28px_80px_rgba(0,0,0,0.42)] ring-1 ring-white/40'
      : cardStyleType === 'glass'
        ? 'shadow-[0_24px_70px_rgba(0,0,0,0.28)] ring-1 ring-white/65'
        : 'shadow-none ring-0';

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-300 bg-black shadow-inner"
      >
        <div
          className="pointer-events-none relative flex flex-col items-center justify-center overflow-hidden select-none"
          style={{
            ...bgStyle,
            width: '1920px',
            height: '1440px',
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {/* Frame Overlay PNG */}
          {settings.customFrameOverlayDataUrl && (
            <img
              src={settings.customFrameOverlayDataUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full object-fill"
            />
          )}

          {/* Event Title Header Band */}
          {settings.showEventTitle && settings.eventTitle.trim() && (
            <div className="pointer-events-none absolute top-[22px] right-0 left-0 z-30 flex h-[188px] items-center justify-center px-16">
              <div
                className={`inline-flex max-w-full items-center gap-5 text-center ${titleWrapperClass}`}
                style={
                  titleStyle === 'pill-accent'
                    ? { backgroundColor: theme.accent }
                    : undefined
                }
              >
                <Sparkles
                  className="shrink-0"
                  style={{ ...sparkleColorStyle, width: sparklePx, height: sparklePx }}
                />
                <span
                  className="font-stage truncate font-normal tracking-[0.08em] uppercase"
                  style={{ fontSize: `${titleSize}px`, lineHeight: 1.15 }}
                >
                  {settings.eventTitle}
                </span>
                <Sparkles
                  className="shrink-0"
                  style={{ ...sparkleColorStyle, width: sparklePx, height: sparklePx }}
                />
              </div>
            </div>
          )}

          {/* Stage Card */}
          <div
            className={`relative z-10 flex flex-row overflow-hidden ${
              hasFrameOverlay ? 'rounded-none' : 'rounded-[36px]'
            } ${cardSurfaceClass}`}
            style={mainCardStyle}
          >
            {/* Left Panel */}
            <div className="flex w-[41%] flex-col items-center justify-between px-12 py-10">
              <div className="flex h-20 w-full items-center justify-center">
                {settings.brandLogoDataUrl ? (
                  <img
                    src={settings.brandLogoDataUrl}
                    alt=""
                    className="max-h-20 max-w-[320px] object-contain"
                  />
                ) : (
                  <div className="inline-flex items-center gap-3 rounded-full bg-slate-900/6 px-6 py-2">
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: theme.accent }}
                    />
                    <span className="font-stage text-lg font-normal tracking-[0.1em] text-slate-700 uppercase">
                      {settings.brandName || 'GRAND PRIZE'}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-1 flex w-full flex-col items-center text-center">
                <div className="font-stage line-clamp-2 text-[2.65rem] leading-tight font-normal tracking-tight text-slate-900">
                  {activePrize ? activePrize.name : 'Belum Ada Hadiah'}
                </div>
                {activePrize && (
                  <div className="mt-3 rounded-full bg-white px-5 py-1.5 text-base font-bold tracking-wide text-slate-700 uppercase ring-1 ring-slate-300/80">
                    Sisa {activePrize.quantity} dari {activePrize.quantity} Unit
                  </div>
                )}
              </div>

              <div className="my-5 flex min-h-0 w-full flex-1 items-center justify-center px-16">
                {activePrize?.imageDataUrl ? (
                  <img
                    src={activePrize.imageDataUrl}
                    alt=""
                    className="max-h-full max-w-full object-contain drop-shadow-[0_14px_24px_rgba(15,23,42,0.16)]"
                  />
                ) : (
                  <div className="flex h-64 w-64 flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/60 text-slate-400">
                    <Gift className="h-24 w-24 stroke-[1.5]" />
                    <span className="mt-2 text-base font-semibold">Tanpa Foto</span>
                  </div>
                )}
              </div>

              <div
                className="font-stage flex h-16 w-full max-w-[420px] items-center justify-center gap-3 rounded-full px-6 text-xl font-normal tracking-wider text-white uppercase shadow-lg"
                style={{ backgroundColor: theme.accent }}
              >
                <Play className="h-5 w-5 fill-current" />
                {settings.drawButtonLabel || 'MULAI UNDI'}
              </div>
            </div>

            {/* Divider */}
            <div
              className={`block w-px self-stretch ${cardStyleType === 'none' ? 'opacity-25' : ''}`}
              style={{ backgroundColor: theme.cardBorder }}
            />

            {/* Right Panel */}
            <div className="flex w-[59%] flex-1 flex-col justify-between px-12 py-10">
              <div className="flex flex-col items-center text-center">
                <div className="flex items-center gap-3.5">
                  <span className="font-stage text-2xl font-normal tracking-[0.08em] text-slate-800 uppercase">
                    {settings.winnerCountLabel || 'JUMLAH PEMENANG'}
                  </span>
                  {activePrize && (
                    <span
                      className="font-mono-num rounded-md px-4 py-1 text-2xl font-extrabold text-white shadow-sm"
                      style={{ backgroundColor: theme.accent }}
                    >
                      0 / {activePrize.quantity}
                    </span>
                  )}
                </div>
                <div
                  className="font-stage mt-4 inline-flex items-center rounded-full px-8 py-2.5 text-lg font-normal tracking-[0.08em] uppercase shadow-sm"
                  style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
                >
                  {settings.winnerNumberLabel || 'NOMOR PESERTA PEMENANG:'}
                </div>
              </div>

              <div
                className={`my-6 flex min-h-0 flex-1 flex-col items-center justify-center rounded-[30px] border-[1.5px] px-8 py-8 text-center ${
                  cardStyleType === 'none' ? 'bg-white/85' : 'bg-white/55'
                }`}
                style={{ borderColor: theme.cardBorder }}
              >
                <div className="font-number text-[13rem] leading-none font-normal tracking-tight text-slate-900 opacity-28">
                  000
                </div>
                <div className="mt-4 flex flex-col items-center gap-2">
                  <p className="text-xl font-semibold text-slate-600">
                    {eligibleCount > 0
                      ? 'Siap mengundi nomor peserta'
                      : 'Belum ada peserta tersedia'}
                  </p>
                  <p className="text-base font-medium text-slate-500">
                    <strong className="text-slate-700">{eligibleCount}</strong> peserta tersedia
                  </p>
                </div>
              </div>

              <div className="min-h-[56px] text-center text-sm font-medium text-slate-400">
                Belum ada pemenang untuk hadiah ini
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Caption Bar */}
      <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-500">
        <span className="font-mono-num">
          {settings.stageLayoutMode === 'videotron-4-3'
            ? '1920 × 1440 (4:3)'
            : 'Mode Responsif'}
        </span>
        <span className="font-mono-num">Judul: {titleSize} px</span>
      </div>
    </div>
  );
}
