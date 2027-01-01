import * as XLSX from 'xlsx';
import type { Participant, Prize, WinnerRecord } from '../types';
import { createId } from './random';

export interface ColumnMapping {
  nama: string;
  nohp: string;
  nokedatangan: string;
}

export interface ParsedExcelResult {
  fileName: string;
  headers: string[];
  rawRows: Record<string, string>[];
  mapping: ColumnMapping;
}

export interface PrizeColumnMapping {
  nama: string;
  jumlah: string;
}

export interface ParsedPrizesExcelResult {
  fileName: string;
  headers: string[];
  rawRows: Record<string, string>[];
  mapping: PrizeColumnMapping;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findBestHeader(headers: string[], candidates: string[]): string {
  const normalized = headers.map((h) => ({ raw: h, key: normalizeHeader(h) }));

  // Exact match first
  for (const candidate of candidates) {
    const hit = normalized.find((item) => item.key === candidate);
    if (hit) return hit.raw;
  }
  // Substring match fallback
  for (const candidate of candidates) {
    const hit = normalized.find((item) => item.key.includes(candidate));
    if (hit) return hit.raw;
  }
  return '';
}

export async function parseParticipantsExcel(file: File): Promise<ParsedExcelResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', raw: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki sheet.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  // Use header: 1 first to inspect all headers including empty columns
  const rowsAsMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });

  if (rowsAsMatrix.length === 0) {
    throw new Error('Sheet pertama kosong.');
  }

  // Find first non-empty row as header
  const headerRowIndex = rowsAsMatrix.findIndex((row) =>
    row.some((cell) => String(cell ?? '').trim() !== '')
  );
  if (headerRowIndex === -1) {
    throw new Error('Tidak ditemukan baris header pada file Excel.');
  }

  const headerRow = rowsAsMatrix[headerRowIndex];
  const headers = headerRow
    .map((cell, idx) => String(cell ?? '').trim() || `Kolom_${idx + 1}`)
    .filter((h, idx) => {
      // Keep header if non-empty or any row below has value in that column
      if (!h.startsWith('Kolom_')) return true;
      return rowsAsMatrix.slice(headerRowIndex + 1).some((r) => String(r[idx] ?? '').trim() !== '');
    });

  const rawRows: Record<string, string>[] = [];
  for (let r = headerRowIndex + 1; r < rowsAsMatrix.length; r++) {
    const row = rowsAsMatrix[r];
    if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;

    const record: Record<string, string> = {};
    headerRow.forEach((cell, cIdx) => {
      const key = String(cell ?? '').trim() || `Kolom_${cIdx + 1}`;
      if (headers.includes(key)) {
        record[key] = String(row[cIdx] ?? '').trim();
      }
    });
    rawRows.push(record);
  }

  if (rawRows.length === 0) {
    throw new Error('Tidak ditemukan baris data peserta di bawah header.');
  }

  const mapping: ColumnMapping = {
    nama: findBestHeader(headers, ['namapeserta', 'nama', 'name', 'peserta', 'fullname']),
    nohp: findBestHeader(headers, [
      'nohp',
      'nomorhp',
      'nohandphone',
      'handphone',
      'hp',
      'whatsapp',
      'nowa',
      'wa',
      'telepon',
      'notelp',
      'telp',
      'phone',
    ]),
    nokedatangan: findBestHeader(headers, [
      'nokedatangan',
      'nomorkedatangan',
      'kedatangan',
      'noundian',
      'nomorundian',
      'undian',
      'kupon',
      'nomor',
      'no',
      'kode',
    ]),
  };

  return {
    fileName: file.name,
    headers,
    rawRows,
    mapping,
  };
}

