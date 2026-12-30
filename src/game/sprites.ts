import { Texture } from 'pixi.js';
import type { ItemType } from './types';

export interface SpriteAtlas {
  items: Record<ItemType, Texture>;
  particles: {
    spark: Texture;
    leaf: Texture;
    star: Texture;
    droplet: Texture;
    confetti: Texture;
    glow: Texture;
  };
  destroy: () => void;
}

const OUTLINE = '#44220a';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return [canvas, ctx];
}

function drawSingleBanana(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  gold = false,
  rotten = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Banana body crescent
  ctx.beginPath();
  ctx.moveTo(-22, -16);
  ctx.bezierCurveTo(-18, 22, 16, 26, 26, -8);
  ctx.bezierCurveTo(10, 10, -8, 6, -15, -18);
  ctx.closePath();

  const grad = ctx.createLinearGradient(-20, -18, 24, 16);
  if (gold) {
    grad.addColorStop(0, '#fff7b2');
    grad.addColorStop(0.45, '#ffd60a');
    grad.addColorStop(1, '#d98a00');
  } else if (rotten) {
    grad.addColorStop(0, '#8d8c4d');
    grad.addColorStop(0.55, '#6b5e36');
    grad.addColorStop(1, '#4a3d28');
  } else {
    grad.addColorStop(0, '#fff27a');
    grad.addColorStop(0.5, '#ffcf24');
    grad.addColorStop(1, '#e69b0a');
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = rotten ? '#2f2218' : OUTLINE;
  ctx.stroke();

  // Inner highlight rib
  ctx.beginPath();
  ctx.moveTo(-13, -10);
  ctx.quadraticCurveTo(-4, 11, 16, 2);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = gold ? 'rgba(255,255,255,0.85)' : rotten ? 'rgba(130,145,95,0.4)' : 'rgba(255,255,220,0.75)';
  ctx.stroke();

  // Brown stem tip
  ctx.fillStyle = gold ? '#a86400' : '#5e3514';
  ctx.beginPath();
  ctx.roundRect(-23, -24, 10, 10, 3);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();

  // Bottom dark nub
  ctx.beginPath();
  ctx.arc(25, -8, 3.2, 0, Math.PI * 2);
  ctx.fill();

  if (rotten) {
    // Spots
    ctx.fillStyle = '#3b2c1a';
    ctx.beginPath();
    ctx.ellipse(-6, 5, 4.5, 3, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(9, 10, 5, 3.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function buildItemTexture(type: ItemType): Texture {
  const size = 96;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  switch (type) {
    case 'banana': {
      drawSingleBanana(ctx, cx, cy + 2, 1.18, -0.25, false, false);
      break;
    }
    case 'bunch': {
      // Soft warm glow behind bunch
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 40);
      g.addColorStop(0, 'rgba(255,235,100,0.45)');
      g.addColorStop(1, 'rgba(255,235,100,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);

      drawSingleBanana(ctx, cx - 10, cy + 6, 0.9, -0.55);
      drawSingleBanana(ctx, cx + 10, cy + 5, 0.9, 0.25);
      drawSingleBanana(ctx, cx, cy + 12, 0.98, -0.1);
      // Shared green-brown crown
      ctx.fillStyle = '#65a30d';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(cx - 12, cy - 30, 24, 13, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5e3514';
      ctx.beginPath();
      ctx.roundRect(cx - 5, cy - 40, 10, 13, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'golden': {
      const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 44);
      g.addColorStop(0, 'rgba(255,244,120,0.85)');
      g.addColorStop(0.6, 'rgba(255,196,0,0.35)');
      g.addColorStop(1, 'rgba(255,196,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);

      drawSingleBanana(ctx, cx, cy + 3, 1.24, -0.25, true, false);
      // Little cartoon sparkles around golden banana
      const sparkles = [
        [20, 22, 6],
        [76, 28, 5],
        [70, 74, 5.5],
      ];
      ctx.fillStyle = '#fffdf0';
      sparkles.forEach(([sx, sy, r]) => {
        ctx.beginPath();
        ctx.moveTo(sx, sy - r);
        ctx.quadraticCurveTo(sx, sy, sx + r, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy + r);
        ctx.quadraticCurveTo(sx, sy, sx - r, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy - r);
        ctx.fill();
      });
      break;
    }
    case 'heart': {
      ctx.save();
      ctx.translate(cx, cy + 4);
      const grad = ctx.createRadialGradient(-8, -14, 4, 0, 0, 36);
      grad.addColorStop(0, '#ff8fab');
      grad.addColorStop(0.45, '#ef233c');
      grad.addColorStop(1, '#a4161a');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#5c0c14';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.bezierCurveTo(-36, 4, -34, -26, -14, -26);
      ctx.bezierCurveTo(-4, -26, 0, -16, 0, -12);
      ctx.bezierCurveTo(0, -16, 4, -26, 14, -26);
      ctx.bezierCurveTo(34, -26, 36, 4, 0, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gloss
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-12, -11, 7, 4.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'shield': {
      ctx.save();
      ctx.translate(cx, cy);
      const g = ctx.createRadialGradient(-8, -12, 4, 0, 0, 38);
      g.addColorStop(0, '#a5f3fc');
      g.addColorStop(0.55, '#0ea5e9');
      g.addColorStop(1, '#0369a1');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(28, -20);
      ctx.quadraticCurveTo(28, 12, 0, 34);
      ctx.quadraticCurveTo(-28, 12, -28, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner emblem
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.lineTo(15, -12);
      ctx.quadraticCurveTo(15, 7, 0, 19);
      ctx.quadraticCurveTo(-15, 7, -15, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -1, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'clock': {
      ctx.save();
      ctx.translate(cx, cy + 2);
      // Bells on top
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(-18, -24, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(18, -24, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Outer rim
      const g = ctx.createRadialGradient(-6, -8, 6, 0, 0, 30);
      g.addColorStop(0, '#c4b5fd');
      g.addColorStop(0.6, '#7c3aed');
      g.addColorStop(1, '#4c1d95');
      ctx.fillStyle = g;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Face
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      // Hands
      ctx.strokeStyle = '#3b0764';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -12);
      ctx.moveTo(0, 0);
      ctx.lineTo(10, 4);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'basket': {
      ctx.save();
      ctx.translate(cx, cy + 4);
      // Glow
      const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 40);
      glow.addColorStop(0, 'rgba(255,215,60,0.5)');
      glow.addColorStop(1, 'rgba(255,215,60,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-48, -48, 96, 96);
      // Handle
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, -6, 20, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -6, 20, Math.PI, 0);
      ctx.stroke();
      // Body
      const grad = ctx.createLinearGradient(0, -8, 0, 24);
      grad.addColorStop(0, '#f4c542');
      grad.addColorStop(1, '#b45309');
      ctx.fillStyle = grad;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-28, -6);
      ctx.lineTo(28, -6);
      ctx.lineTo(21, 22);
      ctx.quadraticCurveTo(0, 28, -21, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Weave lines
      ctx.strokeStyle = 'rgba(107, 62, 27, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-24, 5);
      ctx.lineTo(24, 5);
      ctx.moveTo(-22, 14);
      ctx.lineTo(22, 14);
      ctx.moveTo(-10, -5);
      ctx.lineTo(-8, 22);
      ctx.moveTo(10, -5);
      ctx.lineTo(8, 22);
      ctx.stroke();
      // Plus sparkles
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(20, -14, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(15, -14);
      ctx.lineTo(25, -14);
      ctx.moveTo(20, -19);
      ctx.lineTo(20, -9);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'coconut': {
      ctx.save();
      ctx.translate(cx, cy);
      const grad = ctx.createRadialGradient(-9, -10, 4, 0, 0, 28);
      grad.addColorStop(0, '#a46438');
      grad.addColorStop(0.55, '#6f3f1d');
      grad.addColorStop(1, '#3e210e');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#291408';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Three coconut eyes
      ctx.fillStyle = '#2b1507';
      ctx.beginPath();
      ctx.arc(-8, -8, 4.2, 0, Math.PI * 2);
      ctx.arc(4, -10, 3.8, 0, Math.PI * 2);
      ctx.arc(-2, -1, 4, 0, Math.PI * 2);
      ctx.fill();
      // Gloss
      ctx.fillStyle = 'rgba(255,225,180,0.28)';
      ctx.beginPath();
      ctx.ellipse(10, 8, 8, 5, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'peel': {
      ctx.save();
      ctx.translate(cx, cy + 8);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 4;
      // Left flap
      ctx.beginPath();
      ctx.moveTo(-4, -16);
      ctx.quadraticCurveTo(-26, -6, -32, 16);
      ctx.quadraticCurveTo(-16, 10, -2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right flap
      ctx.beginPath();
      ctx.moveTo(4, -16);
      ctx.quadraticCurveTo(26, -6, 32, 16);
      ctx.quadraticCurveTo(16, 10, 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center flap
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-5, -16);
      ctx.lineTo(5, -16);
      ctx.quadraticCurveTo(12, 8, 0, 18);
      ctx.quadraticCurveTo(-12, 8, -5, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Stem
      ctx.fillStyle = '#5e3514';
      ctx.beginPath();
      ctx.roundRect(-5, -28, 10, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'branch': {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.22);
      ctx.fillStyle = '#7c4d25';
      ctx.strokeStyle = '#331c0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-34, -8, 68, 16, 7);
      ctx.fill();
      ctx.stroke();
      // Small twig
      ctx.beginPath();
      ctx.moveTo(6, -6);
      ctx.lineTo(18, -22);
      ctx.lineTo(25, -17);
      ctx.lineTo(15, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Leaf on twig
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(24, -22, 10, 5.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Bark lines
      ctx.strokeStyle = '#4a2910';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-20, -1);
      ctx.lineTo(-4, -1);
      ctx.moveTo(4, 3);
      ctx.lineTo(22, 3);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'rotten': {
      // Stinky purple cloud puff behind rotten banana
      ctx.fillStyle = 'rgba(134, 88, 168, 0.35)';
      ctx.beginPath();
      ctx.arc(cx - 12, cy - 12, 14, 0, Math.PI * 2);
      ctx.arc(cx + 12, cy - 6, 12, 0, Math.PI * 2);
      ctx.arc(cx + 4, cy + 12, 15, 0, Math.PI * 2);
      ctx.fill();
      drawSingleBanana(ctx, cx, cy + 2, 1.08, 0.3, false, true);
      // Green stink waves
      ctx.strokeStyle = '#84cc16';
      ctx.lineWidth = 3;
      [-14, 0, 14].forEach((ox) => {
        ctx.beginPath();
        ctx.moveTo(cx + ox, cy - 22);
        ctx.quadraticCurveTo(cx + ox - 4, cy - 30, cx + ox + 2, cy - 38);
        ctx.stroke();
      });
      break;
    }
    case 'stone': {
      ctx.save();
      ctx.translate(cx, cy);
      const grad = ctx.createRadialGradient(-10, -10, 4, 0, 0, 28);
      grad.addColorStop(0, '#cbd5e1');
      grad.addColorStop(0.55, '#64748b');
      grad.addColorStop(1, '#334155');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-24, -4);
      ctx.lineTo(-14, -22);
      ctx.lineTo(14, -20);
      ctx.lineTo(27, -2);
      ctx.lineTo(18, 21);
      ctx.lineTo(-14, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Facet highlight
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(-12, -17);
      ctx.lineTo(10, -15);
      ctx.lineTo(4, -3);
      ctx.lineTo(-15, -3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'mud': {
      ctx.save();
      ctx.translate(cx, cy);
      const grad = ctx.createRadialGradient(-6, -8, 4, 0, 0, 28);
      grad.addColorStop(0, '#8d5b3b');
      grad.addColorStop(0.6, '#5c3820');
      grad.addColorStop(1, '#361f10');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#241308';
      ctx.lineWidth = 4;
      // Blobby splat ball
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.arc(-18, -8, 8, 0, Math.PI * 2);
      ctx.arc(17, 10, 9, 0, Math.PI * 2);
      ctx.arc(8, -17, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(190,145,105,0.35)';
      ctx.beginPath();
      ctx.ellipse(-6, -7, 7, 4, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'bucket': {
      ctx.save();
      ctx.translate(cx, cy + 2);
      // Handle
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, -12, 18, Math.PI, 0);
      ctx.stroke();
      // Bucket body
      const grad = ctx.createLinearGradient(-22, 0, 22, 0);
      grad.addColorStop(0, '#60a5fa');
      grad.addColorStop(0.45, '#3b82f6');
      grad.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-22, -10);
      ctx.lineTo(22, -10);
      ctx.lineTo(16, 26);
      ctx.quadraticCurveTo(0, 31, -16, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Rim + sloshing water
      ctx.fillStyle = '#bfdbfe';
      ctx.beginPath();
      ctx.ellipse(0, -10, 22, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(0, -10, 17, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Splash drops above
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(-10, -24, 4.5, 0, Math.PI * 2);
      ctx.arc(12, -26, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
  }

  return Texture.from(c);
}

function buildParticleTextures() {
  // Spark
  const [sc, sctx] = makeCanvas(32, 32);
  sctx.fillStyle = '#fff59d';
  sctx.beginPath();
  sctx.arc(16, 16, 10, 0, Math.PI * 2);
  sctx.fill();

  // Leaf
  const [lc, lctx] = makeCanvas(36, 24);
  lctx.fillStyle = '#4ade80';
  lctx.strokeStyle = '#14532d';
  lctx.lineWidth = 2.5;
  lctx.beginPath();
  lctx.moveTo(4, 12);
  lctx.quadraticCurveTo(18, 0, 32, 12);
  lctx.quadraticCurveTo(18, 24, 4, 12);
  lctx.fill();
  lctx.stroke();
  lctx.beginPath();
  lctx.moveTo(6, 12);
  lctx.lineTo(28, 12);
  lctx.stroke();

  // Star
  const [stc, stctx] = makeCanvas(36, 36);
  stctx.fillStyle = '#fde047';
  stctx.strokeStyle = '#a16207';
  stctx.lineWidth = 2.5;
  stctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 14 : 6.5;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = 18 + Math.cos(a) * r;
    const y = 18 + Math.sin(a) * r;
    if (i === 0) stctx.moveTo(x, y);
    else stctx.lineTo(x, y);
  }
  stctx.closePath();
  stctx.fill();
  stctx.stroke();

  // Water droplet
  const [dc, dctx] = makeCanvas(28, 28);
  dctx.fillStyle = '#38bdf8';
  dctx.strokeStyle = '#0369a1';
  dctx.lineWidth = 2;
  dctx.beginPath();
  dctx.moveTo(14, 3);
  dctx.bezierCurveTo(23, 14, 24, 24, 14, 24);
  dctx.bezierCurveTo(4, 24, 5, 14, 14, 3);
  dctx.fill();
  dctx.stroke();

  // Confetti
  const [cc, cctx] = makeCanvas(20, 12);
  cctx.fillStyle = '#ffffff';
  cctx.beginPath();
  cctx.roundRect(1, 1, 18, 10, 3);
  cctx.fill();

  // Soft glow
  const [gc, gctx] = makeCanvas(64, 64);
  const g = gctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,210,1)');
  g.addColorStop(0.5, 'rgba(255,240,120,0.45)');
  g.addColorStop(1, 'rgba(255,240,120,0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 64, 64);

  return {
    spark: Texture.from(sc),
    leaf: Texture.from(lc),
    star: Texture.from(stc),
    droplet: Texture.from(dc),
    confetti: Texture.from(cc),
    glow: Texture.from(gc),
  };
}

export function createSpriteAtlas(): SpriteAtlas {
  const types: ItemType[] = [
    'banana',
    'bunch',
    'golden',
    'heart',
    'shield',
    'clock',
    'basket',
    'coconut',
    'peel',
    'branch',
    'rotten',
    'stone',
    'mud',
    'bucket',
  ];

  const items = {} as Record<ItemType, Texture>;
  for (const t of types) {
    items[t] = buildItemTexture(t);
  }
  const particles = buildParticleTextures();

  return {
    items,
    particles,
    destroy: () => {
      Object.values(items).forEach((tex) => tex.destroy(true));
      Object.values(particles).forEach((tex) => tex.destroy(true));
    },
  };
}
