import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { BasketId, CustomizationState, HatId, ScarfId } from './types';

export type CacatoMood =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'collect'
  | 'surprised'
  | 'celebrate'
  | 'wobble'
  | 'slip'
  | 'wet'
  | 'victory'
  | 'gameover';

export type CaquitoMood =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'hang'
  | 'peek'
  | 'windup'
  | 'throw'
  | 'laugh'
  | 'surprised'
  | 'celebrate';

const OUTLINE = 0x3b1f0b;

const SCARF_COLORS: Record<ScarfId, { main: number; dark: number; light: number }> = {
  green: { main: 0x2d9c5a, dark: 0x1b6b3a, light: 0x52c47e },
  blue: { main: 0x0ea5e9, dark: 0x0369a1, light: 0x7dd3fc },
  yellow: { main: 0xf59e0b, dark: 0xb45309, light: 0xfde047 },
  purple: { main: 0x9333ea, dark: 0x6b21a8, light: 0xd8b4fe },
  red: { main: 0xdc2626, dark: 0x991b1b, light: 0xf87171 },
};

const BASKET_COLORS: Record<BasketId, { main: number; rim: number; stripe: number }> = {
  vine: { main: 0xb88144, rim: 0x8f5d28, stripe: 0x6b3e1b },
  flower: { main: 0xd09660, rim: 0x9a6234, stripe: 0xfb7185 },
  bamboo: { main: 0x8eb855, rim: 0x567d29, stripe: 0x3f6212 },
  golden: { main: 0xfacc15, rim: 0xd97706, stripe: 0xb45309 },
};

/**
 * Shared articulated cartoon character rig for Cacato (light-brown hero monkey with basket).
 */
export class CacatoRig {
  readonly root = new Container();
  private readonly bodyGroup = new Container();
  private readonly tail = new Graphics();
  private readonly legL = new Graphics();
  private readonly legR = new Graphics();
  private readonly torso = new Graphics();
  private readonly scarfGfx = new Graphics();
  private readonly scarfTail = new Graphics();
  private readonly armL = new Graphics();
  private readonly armR = new Graphics();
  private readonly headGroup = new Container();
  private readonly headBase = new Graphics();
  private readonly eyesGfx = new Graphics();
  private readonly mouthGfx = new Graphics();
  private readonly hatGfx = new Graphics();
  private readonly basketGroup = new Container();
  private readonly basketGfx = new Graphics();
  private readonly basketBananas = new Graphics();
  private readonly shieldBubble = new Graphics();
  private readonly dizzyStars = new Graphics();
  private readonly mudSplats = new Graphics();
  private readonly waterDrops = new Graphics();

  private customization: CustomizationState = { hat: 'none', scarf: 'green', basket: 'vine' };
  private mood: CacatoMood = 'idle';
  private time = 0;
  private blinkTimer = 2.4;
  private isBlinking = false;
  private basketWideScale = 1;
  private bananaFillRatio = 0;
  private shieldActive = false;
  private mudActive = false;
  private wetActive = false;
  private facing = 1;
  private speedRatio = 0;

  constructor() {
    this.root.addChild(this.bodyGroup);

    // Build layers back to front
    this.bodyGroup.addChild(this.tail);
    this.bodyGroup.addChild(this.legL);
    this.bodyGroup.addChild(this.legR);
    this.bodyGroup.addChild(this.torso);
    this.bodyGroup.addChild(this.scarfTail);
    this.bodyGroup.addChild(this.scarfGfx);
    this.bodyGroup.addChild(this.headGroup);
    this.headGroup.addChild(this.headBase);
    this.headGroup.addChild(this.eyesGfx);
    this.headGroup.addChild(this.mouthGfx);
    this.headGroup.addChild(this.hatGfx);
    this.bodyGroup.addChild(this.armL);
    this.bodyGroup.addChild(this.armR);
    this.bodyGroup.addChild(this.basketGroup);
    this.basketGroup.addChild(this.basketBananas);
    this.basketGroup.addChild(this.basketGfx);
    this.bodyGroup.addChild(this.mudSplats);
    this.bodyGroup.addChild(this.waterDrops);
    this.root.addChild(this.dizzyStars);
    this.root.addChild(this.shieldBubble);

    this.headGroup.position.set(0, -48);
    this.basketGroup.position.set(0, -14);
    this.dizzyStars.position.set(0, -86);

    this.drawStaticParts();
    this.drawScarf();
    this.drawHat();
    this.drawBasket();
    this.drawFace();
    this.drawShield();
  }

