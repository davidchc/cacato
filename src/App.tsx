import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  Check,
  ChevronLeft,
  Clock,
  Heart,
  Infinity as InfinityIcon,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Shirt,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { CharacterAvatar } from './components/CharacterAvatar';
import { GameLogo } from './components/GameLogo';
import {
  ACHIEVEMENTS,
  BASKETS,
  BG_URLS,
  DIFFICULTIES,
  HATS,
  PHASES,
  SCARVES,
  createDefaultSave,
} from './game/config';
import { CacatoGameEngine } from './game/engine';
import { resetSaveData } from './game/storage';
import type {
  DifficultyId,
  GraphicsQuality,
  HudSnapshot,
  SaveData,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'LOADING',
  playState: 'IDLE',
  mode: 'story',
  phaseId: 1,
  phaseName: PHASES[0].name,
  lives: 3,
  maxLives: 3,
  score: 0,
  bananas: 0,
  goalBananas: 15,
  combo: 0,
  bestComboRun: 0,
  dodgedRun: 0,
  goldenRun: 0,
  starsEarned: 0,
  newRecord: false,
  windDir: 0,
  dialogue: [],
  dialogueIndex: 0,
  activeEffects: [],
  newlyUnlockedAchievements: [],
  tutorialHint: null,
  infiniteLevel: 1,
  isMuted: false,
};

