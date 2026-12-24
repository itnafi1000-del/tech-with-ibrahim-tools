export type FormalOutfitId =
  | 'none'
  | 'navy-suit-red-tie'
  | 'charcoal-suit-blue-tie'
  | 'black-blazer-white-shirt'
  | 'white-collar-shirt';

export interface FormalOutfitSpec {
  id: FormalOutfitId;
  label: string;
  jacketColor: string;
  lapelColor: string;
  shirtColor: string;
  tieColor: string | null;
  tieStripe?: string;
}

export const FORMAL_OUTFITS: FormalOutfitSpec[] = [
  {
    id: 'none',
    label: 'No Outfit Overlay',
    jacketColor: 'transparent',
    lapelColor: 'transparent',
    shirtColor: 'transparent',
    tieColor: null,
  },
  {
    id: 'navy-suit-red-tie',
    label: 'Navy Suit + Crimson Tie',
    jacketColor: '#172554',
    lapelColor: '#1e3a8a',
    shirtColor: '#f8fafc',
    tieColor: '#b91c1c',
    tieStripe: '#fecaca',
  },
  {
    id: 'charcoal-suit-blue-tie',
    label: 'Charcoal Suit + Royal Tie',
    jacketColor: '#1f2937',
    lapelColor: '#374151',
    shirtColor: '#ffffff',
    tieColor: '#1d4ed8',
    tieStripe: '#bfdbfe',
  },
  {
    id: 'black-blazer-white-shirt',
    label: 'Black Blazer (Open Collar)',
    jacketColor: '#111827',
    lapelColor: '#1f2937',
    shirtColor: '#f8fafc',
    tieColor: null,
  },
  {
    id: 'white-collar-shirt',
    label: 'Formal White Shirt + Navy Tie',
    jacketColor: '#f1f5f9',
    lapelColor: '#e2e8f0',
    shirtColor: '#ffffff',
    tieColor: '#1e3a8a',
    tieStripe: '#93c5fd',
  },
];