  setCustomization(custom: CustomizationState): void {
    this.customization = { ...custom };
    this.drawScarf();
    this.drawHat();
    this.drawBasket();
  }

  setState(opts: {
    mood: CacatoMood;
    facing?: number;
    speedRatio?: number;
    basketWide?: boolean;
    bananaFillRatio?: number;
    shield?: boolean;
    mud?: boolean;
    wet?: boolean;
  }): void {
    const moodChanged = this.mood !== opts.mood;
    this.mood = opts.mood;
    if (opts.facing !== undefined) this.facing = opts.facing >= 0 ? 1 : -1;
    if (opts.speedRatio !== undefined) this.speedRatio = opts.speedRatio;
    this.basketWideScale = opts.basketWide ? 1.52 : 1.0;
    if (opts.bananaFillRatio !== undefined) {
      const clamped = Math.max(0, Math.min(1, opts.bananaFillRatio));
      if (Math.abs(clamped - this.bananaFillRatio) > 0.05) {
        this.bananaFillRatio = clamped;
        this.drawBasketBananas();
      }
    }
    this.shieldActive = Boolean(opts.shield);
    this.mudActive = Boolean(opts.mud);
    this.wetActive = Boolean(opts.wet);
    if (moodChanged) {
      this.drawFace();
    }
  }