function renderAchievementIcon(icon: string, unlocked: boolean) {
  const cls = unlocked ? 'text-amber-500' : 'text-amber-900/35';
  switch (icon) {
    case 'crown':
      return <Award className={`w-6 h-6 ${cls}`} />;
    case 'shield':
      return <Shield className={`w-6 h-6 ${cls}`} />;
    case 'sparkles':
      return <Sparkles className={`w-6 h-6 ${cls}`} />;
    case 'trophy':
      return <Trophy className={`w-6 h-6 ${cls}`} />;
    case 'zap':
      return <Zap className={`w-6 h-6 ${cls}`} />;
    case 'heart':
      return <Heart className={`w-6 h-6 ${cls}`} />;
    case 'star':
      return <Star className={`w-6 h-6 ${cls}`} />;
    default:
      return <Sparkles className={`w-6 h-6 ${cls}`} />;
  }
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CacatoGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [save, setSave] = useState<SaveData>(createDefaultSave);
  const [loadProgress, setLoadProgress] = useState(0);
  const [customTab, setCustomTab] = useState<'hat' | 'scarf' | 'basket'>('hat');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const engine = new CacatoGameEngine({
      onHudUpdate: (next) => setHud(next),
      onSaveUpdate: (nextSave) => setSave(nextSave),
      onLoadProgress: (p) => setLoadProgress(p),
    });
    engineRef.current = engine;
    if (canvasHostRef.current) {
      engine.mount(canvasHostRef.current);
    }
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const engine = engineRef.current;
  const infiniteUnlocked = Boolean(save.phases[2]?.completed);
  const totalStars = Object.values(save.phases).reduce((s, p) => s + p.stars, 0);
  const reduceMotion = save.settings.reduceMotion;

  const progressPct =
    hud.mode === 'infinite'
      ? Math.min(100, ((hud.bananas % 18) / 18) * 100)
      : Math.min(100, (hud.bananas / Math.max(1, hud.goalBananas)) * 100);

  const currentDialogue = hud.dialogue[hud.dialogueIndex] ?? null;

  return (
    <div
      className={`game-shell relative flex items-center justify-center overflow-hidden bg-[#133521] ${
        reduceMotion ? 'reduce-motion' : ''
      }`}
    >
      {/* Ambient full-bleed tropical backdrop on desktop monitors */}
      <img
        src={BG_URLS.bosque}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0f2f1c]/55 via-transparent to-[#0d2617]/75 pointer-events-none" />

      {/* Centered Portrait Game Container (480x800 ratio preserved, mobile-first!) */}
      <div
        className="relative w-full h-full max-w-[540px] sm:h-[min(100dvh,860px)] sm:aspect-[3/5] sm:w-auto sm:rounded-[28px] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.6)] sm:border-4 sm:border-[#5e3416] bg-[#164228]"
        style={{ maxWidth: '100vw' }}
      >
        {/* Dedicated PixiJS 8 WebGL Canvas */}
        <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

        {/* LOADING SCREEN */}
        {hud.screen === 'LOADING' && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center p-6 bg-gradient-to-b from-[#2d7a4a] to-[#164228]">
            <GameLogo className="mb-8" />
            <div className="w-64 h-5 rounded-full bg-[#0f2d1b] border-2 border-[#f7e1be]/50 overflow-hidden shadow-inner">
              <div
                className="h-full bg-gradient-to-r from-[#facc15] to-[#fb923c] transition-all duration-150"
                style={{ width: `${Math.max(8, Math.round(loadProgress * 100))}%` }}
              />
            </div>
            <p className="mt-3 font-display text-lg text-[#fff8dc] text-stroke-sm tabular-nums">
              Preparando a floresta... {Math.round(loadProgress * 100)}%
            </p>
          </div>
        )}

        {/* MAIN MENU */}
        {hud.screen === 'MENU' && (
          <div className="absolute inset-0 z-20 flex flex-col justify-between p-5 bg-gradient-to-b from-[#133822]/45 via-transparent to-[#133822]/55 pointer-events-none">
            {/* Top utility bar */}
            <div className="flex items-center justify-between pointer-events-auto">
              <div className="flex items-center gap-2 text-[#fff8dc] font-display text-sm text-stroke-sm">
                <Star className="w-5 h-5 fill-[#fde047] text-[#a16207]" />
                <span className="tabular-nums">{totalStars}/24</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => engine?.toggleMuteAll()}
                  aria-label={hud.isMuted ? 'Ativar som' : 'Silenciar'}
                  className="game-btn w-11 h-11 rounded-2xl bg-[#fff8e7]/95 border-[3px] border-[#6b3e1b] flex items-center justify-center text-[#5c3214] shadow-md"
                >
                  {hud.isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
                <button
                  onClick={() => engine?.setScreen('SETTINGS')}
                  aria-label="Configurações"
                  className="game-btn w-11 h-11 rounded-2xl bg-[#fff8e7]/95 border-[3px] border-[#6b3e1b] flex items-center justify-center text-[#5c3214] shadow-md"
                >
                  <Settings className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Center Logo */}
            <div className="flex flex-col items-center -mt-12 animate-gentle-float">
              <GameLogo />
            </div>

            {/* Bottom Controls */}
            <div className="flex flex-col gap-3 pointer-events-auto pb-2">
              {/* Difficulty segmented selector */}
              <div className="flex items-center justify-center gap-1.5 bg-[#1b4332]/75 backdrop-blur-sm p-1.5 rounded-2xl border-2 border-[#fff8dc]/30 mx-auto">
                {(['easy', 'normal', 'challenging'] as DifficultyId[]).map((id) => {
                  const active = save.difficulty === id;
                  return (
                    <button
                      key={id}
                      onClick={() => engine?.updateSave((s) => (s.difficulty = id))}
                      className={`game-btn px-3.5 py-1.5 rounded-xl text-sm font-bold whitespace-nowrap ${
                        active
                          ? 'bg-[#fde047] text-[#4a2409] shadow-sm'
                          : 'text-[#fff8dc]/90 hover:text-white'
                      }`}
                    >
                      {DIFFICULTIES[id].name}
                    </button>
                  );
                })}
              </div>

              {/* Primary CTA */}
              <button
                onClick={() => engine?.startStoryPhase(Math.min(save.highestUnlockedPhase, PHASES.length))}
                className="game-btn w-full py-4 px-6 rounded-[22px] bg-gradient-to-b from-[#ffe047] to-[#f59e0b] border-4 border-[#5a2c0c] shadow-[0_6px_0_#442008] flex items-center justify-center gap-3 text-2xl font-bold text-[#421f07]"
              >
                <Play className="w-7 h-7 fill-[#421f07]" />
                Jogar
              </button>

              {/* Secondary Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => engine?.setScreen('LEVELS')}
                  className="game-btn py-3 px-4 rounded-2xl bg-[#2d9c5a] border-[3px] border-[#164a2b] shadow-[0_4px_0_#113820] text-[#fffdf0] font-bold text-base flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Star className="w-5 h-5 fill-[#fde047] text-[#fde047]" />
                  Fases
                </button>
                <button
                  onClick={() => {
                    if (infiniteUnlocked) engine?.startInfiniteMode();
                  }}
                  disabled={!infiniteUnlocked}
                  className={`game-btn py-3 px-4 rounded-2xl border-[3px] font-bold text-base flex items-center justify-center gap-2 whitespace-nowrap ${
                    infiniteUnlocked
                      ? 'bg-[#0ea5e9] border-[#075985] shadow-[0_4px_0_#064366] text-white'
                      : 'bg-[#364e40]/85 border-[#203329] text-[#d1e0d7]/75 cursor-not-allowed'
                  }`}
                >
                  {infiniteUnlocked ? (
                    <InfinityIcon className="w-5 h-5" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                  Infinito
                </button>
                <button
                  onClick={() => engine?.setScreen('CUSTOMIZE')}
                  className="game-btn py-3 px-4 rounded-2xl bg-[#fff8e7] border-[3px] border-[#6b3e1b] shadow-[0_4px_0_#4d2b11] text-[#4a2409] font-bold text-base flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Shirt className="w-5 h-5 text-[#2d9c5a]" />
                  Visual
                </button>
                <button
                  onClick={() => engine?.setScreen('ACHIEVEMENTS')}
                  className="game-btn py-3 px-4 rounded-2xl bg-[#fff8e7] border-[3px] border-[#6b3e1b] shadow-[0_4px_0_#4d2b11] text-[#4a2409] font-bold text-base flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Trophy className="w-5 h-5 text-[#d97706]" />
                  Conquistas
                </button>
              </div>
              {!infiniteUnlocked && (
                <p className="text-center text-xs text-[#fff8dc]/90 text-stroke-sm">
                  Conclua a Fase 2 para liberar o modo Chuva Infinita
                </p>
              )}
            </div>
          </div>
        )}

        {/* PHASE SELECT SCREEN */}
        {hud.screen === 'LEVELS' && (
          <div className="absolute inset-0 z-30 flex flex-col p-4 bg-[#143923]/75 backdrop-blur-sm animate-pop-in">
            <div className="wooden-panel flex-1 rounded-[24px] p-4 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between mb-3">
                <button
                  onClick={() => engine?.setScreen('MENU')}
                  className="game-btn w-10 h-10 rounded-xl bg-[#e9d2a2] border-2 border-[#6b3e1b] flex items-center justify-center text-[#4a2409]"
                  aria-label="Voltar"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <h2 className="font-display text-2xl font-bold text-[#4a2409]">Escolha a Fase</h2>
                <div className="flex items-center gap-1 text-sm font-bold text-[#7c4d1a] tabular-nums">
                  <Star className="w-4 h-4 fill-[#f59e0b] text-[#b45309]" />
                  {totalStars}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto no-scrollbar grid grid-cols-2 gap-2.5 pb-2">
                {PHASES.map((phase) => {
                  const unlocked = phase.id <= save.highestUnlockedPhase;
                  const prog = save.phases[phase.id];
                  const stars = prog?.stars ?? 0;
                  return (
                    <button
                      key={phase.id}
                      disabled={!unlocked}
                      onClick={() => engine?.startStoryPhase(phase.id)}
                      className={`game-btn relative rounded-2xl overflow-hidden border-[3px] text-left flex flex-col h-[126px] ${
                        unlocked
                          ? 'border-[#6b3e1b] shadow-[0_4px_0_rgba(74,36,9,0.35)]'
                          : 'border-[#8f785a]/50 opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <img
                        src={phase.bgUrl}
                        alt={phase.name}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />

                      <div className="relative z-10 flex items-center justify-between p-2">
                        <span className="font-display text-sm font-bold text-[#ffe066] text-stroke-sm">
                          Fase {phase.id}
                        </span>
                        {unlocked ? (
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`w-3.5 h-3.5 ${
                                  s <= stars
                                    ? 'fill-[#fde047] text-[#a16207]'
                                    : 'fill-black/30 text-white/40'
                                }`}
                              />
                            ))}
                          </div>
                        ) : (
                          <Lock className="w-4 h-4 text-white/85" />
                        )}
                      </div>

                      <div className="relative z-10 mt-auto p-2">
                        <div className="font-display text-[13px] leading-tight font-bold text-white drop-shadow">
                          {phase.name}
                        </div>
                        <div className="text-[11px] text-[#fef08a] mt-0.5 tabular-nums">
                          Meta: {phase.goalBananas} bananas
                          {prog?.bestScore ? ` · Rec: ${prog.bestScore}` : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Infinite Mode banner at bottom */}
              <button
                disabled={!infiniteUnlocked}
                onClick={() => infiniteUnlocked && engine?.startInfiniteMode()}
                className={`game-btn mt-2 py-3 px-4 rounded-2xl border-[3px] flex items-center justify-between ${
                  infiniteUnlocked
                    ? 'bg-gradient-to-r from-[#0ea5e9] to-[#0284c7] border-[#075985] text-white'
                    : 'bg-[#e5d5b3] border-[#a38b65] text-[#6b5437] cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-2 font-bold">
                  {infiniteUnlocked ? <InfinityIcon className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  <span>Chuva Infinita</span>
                </div>
                <span className="text-xs font-bold tabular-nums">
                  {infiniteUnlocked ? `Recorde: ${save.stats.infiniteBest}` : 'Libera na Fase 2'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* CUSTOMIZATION SCREEN */}
        {hud.screen === 'CUSTOMIZE' && (
          <div className="absolute inset-0 z-30 flex flex-col p-4 bg-[#143923]/75 backdrop-blur-sm animate-pop-in">
            <div className="wooden-panel flex-1 rounded-[24px] p-4 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <button
                  onClick={() => engine?.setScreen('MENU')}
                  className="game-btn w-10 h-10 rounded-xl bg-[#e9d2a2] border-2 border-[#6b3e1b] flex items-center justify-center text-[#4a2409]"
                  aria-label="Voltar"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <h2 className="font-display text-2xl font-bold text-[#4a2409]">Visual de Cacato</h2>
                <div className="w-10" />
              </div>

              {/* Live Character Preview */}
              <div className="relative rounded-2xl bg-gradient-to-b from-[#9de8b8] to-[#52b788] border-[3px] border-[#2d6a4f] py-3 mb-3 flex flex-col items-center">
                <CharacterAvatar
                  character="cacato"
                  mood="celebrate"
                  size={122}
                  customization={save.customization}
                  showBasket
                />
              </div>

              {/* Segmented Tabs */}
              <div className="grid grid-cols-3 gap-1.5 bg-[#e6d1a5] p-1 rounded-xl border border-[#b89763] mb-3">
                {(
                  [
                    { id: 'hat', label: 'Chapéus' },
                    { id: 'scarf', label: 'Lenços' },
                    { id: 'basket', label: 'Cestas' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setCustomTab(t.id)}
                    className={`game-btn py-2 rounded-lg text-sm font-bold ${
                      customTab === t.id
                        ? 'bg-[#2d9c5a] text-white shadow-sm'
                        : 'text-[#5c3614] hover:bg-white/40'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Items grid */}
              <div className="flex-1 overflow-y-auto no-scrollbar grid grid-cols-2 gap-2 pb-1">
                {customTab === 'hat' &&
                  HATS.map((item) => {
                    const unlocked = item.isUnlocked(save);
                    const selected = save.customization.hat === item.id;
                    return (
                      <button
                        key={item.id}
                        disabled={!unlocked}
                        onClick={() => engine?.updateSave((s) => (s.customization.hat = item.id))}
                        className={`game-btn p-3 rounded-2xl border-2 text-left flex flex-col gap-1 ${
                          selected
                            ? 'bg-[#fef08a] border-[#a16207]'
                            : unlocked
                            ? 'bg-white/80 border-[#c9a977]'
                            : 'bg-[#e6d5b8]/70 border-[#bfa277] opacity-70 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="w-6 h-6 rounded-full border-2 border-[#4a2409]"
                            style={{ backgroundColor: item.color }}
                          />
                          {selected ? (
                            <Check className="w-4 h-4 text-[#166534]" />
                          ) : !unlocked ? (
                            <Lock className="w-4 h-4 text-[#785934]" />
                          ) : null}
                        </div>
                        <div className="font-bold text-sm text-[#4a2409] leading-tight">{item.name}</div>
                        <div className="text-[11px] text-[#785934]">{item.unlockText}</div>
                      </button>
                    );
                  })}

                {customTab === 'scarf' &&
                  SCARVES.map((item) => {
                    const unlocked = item.isUnlocked(save);
                    const selected = save.customization.scarf === item.id;
                    return (
                      <button
                        key={item.id}
                        disabled={!unlocked}
                        onClick={() => engine?.updateSave((s) => (s.customization.scarf = item.id))}
                        className={`game-btn p-3 rounded-2xl border-2 text-left flex flex-col gap-1 ${
                          selected
                            ? 'bg-[#fef08a] border-[#a16207]'
                            : unlocked
                            ? 'bg-white/80 border-[#c9a977]'
                            : 'bg-[#e6d5b8]/70 border-[#bfa277] opacity-70 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="w-6 h-6 rounded-full border-2 border-[#4a2409]"
                            style={{ backgroundColor: item.color }}
                          />
                          {selected ? (
                            <Check className="w-4 h-4 text-[#166534]" />
                          ) : !unlocked ? (
                            <Lock className="w-4 h-4 text-[#785934]" />
                          ) : null}
                        </div>
                        <div className="font-bold text-sm text-[#4a2409] leading-tight">{item.name}</div>
                        <div className="text-[11px] text-[#785934]">{item.unlockText}</div>
                      </button>
                    );
                  })}

                {customTab === 'basket' &&
                  BASKETS.map((item) => {
                    const unlocked = item.isUnlocked(save);
                    const selected = save.customization.basket === item.id;
                    return (
                      <button
                        key={item.id}
                        disabled={!unlocked}
                        onClick={() => engine?.updateSave((s) => (s.customization.basket = item.id))}
                        className={`game-btn p-3 rounded-2xl border-2 text-left flex flex-col gap-1 ${
                          selected
                            ? 'bg-[#fef08a] border-[#a16207]'
                            : unlocked
                            ? 'bg-white/80 border-[#c9a977]'
                            : 'bg-[#e6d5b8]/70 border-[#bfa277] opacity-70 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="w-6 h-6 rounded-full border-2 border-[#4a2409]"
                            style={{ backgroundColor: item.color }}
                          />
                          {selected ? (
                            <Check className="w-4 h-4 text-[#166534]" />
                          ) : !unlocked ? (
                            <Lock className="w-4 h-4 text-[#785934]" />
                          ) : null}
                        </div>
                        <div className="font-bold text-sm text-[#4a2409] leading-tight">{item.name}</div>
                        <div className="text-[11px] text-[#785934]">{item.unlockText}</div>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* ACHIEVEMENTS SCREEN */}
        {hud.screen === 'ACHIEVEMENTS' && (
          <div className="absolute inset-0 z-30 flex flex-col p-4 bg-[#143923]/75 backdrop-blur-sm animate-pop-in">
            <div className="wooden-panel flex-1 rounded-[24px] p-4 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between mb-3">
                <button
                  onClick={() => engine?.setScreen('MENU')}
                  className="game-btn w-10 h-10 rounded-xl bg-[#e9d2a2] border-2 border-[#6b3e1b] flex items-center justify-center text-[#4a2409]"
                  aria-label="Voltar"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <h2 className="font-display text-2xl font-bold text-[#4a2409]">Conquistas</h2>
                <span className="text-sm font-bold text-[#7c4d1a] tabular-nums">
                  {save.achievements.length}/{ACHIEVEMENTS.length}
                </span>
              </div>

              {/* Quiet stats summary row */}
              <div className="grid grid-cols-3 gap-2 mb-3 text-center bg-[#ebd6a9] rounded-2xl p-2.5 border border-[#c4a166]">
                <div>
                  <div className="font-display text-lg font-bold text-[#4a2409] tabular-nums">
                    {save.stats.totalBananas}
                  </div>
                  <div className="text-[11px] text-[#785934]">Bananas</div>
                </div>
                <div>
                  <div className="font-display text-lg font-bold text-[#4a2409] tabular-nums">
                    {save.stats.totalDodged}
                  </div>
                  <div className="text-[11px] text-[#785934]">Desvios</div>
                </div>
                <div>
                  <div className="font-display text-lg font-bold text-[#4a2409] tabular-nums">
                    {save.stats.infiniteBest}
                  </div>
                  <div className="text-[11px] text-[#785934]">Rec. Infinito</div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-2 pb-1">
                {ACHIEVEMENTS.map((ach) => {
                  const unlocked = save.achievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`flex items-center gap-3 p-3 rounded-2xl border-2 ${
                        unlocked
                          ? 'bg-[#fef9c3] border-[#d97706]'
                          : 'bg-white/50 border-[#cbb082] opacity-75'
                      }`}
                    >
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          unlocked ? 'bg-[#fde047]' : 'bg-[#e2d2b5]'
                        }`}
                      >
                        {renderAchievementIcon(ach.icon, unlocked)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-[#4a2409]">{ach.title}</div>
                        <div className="text-xs text-[#6f512c]">{ach.description}</div>
                      </div>
                      {unlocked && <Check className="w-5 h-5 text-[#15803d] shrink-0" />}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS SCREEN */}
        {hud.screen === 'SETTINGS' && (
          <div className="absolute inset-0 z-30 flex flex-col p-4 bg-[#143923]/75 backdrop-blur-sm animate-pop-in">
            <div className="wooden-panel flex-1 rounded-[24px] p-4 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between mb-3">
                <button
                  onClick={() => engine?.setScreen('MENU')}
                  className="game-btn w-10 h-10 rounded-xl bg-[#e9d2a2] border-2 border-[#6b3e1b] flex items-center justify-center text-[#4a2409]"
                  aria-label="Voltar"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <h2 className="font-display text-2xl font-bold text-[#4a2409]">Configurações</h2>
                <div className="w-10" />
              </div>

              <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-3.5 text-[#4a2409]">
                {/* Music */}
                <div className="bg-white/75 rounded-2xl p-3 border border-[#cbb082]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm">Música tropical</span>
                    <button
                      onClick={() =>
                        engine?.updateSave((s) => (s.settings.musicEnabled = !s.settings.musicEnabled))
                      }
                      className={`game-btn px-3 py-1 rounded-lg text-xs font-bold ${
                        save.settings.musicEnabled
                          ? 'bg-[#2d9c5a] text-white'
                          : 'bg-[#d6c29f] text-[#5e3b17]'
                      }`}
                    >
                      {save.settings.musicEnabled ? 'Ligada' : 'Desligada'}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={save.settings.musicVolume}
                    onChange={(e) =>
                      engine?.updateSave((s) => (s.settings.musicVolume = Number(e.target.value)))
                    }
                    className="w-full accent-[#2d9c5a]"
                    aria-label="Volume da música"
                  />
                </div>

                {/* SFX */}
                <div className="bg-white/75 rounded-2xl p-3 border border-[#cbb082]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm">Efeitos sonoros</span>
                    <button
                      onClick={() =>
                        engine?.updateSave((s) => (s.settings.sfxEnabled = !s.settings.sfxEnabled))
                      }
                      className={`game-btn px-3 py-1 rounded-lg text-xs font-bold ${
                        save.settings.sfxEnabled
                          ? 'bg-[#2d9c5a] text-white'
                          : 'bg-[#d6c29f] text-[#5e3b17]'
                      }`}
                    >
                      {save.settings.sfxEnabled ? 'Ligados' : 'Desligados'}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={save.settings.sfxVolume}
                    onChange={(e) =>
                      engine?.updateSave((s) => (s.settings.sfxVolume = Number(e.target.value)))
                    }
                    className="w-full accent-[#2d9c5a]"
                    aria-label="Volume dos efeitos sonoros"
                  />
                </div>

                {/* Graphics Quality */}
                <div className="bg-white/75 rounded-2xl p-3 border border-[#cbb082]">
                  <div className="font-bold text-sm mb-2">Qualidade gráfica</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'low', label: 'Econômico' },
                        { id: 'balanced', label: 'Equilibrado' },
                        { id: 'high', label: 'Alto' },
                      ] as Array<{ id: GraphicsQuality; label: string }>
                    ).map((q) => (
                      <button
                        key={q.id}
                        onClick={() => engine?.updateSave((s) => (s.settings.graphicsQuality = q.id))}
                        className={`game-btn py-2 rounded-xl text-xs font-bold ${
                          save.settings.graphicsQuality === q.id
                            ? 'bg-[#f59e0b] text-[#421f07]'
                            : 'bg-[#ead8b4] text-[#5e3b17]'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Accessibility & Child Safety toggles */}
                <div className="bg-white/75 rounded-2xl p-3 border border-[#cbb082] flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">Reduzir estímulos visuais</span>
                    <button
                      onClick={() =>
                        engine?.updateSave((s) => (s.settings.reduceMotion = !s.settings.reduceMotion))
                      }
                      className={`game-btn px-3 py-1 rounded-lg text-xs font-bold ${
                        save.settings.reduceMotion
                          ? 'bg-[#2d9c5a] text-white'
                          : 'bg-[#d6c29f] text-[#5e3b17]'
                      }`}
                    >
                      {save.settings.reduceMotion ? 'Ativo' : 'Normal'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">Botões de toque na tela</span>
                    <button
                      onClick={() =>
                        engine?.updateSave((s) => (s.settings.showTouchButtons = !s.settings.showTouchButtons))
                      }
                      className={`game-btn px-3 py-1 rounded-lg text-xs font-bold ${
                        save.settings.showTouchButtons
                          ? 'bg-[#2d9c5a] text-white'
                          : 'bg-[#d6c29f] text-[#5e3b17]'
                      }`}
                    >
                      {save.settings.showTouchButtons ? 'Visíveis' : 'Ocultos'}
                    </button>
                  </div>
                </div>

                {/* Reset Progress */}
                <div className="mt-auto pt-1">
                  {!confirmReset ? (
                    <button
                      onClick={() => setConfirmReset(true)}
                      className="game-btn w-full py-2.5 rounded-xl bg-[#e8d5b5] border border-[#b59462] text-sm font-bold text-[#7c2d12]"
                    >
                      Apagar progresso salvo
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          const fresh = resetSaveData();
                          engine?.updateSave((s) => Object.assign(s, fresh));
                          setConfirmReset(false);
                        }}
                        className="game-btn flex-1 py-2.5 rounded-xl bg-[#dc2626] text-white text-sm font-bold"
                      >
                        Confirmar
                      </button>
                      <button
                        onClick={() => setConfirmReset(false)}
                        className="game-btn flex-1 py-2.5 rounded-xl bg-[#e8d5b5] text-[#4a2409] text-sm font-bold"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                  <p className="text-[11px] text-center text-[#785934] mt-2">
                    Sem anúncios · Sem cadastro · Progresso salvo apenas neste aparelho
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ACTIVE GAMEPLAY HUD */}
        {hud.screen === 'PLAYING' && (
          <>
            <div className="absolute top-0 left-0 right-0 z-10 p-3 flex flex-col gap-2 pointer-events-none">
              <div className="flex items-start justify-between gap-2">
                {/* Left: Lives + Bananas + Progress */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: hud.maxLives }).map((_, i) => (
                      <Heart
                        key={i}
                        className={`w-6 h-6 drop-shadow-[0_2px_0_rgba(0,0,0,0.45)] ${
                          i < hud.lives
                            ? 'fill-[#ef4444] text-[#7f1d1d]'
                            : 'fill-black/30 text-white/30'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[#fff8dc] font-display text-sm text-stroke-sm tabular-nums">
                    <span>
                      {hud.mode === 'infinite'
                        ? `${hud.bananas} bananas · Nv ${hud.infiniteLevel}`
                        : `${hud.bananas}/${hud.goalBananas} bananas`}
                    </span>
                    {hud.combo >= 3 && (
                      <span className="text-[#fde047] font-bold">Combo x{hud.combo}</span>
                    )}
                  </div>
                </div>

                {/* Right: Score + Pause/Mute */}
                <div className="flex items-center gap-2 pointer-events-auto">
                  <div className="text-right mr-1 pointer-events-none">
                    <div className="font-display text-2xl leading-none font-bold text-[#ffe066] text-stroke-sm tabular-nums">
                      {hud.score}
                    </div>
                    <div className="text-[11px] font-bold text-[#fff8dc] text-stroke-sm">
                      {hud.mode === 'infinite' ? 'Infinito' : `Fase ${hud.phaseId}`}
                    </div>
                  </div>
                  <button
                    onClick={() => engine?.toggleMuteAll()}
                    aria-label={hud.isMuted ? 'Ativar som' : 'Silenciar'}
                    className="game-btn w-10 h-10 rounded-xl bg-[#fff8e7]/90 border-[2.5px] border-[#6b3e1b] flex items-center justify-center text-[#5c3214]"
                  >
                    {hud.isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => engine?.pauseGame()}
                    aria-label="Pausar"
                    className="game-btn w-10 h-10 rounded-xl bg-[#fff8e7]/90 border-[2.5px] border-[#6b3e1b] flex items-center justify-center text-[#5c3214]"
                  >
                    <Pause className="w-5 h-5 fill-[#5c3214]" />
                  </button>
                </div>
              </div>

              {/* Compact mission progress bar */}
              <div className="w-full h-3 rounded-full bg-black/40 border border-[#fff8dc]/45 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#facc15] via-[#fde047] to-[#4ade80] transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Active Powerup/Status & Wind cues */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                {Math.abs(hud.windDir) > 0.2 && (
                  <div className="flex items-center gap-1 bg-[#0f4c5c]/75 text-[#e0f2fe] px-2.5 py-1 rounded-full">
                    <Wind className="w-3.5 h-3.5" />
                    <span>{hud.windDir > 0 ? 'Vento →' : '← Vento'}</span>
                  </div>
                )}
                {hud.activeEffects.map((ef) => {
                  const labels: Record<string, { label: string; bg: string; icon: React.ReactNode }> = {
                    shield: { label: 'Escudo', bg: 'bg-[#0284c7]/85', icon: <Shield className="w-3.5 h-3.5" /> },
                    clock: { label: 'Lento', bg: 'bg-[#7c3aed]/85', icon: <Clock className="w-3.5 h-3.5" /> },
                    basket: { label: 'Cestão', bg: 'bg-[#d97706]/85', icon: <Sparkles className="w-3.5 h-3.5" /> },
                    mud: { label: 'Lama', bg: 'bg-[#78350f]/85', icon: <Zap className="w-3.5 h-3.5" /> },
                    slip: { label: 'Escorrega', bg: 'bg-[#ca8a04]/85', icon: <Zap className="w-3.5 h-3.5" /> },
                    wet: { label: 'Molhado', bg: 'bg-[#0369a1]/85', icon: <Sparkles className="w-3.5 h-3.5" /> },
                  };
                  const meta = labels[ef.type];
                  return (
                    <div
                      key={ef.type}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-white ${meta.bg}`}
                    >
                      {meta.icon}
                      <span>{meta.label}</span>
                      <span className="tabular-nums">{ef.remaining.toFixed(1)}s</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Integrated tutorial hint */}
            {hud.playState === 'RUNNING' && hud.tutorialHint && (
              <div className="absolute top-[118px] left-1/2 -translate-x-1/2 z-10 pointer-events-none w-[88%]">
                <div className="bg-[#fff8e7]/95 border-2 border-[#6b3e1b] rounded-2xl px-3.5 py-2 text-center font-bold text-xs text-[#4a2409] shadow-md">
                  {hud.tutorialHint}
                </div>
              </div>
            )}

            {/* Optional mobile touch directional + jump buttons */}
            {hud.playState === 'RUNNING' && save.settings.showTouchButtons && (
              <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
                <div className="flex items-center gap-2.5 pointer-events-auto">
                  <button
                    onPointerDown={() => engine?.setTouchInput('left', true)}
                    onPointerUp={() => engine?.setTouchInput('left', false)}
                    onPointerLeave={() => engine?.setTouchInput('left', false)}
                    onPointerCancel={() => engine?.setTouchInput('left', false)}
                    aria-label="Mover para esquerda"
                    className="w-14 h-14 rounded-2xl bg-[#fff8e7]/70 active:bg-[#fde047]/90 border-[3px] border-[#6b3e1b]/80 flex items-center justify-center text-[#4a2409] shadow-md touch-none"
                  >
                    <ArrowLeft className="w-7 h-7" />
                  </button>
                  <button
                    onPointerDown={() => engine?.setTouchInput('right', true)}
                    onPointerUp={() => engine?.setTouchInput('right', false)}
                    onPointerLeave={() => engine?.setTouchInput('right', false)}
                    onPointerCancel={() => engine?.setTouchInput('right', false)}
                    aria-label="Mover para direita"
                    className="w-14 h-14 rounded-2xl bg-[#fff8e7]/70 active:bg-[#fde047]/90 border-[3px] border-[#6b3e1b]/80 flex items-center justify-center text-[#4a2409] shadow-md touch-none"
                  >
                    <ArrowRight className="w-7 h-7" />
                  </button>
                </div>
                <button
                  onPointerDown={() => engine?.triggerJump()}
                  aria-label="Pular"
                  className="pointer-events-auto w-14 h-14 rounded-2xl bg-[#fde047]/80 active:bg-[#facc15] border-[3px] border-[#6b3e1b]/80 flex items-center justify-center text-[#4a2409] shadow-md touch-none"
                >
                  <ArrowUp className="w-7 h-7" />
                </button>
              </div>
            )}

            {/* DIALOGUE OVERLAY */}
            {hud.playState === 'DIALOGUE' && currentDialogue && (
              <div
                className="absolute inset-0 z-30 flex items-end justify-center p-4 bg-black/25"
                onClick={() => engine?.advanceDialogue()}
              >
                <div
                  className="wooden-panel w-full rounded-[24px] p-4 flex flex-col gap-3 animate-pop-in"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-3">
                    <div className="shrink-0 w-[76px] h-[76px] rounded-2xl bg-gradient-to-b from-[#dcfce7] to-[#86efac] border-2 border-[#2d6a4f] flex items-center justify-center overflow-hidden">
                      <CharacterAvatar
                        character={currentDialogue.speaker}
                        mood={currentDialogue.mood}
                        size={72}
                        customization={save.customization}
                      />
                    </div>
                    <div className="flex-1">
                      <div className="font-display text-base font-bold text-[#2d6a4f]">
                        {currentDialogue.speaker === 'cacato' ? 'Cacato' : 'Caquito'}
                      </div>
                      <p className="text-[15px] leading-snug font-bold text-[#4a2409]">
                        {currentDialogue.text}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={() => engine?.advanceDialogue()}
                      className="game-btn py-2.5 px-6 rounded-xl bg-gradient-to-b from-[#ffe047] to-[#f59e0b] border-[3px] border-[#5a2c0c] text-[#421f07] font-bold text-base"
                    >
                      {hud.dialogueIndex < hud.dialogue.length - 1 ? 'Próximo' : 'Começar!'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* PAUSE MODAL */}
            {hud.playState === 'PAUSED' && (
              <div className="absolute inset-0 z-30 flex items-center justify-center p-6 bg-black/45 backdrop-blur-[2px]">
                <div className="wooden-panel w-full max-w-[320px] rounded-[26px] p-6 flex flex-col items-center gap-3 animate-pop-in">
                  <h2 className="font-display text-3xl font-bold text-[#4a2409]">Pausado</h2>
                  <p className="text-sm font-bold text-[#785934]">{hud.phaseName}</p>
                  <button
                    onClick={() => engine?.resumeGame()}
                    className="game-btn w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#ffe047] to-[#f59e0b] border-[3px] border-[#5a2c0c] text-[#421f07] font-bold text-lg flex items-center justify-center gap-2"
                  >
                    <Play className="w-5 h-5 fill-[#421f07]" />
                    Continuar
                  </button>
                  <button
                    onClick={() => engine?.restartRun()}
                    className="game-btn w-full py-3 rounded-2xl bg-[#2d9c5a] border-[3px] border-[#164a2b] text-white font-bold flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-5 h-5" />
                    Recomeçar
                  </button>
                  <button
                    onClick={() => engine?.setScreen('MENU')}
                    className="game-btn w-full py-3 rounded-2xl bg-[#fff8e7] border-[3px] border-[#6b3e1b] text-[#4a2409] font-bold"
                  >
                    Voltar ao Menu
                  </button>
                </div>
              </div>
            )}

            {/* LEVEL COMPLETE MODAL */}
            {hud.playState === 'LEVEL_COMPLETE' && (
              <div className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-black/40 backdrop-blur-[2px]">
                <div className="wooden-panel w-full max-w-[340px] rounded-[28px] p-5 flex flex-col items-center gap-3 animate-pop-in text-center">
                  <h2 className="font-display text-3xl font-bold text-[#166534]">Fase Concluída!</h2>
                  <div className="flex items-center justify-center gap-2 my-1">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-11 h-11 drop-shadow ${
                          s <= hud.starsEarned
                            ? 'fill-[#fde047] text-[#a16207]'
                            : 'fill-[#d6c29f] text-[#a68d65]'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="w-full grid grid-cols-3 gap-2 bg-[#ebd6a9] rounded-2xl p-3 border border-[#c4a166] tabular-nums">
                    <div>
                      <div className="font-display text-xl font-bold text-[#4a2409]">{hud.score}</div>
                      <div className="text-[11px] text-[#785934]">Pontos</div>
                    </div>
                    <div>
                      <div className="font-display text-xl font-bold text-[#4a2409]">{hud.bananas}</div>
                      <div className="text-[11px] text-[#785934]">Bananas</div>
                    </div>
                    <div>
                      <div className="font-display text-xl font-bold text-[#4a2409]">x{hud.bestComboRun}</div>
                      <div className="text-[11px] text-[#785934]">Melhor</div>
                    </div>
                  </div>
                  {hud.newRecord && (
                    <div className="text-xs font-bold text-[#b45309]">Novo recorde nesta fase!</div>
                  )}
                  {hud.phaseId === 2 && (
                    <div className="text-xs font-bold text-[#0369a1]">
                      Modo Chuva Infinita desbloqueado!
                    </div>
                  )}
                  {hud.newlyUnlockedAchievements.length > 0 && (
                    <div className="text-xs font-bold text-[#15803d]">
                      +{hud.newlyUnlockedAchievements.length} conquista(s) desbloqueada(s)!
                    </div>
                  )}

                  {hud.phaseId < PHASES.length ? (
                    <button
                      onClick={() => engine?.startStoryPhase(hud.phaseId + 1)}
                      className="game-btn w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#ffe047] to-[#f59e0b] border-[3px] border-[#5a2c0c] text-[#421f07] font-bold text-lg flex items-center justify-center gap-2"
                    >
                      <Play className="w-5 h-5 fill-[#421f07]" />
                      Próxima Fase
                    </button>
                  ) : (
                    <button
                      onClick={() => engine?.setScreen('ENDING_PARTY')}
                      className="game-btn w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#ffe047] to-[#f59e0b] border-[3px] border-[#5a2c0c] text-[#421f07] font-bold text-lg flex items-center justify-center gap-2"
                    >
                      <Sparkles className="w-5 h-5" />
                      Ver a Grande Festa!
                    </button>
                  )}

                  <div className="w-full grid grid-cols-2 gap-2">
                    <button
                      onClick={() => engine?.restartRun()}
                      className="game-btn py-2.5 rounded-xl bg-[#2d9c5a] border-2 border-[#164a2b] text-white font-bold text-sm"
                    >
                      Jogar de novo
                    </button>
                    <button
                      onClick={() => engine?.setScreen('LEVELS')}
                      className="game-btn py-2.5 rounded-xl bg-[#fff8e7] border-2 border-[#6b3e1b] text-[#4a2409] font-bold text-sm"
                    >
                      Fases
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* GAME OVER MODAL */}
            {hud.playState === 'GAME_OVER' && (
              <div className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-black/45 backdrop-blur-[2px]">
                <div className="wooden-panel w-full max-w-[330px] rounded-[28px] p-6 flex flex-col items-center gap-3 animate-pop-in text-center">
                  <CharacterAvatar
                    character="cacato"
                    mood="surprised"
                    size={88}
                    customization={save.customization}
                  />
                  <h2 className="font-display text-3xl font-bold text-[#9a3412]">
                    {hud.mode === 'infinite' ? 'Fim da Chuva!' : 'Quase lá!'}
                  </h2>
                  <p className="text-sm font-bold text-[#6f512c]">
                    {hud.mode === 'infinite'
                      ? `Você fez ${hud.score} pontos e pegou ${hud.bananas} bananas!`
                      : 'Caquito aprontou desta vez. Bora tentar novamente?'}
                  </p>
                  {hud.newRecord && hud.mode === 'infinite' && (
                    <div className="text-xs font-bold text-[#b45309]">Novo recorde no Modo Infinito!</div>
                  )}
                  <button
                    onClick={() => engine?.restartRun()}
                    className="game-btn w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#ffe047] to-[#f59e0b] border-[3px] border-[#5a2c0c] text-[#421f07] font-bold text-lg flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-5 h-5" />
                    Tentar de novo
                  </button>
                  <button
                    onClick={() => engine?.setScreen('MENU')}
                    className="game-btn w-full py-3 rounded-2xl bg-[#fff8e7] border-[3px] border-[#6b3e1b] text-[#4a2409] font-bold"
                  >
                    Voltar ao Menu
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* ENDING PARTY CUTSCENE OVERLAY */}
        {hud.screen === 'ENDING_PARTY' && (
          <div className="absolute inset-0 z-20 flex flex-col justify-between p-5 pointer-events-none">
            <div className="wooden-panel rounded-[24px] p-4 text-center animate-pop-in pointer-events-auto">
              <h2 className="font-display text-2xl font-bold text-[#166534]">
                A Grande Festa da Floresta!
              </h2>
              <p className="text-sm font-bold text-[#4a2409] mt-1">
                Cacato e Caquito compartilharam o maior cacho de bananas e comemoraram com todos os amigos!
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pointer-events-auto pb-2">
              <button
                onClick={() => engine?.setScreen('ACHIEVEMENTS')}
                className="game-btn w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#ffe047] to-[#f59e0b] border-[3px] border-[#5a2c0c] text-[#421f07] font-bold text-lg flex items-center justify-center gap-2"
              >
                <Trophy className="w-5 h-5" />
                Ver Conquistas
              </button>
              <button
                onClick={() => engine?.setScreen('MENU')}
                className="game-btn w-full py-3 rounded-2xl bg-[#fff8e7] border-[3px] border-[#6b3e1b] text-[#4a2409] font-bold"
              >
                Voltar ao Menu
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
