import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Maximize,
  Monitor,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  EventTitleStyle,
  Prize,
  StageCardStyle,
  StageSettings,
  ThemePresetId,
} from '../../types';
import { downloadFrameTemplatePng } from '../../utils/frameTemplate';
import { processImageFile } from '../../utils/storage';
import { THEME_PRESETS } from '../../utils/themes';
import { StageMiniPreview } from '../StageMiniPreview';

interface SettingsTabProps {
  settings: StageSettings;
  previewPrize?: Prize;
  eligibleCount?: number;
  isSuperadmin?: boolean;
  onChange: (patch: Partial<StageSettings>) => void;
  onResetAllData: () => void;
  onNotify: (msg: string, tone?: 'info' | 'warning' | 'success') => void;
}

export function SettingsTab({
  settings,
  previewPrize,
  eligibleCount = 0,
  isSuperadmin = false,
  onChange,
  onResetAllData,
  onNotify,
}: SettingsTabProps) {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const frameInputRef = useRef<HTMLInputElement | null>(null);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [newSuperPin, setNewSuperPin] = useState('');
  const [confirmSuperPin, setConfirmSuperPin] = useState('');
  const [showSuperPin, setShowSuperPin] = useState(false);

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(newPin)) {
      onNotify('PIN harus terdiri dari 4 sampai 6 digit angka.', 'warning');
      return;
    }
    if (newPin !== confirmPin) {
      onNotify('Konfirmasi PIN tidak cocok.', 'warning');
      return;
    }
    onChange({ adminPin: newPin });
    setNewPin('');
    setConfirmPin('');
    onNotify('PIN admin berhasil diperbarui.', 'success');
  };

  const handleSaveSuperPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(newSuperPin)) {
      onNotify('PIN superadmin harus terdiri dari 4 sampai 6 digit angka.', 'warning');
      return;
    }
    if (newSuperPin !== confirmSuperPin) {
      onNotify('Konfirmasi PIN superadmin tidak cocok.', 'warning');
      return;
    }
    onChange({ superadminPin: newSuperPin });
    setNewSuperPin('');
    setConfirmSuperPin('');
    onNotify('PIN superadmin berhasil diperbarui.', 'success');
  };

  const handleUploadImage = async (
    file: File | undefined,
    field: 'brandLogoDataUrl' | 'customBgImageDataUrl' | 'customFrameOverlayDataUrl',
    maxDim: number
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('File harus berupa gambar.', 'warning');
      return;
    }
    try {
      const result = await processImageFile(file, maxDim);
      onChange({ [field]: result.dataUrl });
      const dimLabel =
        result.width > 0 && result.height > 0
          ? ` (${result.width}×${result.height} px)`
          : '';
      if (field === 'brandLogoDataUrl') {
        onNotify(`Logo acara diperbarui${dimLabel}.`, 'success');
      } else if (field === 'customBgImageDataUrl') {
        onNotify(`Background custom diterapkan${dimLabel}.`, 'success');
      } else {
        onNotify(`Frame overlay PNG diterapkan${dimLabel}.`, 'success');
      }
    } catch {
      onNotify('Gagal memproses file gambar.', 'warning');
    }
  };

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      {/* Left Column: Settings Forms */}
      <div className="min-w-0 flex-1 space-y-5">
        {/* Branding & Stage Text */}
        <Section title="Identitas & Teks Panggung">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">
                Tampilkan Judul Event di Atas
              </label>
              <input
                type="checkbox"
                checked={settings.showEventTitle}
                onChange={(e) => onChange({ showEventTitle: e.target.checked })}
                className="h-4 w-4 cursor-pointer accent-slate-900"
              />
            </div>

            <TextField
              label="Judul Event (Banner Atas)"
              value={settings.eventTitle}
              onChange={(eventTitle) => onChange({ eventTitle })}
            />

            {/* Event Title Font Size & Style */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                    Ukuran Font Judul Event
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-extrabold text-slate-900">
                      {settings.eventTitleSize} px
                    </span>
                    {settings.eventTitleSize !== 44 && (
                      <button
                        type="button"
                        onClick={() => onChange({ eventTitleSize: 44 })}
                        className="cursor-pointer rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-300"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={24}
                  max={72}
                  step={2}
                  value={settings.eventTitleSize}
                  onChange={(e) =>
                    onChange({ eventTitleSize: Number(e.target.value) })
                  }
                  className="w-full cursor-pointer accent-slate-900"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                  Gaya Judul Event
                </span>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {(
                    [
                      { id: 'pill-dark', label: 'Pill Gelap' },
                      { id: 'pill-accent', label: 'Pill Aksen' },
                      { id: 'plain-dark', label: 'Teks Gelap' },
                      { id: 'plain-white', label: 'Teks Putih' },
                    ] as { id: EventTitleStyle; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ eventTitleStyle: opt.id })}
                      className={`cursor-pointer rounded-xl border px-2 py-2 text-[11px] font-extrabold transition ${
                        settings.eventTitleStyle === opt.id
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <TextField
              label="Nama Brand (Jika Tanpa Logo)"
              value={settings.brandName}
              onChange={(brandName) => onChange({ brandName })}
            />

          {/* Logo Upload */}
          <div>
            <span className="mb-1 block text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
              Logo Acara / Brand (Opsional)
            </span>
            <div className="flex items-center gap-2.5">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleUploadImage(e.target.files?.[0], 'brandLogoDataUrl', 500);
                  if (logoInputRef.current) logoInputRef.current.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <ImagePlus className="h-4 w-4" />
                {settings.brandLogoDataUrl ? 'Ganti Logo' : 'Upload Logo'}
              </button>
              {settings.brandLogoDataUrl && (
                <>
                  <img
                    src={settings.brandLogoDataUrl}
                    alt="Logo"
                    className="h-9 max-w-[120px] rounded-lg border border-slate-200 bg-slate-50 object-contain p-1"
                  />
                  <button
                    type="button"
                    onClick={() => onChange({ brandLogoDataUrl: undefined })}
                    className="cursor-pointer rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    title="Hapus logo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <TextField
              label="Label Jumlah Pemenang"
              value={settings.winnerCountLabel}
              onChange={(winnerCountLabel) => onChange({ winnerCountLabel })}
            />
            <TextField
              label="Label Pill Nomor"
              value={settings.winnerNumberLabel}
              onChange={(winnerNumberLabel) => onChange({ winnerNumberLabel })}
            />
          </div>
          <TextField
            label="Label Tombol Undi"
            value={settings.drawButtonLabel}
            onChange={(drawButtonLabel) => onChange({ drawButtonLabel })}
          />
        </div>
      </Section>

      {/* Videotron 1920x1440 & Custom Frame */}
      <Section title="Layar Videotron 1920×1440 & Custom Frame">
        <div className="space-y-4">
          {/* Layout Mode Toggle */}
          <div>
            <span className="mb-1.5 block text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
              Mode Layar
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onChange({ stageLayoutMode: 'videotron-4-3' })}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition ${
                  settings.stageLayoutMode === 'videotron-4-3'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                }`}
              >
                <Monitor className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold">Videotron 1920×1440 (4:3)</div>
                  <div
                    className={`mt-0.5 text-[10px] leading-relaxed ${
                      settings.stageLayoutMode === 'videotron-4-3'
                        ? 'text-white/75'
                        : 'text-slate-500'
                    }`}
                  >
                    Canvas 1920×1440 px auto-scale 1:1 — tampilan di laptop &amp; videotron sama persis
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChange({ stageLayoutMode: 'responsive' })}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition ${
                  settings.stageLayoutMode === 'responsive'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                }`}
              >
                <Maximize className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold">Responsif (Penuh Layar)</div>
                  <div
                    className={`mt-0.5 text-[10px] leading-relaxed ${
                      settings.stageLayoutMode === 'responsive'
                        ? 'text-white/75'
                        : 'text-slate-500'
                    }`}
                  >
                    Mengikuti penuh ukuran layar secara fleksibel
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Safe-Area Template Download */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/80 p-3">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-sky-900">
                Panduan Desain Frame 1920×1440
              </div>
              <p className="mt-0.5 text-[11px] text-sky-700">
                PNG transparan berisi panduan batas header, footer sponsor, margin, dan posisi kartu undian.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadFrameTemplatePng();
                onNotify('Template_Frame_Videotron_1920x1440.png diunduh.', 'success');
              }}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-sky-700"
            >
              <Download className="h-3.5 w-3.5" />
              Download Template Safe-Area
            </button>
          </div>

          {/* Background Upload (Back Layer) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                  1. Background 1920×1440 (Lapisan Belakang)
                </span>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Resolusi penuh (hingga 2560 px) tanpa lapisan gelap otomatis.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <input
                    ref={bgInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadImage(e.target.files?.[0], 'customBgImageDataUrl', 2560);
                      if (bgInputRef.current) bgInputRef.current.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => bgInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <ImagePlus className="h-4 w-4" />
                    {settings.customBgImageDataUrl ? 'Ganti Background' : 'Upload Background'}
                  </button>
                  {settings.customBgImageDataUrl && (
                    <button
                      type="button"
                      onClick={() => onChange({ customBgImageDataUrl: undefined })}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Pakai Warna Tema
                    </button>
                  )}
                </div>

                {settings.customBgImageDataUrl && (
                  <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={settings.customBgDimOverlay}
                      onChange={(e) => onChange({ customBgDimOverlay: e.target.checked })}
                      className="h-4 w-4 cursor-pointer accent-slate-900"
                    />
                    Beri efek gelap tipis (dim) pada background
                  </label>
                )}
              </div>

              {settings.customBgImageDataUrl && (
                <div className="aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-slate-900 shadow-xs">
                  <img
                    src={settings.customBgImageDataUrl}
                    alt="Preview Background"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Frame Overlay PNG Upload (Front Layer) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                  2. Frame Overlay PNG Transparan (Lapisan Depan)
                </span>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Upload PNG dengan bagian tengah transparan agar kartu undian tetap terlihat di bawah bingkai.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <input
                    ref={frameInputRef}
                    type="file"
                    accept="image/png,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadImage(
                        e.target.files?.[0],
                        'customFrameOverlayDataUrl',
                        2560
                      );
                      if (frameInputRef.current) frameInputRef.current.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => frameInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <ImagePlus className="h-4 w-4" />
                    {settings.customFrameOverlayDataUrl
                      ? 'Ganti Frame Overlay'
                      : 'Upload Frame Overlay PNG'}
                  </button>
                  {settings.customFrameOverlayDataUrl && (
                    <button
                      type="button"
                      onClick={() => onChange({ customFrameOverlayDataUrl: undefined })}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus Frame
                    </button>
                  )}
                </div>
              </div>

              {settings.customFrameOverlayDataUrl && (
                <div
                  className="aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-lg border border-slate-300 shadow-xs"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                    backgroundSize: '12px 12px',
                    backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                    backgroundColor: '#f8fafc',
                  }}
                >
                  <img
                    src={settings.customFrameOverlayDataUrl}
                    alt="Preview Frame Overlay"
                    className="h-full w-full object-fill"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Card Style, Scale & Offset Controls */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
            <div>
              <span className="mb-1.5 block text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                Gaya Kartu Undian
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'solid', label: 'Solid', desc: 'Kartu padat rapi' },
                    { id: 'glass', label: 'Transparan', desc: 'Efek kaca (glass)' },
                    { id: 'none', label: 'Tanpa Kotak', desc: 'Menyatu ke frame' },
                  ] as { id: StageCardStyle; label: string; desc: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ stageCardStyle: opt.id })}
                    className={`cursor-pointer rounded-xl border p-2 text-center transition ${
                      settings.stageCardStyle === opt.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold">{opt.label}</div>
                    <div
                      className={`mt-0.5 text-[9px] ${
                        settings.stageCardStyle === opt.id
                          ? 'text-white/75'
                          : 'text-slate-500'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Card Scale Slider */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                  Skala Kartu Undian
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-xs font-extrabold text-slate-900">
                    {settings.stageCardScale}%
                  </span>
                  {settings.stageCardScale !== 100 && (
                    <button
                      type="button"
                      onClick={() => onChange({ stageCardScale: 100 })}
                      className="cursor-pointer rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-200"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <input
                type="range"
                min={65}
                max={115}
                step={5}
                value={settings.stageCardScale}
                onChange={(e) => onChange({ stageCardScale: Number(e.target.value) })}
                className="w-full cursor-pointer accent-slate-900"
              />
            </div>

            {/* Card Vertical Offset Slider */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                  Posisi Vertikal Kartu
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-xs font-extrabold text-slate-900">
                    {settings.stageCardOffsetY === 0
                      ? 'Tengah (0 px)'
                      : settings.stageCardOffsetY < 0
                        ? `Atas (${settings.stageCardOffsetY} px)`
                        : `Bawah (+${settings.stageCardOffsetY} px)`}
                  </span>
                  {settings.stageCardOffsetY !== 0 && (
                    <button
                      type="button"
                      onClick={() => onChange({ stageCardOffsetY: 0 })}
                      className="cursor-pointer rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-200"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <input
                type="range"
                min={-220}
                max={220}
                step={10}
                value={settings.stageCardOffsetY}
                onChange={(e) => onChange({ stageCardOffsetY: Number(e.target.value) })}
                className="w-full cursor-pointer accent-slate-900"
              />
            </div>
          </div>
        </div>
      </Section>

      {/* Theme Presets & Backdrop */}
      <Section title="Tema Warna Panggung">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {THEME_PRESETS.map((preset) => {
            const active = settings.themePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    themePreset: preset.id as ThemePresetId,
                    customBgImageDataUrl: undefined,
                  })
                }
                className={`relative flex cursor-pointer flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-slate-900 bg-slate-50 ring-2 ring-slate-900/15'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div
                  className="h-7 w-full rounded-lg shadow-inner"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${preset.bgFrom}, ${preset.bgTo})`,
                  }}
                />
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="truncate text-[11px] font-extrabold text-slate-900">
                    {preset.name}
                  </span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-slate-900" />}
                </div>
              </button>
            );
          })}

          {/* Custom Color Card */}
          <button
            type="button"
            onClick={() =>
              onChange({
                themePreset: 'custom',
                customBgImageDataUrl: undefined,
              })
            }
            className={`relative flex cursor-pointer flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition ${
              settings.themePreset === 'custom'
                ? 'border-slate-900 bg-slate-50 ring-2 ring-slate-900/15'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div
              className="h-7 w-full rounded-lg border border-slate-200"
              style={{
                backgroundImage: `linear-gradient(135deg, ${settings.customBgFrom}, ${settings.customBgTo})`,
              }}
            />
            <div className="flex w-full items-center justify-between gap-1">
              <span className="text-[11px] font-extrabold text-slate-900">Custom</span>
              {settings.themePreset === 'custom' && (
                <Check className="h-3.5 w-3.5 shrink-0 text-slate-900" />
              )}
            </div>
          </button>
        </div>

        {settings.themePreset === 'custom' && (
          <div className="mt-3 grid grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <ColorField
              label="BG Atas"
              value={settings.customBgFrom}
              onChange={(customBgFrom) => onChange({ customBgFrom })}
            />
            <ColorField
              label="BG Bawah"
              value={settings.customBgTo}
              onChange={(customBgTo) => onChange({ customBgTo })}
            />
            <ColorField
              label="Aksen"
              value={settings.customAccent}
              onChange={(customAccent) => onChange({ customAccent })}
            />
          </div>
        )}
      </Section>

      {/* Draw & Privacy Settings */}
      <Section title="Pengaturan Undian & Privasi">
        <div className="space-y-4">
          {/* Stop mode */}
          <div>
            <span className="mb-1.5 block text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
              Mode Berhenti Undian
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'auto', title: 'Berhenti Otomatis', desc: 'Melambat lalu kunci pemenang' },
                  { id: 'manual', title: 'Berhenti Manual', desc: 'Klik Berhenti / Spasi' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ stopMode: m.id })}
                  className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                    settings.stopMode === m.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{m.title}</div>
                  <div
                    className={`mt-0.5 text-[10px] ${
                      settings.stopMode === m.id ? 'text-white/75' : 'text-slate-500'
                    }`}
                  >
                    {m.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Spin Duration Slider */}
          {settings.stopMode === 'auto' && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                  Durasi Putaran
                </span>
                <span className="font-mono-num text-xs font-extrabold text-slate-900">
                  {(settings.spinDurationMs / 1000).toFixed(1)} detik
                </span>
              </div>
              <input
                type="range"
                min={2500}
                max={8000}
                step={500}
                value={settings.spinDurationMs}
                onChange={(e) =>
                  onChange({ spinDurationMs: Number(e.target.value) })
                }
                className="w-full cursor-pointer accent-slate-900"
              />
            </div>
          )}

          {/* Phone Privacy */}
          <div>
            <span className="mb-1.5 block text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
              Tampilan No HP di Layar Panggung
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'masked', label: 'Disamarkan', hint: '0812••••7890' },
                  { id: 'full', label: 'Tampil Penuh', hint: '081234567890' },
                  { id: 'hidden', label: 'Sembunyikan', hint: 'Tanpa No HP' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ phonePrivacy: opt.id })}
                  className={`cursor-pointer rounded-xl border p-2 text-center transition ${
                    settings.phonePrivacy === opt.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="text-[11px] font-extrabold">{opt.label}</div>
                  <div
                    className={`font-mono-num mt-0.5 text-[9px] ${
                      settings.phonePrivacy === opt.id ? 'text-white/75' : 'text-slate-500'
                    }`}
                  >
                    {opt.hint}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Redraw rule */}
          <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div>
              <div className="text-xs font-extrabold text-slate-800">
                Saat Undi Ulang, kembalikan peserta ke pool?
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Jika mati (default), pemenang yang diundi ulang akan didiskualifikasi (mis. tidak hadir di tempat).
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.redrawReturnsToPool}
              onChange={(e) => onChange({ redrawReturnsToPool: e.target.checked })}
              className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-slate-900"
            />
          </div>

          {/* Sound toggle */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              Efek Suara Rolling &amp; Fanfare Pemenang
            </span>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onChange({ soundEnabled: e.target.checked })}
              className="h-4 w-4 cursor-pointer accent-slate-900"
            />
          </div>
        </div>
      </Section>

      {/* Admin & Superadmin PIN Security */}
      <Section
        title={
          isSuperadmin
            ? 'Keamanan PIN Admin & Superadmin'
            : 'Keamanan Halaman Admin (PIN)'
        }
      >
        <div className="space-y-5">
          {/* Admin PIN */}
          <div className="space-y-3">
            {isSuperadmin && (
              <div className="text-xs font-extrabold text-slate-800">
                PIN Admin (<code>/admin</code>)
              </div>
            )}
            {settings.adminPin === '1234' ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                Masih menggunakan PIN bawaan (1234) — disarankan untuk diganti.
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
                <Check className="h-3.5 w-3.5" />
                PIN custom aktif.
              </div>
            )}

            <form onSubmit={handleSavePin} className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                    PIN Baru (4–6 digit angka)
                  </span>
                  <div className="relative">
                    <input
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={6}
                      value={newPin}
                      onChange={(e) =>
                        setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="Contoh: 2580"
                      className="font-mono-num w-full rounded-xl border border-slate-300 bg-white px-3 py-2 pr-9 text-xs font-bold tracking-widest text-slate-900 outline-none focus:border-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
                    >
                      {showPin ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                    Konfirmasi PIN Baru
                  </span>
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) =>
                      setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="Ulangi PIN baru"
                    className="font-mono-num w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold tracking-widest text-slate-900 outline-none focus:border-slate-900"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-slate-800"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Simpan PIN Baru
                </button>
              </div>
            </form>
          </div>

          {/* Superadmin PIN (Superadmin only) */}
          {isSuperadmin && (
            <div className="space-y-3 border-t border-slate-200 pt-4">
              <div className="text-xs font-extrabold text-violet-900">
                PIN Superadmin (<code>/superadmin</code>)
              </div>
              {settings.superadminPin === '9999' ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  Masih menggunakan PIN Superadmin bawaan (9999) — disarankan untuk diganti.
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  PIN Superadmin custom aktif.
                </div>
              )}

              <form onSubmit={handleSaveSuperPin} className="space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                      PIN Superadmin Baru (4–6 digit angka)
                    </span>
                    <div className="relative">
                      <input
                        type={showSuperPin ? 'text' : 'password'}
                        inputMode="numeric"
                        maxLength={6}
                        value={newSuperPin}
                        onChange={(e) =>
                          setNewSuperPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="Contoh: 7742"
                        className="font-mono-num w-full rounded-xl border border-slate-300 bg-white px-3 py-2 pr-9 text-xs font-bold tracking-widest text-slate-900 outline-none focus:border-violet-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSuperPin((v) => !v)}
                        aria-label={showSuperPin ? 'Sembunyikan PIN Superadmin' : 'Tampilkan PIN Superadmin'}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
                      >
                        {showSuperPin ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                      Konfirmasi PIN Superadmin Baru
                    </span>
                    <input
                      type={showSuperPin ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={6}
                      value={confirmSuperPin}
                      onChange={(e) =>
                        setConfirmSuperPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="Ulangi PIN superadmin baru"
                      className="font-mono-num w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold tracking-widest text-slate-900 outline-none focus:border-violet-600"
                    />
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-violet-700"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Simpan PIN Superadmin
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </Section>

      {/* Danger Zone (Superadmin only) */}
      {isSuperadmin && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-rose-800 uppercase">
            <AlertTriangle className="h-4 w-4" />
            Zona Bahaya
          </div>
          <p className="mt-1 text-xs text-rose-700">
            Menghapus semua data peserta, hadiah custom, riwayat pemenang, dan mengembalikan pengaturan ke bawaan awal.
          </p>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Yakin reset SEMUA data ke pengaturan awal? Tindakan ini tidak bisa dibatalkan.'
                )
              ) {
                onResetAllData();
                onNotify('Semua data dikembalikan ke awal.', 'info');
              }
            }}
            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-rose-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Semua Data ke Awal
          </button>
        </div>
      )}
      </div>

      {/* Right Column: Sticky Live Preview */}
      <aside className="order-first shrink-0 lg:sticky lg:top-[144px] lg:order-last lg:w-[390px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-3 text-xs font-extrabold tracking-wider text-slate-500 uppercase">
            Live Preview Panggung (1920×1440)
          </h3>
          <StageMiniPreview
            settings={settings}
            activePrize={previewPrize}
            eligibleCount={eligibleCount}
          />
          <p className="mt-2.5 text-[11px] leading-relaxed font-medium text-slate-500">
            Perubahan di kiri langsung terlihat di sini &amp; sinkron ke layar <code>/</code>.
          </p>
        </section>
      </aside>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <h3 className="mb-3 text-xs font-extrabold tracking-wider text-slate-500 uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

function TextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
        {label}
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
      />
    </label>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="flex flex-col items-center gap-1">
      <span className="text-[10px] font-bold text-slate-600">{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
      />
    </label>
  );
}