  private drawStaticParts(): void {
    const furMain = 0xb97843;
    const furLight = 0xd6965d;
    const belly = 0xf4d8b2;
    const faceBeige = 0xf7e1be;
    const earPink = 0xf4a59e;

    // Legs
    const drawLeg = (g: Graphics, x: number) => {
      g.clear();
      g.roundRect(x - 8, -2, 16, 22, 7).fill(furMain).stroke({ width: 3.5, color: OUTLINE });
      g.ellipse(x, 20, 11, 6.5).fill(faceBeige).stroke({ width: 3.2, color: OUTLINE });
    };
    drawLeg(this.legL, 0);
    drawLeg(this.legR, 0);
    this.legL.position.set(-12, -12);
    this.legR.position.set(12, -12);

    // Torso
    this.torso.clear();
    this.torso.ellipse(0, -18, 22, 24).fill(furMain).stroke({ width: 3.8, color: OUTLINE });
    this.torso.ellipse(0, -15, 14, 17).fill(belly);

    // Arms holding basket forward
    const drawArm = (g: Graphics, side: number) => {
      g.clear();
      g.roundRect(-7, -4, 14, 24, 7).fill(furMain).stroke({ width: 3.5, color: OUTLINE });
      g.circle(0, 18, 6.5).fill(faceBeige).stroke({ width: 3, color: OUTLINE });
      g.pivot.set(0, 0);
      g.rotation = side * 0.4;
    };
    drawArm(this.armL, -1);
    drawArm(this.armR, 1);
    this.armL.position.set(-22, -26);
    this.armR.position.set(22, -26);

    // Head base (ears + round fur head + beige face mask)
    this.headBase.clear();
    // Ears
    this.headBase.circle(-27, -2, 12).fill(furMain).stroke({ width: 3.6, color: OUTLINE });
    this.headBase.circle(-27, -2, 6.5).fill(earPink);
    this.headBase.circle(27, -2, 12).fill(furMain).stroke({ width: 3.6, color: OUTLINE });
    this.headBase.circle(27, -2, 6.5).fill(earPink);

    // Little fluffy hair crown on top
    this.headBase
      .moveTo(-6, -24)
      .quadraticCurveTo(0, -34, 7, -24)
      .fill(furLight)
      .stroke({ width: 3, color: OUTLINE });

    // Main round head
    this.headBase.ellipse(0, -2, 27, 25).fill(furMain).stroke({ width: 3.8, color: OUTLINE });
    // Highlight on forehead
    this.headBase.ellipse(-8, -17, 10, 5).fill({ color: furLight, alpha: 0.7 });

    // Heart-shaped beige face mask
    this.headBase
      .circle(-9, -2, 12.5)
      .fill(faceBeige)
      .circle(9, -2, 12.5)
      .fill(faceBeige)
      .ellipse(0, 7, 19.5, 13.5)
      .fill(faceBeige);

    // Rosy cheeks
    this.headBase.ellipse(-13, 6, 4.5, 2.8).fill({ color: 0xf47280, alpha: 0.45 });
    this.headBase.ellipse(13, 6, 4.5, 2.8).fill({ color: 0xf47280, alpha: 0.45 });

    // Cute nose
    this.headBase.ellipse(0, 4, 3.6, 2.4).fill(0x522a11);

    // Tail
    this.redrawTail(0);
    // Mud & water overlays
    this.mudSplats.clear();
    this.mudSplats
      .circle(-11, -34, 6)
      .fill(0x5c3820)
      .circle(13, -18, 5.5)
      .fill(0x5c3820)
      .circle(-8, -10, 4.5)
      .fill(0x5c3820);
    this.mudSplats.visible = false;

    this.waterDrops.clear();
    this.waterDrops
      .circle(-18, -58, 4)
      .fill(0x38bdf8)
      .circle(20, -52, 4.5)
      .fill(0x7dd3fc)
      .circle(0, -68, 3.5)
      .fill(0x38bdf8);
    this.waterDrops.visible = false;

    // Dizzy stars
    this.dizzyStars.clear();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 20;
      const sy = Math.sin(a) * 7;
      this.dizzyStars.circle(sx, sy, 5).fill(0xfde047).stroke({ width: 2, color: 0xa16207 });
    }
    this.dizzyStars.visible = false;
  }

  private redrawTail(phase: number): void {
    const sway = Math.sin(phase) * 9;
    this.tail.clear();
    this.tail
      .moveTo(-14, -10)
      .bezierCurveTo(-40, -14 + sway * 0.4, -48 + sway, -38, -32 + sway, -48)
      .stroke({ width: 11, color: OUTLINE, cap: 'round' })
      .moveTo(-14, -10)
      .bezierCurveTo(-40, -14 + sway * 0.4, -48 + sway, -38, -32 + sway, -48)
      .stroke({ width: 6, color: 0xb97843, cap: 'round' });
  }

  private drawScarf(): void {
    const c = SCARF_COLORS[this.customization.scarf];
    this.scarfGfx.clear();
    this.scarfGfx
      .roundRect(-20, -34, 40, 11, 5.5)
      .fill(c.main)
      .stroke({ width: 3.2, color: OUTLINE });
    this.scarfGfx.roundRect(-14, -31.5, 22, 3.5, 2).fill({ color: c.light, alpha: 0.7 });
    // Knot
    this.scarfGfx.circle(10, -27, 5.5).fill(c.dark).stroke({ width: 2.5, color: OUTLINE });

    this.scarfTail.clear();
    this.scarfTail
      .moveTo(8, -26)
      .lineTo(24, -14)
      .lineTo(15, -8)
      .lineTo(4, -22)
      .closePath()
      .fill(c.main)
      .stroke({ width: 3, color: OUTLINE });
  }

  private drawHat(): void {
    const hat: HatId = this.customization.hat;
    this.hatGfx.clear();
    if (hat === 'none') return;

    if (hat === 'straw') {
      this.hatGfx
        .ellipse(0, -20, 30, 8)
        .fill(0xf2c14e)
        .stroke({ width: 3.2, color: OUTLINE })
        .roundRect(-16, -37, 32, 19, 8)
        .fill(0xf7d06b)
        .stroke({ width: 3.2, color: OUTLINE })
        .rect(-15.5, -26, 31, 6)
        .fill(0x2d9c5a);
    } else if (hat === 'explorer') {
      this.hatGfx
        .ellipse(12, -20, 18, 5.5)
        .fill(0x1b4332)
        .stroke({ width: 3, color: OUTLINE })
        .arc(0, -20, 21, Math.PI, 0)
        .closePath()
        .fill(0x2d6a4f)
        .stroke({ width: 3.2, color: OUTLINE })
        .circle(0, -28, 5)
        .fill(0xe9c46a);
    } else if (hat === 'leaves') {
      for (let i = -2; i <= 2; i++) {
        this.hatGfx
          .ellipse(i * 9, -23 + Math.abs(i) * 2, 8, 5)
          .fill(i % 2 === 0 ? 0x52b788 : 0x40916c)
          .stroke({ width: 2.5, color: OUTLINE });
      }
      this.hatGfx.circle(-9, -24, 5).fill(0xff7b89).stroke({ width: 2, color: OUTLINE });
      this.hatGfx.circle(9, -24, 4.5).fill(0xfde047).stroke({ width: 2, color: OUTLINE });
    } else if (hat === 'pirate') {
      this.hatGfx
        .moveTo(-30, -18)
        .quadraticCurveTo(0, -48, 30, -18)
        .quadraticCurveTo(0, -12, -30, -18)
        .fill(0x343a40)
        .stroke({ width: 3.4, color: OUTLINE })
        .circle(0, -27, 5)
        .fill(0xf59e0b);
    } else if (hat === 'crown') {
      this.hatGfx
        .moveTo(-18, -20)
        .lineTo(-20, -37)
        .lineTo(-8, -28)
        .lineTo(0, -42)
        .lineTo(8, -28)
        .lineTo(20, -37)
        .lineTo(18, -20)
        .closePath()
        .fill(0xfacc15)
        .stroke({ width: 3.2, color: OUTLINE })
        .circle(0, -27, 3.8)
        .fill(0xef4444)
        .circle(-11, -25, 2.8)
        .fill(0x3b82f6)
        .circle(11, -25, 2.8)
        .fill(0x22c55e);
    }
  }

  private drawBasket(): void {
    const c = BASKET_COLORS[this.customization.basket];
    this.basketGfx.clear();
    // Woven basket trapezoid
    this.basketGfx
      .moveTo(-32, -8)
      .lineTo(32, -8)
      .lineTo(24, 18)
      .quadraticCurveTo(0, 24, -24, 18)
      .closePath()
      .fill(c.main)
      .stroke({ width: 3.6, color: OUTLINE });
    // Rim
    this.basketGfx
      .roundRect(-35, -13, 70, 9, 4.5)
      .fill(c.rim)
      .stroke({ width: 3.2, color: OUTLINE });
    // Weave cross lines
    this.basketGfx
      .moveTo(-28, 1)
      .lineTo(28, 1)
      .moveTo(-25, 10)
      .lineTo(25, 10)
      .moveTo(-12, -5)
      .lineTo(-10, 19)
      .moveTo(12, -5)
      .lineTo(10, 19)
      .stroke({ width: 2.2, color: c.stripe, alpha: 0.72 });

    if (this.customization.basket === 'flower') {
      this.basketGfx.circle(-14, 4, 4.5).fill(0xfb7185).circle(-14, 4, 2).fill(0xfde047);
      this.basketGfx.circle(14, 4, 4.5).fill(0xfb7185).circle(14, 4, 2).fill(0xfde047);
    } else if (this.customization.basket === 'golden') {
      this.basketGfx.circle(0, 5, 5).fill(0xfffbeb).stroke({ width: 1.5, color: c.stripe });
    }
    this.drawBasketBananas();
  }

  private drawBasketBananas(): void {
    this.basketBananas.clear();
    const count = Math.floor(this.bananaFillRatio * 5);
    const positions = [-16, -8, 0, 8, 16];
    for (let i = 0; i < count; i++) {
      const bx = positions[i];
      const by = -14 - (i % 2) * 3;
      this.basketBananas
        .ellipse(bx, by, 7, 10)
        .fill(0xffd60a)
        .stroke({ width: 2.2, color: OUTLINE });
    }
  }

  private drawFace(): void {
    this.eyesGfx.clear();
    this.mouthGfx.clear();

    const drawBigEye = (x: number, y: number, r = 6.2) => {
      if (this.isBlinking && this.mood !== 'surprised' && this.mood !== 'wobble') {
        this.eyesGfx
          .moveTo(x - r, y)
          .quadraticCurveTo(x, y + 3, x + r, y)
          .stroke({ width: 3, color: OUTLINE });
        return;
      }
      this.eyesGfx.ellipse(x, y, r, r * 1.15).fill(0xffffff).stroke({ width: 2.2, color: OUTLINE });
      this.eyesGfx.circle(x + this.facing * 1.4, y + 0.5, r * 0.56).fill(0x2a1506);
      this.eyesGfx.circle(x + this.facing * 1.4 - 1.5, y - 1.8, r * 0.24).fill(0xffffff);
    };

    if (this.mood === 'celebrate' || this.mood === 'victory' || this.mood === 'collect') {
      // Happy curved arcs
      this.eyesGfx
        .moveTo(-15, -1)
        .quadraticCurveTo(-9, -9, -3, -1)
        .moveTo(3, -1)
        .quadraticCurveTo(9, -9, 15, -1)
        .stroke({ width: 3.4, color: OUTLINE });
      // Wide joyful grin
      this.mouthGfx
        .moveTo(-10, 9)
        .quadraticCurveTo(0, 21, 10, 9)
        .closePath()
        .fill(0xb91c1c)
        .stroke({ width: 2.6, color: OUTLINE });
    } else if (this.mood === 'wobble' || this.mood === 'slip') {
      // Swirly/X funny eyes
      this.eyesGfx
        .moveTo(-13, -7)
        .lineTo(-5, 1)
        .moveTo(-5, -7)
        .lineTo(-13, 1)
        .moveTo(5, -7)
        .lineTo(13, 1)
        .moveTo(13, -7)
        .lineTo(5, 1)
        .stroke({ width: 3, color: OUTLINE });
      this.mouthGfx.circle(0, 13, 5).fill(0x7c2d12).stroke({ width: 2.4, color: OUTLINE });
    } else if (this.mood === 'surprised' || this.mood === 'wet') {
      drawBigEye(-9.5, -3, 7.2);
      drawBigEye(9.5, -3, 7.2);
      this.mouthGfx.ellipse(0, 12, 4.8, 6).fill(0x7c2d12).stroke({ width: 2.4, color: OUTLINE });
    } else if (this.mood === 'gameover') {
      drawBigEye(-9.5, -2, 5.5);
      drawBigEye(9.5, -2, 5.5);
      this.mouthGfx
        .moveTo(-8, 15)
        .quadraticCurveTo(0, 8, 8, 15)
        .stroke({ width: 2.8, color: OUTLINE });
    } else {
      drawBigEye(-9.5, -3, 6.2);
      drawBigEye(9.5, -3, 6.2);
      this.mouthGfx
        .moveTo(-9, 9)
        .quadraticCurveTo(0, 18, 9, 9)
        .stroke({ width: 2.8, color: OUTLINE });
    }
  }

  private drawShield(): void {
    this.shieldBubble.clear();
    this.shieldBubble
      .circle(0, -34, 58)
      .fill({ color: 0x38bdf8, alpha: 0.18 })
      .stroke({ width: 4, color: 0x7dd3fc, alpha: 0.85 });
    this.shieldBubble.ellipse(-22, -62, 16, 8).fill({ color: 0xffffff, alpha: 0.45 });
    this.shieldBubble.visible = false;
  }

  getBasketOffsetY(): number {
    return -16;
  }

  update(dt: number): void {
    this.time += dt;

    // Blinking cycle
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      if (!this.isBlinking) {
        this.isBlinking = true;
        this.blinkTimer = 0.11;
      } else {
        this.isBlinking = false;
        this.blinkTimer = 2.1 + Math.random() * 2.5;
      }
      this.drawFace();
    }

    // Smooth basket widening
    const nextBasketScale = this.basketGroup.scale.x + (this.basketWideScale - this.basketGroup.scale.x) * Math.min(1, dt * 10);
    this.basketGroup.scale.set(nextBasketScale, 1 + (nextBasketScale - 1) * 0.15);

    // Tail wag
    this.redrawTail(this.time * (this.mood === 'run' ? 9 : 4.2));

    // Leg & body motion
    let bob = 0;
    let bodyTilt = 0;
    let sx = 1;
    let sy = 1;

    if (this.mood === 'run' || this.mood === 'walk') {
      const freq = this.mood === 'run' ? 16 : 9;
      const amp = Math.max(0.25, this.speedRatio);
      const stride = Math.sin(this.time * freq);
      this.legL.position.y = -12 + Math.max(0, stride) * -10 * amp;
      this.legR.position.y = -12 + Math.max(0, -stride) * -10 * amp;
      this.legL.rotation = stride * 0.42 * amp;
      this.legR.rotation = -stride * 0.42 * amp;
      bob = -Math.abs(stride) * 4.5 * amp;
      bodyTilt = this.facing * 0.08 * amp;
      this.scarfTail.rotation = -this.facing * 0.25 + Math.sin(this.time * 12) * 0.18;
    } else if (this.mood === 'jump') {
      this.legL.position.y = -16;
      this.legR.position.y = -14;
      this.legL.rotation = -0.25;
      this.legR.rotation = 0.25;
      sx = 0.94;
      sy = 1.08;
      this.scarfTail.rotation = Math.sin(this.time * 16) * 0.25 + 0.35;
    } else if (this.mood === 'collect') {
      bob = -5;
      sx = 1.08;
      sy = 0.92;
      this.scarfTail.rotation = Math.sin(this.time * 14) * 0.15;
    } else if (this.mood === 'celebrate' || this.mood === 'victory') {
      bob = -Math.abs(Math.sin(this.time * 7.5)) * 18;
      bodyTilt = Math.sin(this.time * 7.5) * 0.1;
      this.legL.position.y = -12;
      this.legR.position.y = -12;
      this.legL.rotation = Math.sin(this.time * 7.5) * 0.22;
      this.legR.rotation = -Math.sin(this.time * 7.5) * 0.22;
    } else if (this.mood === 'wobble' || this.mood === 'slip') {
      bodyTilt = Math.sin(this.time * 26) * 0.22;
      bob = Math.sin(this.time * 18) * 3;
      this.dizzyStars.visible = this.mood === 'wobble';
      this.dizzyStars.rotation = this.time * 4;
    } else if (this.mood === 'wet') {
      // Shaking water off!
      bodyTilt = Math.sin(this.time * 38) * 0.16;
      bob = Math.sin(this.time * 18) * 2;
    } else {
      // Gentle breathing idle
      bob = Math.sin(this.time * 3.1) * 2.2;
      sy = 1 + Math.sin(this.time * 3.1) * 0.025;
      sx = 1 - Math.sin(this.time * 3.1) * 0.015;
      this.legL.position.y = -12;
      this.legR.position.y = -12;
      this.legL.rotation = 0;
      this.legR.rotation = 0;
      this.scarfTail.rotation = Math.sin(this.time * 3.5) * 0.09;
    }

    if (this.mood !== 'wobble') {
      this.dizzyStars.visible = false;
    }

    this.bodyGroup.position.set(0, bob);
    this.bodyGroup.rotation = bodyTilt;
    this.bodyGroup.scale.set(sx, sy);

    // Subtle head nod
    this.headGroup.rotation = Math.sin(this.time * 3.1) * 0.03 + bodyTilt * 0.35;

    // Status overlays
    this.mudSplats.visible = this.mudActive;
    this.waterDrops.visible = this.wetActive;
    this.shieldBubble.visible = this.shieldActive;
    if (this.shieldActive) {
      const pulse = 1 + Math.sin(this.time * 6) * 0.04;
      this.shieldBubble.scale.set(pulse, pulse);
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}

