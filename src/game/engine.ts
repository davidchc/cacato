import { Application, Assets, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { audio } from './audio';
import { CacatoRig, CaquitoRig, type CacatoMood } from './characters';
import {
  BG_URLS,
  DIFFICULTIES,
  GROUND_Y,
  NEGATIVE_INFO,
  PHASES,
  POSITIVE_INFO,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config';
import {
  adjustPowerupWeights,
  calculateStars,
  clampScore,
  computeCollectScore,
  evaluateAchievements,
  findSafeHazardTargetX,
  pickWeightedItem,
  sanitizeCustomization,
  sweptCircleIntersectsAABB,
} from './logic';
import { ObjectPool } from './pool';
import { createSpriteAtlas, type SpriteAtlas } from './sprites';
import { loadSaveData, persistSaveData } from './storage';
import type {
  ActiveEffectHUD,
  DialogueLine,
  DifficultyId,
  GameScreen,
  GraphicsQuality,
  HudSnapshot,
  ItemType,
  NegativeItemType,
  PhaseConfig,
  PlayState,
  PositiveItemType,
  SaveData,
} from './types';

interface FallingEntity {
  active: boolean;
  type: ItemType;
  isPositive: boolean;
  fromCaquito: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  radius: number;
  scale: number;
  bobPhase: number;
  sprite: Sprite;
}

interface ParticleEntity {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
  scaleStart: number;
  scaleEnd: number;
  gravity: number;
  sprite: Sprite;
}

interface FloatTextEntity {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: Text;
}

interface AmbientDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
  sprite: Sprite;
}

const POSITIVE_SET = new Set<string>(Object.keys(POSITIVE_INFO));

export class CacatoGameEngine {
  private app: Application | null = null;
  private atlas: SpriteAtlas | null = null;
  private bgTextures = new Map<string, Texture>();
  private mounted = false;
  private hostEl: HTMLElement | null = null;

  // Scene layers
  private readonly bgLayer = new Container();
  private readonly bgSprite = new Sprite();
  private readonly bgFallback = new Graphics();
  private readonly atmosphereLayer = new Container();
  private readonly waterfallGfx = new Graphics();
  private readonly branchLayer = new Container();
  private readonly branchesGfx = new Graphics();
  private readonly entityLayer = new Container();
  private readonly charLayer = new Container();
  private readonly fxLayer = new Container();
  private readonly foregroundLayer = new Container();
  private readonly floatTextLayer = new Container();
  private readonly groundShadow = new Graphics();
  private readonly partyBunchSprite = new Sprite();

  // Characters
  private readonly cacato = new CacatoRig();
  private readonly caquito = new CaquitoRig();

  // Pools
  private fallingPool!: ObjectPool<FallingEntity>;
  private particlePool!: ObjectPool<ParticleEntity>;
  private floatTextPool!: ObjectPool<FloatTextEntity>;

  private activeItems: FallingEntity[] = [];
  private activeParticles: ParticleEntity[] = [];
  private activeTexts: FloatTextEntity[] = [];
  private ambientDots: AmbientDot[] = [];
  private butterflies: Array<{ g: Graphics; x: number; y: number; vx: number; phase: number; color: number }> = [];
  private windStreaks: Array<{ g: Graphics; x: number; y: number; len: number; speed: number }> = [];

  // Persistent save & callbacks
  private save: SaveData = loadSaveData();
  private readonly onHudUpdate: (hud: HudSnapshot) => void;
  private readonly onSaveUpdate: (save: SaveData) => void;
  private readonly onLoadProgress: (progress: number) => void;

  // State machine
  private screen: GameScreen = 'LOADING';
  private playState: PlayState = 'IDLE';
  private mode: 'story' | 'infinite' = 'story';
  private currentPhase: PhaseConfig = PHASES[0];
  private infiniteLevel = 1;

  // Gameplay vars
  private lives = 3;
  private maxLives = 3;
  private score = 0;
  private bananas = 0;
  private goalBananas = 15;
  private combo = 0;
  private bestComboRun = 0;
  private comboTimer = 0;
  private dodgedRun = 0;
  private goldenRun = 0;
  private hitsTakenRun = 0;
  private starsEarned = 0;
  private newRecord = false;
  private newlyUnlockedAchievements: string[] = [];
  private elapsedRun = 0;
  private hudSyncTimer = 0;

  // Dialogue
  private dialogueQueue: DialogueLine[] = [];
  private dialogueIndex = 0;
  private dialogueOnDone: (() => void) | null = null;

  // Cacato physics
  private playerX = WORLD_WIDTH / 2;
  private playerY = GROUND_Y;
  private playerVx = 0;
  private playerVy = 0;
  private playerFacing = 1;
  private isGrounded = true;
  private invulnTimer = 0;
  private collectAnimTimer = 0;
  private wobbleTimer = 0;
  private slipTimer = 0;
  private mudTimer = 0;
  private wetTimer = 0;
  private shieldTimer = 0;
  private clockTimer = 0;
  private basketTimer = 0;
  private readonly shieldDur = 8;
  private readonly clockDur = 6;
  private readonly basketDur = 8;
  private readonly mudDur = 3.5;
  private readonly slipDur = 1.6;
  private readonly wetDur = 1.5;

  // Caquito AI
  private caquitoX = WORLD_WIDTH * 0.5;
  private caquitoY = 186;
  private caquitoTargetX = WORLD_WIDTH * 0.5;
  private caquitoState: 'idle' | 'move' | 'windup' | 'throw' | 'laugh' | 'surprised' | 'hang' = 'idle';
  private caquitoTimer = 1.5;
  private caquitoPendingItem: NegativeItemType | null = null;
  private caquitoPendingTargetX = WORLD_WIDTH / 2;
  private caquitoPerches = [86, 175, 240, 310, 394];
  private caquitoWavesLeft = 0;

  // Spawners & environment
  private bananaTimer = 0.7;
  private windPhase = 0;
  private windDir = 0;
  private worldTime = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private tutorialDismissTimer = 0;
  private menuDemoTimer = 0;
  private partyConfettiTimer = 0;

  // Input state
  private keys = new Set<string>();
  private touchLeft = false;
  private touchRight = false;
  private pointerDragging = false;
  private pointerTargetX: number | null = null;

  constructor(callbacks: {
    onHudUpdate: (hud: HudSnapshot) => void;
    onSaveUpdate: (save: SaveData) => void;
    onLoadProgress: (progress: number) => void;
  }) {
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onSaveUpdate = callbacks.onSaveUpdate;
    this.onLoadProgress = callbacks.onLoadProgress;
    sanitizeCustomization(this.save);
    audio.applySettings(this.save.settings);
  }

  getSaveData(): SaveData {
    return this.save;
  }

  private getDprCap(quality: GraphicsQuality): number {
    const native = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (quality === 'low') return 1;
    if (quality === 'balanced') return Math.min(native, 1.5);
    return Math.min(native, 2);
  }

  async mount(hostEl: HTMLElement): Promise<void> {
    if (this.mounted) return;
    this.mounted = true;
    this.hostEl = hostEl;

    this.onLoadProgress(0.1);

    const app = new Application();
    await app.init({
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
      backgroundColor: 0x164228,
      antialias: this.save.settings.graphicsQuality !== 'low',
      resolution: this.getDprCap(this.save.settings.graphicsQuality),
      autoDensity: true,
      powerPreference: 'high-performance',
    });

    if (!this.mounted) {
      app.destroy(true);
      return;
    }

    this.app = app;
    const canvas = app.canvas;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    hostEl.innerHTML = '';
    hostEl.appendChild(canvas);

    this.onLoadProgress(0.25);

    // Build procedural cartoon sprite atlas (instant, crisp, zero network!)
    this.atlas = createSpriteAtlas();

    // Initialize object pools
    this.initPools();

    // Build scene hierarchy
    app.stage.addChild(this.bgLayer);
    this.bgLayer.addChild(this.bgFallback);
    this.bgLayer.addChild(this.bgSprite);
    app.stage.addChild(this.atmosphereLayer);
    this.atmosphereLayer.addChild(this.waterfallGfx);
    app.stage.addChild(this.branchLayer);
    this.branchLayer.addChild(this.branchesGfx);
    app.stage.addChild(this.groundShadow);
    app.stage.addChild(this.entityLayer);
    app.stage.addChild(this.charLayer);
    this.charLayer.addChild(this.caquito.root);
    this.charLayer.addChild(this.cacato.root);
    this.charLayer.addChild(this.partyBunchSprite);
    app.stage.addChild(this.fxLayer);
    app.stage.addChild(this.foregroundLayer);
    app.stage.addChild(this.floatTextLayer);

    this.partyBunchSprite.texture = this.atlas.items.bunch;
    this.partyBunchSprite.anchor.set(0.5);
    this.partyBunchSprite.scale.set(0.95);
    this.partyBunchSprite.visible = false;

    this.drawFallbackBackground(0x52b788, 0x1e5631);
    this.drawBranches();
    this.buildAmbientObjects();

    this.cacato.setCustomization(this.save.customization);

    // Load painted tropical background textures with real progress
    const uniqueUrls = Object.values(BG_URLS);
    let loaded = 0;
    await Promise.all(
      uniqueUrls.map(async (url) => {
        try {
          const tex = await Assets.load<Texture>(url);
          this.bgTextures.set(url, tex);
        } catch {
          // Graceful procedural fallback stays visible if offline/missing
        } finally {
          loaded++;
          this.onLoadProgress(0.25 + (loaded / uniqueUrls.length) * 0.75);
        }
      })
    );

    if (!this.mounted) return;

    this.applyPhaseVisuals(PHASES[0]);
    this.setupInputListeners(canvas);
    this.screen = 'MENU';
    this.playState = 'IDLE';
    this.setupMenuShowcase();
    this.onSaveUpdate({ ...this.save });
    this.emitHud();

    app.ticker.add(this.handleTick);
  }

  private initPools(): void {
    const atlas = this.atlas!;

    this.fallingPool = new ObjectPool<FallingEntity>(
      () => {
        const sprite = new Sprite(atlas.items.banana);
        sprite.anchor.set(0.5);
        sprite.visible = false;
        this.entityLayer.addChild(sprite);
        return {
          active: false,
          type: 'banana',
          isPositive: true,
          fromCaquito: false,
          x: 0,
          y: 0,
          prevX: 0,
          prevY: 0,
          vx: 0,
          vy: 0,
          rot: 0,
          vRot: 0,
          radius: 22,
          scale: 0.65,
          bobPhase: 0,
          sprite,
        };
      },
      (item) => {
        item.active = false;
        item.fromCaquito = false;
        item.vx = 0;
        item.vy = 0;
        item.rot = 0;
        item.vRot = 0;
        item.sprite.visible = true;
        item.sprite.alpha = 1;
      },
      28
    );

    this.particlePool = new ObjectPool<ParticleEntity>(
      () => {
        const sprite = new Sprite(atlas.particles.spark);
        sprite.anchor.set(0.5);
        sprite.visible = false;
        this.fxLayer.addChild(sprite);
        return {
          active: false,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          life: 0,
          maxLife: 0.5,
          rot: 0,
          vRot: 0,
          scaleStart: 1,
          scaleEnd: 0,
          gravity: 0,
          sprite,
        };
      },
      (p) => {
        p.active = false;
        p.life = 0;
        p.rot = 0;
        p.sprite.visible = true;
        p.sprite.tint = 0xffffff;
        p.sprite.alpha = 1;
      },
      64
    );

    this.floatTextPool = new ObjectPool<FloatTextEntity>(
      () => {
        const text = new Text({
          text: '+10',
          style: {
            fontFamily: 'Fredoka, Nunito, sans-serif',
            fontSize: 22,
            fontWeight: '700',
            fill: 0xffe066,
            stroke: { color: 0x3b1f0b, width: 5 },
          },
        });
        text.anchor.set(0.5);
        text.visible = false;
        this.floatTextLayer.addChild(text);
        return { active: false, x: 0, y: 0, vy: -60, life: 0, maxLife: 0.85, text };
      },
      (ft) => {
        ft.active = false;
        ft.life = 0;
        ft.text.visible = true;
        ft.text.alpha = 1;
        ft.text.scale.set(1);
      },
      12
    );
  }

  private drawFallbackBackground(topColor: number, bottomColor: number): void {
    this.bgFallback.clear();
    this.bgFallback.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT).fill(topColor);
    this.bgFallback.rect(0, WORLD_HEIGHT * 0.55, WORLD_WIDTH, WORLD_HEIGHT * 0.45).fill(bottomColor);
    this.bgFallback.ellipse(WORLD_WIDTH / 2, GROUND_Y + 30, 320, 95).fill(0x52b788);
  }

  private drawBranches(): void {
    const g = this.branchesGfx;
    g.clear();
    // Main upper canopy branch where Caquito walks & throws objects
    g.moveTo(-24, 178)
      .bezierCurveTo(140, 206, 340, 202, WORLD_WIDTH + 24, 172)
      .stroke({ width: 28, color: 0x3b1f0b, cap: 'round' })
      .moveTo(-24, 178)
      .bezierCurveTo(140, 206, 340, 202, WORLD_WIDTH + 24, 172)
      .stroke({ width: 20, color: 0x7c4824, cap: 'round' })
      .moveTo(-24, 174)
      .bezierCurveTo(140, 200, 340, 196, WORLD_WIDTH + 24, 168)
      .stroke({ width: 7, color: 0xa4683a, cap: 'round' });

    // Little leaf clusters on branch edges
    const leafSpots = [
      [18, 164, 0x4ade80],
      [42, 172, 0x22c55e],
      [90, 184, 0x86efac],
      [392, 180, 0x4ade80],
      [440, 168, 0x22c55e],
      [464, 160, 0x86efac],
    ] as const;
    leafSpots.forEach(([x, y, col]) => {
      g.ellipse(x, y, 18, 9).fill(col).stroke({ width: 2.5, color: 0x1b4332 });
    });

    // Hanging vines framing top corners
    g.moveTo(58, 0).quadraticCurveTo(72, 70, 52, 130).stroke({ width: 4, color: 0x2d6a4f });
    g.moveTo(426, 0).quadraticCurveTo(408, 65, 430, 125).stroke({ width: 4, color: 0x2d6a4f });
  }

  private buildAmbientObjects(): void {
    const atlas = this.atlas!;
    // Fireflies / floating sunlight motes
    for (let i = 0; i < 22; i++) {
      const s = new Sprite(atlas.particles.glow);
      s.anchor.set(0.5);
      const size = 0.22 + Math.random() * 0.35;
      s.scale.set(size);
      s.position.set(Math.random() * WORLD_WIDTH, 110 + Math.random() * (GROUND_Y - 140));
      s.alpha = 0.3 + Math.random() * 0.5;
      this.atmosphereLayer.addChild(s);
      this.ambientDots.push({
        x: s.x,
        y: s.y,
        vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        size,
        sprite: s,
      });
    }

    // Butterflies
    const bColors = [0xfef08a, 0xf9a8d4, 0x7dd3fc, 0xfdba74];
    for (let i = 0; i < 4; i++) {
      const g = new Graphics();
      const col = bColors[i % bColors.length];
      g.ellipse(-5, 0, 6, 4.5).fill(col).stroke({ width: 1.5, color: 0x3b1f0b });
      g.ellipse(5, 0, 6, 4.5).fill(col).stroke({ width: 1.5, color: 0x3b1f0b });
      g.position.set(Math.random() * WORLD_WIDTH, 280 + Math.random() * 320);
      this.atmosphereLayer.addChild(g);
      this.butterflies.push({
        g,
        x: g.x,
        y: g.y,
        vx: (i % 2 === 0 ? 1 : -1) * (24 + Math.random() * 18),
        phase: Math.random() * Math.PI * 2,
        color: col,
      });
    }

    // Wind streaks
    for (let i = 0; i < 10; i++) {
      const g = new Graphics();
      const len = 34 + Math.random() * 44;
      g.moveTo(0, 0).quadraticCurveTo(len * 0.5, -5, len, 0).stroke({ width: 2.5, color: 0xffffff, alpha: 0.45 });
      g.position.set(Math.random() * WORLD_WIDTH, 180 + Math.random() * 480);
      g.visible = false;
      this.foregroundLayer.addChild(g);
      this.windStreaks.push({ g, x: g.x, y: g.y, len, speed: 240 + Math.random() * 110 });
    }
  }

  private applyPhaseVisuals(phase: PhaseConfig): void {
    const tex = this.bgTextures.get(phase.bgUrl);
    if (tex) {
      this.bgSprite.texture = tex;
      this.bgSprite.visible = true;
      // Cover-fit with slight bleed for subtle parallax sway
      const pad = 28;
      const scaleX = (WORLD_WIDTH + pad) / tex.width;
      const scaleY = (WORLD_HEIGHT + pad) / tex.height;
      const scale = Math.max(scaleX, scaleY);
      this.bgSprite.anchor.set(0.5);
      this.bgSprite.scale.set(scale);
      this.bgSprite.position.set(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
      this.bgSprite.tint = phase.biomeTint;
    } else {
      this.bgSprite.visible = false;
      if (phase.isNight) this.drawFallbackBackground(0x1e2952, 0x102a43);
      else if (phase.hasWaterfall) this.drawFallbackBackground(0x38bdf8, 0x0f766e);
      else this.drawFallbackBackground(0x52b788, 0x1b4332);
    }

    this.branchLayer.visible = phase.hasCaquito;
    this.waterfallGfx.visible = phase.hasWaterfall;

    // Tune ambient dots for night fireflies vs daytime motes
    this.ambientDots.forEach((d) => {
      d.sprite.tint = phase.isNight ? 0xa7f3d0 : phase.isFestive ? 0xfef08a : 0xfff8b8;
    });
  }

  private setupMenuShowcase(): void {
    this.clearActiveObjects();
    this.applyPhaseVisuals(PHASES[0]);
    this.branchLayer.visible = true;
    this.partyBunchSprite.visible = false;
    this.playerX = WORLD_WIDTH * 0.5;
    this.playerY = GROUND_Y;
    this.playerFacing = 1;
    this.cacato.setCustomization(this.save.customization);
    this.cacato.setState({ mood: 'idle', bananaFillRatio: 0.6, facing: 1 });
    this.caquito.root.visible = true;
    this.caquitoX = WORLD_WIDTH * 0.72;
    this.caquitoY = 178;
    this.caquito.root.position.set(this.caquitoX, this.caquitoY);
    this.caquito.setHeldTexture(null);
    this.caquito.setState('peek', -1);
    audio.setMusicMode('menu');
  }

  private setupEndingParty(): void {
    this.clearActiveObjects();
    this.applyPhaseVisuals(PHASES[7]);
    this.branchLayer.visible = false;
    this.playerX = WORLD_WIDTH * 0.36;
    this.playerY = GROUND_Y;
    this.cacato.setCustomization(this.save.customization);
    this.cacato.setState({ mood: 'victory', bananaFillRatio: 1, facing: 1 });
    this.caquito.root.visible = true;
    this.caquitoX = WORLD_WIDTH * 0.64;
    this.caquitoY = GROUND_Y;
    this.caquito.root.position.set(this.caquitoX, this.caquitoY);
    this.caquito.setHeldTexture(null);
    this.caquito.setState('celebrate', -1);
    this.partyBunchSprite.visible = true;
    this.partyBunchSprite.position.set(WORLD_WIDTH * 0.5, GROUND_Y - 46);
    this.partyConfettiTimer = 0.05;
    audio.setMusicMode('party');
    audio.playLevelComplete();
  }

  // ---- Input Handling ----

  private handleKeyDown = (e: KeyboardEvent) => {
    audio.unlock();
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
      e.preventDefault();
    }
    this.keys.add(k);

    if ((k === 'escape' || k === 'p') && this.screen === 'PLAYING') {
      if (this.playState === 'RUNNING') this.pauseGame();
      else if (this.playState === 'PAUSED') this.resumeGame();
      return;
    }

    if (k === ' ' || k === 'arrowup' || k === 'w') {
      if (this.screen === 'PLAYING' && this.playState === 'RUNNING') {
        this.triggerJump();
      } else if (this.screen === 'PLAYING' && this.playState === 'DIALOGUE') {
        this.advanceDialogue();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handleVisibilityChange = () => {
    if (document.hidden && this.screen === 'PLAYING' && this.playState === 'RUNNING') {
      this.pauseGame();
    }
  };

  private setupInputListeners(canvas: HTMLCanvasElement): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const toWorldX = (clientX: number): number => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return WORLD_WIDTH / 2;
      const ratio = (clientX - rect.left) / rect.width;
      return Math.max(36, Math.min(WORLD_WIDTH - 36, ratio * WORLD_WIDTH));
    };

    canvas.addEventListener('pointerdown', (e) => {
      audio.unlock();
      if (this.screen !== 'PLAYING' || this.playState !== 'RUNNING') return;
      this.pointerDragging = true;
      this.pointerTargetX = toWorldX(e.clientX);
      canvas.setPointerCapture?.(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.pointerDragging) return;
      if (this.screen !== 'PLAYING' || this.playState !== 'RUNNING') return;
      this.pointerTargetX = toWorldX(e.clientX);
    });

    const endDrag = () => {
      this.pointerDragging = false;
      this.pointerTargetX = null;
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }

  // ---- Public API called by React UI ----

  setScreen(screen: GameScreen): void {
    audio.unlock();
    audio.playClick();
    this.screen = screen;
    if (screen === 'MENU' || screen === 'LEVELS' || screen === 'CUSTOMIZE' || screen === 'ACHIEVEMENTS' || screen === 'SETTINGS') {
      this.playState = 'IDLE';
      this.setupMenuShowcase();
    } else if (screen === 'ENDING_PARTY') {
      this.setupEndingParty();
    }
    this.emitHud();
  }

  startStoryPhase(phaseId: number, skipDialogue = false): void {
    audio.unlock();
    const found = PHASES.find((p) => p.id === phaseId) ?? PHASES[0];
    this.mode = 'story';
    this.currentPhase = found;
    this.infiniteLevel = 1;
    this.beginRun(found.goalBananas, skipDialogue ? [] : found.introDialogue);
  }

  startInfiniteMode(): void {
    audio.unlock();
    this.mode = 'infinite';
    this.infiniteLevel = 1;
    // Infinite starts from lush sunlit grove and escalates seamlessly
    this.currentPhase = {
      ...PHASES[2],
      id: 99,
      name: 'Chuva Infinita',
      subtitle: 'Modo Infinito',
      bgUrl: BG_URLS.bosque,
      biomeTint: 0xffffff,
      hasCaquito: true,
      caquitoMode: 'hopping',
      hazardPool: ['coconut', 'peel', 'branch', 'rotten', 'mud', 'bucket'],
      positiveWeights: { banana: 50, bunch: 24, golden: 11, shield: 5, clock: 4, basket: 3, heart: 3 },
      introDialogue: [],
    };
    this.beginRun(99999, []);
  }

  private beginRun(goal: number, introDialogue: DialogueLine[]): void {
    this.clearActiveObjects();
    this.applyPhaseVisuals(this.currentPhase);
    this.partyBunchSprite.visible = false;

    const diff = DIFFICULTIES[this.save.difficulty];
    this.maxLives = diff.lives;
    this.lives = diff.lives;
    this.score = 0;
    this.bananas = 0;
    this.goalBananas = goal;
    this.combo = 0;
    this.bestComboRun = 0;
    this.comboTimer = 0;
    this.dodgedRun = 0;
    this.goldenRun = 0;
    this.hitsTakenRun = 0;
    this.starsEarned = 0;
    this.newRecord = false;
    this.newlyUnlockedAchievements = [];
    this.elapsedRun = 0;
    this.tutorialDismissTimer = this.currentPhase.tutorialHint ? 6.5 : 0;

    // Reset Cacato
    this.playerX = WORLD_WIDTH / 2;
    this.playerY = GROUND_Y;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerFacing = 1;
    this.isGrounded = true;
    this.invulnTimer = 0;
    this.collectAnimTimer = 0;
    this.wobbleTimer = 0;
    this.slipTimer = 0;
    this.mudTimer = 0;
    this.wetTimer = 0;
    this.shieldTimer = 0;
    this.clockTimer = 0;
    this.basketTimer = 0;
    this.cacato.setCustomization(this.save.customization);
    this.cacato.setState({ mood: 'idle', facing: 1, bananaFillRatio: 0, shield: false, mud: false, wet: false, basketWide: false });

    // Reset Caquito
    this.caquito.root.visible = this.currentPhase.hasCaquito;
    this.caquitoX = WORLD_WIDTH * 0.5;
    this.caquitoY = 186;
    this.caquitoTargetX = WORLD_WIDTH * 0.5;
    this.caquitoState = 'idle';
    this.caquitoTimer = this.currentPhase.hasCaquito ? 1.4 : 99;
    this.caquitoPendingItem = null;
    this.caquitoWavesLeft = 0;
    this.caquito.setHeldTexture(null);
    this.caquito.setState('idle', 1);
    this.caquito.root.position.set(this.caquitoX, this.caquitoY);

    this.bananaTimer = 0.45;
    this.windDir = 0;
    this.keys.clear();
    this.touchLeft = false;
    this.touchRight = false;
    this.pointerDragging = false;
    this.pointerTargetX = null;
    this.screen = 'PLAYING';
    if (this.app && !this.app.ticker.started) {
      this.app.ticker.start();
    }

    audio.setMusicMode(this.currentPhase.isNight ? 'night' : 'play');

    if (introDialogue.length > 0) {
      this.startDialogue(introDialogue, () => {
        this.playState = 'RUNNING';
        this.emitHud();
      });
    } else {
      this.playState = 'RUNNING';
      this.emitHud();
    }
  }

  private startDialogue(lines: DialogueLine[], onDone: () => void): void {
    this.dialogueQueue = lines;
    this.dialogueIndex = 0;
    this.dialogueOnDone = onDone;
    this.playState = 'DIALOGUE';
    this.emitHud();
  }

  advanceDialogue(): void {
    audio.unlock();
    audio.playClick();
    if (this.playState !== 'DIALOGUE') return;
    if (this.dialogueIndex < this.dialogueQueue.length - 1) {
      this.dialogueIndex++;
      this.emitHud();
    } else {
      const done = this.dialogueOnDone;
      this.dialogueOnDone = null;
      this.dialogueQueue = [];
      this.dialogueIndex = 0;
      done?.();
    }
  }

  pauseGame(): void {
    if (this.screen === 'PLAYING' && this.playState === 'RUNNING') {
      this.playState = 'PAUSED';
      this.touchLeft = false;
      this.touchRight = false;
      this.pointerDragging = false;
      this.emitHud();
    }
  }

  resumeGame(): void {
    audio.unlock();
    audio.playClick();
    if (this.screen === 'PLAYING' && this.playState === 'PAUSED') {
      this.playState = 'RUNNING';
      this.emitHud();
    }
  }

  restartRun(): void {
    if (this.mode === 'infinite') {
      this.startInfiniteMode();
    } else {
      this.startStoryPhase(this.currentPhase.id, true);
    }
  }

  setTouchInput(dir: 'left' | 'right', active: boolean): void {
    audio.unlock();
    if (dir === 'left') this.touchLeft = active;
    else this.touchRight = active;
  }

  triggerJump(): void {
    audio.unlock();
    if (this.screen !== 'PLAYING' || this.playState !== 'RUNNING') return;
    if (this.isGrounded) {
      this.isGrounded = false;
      this.playerVy = -515;
      audio.playJump();
      this.spawnBurst(this.playerX, GROUND_Y, 5, this.atlas!.particles.leaf, 0x86efac, 90);
    }
  }

  updateSave(mutator: (draft: SaveData) => void): void {
    mutator(this.save);
    sanitizeCustomization(this.save);
    persistSaveData(this.save);
    audio.applySettings(this.save.settings);
    this.cacato.setCustomization(this.save.customization);
    if (this.app) {
      this.app.renderer.resolution = this.getDprCap(this.save.settings.graphicsQuality);
    }
    this.onSaveUpdate({ ...this.save });
    this.emitHud();
  }

  toggleMuteAll(): void {
    audio.unlock();
    const anyOn = this.save.settings.musicEnabled || this.save.settings.sfxEnabled;
    this.updateSave((s) => {
      s.settings.musicEnabled = !anyOn;
      s.settings.sfxEnabled = !anyOn;
    });
  }

  // ---- Main Ticker Loop ----

  private handleTick = () => {
    if (!this.app) return;
    const rawDt = this.app.ticker.deltaMS / 1000;
    const dt = Math.min(rawDt, 0.05); // clamp dt so tab resumes never jump!
    this.worldTime += dt;

    // Gentle screen shake decay
    if (this.shakeTimer > 0 && !this.save.settings.reduceMotion) {
      this.shakeTimer -= dt;
      const mag = this.shakeIntensity * (this.shakeTimer / 0.22);
      this.app.stage.position.set((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    } else {
      this.app.stage.position.set(0, 0);
    }

    this.updateAmbient(dt);

    if (this.screen === 'MENU' || this.screen === 'LEVELS' || this.screen === 'CUSTOMIZE' || this.screen === 'ACHIEVEMENTS' || this.screen === 'SETTINGS') {
      this.updateMenuShowcase(dt);
    } else if (this.screen === 'ENDING_PARTY') {
      this.updateEndingParty(dt);
    } else if (this.screen === 'PLAYING') {
      if (this.playState === 'RUNNING') {
        this.updateGameplay(dt);
      } else if (this.playState === 'DIALOGUE') {
        this.cacato.update(dt);
        this.caquito.update(dt);
        this.cacato.root.position.set(this.playerX, this.playerY);
        this.updateGroundShadow();
      } else if (this.playState === 'LEVEL_COMPLETE') {
        this.cacato.update(dt);
        this.caquito.update(dt);
        this.updateParticlesAndTexts(dt);
      }
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08 && this.screen === 'PLAYING' && this.playState === 'RUNNING') {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  };

  private updateAmbient(dt: number): void {
    const quality = this.save.settings.graphicsQuality;
    const reduce = this.save.settings.reduceMotion;

    // Subtle parallax background shift following Cacato
    if (!reduce && this.bgSprite.visible) {
      const offsetRatio = (this.playerX - WORLD_WIDTH / 2) / (WORLD_WIDTH / 2);
      const targetX = WORLD_WIDTH / 2 - offsetRatio * 10;
      this.bgSprite.x += (targetX - this.bgSprite.x) * Math.min(1, dt * 4);
    }

    // Waterfall shimmer animation (Fase 4)
    if (this.waterfallGfx.visible && !reduce) {
      const g = this.waterfallGfx;
      g.clear();
      const stripes = quality === 'low' ? 3 : 6;
      for (let i = 0; i < stripes; i++) {
        const sx = 178 + i * 24;
        const offset = ((this.worldTime * (130 + i * 16) + i * 90) % 440);
        g.roundRect(sx, 140 + offset, 6, 46, 3).fill({ color: 0xe0f7ff, alpha: 0.35 });
      }
      // Mist puffs at bottom
      const mistAlpha = 0.14 + Math.sin(this.worldTime * 2) * 0.04;
      g.ellipse(240, 560, 120, 32).fill({ color: 0xffffff, alpha: mistAlpha });
    }

    // Ambient fireflies / sun motes
    const maxDots = quality === 'low' ? 6 : quality === 'balanced' ? 14 : this.ambientDots.length;
    for (let i = 0; i < this.ambientDots.length; i++) {
      const d = this.ambientDots[i];
      if (i >= maxDots) {
        d.sprite.visible = false;
        continue;
      }
      d.sprite.visible = true;
      if (!reduce) {
        d.x += (d.vx + Math.sin(this.worldTime + d.phase) * 10 + this.windDir * 12) * dt;
        d.y += d.vy * dt;
        if (d.y < 60) {
          d.y = GROUND_Y - 30;
          d.x = Math.random() * WORLD_WIDTH;
        }
        if (d.x < -10) d.x = WORLD_WIDTH + 10;
        if (d.x > WORLD_WIDTH + 10) d.x = -10;
      }
      d.sprite.position.set(d.x, d.y);
      const pulse = this.currentPhase.isNight
        ? 0.45 + Math.sin(this.worldTime * 2.5 + d.phase) * 0.35
        : 0.25 + Math.sin(this.worldTime * 1.4 + d.phase) * 0.15;
      d.sprite.alpha = Math.max(0.1, pulse);
    }

    // Butterflies
    const maxButterflies = quality === 'low' ? 1 : quality === 'balanced' ? 2 : this.butterflies.length;
    for (let i = 0; i < this.butterflies.length; i++) {
      const b = this.butterflies[i];
      b.g.visible = i < maxButterflies && !this.currentPhase.isNight;
      if (!b.g.visible) continue;
      if (!reduce) {
        b.x += b.vx * dt;
        b.y += Math.sin(this.worldTime * 3.2 + b.phase) * 18 * dt;
        if (b.x > WORLD_WIDTH + 24) b.x = -24;
        if (b.x < -24) b.x = WORLD_WIDTH + 24;
      }
      b.g.position.set(b.x, b.y);
      b.g.scale.x = 0.45 + Math.abs(Math.sin(this.worldTime * 14 + b.phase)) * 0.65;
    }

    // Wind streaks
    const showWind = this.currentPhase.hasWind && this.screen === 'PLAYING' && !reduce;
    for (let i = 0; i < this.windStreaks.length; i++) {
      const ws = this.windStreaks[i];
      ws.g.visible = showWind && (quality !== 'low' || i % 2 === 0);
      if (!ws.g.visible) continue;
      const dir = Math.sign(this.windDir) || 1;
      ws.x += dir * ws.speed * (0.4 + Math.abs(this.windDir) * 0.8) * dt;
      if (dir > 0 && ws.x > WORLD_WIDTH + ws.len) {
        ws.x = -ws.len;
        ws.y = 180 + Math.random() * 480;
      } else if (dir < 0 && ws.x < -ws.len) {
        ws.x = WORLD_WIDTH + ws.len;
        ws.y = 180 + Math.random() * 480;
      }
      ws.g.position.set(ws.x, ws.y);
    }
  }

  private updateMenuShowcase(dt: number): void {
    // Gentle lively animation behind menus
    this.playerX = WORLD_WIDTH * 0.5 + Math.sin(this.worldTime * 0.85) * 90;
    this.playerFacing = Math.cos(this.worldTime * 0.85) >= 0 ? 1 : -1;
    this.cacato.setState({ mood: 'walk', speedRatio: 0.45, facing: this.playerFacing, bananaFillRatio: 0.65 });
    this.cacato.root.position.set(this.playerX, GROUND_Y);
    this.cacato.update(dt);
    this.updateGroundShadow();

    this.caquitoX = WORLD_WIDTH * 0.5 + Math.sin(this.worldTime * 0.6 + 1.2) * 120;
    this.caquito.root.position.set(this.caquitoX, 184);
    this.caquito.setState(Math.sin(this.worldTime * 0.7) > 0.3 ? 'laugh' : 'peek', this.playerX > this.caquitoX ? 1 : -1);
    this.caquito.update(dt);

    // Occasional falling banana on title background
    this.menuDemoTimer -= dt;
    if (this.menuDemoTimer <= 0 && !this.save.settings.reduceMotion) {
      this.menuDemoTimer = 1.6;
      this.spawnParticle(
        60 + Math.random() * (WORLD_WIDTH - 120),
        -10,
        (Math.random() - 0.5) * 20,
        85,
        this.atlas!.particles.leaf,
        0x4ade80,
        6.5,
        0.75,
        0.65,
        0,
        1.8
      );
    }
    this.updateParticlesAndTexts(dt);
  }

  private updateEndingParty(dt: number): void {
    this.cacato.update(dt);
    this.caquito.update(dt);
    this.partyBunchSprite.position.y = GROUND_Y - 46 - Math.abs(Math.sin(this.worldTime * 4)) * 12;
    this.partyBunchSprite.rotation = Math.sin(this.worldTime * 3) * 0.14;
    this.cacato.root.position.set(WORLD_WIDTH * 0.34, GROUND_Y);
    this.caquito.root.position.set(WORLD_WIDTH * 0.66, GROUND_Y);
    this.groundShadow.clear();
    this.groundShadow.ellipse(WORLD_WIDTH * 0.34, GROUND_Y + 4, 34, 9).fill({ color: 0x000000, alpha: 0.22 });
    this.groundShadow.ellipse(WORLD_WIDTH * 0.66, GROUND_Y + 4, 28, 8).fill({ color: 0x000000, alpha: 0.22 });

    this.partyConfettiTimer -= dt;
    if (this.partyConfettiTimer <= 0 && !this.save.settings.reduceMotion) {
      this.partyConfettiTimer = 0.28;
      const colors = [0xfacc15, 0x4ade80, 0xfb7185, 0x38bdf8, 0xc084fc];
      for (let i = 0; i < 4; i++) {
        this.spawnParticle(
          20 + Math.random() * (WORLD_WIDTH - 40),
          -12,
          (Math.random() - 0.5) * 60,
          110 + Math.random() * 60,
          this.atlas!.particles.confetti,
          colors[Math.floor(Math.random() * colors.length)],
          4.5,
          0.95,
          0.8,
          20,
          4
        );
      }
    }
    this.updateParticlesAndTexts(dt);
  }

  private updateGameplay(dt: number): void {
    this.elapsedRun += dt;
    const diff = DIFFICULTIES[this.save.difficulty];

    // Escalate infinite mode gently every 18 bananas
    if (this.mode === 'infinite') {
      const level = 1 + Math.floor(this.bananas / 18);
      if (level !== this.infiniteLevel) {
        this.infiniteLevel = level;
        this.spawnFloatText(WORLD_WIDTH / 2, 260, `Nível ${level}!`, 0xffe066);
        audio.playPowerup();
      }
      this.currentPhase.hasWind = this.infiniteLevel >= 4;
      this.currentPhase.windStrength = this.infiniteLevel >= 4 ? Math.min(72, 32 + this.infiniteLevel * 5) : 0;
      this.currentPhase.caquitoMode = this.infiniteLevel >= 3 ? 'agile' : 'hopping';
    }

    // Wind oscillation
    if (this.currentPhase.hasWind) {
      this.windPhase += dt * 0.55;
      this.windDir = Math.sin(this.windPhase) * 1.0;
    } else {
      this.windDir = 0;
    }

    // Timers
    if (this.tutorialDismissTimer > 0) this.tutorialDismissTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.collectAnimTimer > 0) this.collectAnimTimer -= dt;
    if (this.wobbleTimer > 0) this.wobbleTimer -= dt;
    if (this.slipTimer > 0) this.slipTimer -= dt;
    if (this.mudTimer > 0) this.mudTimer -= dt;
    if (this.wetTimer > 0) this.wetTimer -= dt;
    if (this.shieldTimer > 0) this.shieldTimer -= dt;
    if (this.clockTimer > 0) this.clockTimer -= dt;
    if (this.basketTimer > 0) this.basketTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    const timeScale = this.clockTimer > 0 ? 0.48 : 1.0;

    // 1. Update Cacato movement
    this.updatePlayer(dt);

    // 2. Update Caquito branch AI & throwing
    if (this.currentPhase.hasCaquito) {
      this.updateCaquito(dt, diff.speedMult, diff.throwRateMult, timeScale);
    }

    // 3. Spawn positive bananas & power-ups
    this.bananaTimer -= dt;
    if (this.bananaTimer <= 0) {
      this.spawnPositiveItem(diff.speedMult, diff.powerupMult);
      const [minI, maxI] = this.currentPhase.bananaInterval;
      const infMult = this.mode === 'infinite' ? Math.max(0.62, 1 - (this.infiniteLevel - 1) * 0.05) : 1;
      this.bananaTimer = (minI + Math.random() * (maxI - minI)) * infMult;
    }

    // 4. Update falling items & swept collisions
    this.updateFallingItems(dt, timeScale, diff.scoreMult);

    // 5. Update particles & floating texts
    this.updateParticlesAndTexts(dt);
  }

  private updatePlayer(dt: number): void {
    const moveLeft = this.keys.has('arrowleft') || this.keys.has('a') || this.touchLeft;
    const moveRight = this.keys.has('arrowright') || this.keys.has('d') || this.touchRight;

    const baseSpeed = 345;
    const speedFactor = this.mudTimer > 0 ? 0.56 : 1.0;
    const maxSpeed = baseSpeed * speedFactor;

    let desiredVx = 0;
    if (moveLeft && !moveRight) {
      desiredVx = -maxSpeed;
      this.pointerTargetX = null;
    } else if (moveRight && !moveLeft) {
      desiredVx = maxSpeed;
      this.pointerTargetX = null;
    } else if (this.pointerTargetX !== null) {
      const dx = this.pointerTargetX - this.playerX;
      if (Math.abs(dx) > 4) {
        desiredVx = Math.max(-maxSpeed * 1.15, Math.min(maxSpeed * 1.15, dx * 9.5));
      }
    }

    // Slippery acceleration when banana peel is active!
    const accel = this.slipTimer > 0 ? 2.4 : 18.0;
    this.playerVx += (desiredVx - this.playerVx) * Math.min(1, dt * accel);
    this.playerX += this.playerVx * dt;

    // Clamp to playable arena
    const minX = 40;
    const maxX = WORLD_WIDTH - 40;
    if (this.playerX < minX) {
      this.playerX = minX;
      this.playerVx = 0;
    } else if (this.playerX > maxX) {
      this.playerX = maxX;
      this.playerVx = 0;
    }

    if (Math.abs(this.playerVx) > 18) {
      this.playerFacing = this.playerVx > 0 ? 1 : -1;
    }

    // Vertical jump physics
    if (!this.isGrounded) {
      this.playerVy += 1320 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY >= GROUND_Y) {
        this.playerY = GROUND_Y;
        this.playerVy = 0;
        this.isGrounded = true;
      }
    }

    // Pick expressive mood
    let mood: CacatoMood = 'idle';
    if (this.wobbleTimer > 0) mood = 'wobble';
    else if (this.slipTimer > 0) mood = 'slip';
    else if (this.wetTimer > 0) mood = 'wet';
    else if (!this.isGrounded) mood = 'jump';
    else if (this.collectAnimTimer > 0) mood = 'collect';
    else if (Math.abs(this.playerVx) > 190) mood = 'run';
    else if (Math.abs(this.playerVx) > 25) mood = 'walk';

    const fillRatio = this.mode === 'infinite' ? Math.min(1, (this.bananas % 20) / 20) : Math.min(1, this.bananas / Math.max(1, this.goalBananas));

    this.cacato.setState({
      mood,
      facing: this.playerFacing,
      speedRatio: Math.min(1, Math.abs(this.playerVx) / baseSpeed),
      basketWide: this.basketTimer > 0,
      bananaFillRatio: fillRatio,
      shield: this.shieldTimer > 0,
      mud: this.mudTimer > 0,
      wet: this.wetTimer > 0,
    });

    // Blink gently during invulnerability
    if (this.invulnTimer > 0 && !this.save.settings.reduceMotion) {
      this.cacato.root.alpha = Math.floor(this.invulnTimer * 14) % 2 === 0 ? 0.55 : 1;
    } else {
      this.cacato.root.alpha = 1;
    }

    this.cacato.root.position.set(this.playerX, this.playerY);
    this.cacato.update(dt);
    this.updateGroundShadow();
  }

  private updateGroundShadow(): void {
    const height = Math.max(0, GROUND_Y - this.playerY);
    const scale = Math.max(0.45, 1 - height / 260);
    this.groundShadow.clear();
    this.groundShadow
      .ellipse(this.playerX, GROUND_Y + 4, 34 * scale, 9 * scale)
      .fill({ color: 0x1a0f06, alpha: 0.28 * scale });
  }

  private updateCaquito(dt: number, speedMult: number, throwRateMult: number, timeScale: number): void {
    this.caquitoTimer -= dt * (0.65 + timeScale * 0.35);

    // Move smoothly along upper branch
    if (this.caquitoState === 'move') {
      const dx = this.caquitoTargetX - this.caquitoX;
      const moveSpeed = this.currentPhase.caquitoMode === 'agile' || this.currentPhase.caquitoMode === 'waves' ? 210 : 145;
      if (Math.abs(dx) < 8) {
        this.caquitoX = this.caquitoTargetX;
        this.beginCaquitoWindup();
      } else {
        this.caquitoX += Math.sign(dx) * moveSpeed * dt;
        this.caquito.setState('walk', Math.sign(dx));
      }
    } else if (this.caquitoState === 'idle' || this.caquitoState === 'hang') {
      if (this.caquitoTimer <= 0) {
        if (this.currentPhase.caquitoMode === 'peek_fixed') {
          this.caquitoTargetX = this.caquitoPerches[1 + Math.floor(Math.random() * 3)];
          this.caquitoState = 'move';
        } else {
          // Pick a different perch
          const options = this.caquitoPerches.filter((px) => Math.abs(px - this.caquitoX) > 40);
          this.caquitoTargetX = options[Math.floor(Math.random() * options.length)] ?? WORLD_WIDTH / 2;
          this.caquitoState = 'move';
        }
      }
    } else if (this.caquitoState === 'windup') {
      if (this.caquitoTimer <= 0) {
        this.executeCaquitoThrow(speedMult);
      }
    } else if (this.caquitoState === 'throw') {
      if (this.caquitoTimer <= 0) {
        if (this.caquitoWavesLeft > 0) {
          this.caquitoWavesLeft--;
          this.beginCaquitoWindup(0.45);
        } else {
          const [minT, maxT] = this.currentPhase.throwInterval;
          const infBoost = this.mode === 'infinite' ? Math.max(0.58, 1 - (this.infiniteLevel - 1) * 0.06) : 1;
          this.caquitoTimer = (minT + Math.random() * (maxT - minT)) * throwRateMult * infBoost;
          const doHang = Math.random() < 0.22;
          this.caquitoState = doHang ? 'hang' : 'idle';
          this.caquito.setState(doHang ? 'hang' : 'peek', this.playerX > this.caquitoX ? 1 : -1);
        }
      }
    } else if (this.caquitoState === 'laugh' || this.caquitoState === 'surprised') {
      if (this.caquitoTimer <= 0) {
        this.caquitoState = 'idle';
        this.caquito.setState('peek', this.playerX > this.caquitoX ? 1 : -1);
      }
    }

    // Subtle branch curve follow
    const norm = (this.caquitoX - WORLD_WIDTH / 2) / (WORLD_WIDTH / 2);
    this.caquitoY = 192 - norm * norm * 16;
    this.caquito.root.position.set(this.caquitoX, this.caquitoY);
    this.caquito.update(dt);
  }

  private beginCaquitoWindup(customDuration?: number): void {
    const pool = this.currentPhase.hazardPool;
    if (pool.length === 0) {
      this.caquitoState = 'idle';
      this.caquitoTimer = 1.4;
      return;
    }

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    // Aim near player or random corridor while guaranteeing safe passage
    const aimPlayer = Math.random() < 0.62;
    const desiredTarget = aimPlayer
      ? this.playerX + (Math.random() - 0.5) * 90
      : 60 + Math.random() * (WORLD_WIDTH - 120);

    const activeTargets = this.activeItems
      .filter((it) => !it.isPositive)
      .map((it) => {
        const remainingY = Math.max(0, GROUND_Y - it.y);
        const t = remainingY / Math.max(60, it.vy);
        return { targetX: it.x + it.vx * t, timeToGround: t };
      });

    const estVy = this.currentPhase.fallSpeed * DIFFICULTIES[this.save.difficulty].speedMult * 1.05;
    const estTime = (GROUND_Y - this.caquitoY) / estVy;
    const safeTarget = findSafeHazardTargetX(desiredTarget, activeTargets, estTime);

    if (safeTarget === null) {
      // Wait gracefully so we never create an impossible wall
      this.caquitoState = 'idle';
      this.caquitoTimer = 0.7;
      this.caquito.setState('peek', this.playerX > this.caquitoX ? 1 : -1);
      return;
    }

    this.caquitoPendingItem = chosen;
    this.caquitoPendingTargetX = safeTarget;
    this.caquitoState = 'windup';
    this.caquitoTimer = customDuration ?? 0.58; // Clear telegraph!
    this.caquito.setHeldTexture(this.atlas!.items[chosen]);
    this.caquito.setState('windup', safeTarget >= this.caquitoX ? 1 : -1);
  }

  private executeCaquitoThrow(speedMult: number): void {
    const itemType = this.caquitoPendingItem;
    this.caquitoPendingItem = null;
    this.caquito.setHeldTexture(null);

    if (itemType) {
      const entity = this.fallingPool.acquire();
      entity.active = true;
      entity.type = itemType;
      entity.isPositive = false;
      entity.fromCaquito = true;
      entity.x = this.caquitoX + (this.caquitoPendingTargetX >= this.caquitoX ? 16 : -16);
      entity.y = this.caquitoY - 22;
      entity.prevX = entity.x;
      entity.prevY = entity.y;

      const baseVy = this.currentPhase.fallSpeed * speedMult * (itemType === 'stone' ? 1.18 : itemType === 'bucket' ? 0.94 : 1.05);
      const infBoost = this.mode === 'infinite' ? 1 + (this.infiniteLevel - 1) * 0.05 : 1;
      entity.vy = baseVy * infBoost;
      const travelTime = Math.max(0.55, (GROUND_Y - entity.y) / entity.vy);
      entity.vx = (this.caquitoPendingTargetX - entity.x) / travelTime;
      entity.vx = Math.max(-135, Math.min(135, entity.vx));

      entity.radius = NEGATIVE_INFO[itemType].radius;
      entity.scale = 0.62;
      entity.vRot = itemType === 'peel' || itemType === 'branch' ? (Math.random() < 0.5 ? -3.4 : 3.4) : 1.4;
      entity.sprite.texture = this.atlas!.items[itemType];
      entity.sprite.scale.set(entity.scale);
      entity.sprite.position.set(entity.x, entity.y);
      this.activeItems.push(entity);

      audio.playThrow();
      if (Math.random() < 0.35) audio.playCaquitoLaugh();
    }

    // Wave chance in Fase 8 / high infinite levels
    if (this.currentPhase.caquitoMode === 'waves' && this.caquitoWavesLeft === 0 && Math.random() < 0.32) {
      this.caquitoWavesLeft = 1;
    }

    this.caquitoState = 'throw';
    this.caquitoTimer = 0.34;
    this.caquito.setState('throw', this.caquitoPendingTargetX >= this.caquitoX ? 1 : -1);
  }

  private spawnPositiveItem(speedMult: number, powerupMult: number): void {
    const weights = adjustPowerupWeights(
      this.currentPhase.positiveWeights,
      powerupMult,
      this.lives < this.maxLives
    );
    const type = pickWeightedItem<PositiveItemType>(weights);
    const entity = this.fallingPool.acquire();
    entity.active = true;
    entity.type = type;
    entity.isPositive = true;
    entity.fromCaquito = false;
    entity.x = 46 + Math.random() * (WORLD_WIDTH - 92);
    entity.y = -32;
    entity.prevX = entity.x;
    entity.prevY = entity.y;

    const infBoost = this.mode === 'infinite' ? 1 + (this.infiniteLevel - 1) * 0.045 : 1;
    entity.vy = this.currentPhase.fallSpeed * speedMult * infBoost * (0.88 + Math.random() * 0.28);
    entity.vx = (Math.random() - 0.5) * this.currentPhase.angledMaxVx;
    entity.radius = POSITIVE_INFO[type].radius;
    entity.scale = type === 'bunch' ? 0.72 : type === 'golden' ? 0.68 : 0.62;
    entity.bobPhase = Math.random() * Math.PI * 2;
    entity.vRot = type === 'banana' || type === 'golden' ? (Math.random() - 0.5) * 1.4 : 0;
    entity.sprite.texture = this.atlas!.items[type];
    entity.sprite.scale.set(entity.scale);
    entity.sprite.position.set(entity.x, entity.y);
    this.activeItems.push(entity);
  }

  private updateFallingItems(dt: number, timeScale: number, scoreMult: number): void {
    const basketHalfW = this.basketTimer > 0 ? 54 : 36;
    const basketBox = {
      x: this.playerX - basketHalfW,
      y: this.playerY + this.cacato.getBasketOffsetY() - 20,
      w: basketHalfW * 2,
      h: 44,
    };
    const bodyBox = {
      x: this.playerX - 24,
      y: this.playerY - 62,
      w: 48,
      h: 62,
    };

    const windAccel = this.currentPhase.hasWind ? this.windDir * this.currentPhase.windStrength : 0;

    for (let i = this.activeItems.length - 1; i >= 0; i--) {
      const it = this.activeItems[i];
      it.prevX = it.x;
      it.prevY = it.y;

      it.x += (it.vx + windAccel) * dt * timeScale;
      it.y += it.vy * dt * timeScale;
      it.rot += it.vRot * dt * timeScale;

      // Soft wall bounce so wind/angles keep items readable inside arena
      if (it.x < 28) {
        it.x = 28;
        it.vx = Math.abs(it.vx) * 0.75;
      } else if (it.x > WORLD_WIDTH - 28) {
        it.x = WORLD_WIDTH - 28;
        it.vx = -Math.abs(it.vx) * 0.75;
      }

      it.sprite.position.set(it.x, it.y);
      it.sprite.rotation = it.rot;

      // Gentle golden aura twinkle
      if (it.type === 'golden') {
        const pulse = it.scale * (1 + Math.sin(this.worldTime * 8 + it.bobPhase) * 0.08);
        it.sprite.scale.set(pulse);
      }

      // Check collision
      const targetBox = it.isPositive ? basketBox : bodyBox;
      if (sweptCircleIntersectsAABB(it.prevX, it.prevY, it.x, it.y, it.radius * 0.85, targetBox)) {
        const hitType = it.type;
        const hitPositive = it.isPositive;
        const hitX = it.x;
        const hitY = it.y;
        this.releaseItemAt(i);
        if (hitPositive) {
          this.handlePositiveCollect(hitType as PositiveItemType, hitX, hitY, scoreMult);
        } else {
          this.handleNegativeHit(hitType as NegativeItemType, hitX, hitY);
        }
        // Stop iterating immediately if phase completed or game ended (activeItems was cleared)
        if (this.playState !== 'RUNNING') {
          return;
        }
        continue;
      }

      // Reached ground
      if (it.y > GROUND_Y + 38) {
        if (!it.isPositive && it.fromCaquito) {
          this.dodgedRun++;
          this.save.stats.totalDodged++;
          if (Math.random() < 0.25 && this.caquitoState === 'idle') {
            this.caquitoState = 'surprised';
            this.caquitoTimer = 0.65;
            this.caquito.setState('surprised', this.playerX > this.caquitoX ? 1 : -1);
          }
        } else if (it.isPositive && (it.type === 'banana' || it.type === 'bunch' || it.type === 'golden')) {
          this.combo = 0;
        }
        this.releaseItemAt(i);
      }
    }
  }

  private handlePositiveCollect(type: PositiveItemType, x: number, y: number, scoreMult: number): void {
    const info = POSITIVE_INFO[type];

    this.collectAnimTimer = 0.25;

    if (type === 'banana' || type === 'bunch' || type === 'golden') {
      this.combo++;
      this.bestComboRun = Math.max(this.bestComboRun, this.combo);
      this.save.stats.maxCombo = Math.max(this.save.stats.maxCombo, this.combo);
      this.comboTimer = 2.6;

      const pts = computeCollectScore(info.points, this.combo, scoreMult);
      this.score += pts;
      this.bananas += info.bananaCount;
      this.save.stats.totalBananas += info.bananaCount;
      if (type === 'golden') {
        this.goldenRun++;
        this.save.stats.totalGolden++;
      }
      if (this.mode === 'infinite') {
        this.save.stats.infiniteBananas += info.bananaCount;
      }

      if (type === 'golden') {
        audio.playGolden();
        this.spawnBurst(x, y, 12, this.atlas!.particles.star, 0xfde047, 170);
        this.spawnFloatText(x, y - 16, `+${pts} ★`, 0xffe066);
      } else if (type === 'bunch') {
        audio.playBunch();
        this.spawnBurst(x, y, 9, this.atlas!.particles.spark, 0xfef08a, 140);
        this.spawnFloatText(x, y - 16, `+${pts}`, 0xfef08a);
      } else {
        audio.playBanana(this.combo);
        this.spawnBurst(x, y, 5, this.atlas!.particles.spark, 0xfff59d, 100);
        const comboSuffix = this.combo >= 4 ? ` x${this.combo}` : '';
        this.spawnFloatText(x, y - 14, `+${pts}${comboSuffix}`, 0xfff3a0);
      }

      if (this.mode === 'story' && this.bananas >= this.goalBananas) {
        this.completePhase();
        return;
      }
    } else if (type === 'heart') {
      audio.playPowerup();
      if (this.lives < this.maxLives) {
        this.lives++;
        this.spawnFloatText(x, y - 14, '+1 Vida!', 0xff8fab);
      } else {
        this.score += 30;
        this.spawnFloatText(x, y - 14, '+30', 0xff8fab);
      }
      this.spawnBurst(x, y, 8, this.atlas!.particles.star, 0xfb7185, 130);
    } else if (type === 'shield') {
      audio.playPowerup();
      this.shieldTimer = this.shieldDur;
      this.score += 20;
      this.spawnFloatText(x, y - 16, 'Escudo!', 0x7dd3fc);
      this.spawnBurst(x, y, 10, this.atlas!.particles.spark, 0x38bdf8, 150);
    } else if (type === 'clock') {
      audio.playPowerup();
      this.clockTimer = this.clockDur;
      this.score += 20;
      this.spawnFloatText(x, y - 16, 'Tempo Lento!', 0xd8b4fe);
      this.spawnBurst(x, y, 10, this.atlas!.particles.star, 0xc4b5fd, 140);
    } else if (type === 'basket') {
      audio.playPowerup();
      this.basketTimer = this.basketDur;
      this.score += 20;
      this.spawnFloatText(x, y - 16, 'Cesta Gigante!', 0xfde047);
      this.spawnBurst(x, y, 10, this.atlas!.particles.star, 0xfacc15, 140);
    }

    // Unlock first banana achievement gently in real time
    const newly = evaluateAchievements(this.save);
    if (newly.length > 0) {
      this.newlyUnlockedAchievements.push(...newly);
      persistSaveData(this.save);
    }
  }

  private handleNegativeHit(type: NegativeItemType, x: number, y: number): void {
    // Shield protects from any mischief!
    if (this.shieldTimer > 0) {
      this.shieldTimer = 0;
      this.invulnTimer = 1.0;
      audio.playShieldBlock();
      this.spawnBurst(x, y, 12, this.atlas!.particles.droplet, 0x7dd3fc, 160);
      this.spawnFloatText(this.playerX, this.playerY - 78, 'Bloqueado!', 0x7dd3fc);
      return;
    }

    if (this.invulnTimer > 0 && (type === 'coconut' || type === 'stone')) {
      return;
    }

    // Caquito laughs playfully on a hit!
    if (this.caquitoState !== 'windup') {
      this.caquitoState = 'laugh';
      this.caquitoTimer = 0.9;
      this.caquito.setState('laugh', this.playerX > this.caquitoX ? 1 : -1);
    }

    if (type === 'coconut' || type === 'stone') {
      this.lives = Math.max(0, this.lives - 1);
      this.hitsTakenRun++;
      this.combo = 0;
      this.wobbleTimer = 0.8;
      this.invulnTimer = 1.5;
      this.triggerShake(7, 0.22);
      audio.playBonk();
      this.spawnBurst(x, y, 10, this.atlas!.particles.star, 0xfde047, 150);
      this.spawnFloatText(this.playerX, this.playerY - 76, type === 'coconut' ? 'Cocada!' : 'Ai!', 0xfca5a5);

      if (this.lives <= 0) {
        this.triggerGameOver();
        return;
      }
    } else if (type === 'peel') {
      this.slipTimer = this.slipDur;
      this.playerVx = (this.playerFacing >= 0 ? 1 : -1) * 280;
      audio.playSlip();
      this.spawnBurst(x, y, 7, this.atlas!.particles.spark, 0xfde047, 110);
      this.spawnFloatText(this.playerX, this.playerY - 76, 'Escorregou!', 0xfef08a);
    } else if (type === 'branch') {
      this.wobbleTimer = 0.55;
      this.combo = 0;
      this.triggerShake(4, 0.16);
      audio.playBonk();
      this.spawnBurst(x, y, 8, this.atlas!.particles.leaf, 0x4ade80, 130);
      this.spawnFloatText(this.playerX, this.playerY - 76, 'Que galho!', 0x86efac);
    } else if (type === 'rotten') {
      this.score = clampScore(this.score - 25);
      this.combo = 0;
      this.wobbleTimer = 0.45;
      audio.playBonk();
      this.spawnBurst(x, y, 8, this.atlas!.particles.spark, 0xa855f7, 110);
      this.spawnFloatText(this.playerX, this.playerY - 76, '-25 pts', 0xd8b4fe);
    } else if (type === 'mud') {
      this.mudTimer = this.mudDur;
      audio.playSplash();
      this.spawnBurst(x, y, 9, this.atlas!.particles.droplet, 0x7c4824, 120);
      this.spawnFloatText(this.playerX, this.playerY - 76, 'Lama!', 0xd6a87c);
    } else if (type === 'bucket') {
      this.wetTimer = this.wetDur;
      audio.playSplash();
      this.spawnBurst(x, y, 14, this.atlas!.particles.droplet, 0x38bdf8, 175);
      this.spawnFloatText(this.playerX, this.playerY - 76, 'Tchibum!', 0x7dd3fc);
    }
  }

  private completePhase(): void {
    this.playState = 'LEVEL_COMPLETE';
    this.clearFallingItemsOnly();
    this.keys.clear();
    this.touchLeft = false;
    this.touchRight = false;
    this.pointerDragging = false;
    this.pointerTargetX = null;
    this.caquitoPendingItem = null;
    this.caquito.setHeldTexture(null);

    this.starsEarned = calculateStars(this.lives, this.maxLives, this.bestComboRun);

    const pid = this.currentPhase.id;
    const prev = this.save.phases[pid];
    this.newRecord = !prev || this.score > prev.bestScore;

    this.save.phases[pid] = {
      completed: true,
      stars: Math.max(prev?.stars ?? 0, this.starsEarned),
      bestScore: Math.max(prev?.bestScore ?? 0, this.score),
    };

    if (pid >= this.save.highestUnlockedPhase && pid < PHASES.length) {
      this.save.highestUnlockedPhase = pid + 1;
    }

    if (this.currentPhase.hasCaquito && this.hitsTakenRun === 0) {
      this.save.stats.noHitLevel = true;
    }
    if (pid === 8) {
      this.save.stats.allLevelsDone = true;
    }

    const newly = evaluateAchievements(this.save);
    this.newlyUnlockedAchievements = Array.from(new Set([...this.newlyUnlockedAchievements, ...newly]));
    persistSaveData(this.save);
    this.onSaveUpdate({ ...this.save });

    this.cacato.setState({ mood: 'celebrate', bananaFillRatio: 1 });
    this.caquito.setState('celebrate', this.playerX > this.caquitoX ? 1 : -1);
    audio.playLevelComplete();
    this.spawnConfettiBurst(this.save.settings.reduceMotion ? 10 : 32);

    this.emitHud();
  }

  private triggerGameOver(): void {
    this.playState = 'GAME_OVER';
    this.clearFallingItemsOnly();
    this.keys.clear();
    this.touchLeft = false;
    this.touchRight = false;
    this.pointerDragging = false;
    this.pointerTargetX = null;
    this.caquitoPendingItem = null;
    this.caquito.setHeldTexture(null);

    if (this.mode === 'infinite') {
      if (this.score > this.save.stats.infiniteBest) {
        this.save.stats.infiniteBest = this.score;
        this.newRecord = true;
      }
      const newly = evaluateAchievements(this.save);
      this.newlyUnlockedAchievements = Array.from(new Set([...this.newlyUnlockedAchievements, ...newly]));
      persistSaveData(this.save);
      this.onSaveUpdate({ ...this.save });
    }
    this.cacato.setState({ mood: 'gameover' });
    audio.playGameOver();
    this.emitHud();
  }

  private releaseItemAt(index: number): void {
    if (index < 0 || index >= this.activeItems.length) return;
    const it = this.activeItems[index];
    if (!it) return;
    it.active = false;
    it.sprite.visible = false;
    this.activeItems.splice(index, 1);
    this.fallingPool.release(it);
  }

  private clearFallingItemsOnly(): void {
    while (this.activeItems.length > 0) {
      this.releaseItemAt(this.activeItems.length - 1);
    }
  }

  private clearActiveObjects(): void {
    this.clearFallingItemsOnly();
    while (this.activeParticles.length > 0) {
      const p = this.activeParticles.pop()!;
      p.active = false;
      p.sprite.visible = false;
      this.particlePool.release(p);
    }
    while (this.activeTexts.length > 0) {
      const t = this.activeTexts.pop()!;
      t.active = false;
      t.text.visible = false;
      this.floatTextPool.release(t);
    }
  }

  private spawnBurst(x: number, y: number, count: number, tex: Texture, tint: number, speed: number): void {
    const q = this.save.settings.graphicsQuality;
    const reduce = this.save.settings.reduceMotion;
    const actualCount = reduce ? Math.min(2, count) : q === 'low' ? Math.ceil(count * 0.5) : count;
    for (let i = 0; i < actualCount; i++) {
      const angle = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.7);
      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd - 50,
        tex,
        tint,
        0.55 + Math.random() * 0.25,
        0.65,
        0.1,
        320,
        (Math.random() - 0.5) * 8
      );
    }
  }

  private spawnConfettiBurst(count: number): void {
    const colors = [0xfacc15, 0x4ade80, 0xfb7185, 0x38bdf8, 0xc084fc];
    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        WORLD_WIDTH / 2 + (Math.random() - 0.5) * 180,
        220 + (Math.random() - 0.5) * 80,
        (Math.random() - 0.5) * 320,
        -220 - Math.random() * 180,
        this.atlas!.particles.confetti,
        colors[i % colors.length],
        2.0 + Math.random() * 0.9,
        1.0,
        0.7,
        360,
        (Math.random() - 0.5) * 12
      );
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    tex: Texture,
    tint: number,
    maxLife: number,
    scaleStart: number,
    scaleEnd: number,
    gravity: number,
    vRot: number
  ): void {
    if (this.activeParticles.length > 90) return;
    const p = this.particlePool.acquire();
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = 0;
    p.maxLife = maxLife;
    p.scaleStart = scaleStart;
    p.scaleEnd = scaleEnd;
    p.gravity = gravity;
    p.vRot = vRot;
    p.sprite.texture = tex;
    p.sprite.tint = tint;
    p.sprite.position.set(x, y);
    p.sprite.scale.set(scaleStart);
    this.activeParticles.push(p);
  }

  private spawnFloatText(x: number, y: number, label: string, color: number): void {
    if (this.activeTexts.length > 14) return;
    const ft = this.floatTextPool.acquire();
    ft.active = true;
    ft.x = Math.max(58, Math.min(WORLD_WIDTH - 58, x));
    ft.y = y;
    ft.vy = -68;
    ft.life = 0;
    ft.maxLife = 0.85;
    ft.text.text = label;
    ft.text.style.fill = color;
    ft.text.position.set(ft.x, ft.y);
    this.activeTexts.push(ft);
  }

  private updateParticlesAndTexts(dt: number): void {
    for (let i = this.activeParticles.length - 1; i >= 0; i--) {
      const p = this.activeParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.sprite.visible = false;
        this.activeParticles.splice(i, 1);
        this.particlePool.release(p);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;
      const sc = p.scaleStart + (p.scaleEnd - p.scaleStart) * t;
      p.sprite.position.set(p.x, p.y);
      p.sprite.rotation = p.rot;
      p.sprite.scale.set(sc);
      p.sprite.alpha = 1 - t * t;
    }

    for (let i = this.activeTexts.length - 1; i >= 0; i--) {
      const ft = this.activeTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        ft.active = false;
        ft.text.visible = false;
        this.activeTexts.splice(i, 1);
        this.floatTextPool.release(ft);
        continue;
      }
      const t = ft.life / ft.maxLife;
      ft.y += ft.vy * dt;
      ft.text.position.set(ft.x, ft.y);
      ft.text.alpha = 1 - t * t;
      ft.text.scale.set(t < 0.18 ? 0.8 + t * 2.2 : 1.12 - t * 0.15);
    }
  }

  private triggerShake(intensity: number, duration: number): void {
    if (this.save.settings.reduceMotion) return;
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
  }

  private emitHud(): void {
    const activeEffects: ActiveEffectHUD[] = [];
    if (this.shieldTimer > 0) activeEffects.push({ type: 'shield', remaining: this.shieldTimer, duration: this.shieldDur });
    if (this.clockTimer > 0) activeEffects.push({ type: 'clock', remaining: this.clockTimer, duration: this.clockDur });
    if (this.basketTimer > 0) activeEffects.push({ type: 'basket', remaining: this.basketTimer, duration: this.basketDur });
    if (this.mudTimer > 0) activeEffects.push({ type: 'mud', remaining: this.mudTimer, duration: this.mudDur });
    if (this.slipTimer > 0) activeEffects.push({ type: 'slip', remaining: this.slipTimer, duration: this.slipDur });
    if (this.wetTimer > 0) activeEffects.push({ type: 'wet', remaining: this.wetTimer, duration: this.wetDur });

    this.onHudUpdate({
      screen: this.screen,
      playState: this.playState,
      mode: this.mode,
      phaseId: this.currentPhase.id,
      phaseName: this.currentPhase.name,
      lives: this.lives,
      maxLives: this.maxLives,
      score: this.score,
      bananas: this.bananas,
      goalBananas: this.goalBananas,
      combo: this.combo,
      bestComboRun: this.bestComboRun,
      dodgedRun: this.dodgedRun,
      goldenRun: this.goldenRun,
      starsEarned: this.starsEarned,
      newRecord: this.newRecord,
      windDir: this.windDir,
      dialogue: this.dialogueQueue,
      dialogueIndex: this.dialogueIndex,
      activeEffects,
      newlyUnlockedAchievements: this.newlyUnlockedAchievements,
      tutorialHint: this.tutorialDismissTimer > 0 ? this.currentPhase.tutorialHint ?? null : null,
      infiniteLevel: this.infiniteLevel,
      isMuted: !this.save.settings.musicEnabled && !this.save.settings.sfxEnabled,
    });
  }

  destroy(): void {
    this.mounted = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    audio.stopMusic();
    this.cacato.destroy();
    this.caquito.destroy();
    this.atlas?.destroy();
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
    if (this.hostEl) {
      this.hostEl.innerHTML = '';
    }
  }
}
