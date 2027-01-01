import type { AppState, Participant, Prize, StageSettings } from '../types';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Crisp inline SVG illustrations for starter prizes (matches reference aesthetic, 100% offline)
export const PRESET_PRIZE_SVG = {
  ebike: svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 280" fill="none">
    <ellipse cx="182" cy="246" rx="120" ry="13" fill="#0f172a" fill-opacity="0.1"/>
    <!-- Rear Wheel -->
    <circle cx="96" cy="198" r="40" fill="#1e293b"/>
    <circle cx="96" cy="198" r="26" fill="#e2e8f0"/>
    <circle cx="96" cy="198" r="10" fill="#334155"/>
    <!-- Front Wheel -->
    <circle cx="268" cy="198" r="40" fill="#1e293b"/>
    <circle cx="268" cy="198" r="26" fill="#e2e8f0"/>
    <circle cx="268" cy="198" r="10" fill="#334155"/>
    <!-- Fenders -->
    <path d="M62 178a44 44 0 0 1 70 -4" stroke="#dc2626" stroke-width="10" stroke-linecap="round"/>
    <path d="M234 176a44 44 0 0 1 72 8" stroke="#dc2626" stroke-width="10" stroke-linecap="round"/>
    <!-- Body Frame -->
    <path d="M96 198h68c16 0 28-8 38-22l34-48 32 70" stroke="#dc2626" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M120 158h62c18 0 28 10 26 24l-2 16H118l2-40z" fill="#ef4444"/>
    <rect x="130" y="168" width="54" height="16" rx="6" fill="#1e293b" opacity="0.2"/>
    <!-- Seat Post & Saddle -->
    <path d="M138 156l-8-46" stroke="#1e293b" stroke-width="10" stroke-linecap="round"/>
    <rect x="104" y="96" width="52" height="18" rx="9" fill="#0f172a"/>
    <!-- Rear Backrest / Carrier -->
    <path d="M74 134h40l-4-28" stroke="#1e293b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="64" y="128" width="50" height="14" rx="7" fill="#0f172a"/>
    <rect x="92" y="88" width="18" height="24" rx="6" fill="#1e293b"/>
    <!-- Steering Stem & Handlebar -->
    <path d="M268 198l-28-126" stroke="#1e293b" stroke-width="12" stroke-linecap="round"/>
    <path d="M214 70h52" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>
    <circle cx="238" cy="70" r="8" fill="#475569"/>
    <!-- Headlight -->
    <circle cx="256" cy="112" r="14" fill="#dc2626"/>
    <circle cx="261" cy="112" r="8" fill="#fef08a"/>
    <!-- Front Basket -->
    <path d="M254 118h54l-8 46h-38l-8-46z" fill="#1e293b" opacity="0.92"/>
    <path d="M262 128h38M264 140h34M266 152h30" stroke="#475569" stroke-width="3" stroke-linecap="round"/>
    <path d="M272 118l2 46M290 118l-2 46" stroke="#475569" stroke-width="3"/>
    <!-- Pedal -->
    <circle cx="164" cy="198" r="14" fill="#0f172a"/>
    <path d="M164 198l-14 22" stroke="#334155" stroke-width="6" stroke-linecap="round"/>
    <rect x="138" y="216" width="22" height="7" rx="3" fill="#0f172a"/>
  </svg>`),

  tv: svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 280" fill="none">
    <ellipse cx="180" cy="242" rx="115" ry="12" fill="#0f172a" fill-opacity="0.1"/>
    <!-- Stand Legs -->
    <path d="M126 206l-24 32M234 206l24 32" stroke="#1e293b" stroke-width="10" stroke-linecap="round"/>
    <path d="M88 238h46M226 238h46" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/>
    <!-- TV Outer Frame -->
    <rect x="44" y="46" width="272" height="164" rx="12" fill="#0f172a"/>
    <defs>
      <linearGradient id="tvScreen" x1="56" y1="58" x2="304" y2="198" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#1d4ed8"/>
        <stop offset="48%" stop-color="#7c3aed"/>
        <stop offset="100%" stop-color="#ec4899"/>
      </linearGradient>
    </defs>
    <!-- Screen -->
    <rect x="54" y="56" width="252" height="144" rx="6" fill="url(#tvScreen)"/>
    <!-- Vibrant Abstract Art -->
    <circle cx="256" cy="108" r="36" fill="#fde047" fill-opacity="0.88"/>
    <path d="M54 176l76-54 58 38 64-48 54 44v44H54v-24z" fill="#0f172a" fill-opacity="0.35"/>
    <path d="M54 188l62-42 66 36 52-34 72 40v12H54v-12z" fill="#0f172a" fill-opacity="0.5"/>
    <!-- Glossy Reflection -->
    <path d="M64 56h70l-42 144H54V62a6 6 0 0 1 6-6h4z" fill="#ffffff" fill-opacity="0.1"/>
    <!-- 4K Badge -->
    <rect x="70" y="72" width="54" height="22" rx="6" fill="#0f172a" fill-opacity="0.65"/>
    <text x="97" y="87" fill="#ffffff" font-family="sans-serif" font-size="11" font-weight="800" text-anchor="middle">SMART</text>
    <!-- Bottom Chin LED -->
    <circle cx="180" cy="205" r="2.5" fill="#22c55e"/>
  </svg>`),

  washer: svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 280" fill="none">
    <ellipse cx="180" cy="246" rx="92" ry="11" fill="#0f172a" fill-opacity="0.1"/>
    <!-- Body -->
    <rect x="96" y="34" width="168" height="206" rx="16" fill="#f8fafc" stroke="#cbd5e1" stroke-width="4"/>
    <!-- Feet -->
    <rect x="112" y="238" width="24" height="8" rx="3" fill="#334155"/>
    <rect x="224" y="238" width="24" height="8" rx="3" fill="#334155"/>
    <!-- Top Control Panel -->
    <path d="M98 50a14 14 0 0 1 14-14h136a14 14 0 0 1 14 14v32H98V50z" fill="#e2e8f0"/>
    <line x1="98" y1="82" x2="262" y2="82" stroke="#cbd5e1" stroke-width="3"/>
    <!-- Detergent Drawer -->
    <rect x="112" y="46" width="46" height="24" rx="5" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
    <rect x="122" y="55" width="26" height="5" rx="2.5" fill="#94a3b8"/>
    <!-- Control Dial -->
    <circle cx="184" cy="59" r="14" fill="#1e293b"/>
    <circle cx="184" cy="59" r="9" fill="#f8fafc"/>
    <line x1="184" y1="59" x2="184" y2="51" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>
    <!-- LED Screen -->
    <rect x="210" y="48" width="38" height="22" rx="5" fill="#0f172a"/>
    <rect x="216" y="55" width="16" height="8" rx="2" fill="#38bdf8"/>
    <circle cx="239" cy="59" r="2.5" fill="#22c55e"/>
    <!-- Door Rim -->
    <circle cx="180" cy="158" r="56" fill="#334155"/>
    <circle cx="180" cy="158" r="44" fill="#0f172a"/>
    <!-- Glass Drum with Water -->
    <defs>
      <linearGradient id="waterGrad" x1="138" y1="130" x2="220" y2="200" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#1d4ed8"/>
      </linearGradient>
    </defs>
    <circle cx="180" cy="158" r="38" fill="#1e293b"/>
    <path d="M144 166c12-10 24 8 36 0s24-10 36 0a38 38 0 1 1-72 0z" fill="url(#waterGrad)"/>
    <!-- Bubbles -->
    <circle cx="164" cy="176" r="5" fill="#e0f2fe" fill-opacity="0.8"/>
    <circle cx="186" cy="184" r="4" fill="#e0f2fe" fill-opacity="0.7"/>
    <circle cx="198" cy="170" r="6" fill="#e0f2fe" fill-opacity="0.75"/>
    <!-- Glass Shine -->
    <path d="M152 134a34 34 0 0 1 32-12" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-opacity="0.35"/>
    <!-- Handle -->
    <rect x="224" y="144" width="12" height="28" rx="6" fill="#64748b"/>
  </svg>`),
};

export const DEFAULT_PRIZES: Prize[] = [
  {
    id: 'prize_ebike',
    name: 'Sepeda Listrik',
    quantity: 2,
    imageDataUrl: PRESET_PRIZE_SVG.ebike,
  },
  {
    id: 'prize_tv',
    name: 'Smart TV 43"',
    quantity: 3,
    imageDataUrl: PRESET_PRIZE_SVG.tv,
  },
  {
    id: 'prize_washer',
    name: 'Mesin Cuci',
    quantity: 2,
    imageDataUrl: PRESET_PRIZE_SVG.washer,
  },
];

export const DEFAULT_SETTINGS: StageSettings = {
  eventTitle: 'UNDIAN HADIAH & DOORPRIZE',
  showEventTitle: true,
  eventTitleSize: 44,
  eventTitleStyle: 'pill-dark',
  brandName: 'GRAND PRIZE',
  brandLogoDataUrl: undefined,
  winnerCountLabel: 'JUMLAH PEMENANG',
  winnerNumberLabel: 'NOMOR PESERTA PEMENANG:',
  drawButtonLabel: 'MULAI UNDI',
  themePreset: 'crimson',
  customBgFrom: '#e11d2e',
  customBgTo: '#7f1d1d',
  customAccent: '#dc2626',
  customBgImageDataUrl: undefined,
  customFrameOverlayDataUrl: undefined,
  customBgDimOverlay: false,
  stageLayoutMode: 'videotron-4-3',
  stageCardStyle: 'solid',
  stageCardScale: 100,
  stageCardOffsetY: 0,
  stopMode: 'auto',
  spinDurationMs: 4000,
  phonePrivacy: 'masked',
  redrawReturnsToPool: false,
  soundEnabled: true,
  adminPin: '1234',
  superadminPin: '9999',
};

const FIRST_NAMES = [
  'Budi',
  'Siti',
  'Ahmad',
  'Dewi',
  'Rizky',
  'Putri',
  'Eko',
  'Nur',
  'Dimas',
  'Fitri',
  'Agus',
  'Rina',
  'Hendra',
  'Yulia',
  'Fajar',
  'Nadia',
  'Bayu',
  'Ayu',
  'Wahyu',
  'Intan',
  'Dedi',
  'Maya',
  'Arif',
  'Sari',
  'Ilham',
];

const LAST_NAMES = [
  'Santoso',
  'Aminah',
  'Fauzi',
  'Lestari',
  'Pratama',
  'Maharani',
  'Wijaya',
  'Hidayah',
  'Saputra',
  'Rahmawati',
  'Setiawan',
  'Kusuma',
  'Nugroho',
  'Puspita',
  'Wibowo',
  'Utami',
  'Haryanto',
  'Kartika',
  'Firmansyah',
  'Anggraini',
];

const PREFIXES = ['0812', '0813', '0821', '0852', '0857', '0878', '0819', '0838', '0896'];

export function generateDemoParticipants(count = 50): Participant[] {
  const list: Participant[] = [];
  for (let i = 1; i <= count; i++) {
    const first = FIRST_NAMES[(i - 1) % FIRST_NAMES.length];
    const last = LAST_NAMES[((i - 1) * 3 + Math.floor((i - 1) / 5)) % LAST_NAMES.length];
    const prefix = PREFIXES[(i - 1) % PREFIXES.length];
    const tail = String(10000000 + ((i * 731927) % 89999999)).slice(0, 8);
    list.push({
      id: `demo_${String(i).padStart(3, '0')}`,
      nokedatangan: String(i).padStart(3, '0'),
      nama: `${first} ${last}`,
      nohp: `${prefix}${tail}`,
      status: 'eligible',
    });
  }
  return list;
}

export function createDefaultState(): AppState {
  return {
    participants: generateDemoParticipants(50),
    prizes: DEFAULT_PRIZES,
    winners: [],
    activePrizeId: DEFAULT_PRIZES[0].id,
    settings: DEFAULT_SETTINGS,
    version: 1,
  };
}