/**
 * Shared articulated cartoon character rig for Caquito (smaller dark-brown mischievous monkey with red scarf & tuft).
 */
export class CaquitoRig {
  readonly root = new Container();
  private readonly bodyGroup = new Container();
  private readonly tail = new Graphics();
  private readonly legL = new Graphics();
  private readonly legR = new Graphics();
  private readonly torso = new Graphics();
  private readonly scarf = new Graphics();
  private readonly armL = new Graphics();
  private readonly armR = new Graphics();
  private readonly headGroup = new Container();
  private readonly headBase = new Graphics();
  private readonly eyesGfx = new Graphics();
  private readonly mouthGfx = new Graphics();
  private readonly heldSprite = new Sprite();

  private mood: CaquitoMood = 'idle';
  private time = 0;
  private facing = 1;
  private hasHeld = false;

  constructor() {
    this.root.addChild(this.bodyGroup);
    this.bodyGroup.addChild(this.tail);
    this.bodyGroup.addChild(this.legL);
    this.bodyGroup.addChild(this.legR);
    this.bodyGroup.addChild(this.torso);
    this.bodyGroup.addChild(this.scarf);
    this.bodyGroup.addChild(this.headGroup);
    this.headGroup.addChild(this.headBase);
    this.headGroup.addChild(this.eyesGfx);
    this.headGroup.addChild(this.mouthGfx);
    this.bodyGroup.addChild(this.armL);
    this.bodyGroup.addChild(this.armR);
    this.bodyGroup.addChild(this.heldSprite);

    this.headGroup.position.set(0, -42);
    this.heldSprite.anchor.set(0.5);
    this.heldSprite.scale.set(0.46);
    this.heldSprite.position.set(22, -46);
    this.heldSprite.visible = false;

    this.drawStaticParts();
    this.drawFace();
    // Caquito is slightly smaller than Cacato
    this.root.scale.set(0.88);
  }

