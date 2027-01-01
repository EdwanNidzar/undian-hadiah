import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Gift,
  ImagePlus,
  Monitor,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Prize, WinnerRecord } from '../../types';
import {
  buildPrizesFromMapping,
  downloadPrizesTemplateExcel,
  parsePrizesExcel,
  type ParsedPrizesExcelResult,
  type PrizeColumnMapping,
} from '../../utils/excel';
import { createId } from '../../utils/random';
import { compressImageFile } from '../../utils/storage';

interface PrizesTabProps {
  prizes: Prize[];
  winners: WinnerRecord[];
  activePrizeId: string;
  isSuperadmin?: boolean;
  onAddPrize: (prize: Prize) => void;
  onReplacePrizes: (next: Prize[]) => void;
  onAppendPrizes: (extra: Prize[]) => void;
  onUpdatePrize: (prize: Prize) => void;
  onDeletePrize: (id: string) => void;
  onReorderPrizes: (next: Prize[]) => void;
  onSetActivePrize: (id: string) => void;
  onNotify: (msg: string, tone?: 'info' | 'warning' | 'success') => void;
}

export function PrizesTab({
  prizes,
  winners,
  activePrizeId,
  isSuperadmin = false,
  onAddPrize,
  onReplacePrizes,
  onAppendPrizes,
  onUpdatePrize,
  onDeletePrize,
  onReorderPrizes,
  onSetActivePrize,
  onNotify,
}: PrizesTabProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const excelRef = useRef<HTMLInputElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState<number>(1);
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [isDragging, setIsDragging] = useState(false);

  // Excel import state
  const [isExcelDragging, setIsExcelDragging] = useState(false);
  const [pendingImport, setPendingImport] = useState<ParsedPrizesExcelResult | null>(null);
  const [mapping, setMapping] = useState<PrizeColumnMapping>({ nama: '', jumlah: '' });
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');

  const handleExcelSelected = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = await parsePrizesExcel(file);
      setPendingImport(parsed);
      setMapping(parsed.mapping);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membaca file Excel hadiah.';
      onNotify(message, 'warning');
    } finally {
      if (excelRef.current) excelRef.current.value = '';
    }
  };

  const handleConfirmExcelImport = () => {
    if (!pendingImport) return;
    if (!mapping.nama) {
      onNotify('Pilih kolom Nama Hadiah terlebih dahulu.', 'warning');
      return;
    }
    const built = buildPrizesFromMapping(pendingImport.rawRows, mapping);
    if (built.length === 0) {
      onNotify('Tidak ada data hadiah valid yang terbaca.', 'warning');
      return;
    }
    if (importMode === 'replace') {
      onReplacePrizes(built);
      onNotify(`Berhasil memuat ${built.length} hadiah dari ${pendingImport.fileName}.`, 'success');
    } else {
      onAppendPrizes(built);
      onNotify(`Berhasil menambahkan ${built.length} hadiah baru.`, 'success');
    }
    setPendingImport(null);
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setQuantity(1);
    setImageDataUrl(undefined);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleImageSelect = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Pilih file gambar (PNG, JPG, WebP, atau SVG).', 'warning');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 900);
      setImageDataUrl(compressed);
    } catch {
      onNotify('Gagal memproses gambar hadiah.', 'warning');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      onNotify('Nama hadiah wajib diisi.', 'warning');
      return;
    }
    const cleanQty = Math.max(1, Math.min(999, Math.floor(Number(quantity) || 1)));

    if (editingId) {
      const wonCount = winners.filter(
        (w) => w.status === 'valid' && w.prizeId === editingId
      ).length;
      const finalQty = Math.max(cleanQty, wonCount);
      onUpdatePrize({
        id: editingId,
        name: cleanName,
        quantity: finalQty,
        imageDataUrl,
      });
      if (cleanQty < wonCount) {
        onNotify(
          `Jumlah unit disesuaikan ke ${finalQty} (sudah ada ${wonCount} pemenang sah).`,
          'info'
        );
      } else {
        onNotify(`Hadiah "${cleanName}" diperbarui.`, 'success');
      }
      resetForm();
    } else {
      const created: Prize = {
        id: createId('prize'),
        name: cleanName,
        quantity: cleanQty,
        imageDataUrl,
      };
      onAddPrize(created);
      onNotify(`Hadiah "${cleanName}" ditambahkan.`, 'success');
      resetForm();
    }
  };

  const startEdit = (prize: Prize) => {
    setEditingId(prize.id);
    setName(prize.name);
    setQuantity(prize.quantity);
    setImageDataUrl(prize.imageDataUrl);
  };

  const movePrize = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= prizes.length) return;
    const copy = [...prizes];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onReorderPrizes(copy);
  };

  const totalUnits = prizes.reduce((sum, p) => sum + p.quantity, 0);

  return (
    <div className="space-y-5">
      {/* Excel Upload Zone for Prizes (Superadmin only) */}
      {isSuperadmin && (
        <div className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsExcelDragging(true);
            }}
            onDragLeave={() => setIsExcelDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsExcelDragging(false);
              handleExcelSelected(e.dataTransfer.files?.[0]);
            }}
            onClick={() => excelRef.current?.click()}
            className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition ${
              isExcelDragging
                ? 'border-red-500 bg-red-50'
                : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50'
            }`}
          >
            <input
              ref={excelRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => handleExcelSelected(e.target.files?.[0])}
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 transition group-hover:scale-105">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-sm font-extrabold text-slate-900">
              Upload Excel Daftar Hadiah
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Tarik &amp; lepas file <strong>.xlsx / .xls / .csv</strong> atau klik untuk memilih.
              Kolom: <code>nama</code>, <code>jumlah</code>. (Foto bisa ditambah per hadiah lewat tombol Edit.)
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white">
              <Upload className="h-3.5 w-3.5" />
              Pilih File Excel Hadiah
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadPrizesTemplateExcel();
                onNotify('Template_Hadiah_Undian.xlsx diunduh.', 'success');
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download Template Excel Hadiah
            </button>
          </div>

          {pendingImport && (
            <div className="animate-slide-up rounded-2xl border border-emerald-300 bg-white p-4 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Konfirmasi Kolom Excel Hadiah ({pendingImport.rawRows.length} baris)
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

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                    Kolom Nama Hadiah
                  </span>
                  <select
                    value={mapping.nama}
                    onChange={(e) => setMapping((m) => ({ ...m, nama: e.target.value }))}
                    className="cursor-pointer rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-slate-900"
                  >
                    <option value="">-- Tidak dipilih --</option>
                    {pendingImport.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
                    Kolom Jumlah Unit
                  </span>
                  <select
                    value={mapping.jumlah}
                    onChange={(e) => setMapping((m) => ({ ...m, jumlah: e.target.value }))}
                    className="cursor-pointer rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-slate-900"
                  >
                    <option value="">-- Default 1 unit --</option>
                    {pendingImport.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-1.5">Nama Hadiah</th>
                      <th className="px-3 py-1.5">Jumlah Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {pendingImport.rawRows.slice(0, 3).map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-1.5 font-semibold text-slate-800">
                          {mapping.nama ? row[mapping.nama] || '-' : '-'}
                        </td>
                        <td className="font-mono-num px-3 py-1.5 font-bold text-slate-600">
                          {mapping.jumlah ? row[mapping.jumlah] || '1' : '1'}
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
                      name="prizeImportMode"
                      checked={importMode === 'append'}
                      onChange={() => setImportMode('append')}
                    />
                    Tambahkan ke daftar
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      name="prizeImportMode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                    />
                    Ganti semua hadiah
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
                    onClick={handleConfirmExcelImport}
                    className="cursor-pointer rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                  >
                    Import {pendingImport.rawRows.length} Hadiah
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Prize Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            {editingId ? 'Edit Unit Hadiah' : 'Tambah Unit Hadiah Baru'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="cursor-pointer text-xs font-bold text-slate-500 hover:text-slate-900"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
              Nama Hadiah *
            </span>
            <input
              type="text"
              placeholder="Contoh: Sepeda Listrik, Kulkas 2 Pintu..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold outline-none focus:border-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
              Jumlah Unit *
            </span>
            <input
              type="number"
              min={1}
              max={999}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              required
              className="font-mono-num rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold outline-none focus:border-slate-900"
            />
          </label>
        </div>

        {/* Image Upload Dropzone */}
        <div className="mt-3">
          <span className="mb-1 block text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
            Foto Unit Hadiah (Opsional)
          </span>
          <div className="flex items-center gap-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleImageSelect(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileRef.current?.click()}
              className={`flex flex-1 cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed p-3 transition ${
                isDragging
                  ? 'border-red-500 bg-red-50'
                  : 'border-slate-300 bg-slate-50 hover:border-slate-400'
              }`}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageSelect(e.target.files?.[0])}
              />
              {imageDataUrl ? (
                <img
                  src={imageDataUrl}
                  alt="Preview"
                  className="h-14 w-14 shrink-0 rounded-lg bg-white object-contain p-1 ring-1 ring-slate-200"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white text-slate-400 ring-1 ring-slate-200">
                  <ImagePlus className="h-6 w-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800">
                  {imageDataUrl ? 'Ganti foto hadiah' : 'Upload foto hadiah'}
                </div>
                <div className="text-[11px] text-slate-500">
                  PNG transparan direkomendasikan • otomatis dikompresi
                </div>
              </div>
            </div>

            {imageDataUrl && (
              <button
                type="button"
                onClick={() => setImageDataUrl(undefined)}
                title="Hapus foto"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-slate-800"
          >
            {editingId ? <Edit3 className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {editingId ? 'Simpan Perubahan' : 'Tambah Hadiah'}
          </button>
        </div>
      </form>

      {/* Prize List */}
      <div>
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-extrabold tracking-wide text-slate-600 uppercase">
            Daftar Hadiah ({prizes.length})
          </span>
          <span className="text-xs font-semibold text-slate-500">
            Total {totalUnits} unit
          </span>
        </div>

        {prizes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs font-medium text-slate-400">
            Belum ada hadiah. Tambahkan unit hadiah di formulir atas.
          </div>
        ) : (
          <div className="space-y-2.5">
            {prizes.map((prize, idx) => {
              const wonCount = winners.filter(
                (w) => w.status === 'valid' && w.prizeId === prize.id
              ).length;
              const isDone = wonCount >= prize.quantity;
              const isActive = prize.id === activePrizeId;

              return (
                <div
                  key={prize.id}
                  className={`flex items-center gap-3 rounded-2xl border bg-white p-3 transition ${
                    isActive
                      ? 'border-red-400 ring-2 ring-red-100'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-100 p-1.5">
                    {prize.imageDataUrl ? (
                      <img
                        src={prize.imageDataUrl}
                        alt={prize.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Gift className="h-6 w-6 text-slate-400" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-extrabold text-slate-900">
                        {prize.name}
                      </span>
                      {isActive && (
                        <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                          Di Panggung
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className={`font-mono-num font-bold ${
                          isDone ? 'text-emerald-700' : 'text-slate-700'
                        }`}
                      >
                        {wonCount} / {prize.quantity} unit terundi
                      </span>
                      {isDone && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          Selesai
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex shrink-0 items-center gap-1">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          onSetActivePrize(prize.id);
                          onNotify(`"${prize.name}" ditampilkan di panggung.`, 'info');
                        }}
                        title="Tampilkan di Panggung"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-900 hover:text-white"
                      >
                        <Monitor className="h-3 w-3" />
                        <span className="hidden sm:inline">Pilih</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => movePrize(idx, -1)}
                      disabled={idx === 0}
                      title="Naikkan urutan"
                      className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePrize(idx, 1)}
                      disabled={idx === prizes.length - 1}
                      title="Turunkan urutan"
                      className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(prize)}
                      title="Edit hadiah"
                      className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          wonCount > 0 &&
                          !window.confirm(
                            `Hadiah "${prize.name}" sudah memiliki ${wonCount} pemenang. Tetap hapus hadiah?`
                          )
                        ) {
                          return;
                        }
                        onDeletePrize(prize.id);
                        if (editingId === prize.id) resetForm();
                        onNotify(`Hadiah "${prize.name}" dihapus.`, 'info');
                      }}
                      title="Hapus hadiah"
                      className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
