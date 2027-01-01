import { useMemo, useState } from 'react';
import { FileSpreadsheet, RefreshCw, RotateCcw, Trophy } from 'lucide-react';
import type { WinnerRecord } from '../../types';
import { exportWinnersExcel } from '../../utils/excel';

interface WinnersTabProps {
  winners: WinnerRecord[];
  eventTitle: string;
  isSuperadmin?: boolean;
  onRedrawWinner: (winnerId: string) => void;
  onResetSession: () => void;
  onNotify: (msg: string, tone?: 'info' | 'warning' | 'success') => void;
}

export function WinnersTab({
  winners,
  eventTitle,
  isSuperadmin = false,
  onRedrawWinner,
  onResetSession,
  onNotify,
}: WinnersTabProps) {
  const [filter, setFilter] = useState<'all' | 'valid' | 'redrawn'>('all');

  const validCount = useMemo(
    () => winners.filter((w) => w.status === 'valid').length,
    [winners]
  );
  const redrawnCount = useMemo(
    () => winners.filter((w) => w.status === 'redrawn').length,
    [winners]
  );

  const displayed = useMemo(() => {
    const sorted = [...winners].sort(
      (a, b) => new Date(b.wonAt).getTime() - new Date(a.wonAt).getTime()
    );
    if (filter === 'all') return sorted;
    return sorted.filter((w) => w.status === filter);
  }, [winners, filter]);

  const handleExport = () => {
    if (winners.length === 0) {
      onNotify('Belum ada riwayat pemenang untuk di-export.', 'warning');
      return;
    }
    exportWinnersExcel(winners, eventTitle);
    onNotify('File Excel hasil pemenang berhasil diunduh.', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-slate-900">
              {validCount} Pemenang Sah
            </div>
            <div className="text-xs text-slate-500">
              {redrawnCount > 0
                ? `${redrawnCount} riwayat undi ulang`
                : 'No HP tampil penuh di sini untuk verifikasi panitia'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={winners.length === 0}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Export Excel (.xlsx)
        </button>
      </div>

      {/* Filter & Reset Session */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {(['all', 'valid', 'redrawn'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
                filter === key
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {key === 'all'
                ? `Semua (${winners.length})`
                : key === 'valid'
                  ? `Sah (${validCount})`
                  : `Undi Ulang (${redrawnCount})`}
            </button>
          ))}
        </div>

        {isSuperadmin && (
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Reset sesi undian? Daftar pemenang akan dikosongkan dan semua peserta kembali berstatus "Siap Diundi" (cocok setelah gladi resik). Data peserta & hadiah tetap aman.'
                )
              ) {
                onResetSession();
                onNotify('Sesi undian direset. Semua peserta siap diundi kembali.', 'info');
              }
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reset Sesi Undian
          </button>
        )}
      </div>

      {/* Winners Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="max-h-[520px] overflow-y-auto drawer-scroll">
          {displayed.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs font-medium text-slate-400">
              Belum ada data pemenang pada filter ini.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Hadiah</th>
                  <th className="px-3 py-2.5">No</th>
                  <th className="px-3 py-2.5">Nama &amp; No HP</th>
                  <th className="px-3 py-2.5">Waktu</th>
                  <th className="px-3 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayed.map((w) => (
                  <tr
                    key={w.id}
                    className={`transition ${
                      w.status === 'redrawn' ? 'bg-slate-50/70 opacity-65' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-slate-800">{w.prizeName}</div>
                      <div className="text-[10px] font-medium text-slate-500">
                        Unit ke-{w.unitIndex}
                      </div>
                    </td>
                    <td className="font-mono-num px-3 py-2.5 font-extrabold text-slate-900">
                      #{w.nokedatangan}
                    </td>
                    <td className="px-3 py-2.5">
                      <div
                        className={`font-bold ${
                          w.status === 'redrawn'
                            ? 'text-slate-500 line-through'
                            : 'text-slate-900'
                        }`}
                      >
                        {w.nama}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-500">
                        {w.nohp || '-'}
                      </div>
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-[10px] text-slate-500">
                      {new Date(w.wonAt).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {w.status === 'valid' ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Batalkan & undi ulang #${w.nokedatangan} (${w.nama}) untuk ${w.prizeName}?`
                              )
                            ) {
                              onRedrawWinner(w.id);
                              onNotify(
                                `Pemenang #${w.nokedatangan} ditandai Undi Ulang.`,
                                'info'
                              );
                            }
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Undi Ulang
                        </button>
                      ) : (
                        <span className="inline-flex rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Diundi Ulang
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