  private drawStaticParts(): void {
    const furDark = 0x6f3f24;
    const furHi = 0x8f5634;
    const belly = 0xe8c79d;
    const faceBeige = 0xf2d7b1;
    const earPink = 0xef9a9a;

    // Legs
    const drawLeg = (g: Graphics) => {
      g.clear();
      g.roundRect(-7, -2, 14, 19, 6).fill(furDark).stroke({ width: 3.3, color: OUTLINE });
      g.ellipse(0, 17, 10, 5.5).fill(faceBeige).stroke({ width: 3, color: OUTLINE });
    };
    drawLeg(this.legL);
    drawLeg(this.legR);
    this.legL.position.set(-10, -10);
    this.legR.position.set(10, -10);

    // Torso
    this.torso.clear();
    this.torso.ellipse(0, -16, 19, 21).fill(furDark).stroke({ width: 3.6, color: OUTLINE });
    this.torso.ellipse(0, -13, 12, 14).fill(belly);

    // Red scarf (signature identity!)
    this.scarf.clear();
    this.scarf
      .roundRect(-18, -30, 36, 9.5, 5)
      .fill(0xdc2626)
      .stroke({ width: 3, color: OUTLINE });
    this.scarf
      .moveTo(-8, -24)
      .lineTo(-22, -13)
      .lineTo(-14, -7)
      .lineTo(-4, -20)
      .closePath()
      .fill(0xdc2626)
      .stroke({ width: 2.8, color: OUTLINE });
    this.scarf.circle(-8, -24, 4.5).fill(0x991b1b).stroke({ width: 2.2, color: OUTLINE });

    // Arms
    const drawArm = (g: Graphics) => {
      g.clear();
      g.roundRect(-6, -4, 12, 22, 6).fill(furDark).stroke({ width: 3.2, color: OUTLINE });
      g.circle(0, 17, 6).fill(faceBeige).stroke({ width: 2.8, color: OUTLINE });
    };
    drawArm(this.armL);
    drawArm(this.armR);
    this.armL.position.set(-19, -24);
    this.armR.position.set(19, -24);

    // Head base with signature mischievous tuft!
    this.headBase.clear();
    this.headBase.circle(-24, -2, 11).fill(furDark).stroke({ width: 3.4, color: OUTLINE });
    this.headBase.circle(-24, -2, 5.5).fill(earPink);
    this.headBase.circle(24, -2, 11).fill(furDark).stroke({ width: 3.4, color: OUTLINE });
    this.headBase.circle(24, -2, 5.5).fill(earPink);

    // Tuft (topete!)
    this.headBase
      .moveTo(-10, -21)
      .lineTo(-4, -36)
      .lineTo(3, -25)
      .lineTo(9, -34)
      .lineTo(12, -19)
      .closePath()
      .fill(furHi)
      .stroke({ width: 3, color: OUTLINE });

    this.headBase.ellipse(0, -2, 24, 22).fill(furDark).stroke({ width: 3.6, color: OUTLINE });
    this.headBase.ellipse(-7, -15, 8, 4).fill({ color: furHi, alpha: 0.65 });

    // Beige face mask
    this.headBase
      .circle(-8, -1, 11)
      .fill(faceBeige)
      .circle(8, -1, 11)
      .fill(faceBeige)
      .ellipse(0, 6, 17.5, 11.5)
      .fill(faceBeige);
    this.headBase.ellipse(0, 3, 3.2, 2.2).fill(0x3b1f0b);

    this.redrawTail(0);
  }