export function buildOutfitSvgMarkup(spec: FormalOutfitSpec): string {
  if (spec.id === 'none') return '';
  const isShirtOnly = spec.id === 'white-collar-shirt';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120">
    <!-- Shoulders & torso -->
    <path d="M 4 120 L 14 54 Q 20 34 52 24 L 74 16 L 100 52 L 126 16 L 148 24 Q 180 34 186 54 L 196 120 Z" fill="${spec.jacketColor}"/>
    <!-- Inner shirt V -->
    <polygon points="73,16 100,98 127,16 112,8 100,14 88,8" fill="${spec.shirtColor}"/>
    <!-- Left & Right Collar -->
    <polygon points="74,16 100,32 82,42" fill="#e2e8f0"/>
    <polygon points="126,16 100,32 118,42" fill="#e2e8f0"/>
    ${
      spec.tieColor
        ? `
    <!-- Tie knot & blade -->
    <polygon points="94,24 106,24 104,35 96,35" fill="${spec.tieColor}"/>
    <polygon points="96,35 104,35 108,88 100,98 92,88" fill="${spec.tieColor}"/>
    ${spec.tieStripe ? `<line x1="95" y1="54" x2="105" y2="48" stroke="${spec.tieStripe}" stroke-width="2" opacity="0.7"/>` : ''}
    ${spec.tieStripe ? `<line x1="94" y1="70" x2="106" y2="64" stroke="${spec.tieStripe}" stroke-width="2" opacity="0.7"/>` : ''}
    `
        : `
    <!-- Open collar line -->
    <line x1="100" y1="28" x2="100" y2="48" stroke="#cbd5e1" stroke-width="1.5"/>
    `
    }
    ${
      !isShirtOnly
        ? `
    <!-- Jacket lapels -->
    <polygon points="74,16 58,42 74,48 64,62 100,104 88,68" fill="${spec.lapelColor}"/>
    <polygon points="126,16 142,42 126,48 136,62 100,104 112,68" fill="${spec.lapelColor}"/>
    <line x1="74" y1="16" x2="100" y2="104" stroke="#0f172a" stroke-opacity="0.25" stroke-width="1.5"/>
    <line x1="126" y1="16" x2="100" y2="104" stroke="#0f172a" stroke-opacity="0.25" stroke-width="1.5"/>
    `
        : `
    <line x1="100" y1="36" x2="100" y2="120" stroke="#cbd5e1" stroke-width="1.2"/>
    `
    }
  </svg>`;
}

export function drawFormalOutfitOnCanvas(
  ctx: CanvasRenderingContext2D,
  outfitId: FormalOutfitId,
  centerX: number,
  topY: number,
  width: number,
  height: number,
): void {
  const spec = FORMAL_OUTFITS.find((o) => o.id === outfitId);
  if (!spec || spec.id === 'none') return;

  const isShirtOnly = spec.id === 'white-collar-shirt';
  const x0 = centerX - width / 2;
  const y0 = topY;
  const sx = (v: number) => x0 + (v / 200) * width;
  const sy = (v: number) => y0 + (v / 120) * height;

  ctx.save();

  // Jacket / Shirt torso
  ctx.beginPath();
  ctx.moveTo(sx(4), sy(120));
  ctx.lineTo(sx(14), sy(54));
  ctx.quadraticCurveTo(sx(20), sy(34), sx(52), sy(24));
  ctx.lineTo(sx(74), sy(16));
  ctx.lineTo(sx(100), sy(52));
  ctx.lineTo(sx(126), sy(16));
  ctx.lineTo(sx(148), sy(24));
  ctx.quadraticCurveTo(sx(180), sy(34), sx(186), sy(54));
  ctx.lineTo(sx(196), sy(120));
  ctx.closePath();
  ctx.fillStyle = spec.jacketColor;
  ctx.fill();

  // Inner shirt V
  ctx.beginPath();
  ctx.moveTo(sx(73), sy(16));
  ctx.lineTo(sx(100), sy(98));
  ctx.lineTo(sx(127), sy(16));
  ctx.lineTo(sx(112), sy(8));
  ctx.lineTo(sx(100), sy(14));
  ctx.lineTo(sx(88), sy(8));
  ctx.closePath();
  ctx.fillStyle = spec.shirtColor;
  ctx.fill();

  // Shirt collars
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(sx(74), sy(16));
  ctx.lineTo(sx(100), sy(32));
  ctx.lineTo(sx(82), sy(42));
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(sx(126), sy(16));
  ctx.lineTo(sx(100), sy(32));
  ctx.lineTo(sx(118), sy(42));
  ctx.closePath();
  ctx.fill();

  // Tie
  if (spec.tieColor) {
    ctx.fillStyle = spec.tieColor;
    ctx.beginPath();
    ctx.moveTo(sx(94), sy(24));
    ctx.lineTo(sx(106), sy(24));
    ctx.lineTo(sx(104), sy(35));
    ctx.lineTo(sx(96), sy(35));
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(sx(96), sy(35));
    ctx.lineTo(sx(104), sy(35));
    ctx.lineTo(sx(108), sy(88));
    ctx.lineTo(sx(100), sy(98));
    ctx.lineTo(sx(92), sy(88));
    ctx.closePath();
    ctx.fill();

    if (spec.tieStripe) {
      ctx.strokeStyle = spec.tieStripe;
      ctx.lineWidth = Math.max(1, width * 0.01);
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(sx(95), sy(54));
      ctx.lineTo(sx(105), sy(48));
      ctx.moveTo(sx(94), sy(70));
      ctx.lineTo(sx(106), sy(64));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Lapels
  if (!isShirtOnly) {
    ctx.fillStyle = spec.lapelColor;
    ctx.beginPath();
    ctx.moveTo(sx(74), sy(16));
    ctx.lineTo(sx(58), sy(42));
    ctx.lineTo(sx(74), sy(48));
    ctx.lineTo(sx(64), sy(62));
    ctx.lineTo(sx(100), sy(104));
    ctx.lineTo(sx(88), sy(68));
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(sx(126), sy(16));
    ctx.lineTo(sx(142), sy(42));
    ctx.lineTo(sx(126), sy(48));
    ctx.lineTo(sx(136), sy(62));
    ctx.lineTo(sx(100), sy(104));
    ctx.lineTo(sx(112), sy(68));
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}
