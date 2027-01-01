import { useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Lock,
  Palette,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import type { AdminRole, ControlTab } from '../types';
import type { CloudStatus } from '../utils/cloudSync';

interface AdminPageProps {
  role: AdminRole;
  hydrated: boolean;
  activeTab: ControlTab;
  onTabChange: (tab: ControlTab) => void;
  eventTitle: string;
  pin: string;
  cloudStatus?: CloudStatus;
  onManualSync?: () => void;
  counts: {
    eligible: number;
    totalParticipants: number;
    prizes: number;
    validWinners: number;
  };
  onNavigateToStage: () => void;
  children: React.ReactNode;
}

const TABS: {
  id: ControlTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'participants', label: 'Peserta', icon: Users },
  { id: 'prizes', label: 'Hadiah', icon: Gift },
  { id: 'winners', label: 'Pemenang', icon: Trophy },
  { id: 'settings', label: 'Tampilan', icon: Palette },
];

export function AdminPage({
  role,
  hydrated,
  activeTab,
  onTabChange,
  eventTitle,
  pin,
  cloudStatus = 'disabled',
  onManualSync,
  counts,
  onNavigateToStage,
  children,
}: AdminPageProps) {
  const isSuperadmin = role === 'superadmin';
  const unlockKey = isSuperadmin
    ? 'undian_superadmin_unlocked'
    : 'undian_admin_unlocked';
  const defaultPin = isSuperadmin ? '9999' : '1234';

  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(unlockKey) === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === pin) {
      try {
        sessionStorage.setItem(unlockKey, '1');
      } catch {
        // Ignore sessionStorage errors
      }
      setIsUnlocked(true);
      setPinInput('');
      setErrorMsg('');
    } else {
      setErrorMsg('PIN salah, silakan coba lagi.');
    }
  };

  const handleLock = () => {
    try {
      sessionStorage.removeItem(unlockKey);
    } catch {
      // Ignore sessionStorage errors
    }
    setIsUnlocked(false);
    setPinInput('');
    setErrorMsg('');
  };

  const getBadge = (id: ControlTab): string | undefined => {
    if (id === 'participants') return `${counts.eligible}/${counts.totalParticipants}`;
    if (id === 'prizes') return String(counts.prizes);
    if (id === 'winners') return String(counts.validWinners);
    return undefined;
  };

  if (!hydrated) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-white/25 border-t-white" />
          <p className="text-sm font-semibold text-slate-300">Memuat data admin...</p>
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-4">
        <div className="animate-slide-up w-full max-w-md rounded-3xl border border-white/10 bg-white p-7 shadow-2xl">
          <div className="flex flex-col items-center text-center">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg ${
                isSuperadmin ? 'bg-violet-600' : 'bg-slate-900'
              }`}
            >
              {isSuperadmin ? (
                <ShieldCheck className="h-6 w-6" />
              ) : (
                <Lock className="h-6 w-6" />
              )}
            </div>
            <h1 className="mt-4 text-xl font-black tracking-tight text-slate-900">
              {isSuperadmin ? 'Akses Halaman Superadmin' : 'Akses Halaman Admin'}
            </h1>
            <p className="mt-1 text-xs leading-relaxed font-medium text-slate-500">
              {isSuperadmin
                ? 'Masukkan PIN superadmin untuk mengakses Import Excel, Reset Sesi, dan pengaturan sensitif.'
                : 'Masukkan PIN admin untuk mengelola Peserta, Hadiah, Pemenang, dan Tampilan.'}
            </p>
          </div>

          <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-pin-input"
                className="mb-1.5 block text-[10px] font-extrabold tracking-wider text-slate-600 uppercase"
              >
                {isSuperadmin ? 'PIN Superadmin' : 'PIN Admin'}
              </label>
              <div className="relative">
                <input
                  id="admin-pin-input"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={pinInput}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setPinInput(digits);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="••••"
                  className={`font-mono-num w-full rounded-xl border bg-slate-50 px-4 py-3 pr-11 text-center text-lg font-extrabold tracking-[0.4em] text-slate-900 outline-none transition ${
                    errorMsg
                      ? 'border-rose-400 bg-rose-50/50 focus:border-rose-500'
                      : 'border-slate-300 focus:border-slate-900 focus:bg-white'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  {showPin ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errorMsg && (
                <p className="mt-1.5 text-center text-xs font-bold text-rose-600">
                  {errorMsg}
                </p>
              )}
            </div>

            <button
              type="submit"
              className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.99] ${
                isSuperadmin
                  ? 'bg-violet-600 hover:bg-violet-700'
                  : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              {isSuperadmin ? 'Masuk ke Superadmin' : 'Masuk ke Admin'}
            </button>
          </form>

          {pin === defaultPin && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-800">
              {isSuperadmin ? 'PIN Superadmin bawaan: ' : 'PIN bawaan: '}
              <span className="font-mono-num font-black">{defaultPin}</span> (dapat diubah di tab Tampilan)
            </div>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4 text-center">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateToStage();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Layar Undian
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-y-auto bg-slate-100 drawer-scroll">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs ${
                isSuperadmin ? 'bg-violet-600' : 'bg-slate-900'
              }`}
            >
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-black tracking-tight text-slate-900 sm:text-lg">
                  {isSuperadmin ? 'Panel Superadmin Undian' : 'Panel Admin Undian'}
                </h1>
                {isSuperadmin && (
                  <span className="inline-flex items-center rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-extrabold text-violet-800 ring-1 ring-violet-300">
                    Superadmin
                  </span>
                )}
                {cloudStatus === 'connected' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Cloud Live (Multi-Laptop)
                  </span>
                ) : cloudStatus === 'connecting' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-extrabold text-sky-800">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500" />
                    Menghubungkan Cloud...
                  </span>
                ) : cloudStatus === 'error' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    Cloud Error (Mode Lokal)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Sinkronisasi Lokal (1 Browser)
                  </span>
                )}
                {cloudStatus !== 'disabled' && onManualSync && (
                  <button
                    type="button"
                    onClick={onManualSync}
                    title="Sinkronkan sekarang"
                    className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${
                        cloudStatus === 'connecting' ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                )}
              </div>
              <p className="truncate text-xs font-medium text-slate-500">
                {eventTitle || 'Undian Hadiah & Doorprize'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Buka Layar Undian
            </a>
            <button
              type="button"
              onClick={handleLock}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
            >
              <Lock className="h-3.5 w-3.5" />
              Kunci
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-t border-slate-100 bg-white">
          <nav className="mx-auto grid w-full max-w-5xl grid-cols-4 gap-1.5 px-4 py-2 sm:px-6">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const badge = getBadge(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition sm:text-sm ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                  {badge !== undefined && (
                    <span
                      className={`font-mono-num hidden rounded-full px-2 py-0.5 text-[10px] font-extrabold leading-none sm:inline-block ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