  private redrawTail(phase: number): void {
    const sway = Math.sin(phase) * 10;
    this.tail.clear();
    this.tail
      .moveTo(12, -8)
      .bezierCurveTo(36, -12, 46 + sway, -34, 30 + sway, -44)
      .stroke({ width: 10, color: OUTLINE, cap: 'round' })
      .moveTo(12, -8)
      .bezierCurveTo(36, -12, 46 + sway, -34, 30 + sway, -44)
      .stroke({ width: 5.5, color: 0x6f3f24, cap: 'round' });
  }

  private drawFace(): void {
    this.eyesGfx.clear();
    this.mouthGfx.clear();

    if (this.mood === 'laugh' || this.mood === 'celebrate') {
      // Squinted laughing eyes
      this.eyesGfx
        .moveTo(-14, -2)
        .lineTo(-4, -5)
        .moveTo(14, -2)
        .lineTo(4, -5)
        .moveTo(-14, 0)
        .lineTo(-4, 2)
        .moveTo(14, 0)
        .lineTo(4, 2)
        .stroke({ width: 2.8, color: OUTLINE });
      this.mouthGfx
        .moveTo(-9, 8)
        .quadraticCurveTo(0, 18, 9, 8)
        .closePath()
        .fill(0xb91c1c)
        .stroke({ width: 2.4, color: OUTLINE });
    } else if (this.mood === 'surprised') {
      this.eyesGfx.ellipse(-8.5, -2, 6, 7).fill(0xffffff).stroke({ width: 2, color: OUTLINE });
      this.eyesGfx.circle(-8.5, -1, 3.2).fill(0x2a1506);
      this.eyesGfx.ellipse(8.5, -2, 6, 7).fill(0xffffff).stroke({ width: 2, color: OUTLINE });
      this.eyesGfx.circle(8.5, -1, 3.2).fill(0x2a1506);
      this.mouthGfx.circle(0, 11, 4.5).fill(0x7c2d12).stroke({ width: 2, color: OUTLINE });
    } else {
      // Mischievous grin + angled playful brows
      this.eyesGfx.ellipse(-8.5, -2, 5.4, 6).fill(0xffffff).stroke({ width: 2, color: OUTLINE });
      this.eyesGfx.circle(-8.5 + this.facing * 1.2, -1, 3.2).fill(0x2a1506);
      this.eyesGfx.circle(-9.5, -3.5, 1.3).fill(0xffffff);
      this.eyesGfx.ellipse(8.5, -2, 5.4, 6).fill(0xffffff).stroke({ width: 2, color: OUTLINE });
      this.eyesGfx.circle(8.5 + this.facing * 1.2, -1, 3.2).fill(0x2a1506);
      this.eyesGfx.circle(7.5, -3.5, 1.3).fill(0xffffff);
      // Cheeky brows
      this.eyesGfx
        .moveTo(-14, -9)
        .lineTo(-4, -7)
        .moveTo(14, -9)
        .lineTo(4, -7)
        .stroke({ width: 2.5, color: OUTLINE });
      // Smirk
      this.mouthGfx
        .moveTo(-8, 9)
        .quadraticCurveTo(2, 15, 10, 7)
        .stroke({ width: 2.8, color: OUTLINE });
    }
  }

