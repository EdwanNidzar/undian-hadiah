import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Participant, Prize } from '../../types';
import {
  buildParticipantsFromMapping,
  downloadTemplateExcel,
  parseParticipantsExcel,
  type ColumnMapping,
  type ParsedExcelResult,
} from '../../utils/excel';
import { createId } from '../../utils/random';

interface ParticipantsTabProps {
  participants: Participant[];
  prizes: Prize[];
  isSuperadmin?: boolean;
  onReplaceParticipants: (next: Participant[]) => void;
  onAppendParticipants: (extra: Participant[]) => void;
  onUpdateParticipantStatus: (id: string, status: Participant['status']) => void;
  onDeleteParticipant: (id: string) => void;
  onLoadDemo: () => void;
  onClearAllParticipants: () => void;
  onNotify: (msg: string, tone?: 'info' | 'warning' | 'success') => void;
}

export function ParticipantsTab({
  participants,
  prizes,
  isSuperadmin = false,
  onReplaceParticipants,
  onAppendParticipants,
  onUpdateParticipantStatus,
  onDeleteParticipant,
  onLoadDemo,
  onClearAllParticipants,
  onNotify,
}: ParticipantsTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Participant['status']>('all');

  // Pending Excel import preview & column mapper
  const [pendingImport, setPendingImport] = useState<ParsedExcelResult | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({
    nama: '',
    nohp: '',
    nokedatangan: '',
  });
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');

  // Manual quick-add form
  const [showAddForm, setShowAddForm] = useState(false);
  const [manualNo, setManualNo] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');

  const prizeMap = useMemo(
    () => new Map(prizes.map((p) => [p.id, p.name])),
    [prizes]
  );

  const stats = useMemo(() => {
    let eligible = 0;
    let won = 0;
    let disqualified = 0;
    participants.forEach((p) => {
      if (p.status === 'eligible') eligible++;
      else if (p.status === 'won') won++;
      else disqualified++;
    });
    return { total: participants.length, eligible, won, disqualified };
  }, [participants]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return participants.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.nokedatangan.toLowerCase().includes(q) ||
        p.nama.toLowerCase().includes(q) ||
        p.nohp.toLowerCase().includes(q)
      );
    });
  }, [participants, searchQuery, statusFilter]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = await parseParticipantsExcel(file);
      setPendingImport(parsed);
      setMapping(parsed.mapping);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membaca file Excel.';
      onNotify(message, 'warning');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;
    if (!mapping.nama && !mapping.nokedatangan) {
      onNotify('Pilih minimal kolom Nama atau No Kedatangan.', 'warning');
      return;
    }
    const built = buildParticipantsFromMapping(pendingImport.rawRows, mapping);
    if (built.length === 0) {
      onNotify('Tidak ada data peserta valid yang terbaca.', 'warning');
      return;
    }
    if (importMode === 'replace') {
      onReplaceParticipants(built);
      onNotify(`Berhasil memuat ${built.length} peserta dari ${pendingImport.fileName}.`, 'success');
    } else {
      onAppendParticipants(built);
      onNotify(`Berhasil menambahkan ${built.length} peserta baru.`, 'success');
    }
    setPendingImport(null);
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const nama = manualName.trim();
    const nohp = manualPhone.trim();
    const noRaw = manualNo.trim();
    if (!nama) {
      onNotify('Nama peserta wajib diisi.', 'warning');
      return;
    }
    const nextNum =
      noRaw || String(participants.length + 1).padStart(3, '0');
    onAppendParticipants([
      {
        id: createId('p'),
        nokedatangan: nextNum,
        nama,
        nohp,
        status: 'eligible',
      },
    ]);
    setManualNo('');
    setManualName('');
    setManualPhone('');
    setShowAddForm(false);
    onNotify(`Peserta #${nextNum} (${nama}) ditambahkan.`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-4 gap-2.5">
        <KpiCard label="Total" value={stats.total} tone="slate" />
        <KpiCard label="Siap Diundi" value={stats.eligible} tone="emerald" />
        <KpiCard label="Menang" value={stats.won} tone="amber" />
        <KpiCard label="Diskualifikasi" value={stats.disqualified} tone="rose" />
      </div>

      {/* Excel Drag & Drop Upload Zone (Superadmin only) */}
      {isSuperadmin && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFileSelected(e.dataTransfer.files?.[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition ${
            isDragging
              ? 'border-red-500 bg-red-50'
              : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
          />
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 transition group-hover:scale-105">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <p className="mt-2.5 text-sm font-extrabold text-slate-900">
            Upload Excel Daftar Peserta
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Tarik &amp; lepas file <strong>.xlsx / .xls / .csv</strong> atau klik untuk memilih.
            Kolom: <code>nama</code>, <code>nohp</code>, <code>nokedatangan</code> (001).
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white">
            <Upload className="h-3.5 w-3.5" />
            Pilih File Excel
          </div>
        </div>
      )}

      {/* Column Mapping Preview Modal/Card when Excel is selected (Superadmin only) */}
      {isSuperadmin && pendingImport && (
        <div className="animate-slide-up rounded-2xl border border-emerald-300 bg-white p-4 shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Konfirmasi Kolom Excel ({pendingImport.rawRows.length} baris)
              </h4>
              <p className="text-xs text-slate-500">{pendingImport.fileName}</p>
            </div>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <ColumnSelect
              label="Kolom Nama"
              headers={pendingImport.headers}
              value={mapping.nama}
              onChange={(val) => setMapping((m) => ({ ...m, nama: val }))}
            />
            <ColumnSelect
              label="Kolom No HP"
              headers={pendingImport.headers}
              value={mapping.nohp}
              onChange={(val) => setMapping((m) => ({ ...m, nohp: val }))}
            />
            <ColumnSelect
              label="No Kedatangan"
              headers={pendingImport.headers}
              value={mapping.nokedatangan}
              onChange={(val) => setMapping((m) => ({ ...m, nokedatangan: val }))}
            />
          </div>

          {/* Preview first 3 rows */}
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-1.5">No Kedatangan</th>
                  <th className="px-3 py-1.5">Nama</th>
                  <th className="px-3 py-1.5">No HP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {pendingImport.rawRows.slice(0, 3).map((row, idx) => (
                  <tr key={idx}>
                    <td className="font-mono-num px-3 py-1.5 font-bold text-slate-800">
                      {mapping.nokedatangan ? row[mapping.nokedatangan] || '-' : String(idx + 1).padStart(3, '0')}
                    </td>
                    <td className="px-3 py-1.5 text-slate-700">
                      {mapping.nama ? row[mapping.nama] || '-' : '-'}
                    </td>
                    <td className="font-mono-num px-3 py-1.5 text-slate-500">
                      {mapping.nohp ? row[mapping.nohp] || '-' : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                Ganti semua peserta
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'append'}
                  onChange={() => setImportMode('append')}
                />
                Tambahkan ke daftar
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="cursor-pointer rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
              >
                Import {pendingImport.rawRows.length} Peserta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {isSuperadmin && (
          <button
            type="button"
            onClick={() => {
              downloadTemplateExcel();
              onNotify('Template_Peserta_Undian.xlsx diunduh.', 'success');
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download Template Excel
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Manual
        </button>
        {isSuperadmin && (
          <button
            type="button"
            onClick={() => {
              onLoadDemo();
              onNotify('50 peserta demo berhasil dimuat.', 'success');
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Muat Data Demo (50)
          </button>
        )}
        {isSuperadmin && participants.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Hapus seluruh daftar peserta saat ini?')) {
                onClearAllParticipants();
                onNotify('Daftar peserta dikosongkan.', 'info');
              }
            }}
            className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Kosongkan
          </button>
        )}
      </div>

      {/* Inline Manual Add Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddManual}
          className="animate-slide-up rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <div className="mb-2.5 text-xs font-extrabold tracking-wide text-slate-700 uppercase">
            Tambah 1 Peserta Manual
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              placeholder="No (mis. 051)"
              value={manualNo}
              onChange={(e) => setManualNo(e.target.value)}
              className="font-mono-num rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold outline-none focus:border-slate-900"
            />
            <input
              type="text"
              placeholder="Nama lengkap *"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              required
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold outline-none focus:border-slate-900"
            />
            <input
              type="text"
              placeholder="No HP (mis. 0812...)"
              value={manualPhone}
              onChange={(e) => setManualPhone(e.target.value)}
              className="font-mono-num rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold outline-none focus:border-slate-900"
            />
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Simpan Peserta
            </button>
          </div>
        </form>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari no kedatangan, nama, atau no HP..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs font-medium outline-none focus:border-slate-900"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | Participant['status'])}
          className="cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-slate-900"
        >
          <option value="all">Semua Status</option>
          <option value="eligible">Siap Diundi</option>
          <option value="won">Sudah Menang</option>
          <option value="disqualified">Diskualifikasi</option>
        </select>
      </div>

      {/* Participant List Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="max-h-[480px] overflow-y-auto drawer-scroll">
          {filtered.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs font-medium text-slate-400">
              {participants.length === 0
                ? isSuperadmin
                  ? 'Belum ada data peserta. Silakan upload Excel atau klik "Muat Data Demo (50)".'
                  : 'Belum ada data peserta. Klik "Tambah Manual" atau import Excel melalui halaman /superadmin.'
                : 'Tidak ada peserta yang cocok dengan pencarian.'}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5">No</th>
                  <th className="px-3 py-2.5">Nama</th>
                  <th className="px-3 py-2.5">No HP</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="transition hover:bg-slate-50">
                    <td className="font-mono-num px-3 py-2.5 font-extrabold text-slate-900">
                      {p.nokedatangan}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-800">
                      <div>{p.nama}</div>
                      {p.status === 'won' && p.wonPrizeId && (
                        <div className="text-[10px] font-medium text-amber-700">
                          {prizeMap.get(p.wonPrizeId) ?? 'Hadiah'}
                        </div>
                      )}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-slate-500">
                      {p.nohp || '-'}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {p.status === 'disqualified' && (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateParticipantStatus(p.id, 'eligible');
                              onNotify(`#${p.nokedatangan} dikembalikan ke pool.`, 'info');
                            }}
                            title="Kembalikan ke Siap Diundi"
                            className="cursor-pointer rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteParticipant(p.id)}
                          title="Hapus peserta"
                          className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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

function KpiCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'slate' | 'emerald' | 'amber' | 'rose';
}) {
  const styles = {
    slate: 'bg-white text-slate-900 border-slate-200',
    emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    rose: 'bg-rose-50 text-rose-800 border-rose-200',
  }[tone];

  return (
    <div className={`rounded-2xl border p-3 text-center ${styles}`}>
      <div className="font-mono-num text-xl font-black leading-none">{value}</div>
      <div className="mt-1 text-[10px] font-bold tracking-wide uppercase opacity-75">
        {label}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: Participant['status'] }) {
  if (status === 'eligible') {
    return (
      <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
        Siap
      </span>
    );
  }
  if (status === 'won') {
    return (
      <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
        Menang
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
      Batal
    </span>
  );
}

function ColumnSelect({
  label,
  headers,
  value,
  onChange,
}: {
  label: string;
  headers: string[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="cursor-pointer rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-slate-900"
      >
        <option value="">-- Tidak dipilih --</option>
        {headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </label>
  );
}
