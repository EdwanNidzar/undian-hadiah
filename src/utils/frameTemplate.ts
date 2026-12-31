const CANVAS_W = 1920;
const CANVAS_H = 1440;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  bgColor: string,
  textColor: string,
  fontSize = 22,
  padX = 26,
  padY = 12
) {
  ctx.save();
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const metrics = ctx.measureText(text);
  const w = metrics.width + padX * 2;
  const h = fontSize + padY * 2;
  drawRoundedRect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
  ctx.restore();
}

export function downloadFrameTemplatePng(): void {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Keep canvas transparent so designers can drop it as a top guide layer
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // Safe zone tints
  const headerH = 190;
  const footerH = 190;
  const sideW = 140;

  // Top header safe zone
  ctx.fillStyle = 'rgba(14, 165, 233, 0.18)';
  ctx.fillRect(0, 0, CANVAS_W, headerH);
  ctx.strokeStyle = 'rgba(2, 132, 199, 0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(0, headerH);
  ctx.lineTo(CANVAS_W, headerH);
  ctx.stroke();

  // Bottom footer safe zone
  ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
  ctx.fillRect(0, CANVAS_H - footerH, CANVAS_W, footerH);
  ctx.strokeStyle = 'rgba(5, 150, 105, 0.8)';
  ctx.beginPath();
  ctx.moveTo(0, CANVAS_H - footerH);
  ctx.lineTo(CANVAS_W, CANVAS_H - footerH);
  ctx.stroke();

  // Left & Right margin safe zones (excluding header/footer overlap tint heaviness)
  ctx.fillStyle = 'rgba(245, 158, 11, 0.15)';
  ctx.fillRect(0, headerH, sideW, CANVAS_H - headerH - footerH);
  ctx.fillRect(CANVAS_W - sideW, headerH, sideW, CANVAS_H - headerH - footerH);

  ctx.setLineDash([]);

  // Center stage card outline (1640 x 1020 at x=140, y=210)
  const cardX = 140;
  const cardY = 210;
  const cardW = 1640;
  const cardH = 1020;
  const cardR = 36;
  const splitX = cardX + Math.round(cardW * 0.41);

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardR);
  ctx.strokeStyle = '#e11d48';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.stroke();

  // Vertical split divider between left & right panel
  ctx.beginPath();
  ctx.moveTo(splitX, cardY + 12);
  ctx.lineTo(splitX, cardY + cardH - 12);
  ctx.strokeStyle = 'rgba(225, 29, 72, 0.7)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.stroke();

  ctx.setLineDash([]);

  // Outer canvas border
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, CANVAS_W - 6, CANVAS_H - 6);

  // Corner ticks
  const tick = 56;
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(0, tick);
  ctx.lineTo(0, 0);
  ctx.lineTo(tick, 0);
  // Top-right
  ctx.moveTo(CANVAS_W - tick, 0);
  ctx.lineTo(CANVAS_W, 0);
  ctx.lineTo(CANVAS_W, tick);
  // Bottom-left
  ctx.moveTo(0, CANVAS_H - tick);
  ctx.lineTo(0, CANVAS_H);
  ctx.lineTo(tick, CANVAS_H);
  // Bottom-right
  ctx.moveTo(CANVAS_W - tick, CANVAS_H);
  ctx.lineTo(CANVAS_W, CANVAS_H);
  ctx.lineTo(CANVAS_W, CANVAS_H - tick);
  ctx.stroke();

  // Top-left dimension badge
  drawPill(ctx, '1920 × 1440 px (4:3 Videotron)', 225, 42, 'rgba(15, 23, 42, 0.9)', '#fde047', 20, 22, 10);

  // Header & Footer labels
  drawPill(
    ctx,
    'AREA HEADER / JUDUL / LOGO ACARA (Tinggi ±190 px)',
    CANVAS_W / 2,
    headerH / 2 + 6,
    'rgba(3, 105, 161, 0.92)',
    '#ffffff',
    24,
    30,
    14
  );
  drawPill(
    ctx,
    'AREA FOOTER / SPONSOR (Tinggi ±190 px)',
    CANVAS_W / 2,
    CANVAS_H - footerH / 2,
    'rgba(4, 120, 87, 0.92)',
    '#ffffff',
    24,
    30,
    14
  );

  // Left & Right margin rotated labels
  const drawVerticalMarginLabel = (x: number) => {
    ctx.save();
    ctx.translate(x, CANVAS_H / 2);
    ctx.rotate(-Math.PI / 2);
    drawPill(ctx, 'MARGIN ±140 px', 0, 0, 'rgba(180, 83, 9, 0.9)', '#ffffff', 20, 22, 10);
    ctx.restore();
  };
  drawVerticalMarginLabel(sideW / 2);
  drawVerticalMarginLabel(CANVAS_W - sideW / 2);

  // Left & Right panel labels inside transparent center card
  const leftCx = cardX + (splitX - cardX) / 2;
  const rightCx = splitX + (cardX + cardW - splitX) / 2;

  drawPill(
    ctx,
    'PANEL KIRI (41%)',
    leftCx,
    cardY + 380,
    'rgba(15, 23, 42, 0.85)',
    '#fda4af',
    22,
    24,
    10
  );
  drawPill(
    ctx,
    'Logo, Nama & Foto Hadiah, Tombol Undi',
    leftCx,
    cardY + 440,
    'rgba(15, 23, 42, 0.85)',
    '#ffffff',
    20,
    24,
    10
  );

  drawPill(
    ctx,
    'PANEL KANAN (59%)',
    rightCx,
    cardY + 380,
    'rgba(15, 23, 42, 0.85)',
    '#fda4af',
    22,
    24,
    10
  );
  drawPill(
    ctx,
    'Nomor Pemenang & Nama',
    rightCx,
    cardY + 440,
    'rgba(15, 23, 42, 0.85)',
    '#ffffff',
    20,
    24,
    10
  );

  // Bottom-center instruction pill inside card
  drawPill(
    ctx,
    'AREA KARTU UNDIAN (1640 × 1020 px) — Biarkan transparan untuk Frame Overlay PNG',
    CANVAS_W / 2,
    cardY + cardH - 120,
    'rgba(225, 29, 72, 0.94)',
    '#ffffff',
    22,
    30,
    12
  );
  drawPill(
    ctx,
    'Hapus layer panduan ini sebelum export final',
    CANVAS_W / 2,
    cardY + cardH - 64,
    'rgba(15, 23, 42, 0.88)',
    '#fde047',
    19,
    24,
    10
  );

  // Trigger download
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Template_Frame_Videotron_1920x1440.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