export function buildParticipantsFromMapping(
  rawRows: Record<string, string>[],
  mapping: ColumnMapping
): Participant[] {
  const result: Participant[] = [];

  rawRows.forEach((row, index) => {
    const nama = mapping.nama ? (row[mapping.nama] ?? '').trim() : '';
    const nohp = mapping.nohp ? (row[mapping.nohp] ?? '').trim() : '';
    const nokedatanganRaw = mapping.nokedatangan
      ? (row[mapping.nokedatangan] ?? '').trim()
      : '';

    if (!nama && !nokedatanganRaw) return;

    // Fallback sequential 3-digit number if column empty
    const nokedatangan = nokedatanganRaw || String(index + 1).padStart(3, '0');

    result.push({
      id: createId('p'),
      nokedatangan,
      nama: nama || `Peserta ${nokedatangan}`,
      nohp,
      status: 'eligible',
    });
  });

  return result;
}

export function downloadTemplateExcel(): void {
  const headers = ['nama', 'nohp', 'nokedatangan'];
  const sampleRows = [
    ['Budi Santoso', '081234567890', '001'],
    ['Siti Aminah', '081345678901', '002'],
    ['Ahmad Fauzi', '085212345678', '003'],
    ['Dewi Lestari', '087898765432', '004'],
    ['Rizky Pratama', '081922334455', '005'],
    ['Putri Maharani', '082133445566', '006'],
    ['Eko Wijaya', '085744556677', '007'],
    ['Nur Hidayah', '081155667788', '008'],
    ['Dimas Saputra', '083866778899', '009'],
    ['Fitri Rahmawati', '089677889900', '010'],
  ];

  const wb = XLSX.utils.book_new();
  const wsData = [headers, ...sampleRows];
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Force text cell type & '@' format so Excel preserves leading zeros (001, 0812...)
  for (let r = 1; r <= sampleRows.length; r++) {
    for (let c = 0; c < 3; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (ws[addr]) {
        ws[addr].t = 's';
        ws[addr].z = '@';
      }
    }
  }

  ws['!cols'] = [{ wch: 24 }, { wch: 18 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Peserta');
  XLSX.writeFile(wb, 'Template_Peserta_Undian.xlsx');
}

export async function parsePrizesExcel(file: File): Promise<ParsedPrizesExcelResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', raw: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki sheet.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rowsAsMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });

  if (rowsAsMatrix.length === 0) {
    throw new Error('Sheet pertama kosong.');
  }

  const headerRowIndex = rowsAsMatrix.findIndex((row) =>
    row.some((cell) => String(cell ?? '').trim() !== '')
  );
  if (headerRowIndex === -1) {
    throw new Error('Tidak ditemukan baris header pada file Excel.');
  }

  const headerRow = rowsAsMatrix[headerRowIndex];
  const headers = headerRow
    .map((cell, idx) => String(cell ?? '').trim() || `Kolom_${idx + 1}`)
    .filter((h, idx) => {
      if (!h.startsWith('Kolom_')) return true;
      return rowsAsMatrix.slice(headerRowIndex + 1).some((r) => String(r[idx] ?? '').trim() !== '');
    });

  const rawRows: Record<string, string>[] = [];
  for (let r = headerRowIndex + 1; r < rowsAsMatrix.length; r++) {
    const row = rowsAsMatrix[r];
    if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;

    const record: Record<string, string> = {};
    headerRow.forEach((cell, cIdx) => {
      const key = String(cell ?? '').trim() || `Kolom_${cIdx + 1}`;
      if (headers.includes(key)) {
        record[key] = String(row[cIdx] ?? '').trim();
      }
    });
    rawRows.push(record);
  }

  if (rawRows.length === 0) {
    throw new Error('Tidak ditemukan baris data hadiah di bawah header.');
  }

  const mapping: PrizeColumnMapping = {
    nama: findBestHeader(headers, [
      'namahadiah',
      'hadiah',
      'nama',
      'prize',
      'item',
      'barang',
      'produk',
      'name',
    ]),
    jumlah: findBestHeader(headers, [
      'jumlahunit',
      'jumlah',
      'qty',
      'quantity',
      'unit',
      'stok',
      'kuota',
      'total',
    ]),
  };

  return {
    fileName: file.name,
    headers,
    rawRows,
    mapping,
  };
}

export function buildPrizesFromMapping(
  rawRows: Record<string, string>[],
  mapping: PrizeColumnMapping
): Prize[] {
  const result: Prize[] = [];

  rawRows.forEach((row) => {
    const nama = mapping.nama ? (row[mapping.nama] ?? '').trim() : '';
    if (!nama) return;

    const qtyRaw = mapping.jumlah ? (row[mapping.jumlah] ?? '').trim() : '';
    const parsed = parseInt(qtyRaw.replace(/\D/g, ''), 10);
    const quantity = Number.isFinite(parsed) && parsed > 0 ? Math.min(999, parsed) : 1;

    result.push({
      id: createId('prize'),
      name: nama,
      quantity,
    });
  });

  return result;
}

export function downloadPrizesTemplateExcel(): void {
  const headers = ['nama', 'jumlah'];
  const sampleRows = [
    ['Sepeda Listrik', 2],
    ['Smart TV 43"', 3],
    ['Mesin Cuci', 2],
    ['Rice Cooker', 5],
    ['Voucher Belanja 100rb', 10],
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
  ws['!cols'] = [{ wch: 28 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Hadiah');
  XLSX.writeFile(wb, 'Template_Hadiah_Undian.xlsx');
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function exportWinnersExcel(winners: WinnerRecord[], eventTitle: string): void {
  const wb = XLSX.utils.book_new();

  const validWinners = winners.filter((w) => w.status === 'valid');
  const redrawnWinners = winners.filter((w) => w.status === 'redrawn');

  const validHeaders = [
    'No',
    'Hadiah',
    'Unit Ke',
    'No Kedatangan',
    'Nama',
    'No HP',
    'Waktu Menang',
  ];
  const validData = validWinners.map((w, i) => [
    i + 1,
    w.prizeName,
    w.unitIndex,
    w.nokedatangan,
    w.nama,
    w.nohp,
    formatDateTime(w.wonAt),
  ]);

  const wsValid = XLSX.utils.aoa_to_sheet([validHeaders, ...validData]);
  // Preserve leading zeros for No Kedatangan (col 3) & No HP (col 5)
  for (let r = 1; r <= validData.length; r++) {
    [3, 5].forEach((c) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (wsValid[addr]) {
        wsValid[addr].t = 's';
        wsValid[addr].z = '@';
      }
    });
  }
  wsValid['!cols'] = [
    { wch: 6 },
    { wch: 24 },
    { wch: 9 },
    { wch: 15 },
    { wch: 24 },
    { wch: 18 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsValid, 'Pemenang Sah');

  if (redrawnWinners.length > 0) {
    const redrawHeaders = [...validHeaders, 'Status'];
    const redrawData = redrawnWinners.map((w, i) => [
      i + 1,
      w.prizeName,
      w.unitIndex,
      w.nokedatangan,
      w.nama,
      w.nohp,
      formatDateTime(w.wonAt),
      'Diundi Ulang',
    ]);
    const wsRedraw = XLSX.utils.aoa_to_sheet([redrawHeaders, ...redrawData]);
    for (let r = 1; r <= redrawData.length; r++) {
      [3, 5].forEach((c) => {
        const addr = XLSX.utils.encode_cell({ r, c });
        if (wsRedraw[addr]) {
          wsRedraw[addr].t = 's';
          wsRedraw[addr].z = '@';
        }
      });
    }
    wsRedraw['!cols'] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 9 },
      { wch: 15 },
      { wch: 24 },
      { wch: 18 },
      { wch: 22 },
      { wch: 15 },
    ];
    XLSX.utils.book_append_sheet(wb, wsRedraw, 'Riwayat Undi Ulang');
  }

  const safeTitle = (eventTitle || 'Undian_Hadiah')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 40);
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Pemenang_${safeTitle}_${dateTag}.xlsx`);
}