  setState(mood: CaquitoMood, facing = 1): void {
    const changed = mood !== this.mood;
    this.mood = mood;
    this.facing = facing >= 0 ? 1 : -1;
    if (changed) this.drawFace();
  }

  setHeldTexture(texture: Texture | null): void {
    if (texture) {
      this.heldSprite.texture = texture;
      this.heldSprite.visible = true;
      this.hasHeld = true;
    } else {
      this.heldSprite.visible = false;
      this.hasHeld = false;
    }
  }

  update(dt: number): void {
    this.time += dt;
    this.redrawTail(this.time * (this.mood === 'laugh' ? 12 : 4.5));

    let bob = 0;
    let rot = 0;

    if (this.mood === 'hang') {
      rot = Math.PI + Math.sin(this.time * 2.8) * 0.14;
      bob = 48;
      this.armR.rotation = -0.3;
      this.armL.rotation = 0.3;
    } else if (this.mood === 'windup') {
      bob = -4;
      rot = -0.14;
      this.armR.rotation = -2.35;
      this.armL.rotation = 0.4;
      if (this.hasHeld) {
        this.heldSprite.position.set(16 + Math.sin(this.time * 22) * 2, -56);
        this.heldSprite.rotation = Math.sin(this.time * 18) * 0.2;
      }
    } else if (this.mood === 'throw') {
      bob = 4;
      rot = 0.2;
      this.armR.rotation = -0.5;
      this.armL.rotation = 0.5;
    } else if (this.mood === 'laugh') {
      bob = Math.abs(Math.sin(this.time * 18)) * -6;
      rot = Math.sin(this.time * 18) * 0.08;
      this.armR.rotation = -0.8 + Math.sin(this.time * 18) * 0.3;
      this.armL.rotation = 0.8 - Math.sin(this.time * 18) * 0.3;
    } else if (this.mood === 'celebrate') {
      bob = -Math.abs(Math.sin(this.time * 7)) * 16;
      rot = Math.sin(this.time * 7) * 0.09;
      this.armR.rotation = -2.2 + Math.sin(this.time * 9) * 0.25;
      this.armL.rotation = 2.2 - Math.sin(this.time * 9) * 0.25;
    } else if (this.mood === 'jump') {
      bob = -8;
      this.armR.rotation = -1.6;
      this.armL.rotation = 1.6;
    } else if (this.mood === 'walk') {
      const s = Math.sin(this.time * 13);
      bob = -Math.abs(s) * 4;
      this.legL.rotation = s * 0.38;
      this.legR.rotation = -s * 0.38;
      this.armR.rotation = -s * 0.4;
      this.armL.rotation = s * 0.4;
    } else {
      bob = Math.sin(this.time * 3.4) * 2;
      this.armR.rotation = -0.3;
      this.armL.rotation = 0.3;
    }

    this.bodyGroup.position.y = bob;
    this.bodyGroup.rotation = rot;
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}
