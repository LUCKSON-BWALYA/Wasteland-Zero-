import { useEffect, useMemo, useRef, useState } from 'react';
import { formatKeyCodeLabel } from '../game/data/loopProgression';
import { MUTATIONS } from '../game/data/mutations';
import { RARITY_MULTIPLIERS } from '../game/data/weapons';
import { renderCharacterPortraitDataUrl } from '../game/rendering/CharacterSprites';
import { renderMutationArtworkDataUrl } from '../game/rendering/MutationSprites';
import {
  renderCustomizedWeaponPortraitDataUrl,
  renderSpecialWeaponPortraitDataUrl,
} from '../game/rendering/WeaponSprites';
import type { ControlSettings, HUDStateSnapshot, MutationId } from '../game/types';

interface HUDProps {
  hud: HUDStateSnapshot;
  settings: ControlSettings;
  isTouchVisible: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onSwitchWeapon: () => void;
}

export function HUD({
  hud,
  settings,
  isTouchVisible,
  onToggleMute,
  onPause,
  onRestart,
  onSwitchWeapon,
}: HUDProps) {
  const ghostHpRef = useRef<number>(hud.hp);
  const [showSecretBanner, setShowSecretBanner] = useState(false);
  const prevSecretArenaId = useRef<string | null>(null);

  useEffect(() => {
    const currentSecretId = hud.activeSecretArena?.id ?? null;
    if (currentSecretId && currentSecretId !== prevSecretArenaId.current) {
      setShowSecretBanner(true);
      const timer = window.setTimeout(() => {
        setShowSecretBanner(false);
      }, 4500);
      prevSecretArenaId.current = currentSecretId;
      return () => window.clearTimeout(timer);
    } else if (!currentSecretId) {
      prevSecretArenaId.current = null;
      setShowSecretBanner(false);
    }
  }, [hud.activeSecretArena?.id]);

  useEffect(() => {
    if (hud.hp < ghostHpRef.current) {
      const t = window.setTimeout(() => {
        ghostHpRef.current = hud.hp;
      }, 360);
      return () => window.clearTimeout(t);
    }
    ghostHpRef.current = hud.hp;
  }, [hud.hp]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(
    hpPct,
    Math.min(100, (ghostHpRef.current / Math.max(1, hud.maxHp)) * 100),
  );
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const shieldPct =
    hud.maxShield > 0 ? Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100)) : 0;

  const w0 = hud.weapons[0];
  const w1 = hud.weapons[1];
  const activeWeapon = hud.activeSlot === 0 ? w0 : w1 ?? w0;
  const activeWeaponAttachSig = useMemo(
    () => JSON.stringify(activeWeapon.attachments ?? {}),
    [activeWeapon.attachments],
  );
  const activeWeaponIcon = useMemo(() => {
    if (activeWeapon.isTemporarySpecial && activeWeapon.specialWeaponId) {
      return renderSpecialWeaponPortraitDataUrl(activeWeapon.specialWeaponId, 2);
    }
    return renderCustomizedWeaponPortraitDataUrl(
      activeWeapon.id,
      activeWeapon.attachments,
      activeWeapon.upgradeLevel ?? 1,
      2,
    );
  }, [
    activeWeapon.id,
    activeWeapon.isTemporarySpecial,
    activeWeapon.specialWeaponId,
    activeWeaponAttachSig,
    activeWeapon.upgradeLevel,
  ]);
  const activeWeaponAttachCount = Object.values(activeWeapon.attachments ?? {}).filter(Boolean).length;
  const dashKeyLabel = formatKeyCodeLabel(settings.keyBindings.dash);
  const reloadKeyLabel = formatKeyCodeLabel(settings.keyBindings.reload);
  const switchKeyLabel = formatKeyCodeLabel(settings.keyBindings.switchWeapon);
  const pauseKeyLabel = formatKeyCodeLabel(settings.keyBindings.pause);
  const activeMutations = useMemo(
    () =>
      (Object.entries(hud.mutations) as Array<[MutationId, number]>).filter(
        ([, count]) => count > 0,
      ),
    [hud.mutations],
  );
  const squadPortraits = useMemo(() => {
    const map: Record<string, string> = {};
    if (hud.coopSquad) {
      for (const m of hud.coopSquad) {
        map[m.id] = renderCharacterPortraitDataUrl(m.characterId, m.variantId, 2);
      }
    }
    return map;
  }, [hud.coopSquad]);

  const hudScale = settings.hudScale ?? 1;
  const isMinimal = settings.hudVisibility === 'minimal';
  const isFull = settings.hudVisibility === 'full';
  const showObjective = settings.showWaveObjective && isFull;
  const showCombatStats = settings.showCombatStats && !isMinimal;

  const specialReady = hud.specialCooldown <= 0.05;
  const specialPct =
    hud.specialMaxCooldown > 0
      ? Math.max(0, Math.min(100, (1 - hud.specialCooldown / hud.specialMaxCooldown) * 100))
      : 100;
  const dashReady = hud.dashCooldown <= 0.05;
  const dashPct =
    hud.dashMaxCooldown > 0
      ? Math.max(0, Math.min(100, (1 - hud.dashCooldown / hud.dashMaxCooldown) * 100))
      : 100;

  return (
    <div
      data-testid="game-hud"
      data-hud-mode={isTouchVisible ? 'mobile' : 'desktop'}
      className="fixed inset-0 pointer-events-none safe-area-pad z-20 flex flex-col justify-between p-2 sm:p-3.5"
    >
      {/* Peripheral critical HP vignette */}
      {hud.lowHp && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, transparent 60%, rgba(220, 38, 38, 0.3) 100%)',
          }}
        />
      )}

      {/* TOP PERIMETER ROW */}
      <div className="relative flex items-start justify-between gap-2">
        {/* TOP-LEFT: Health, Shield/Armor, Level/XP */}
        <div
          style={{
            transform: `scale(${hudScale})`,
            transformOrigin: 'top left',
          }}
          className={`bg-[rgba(10,14,16,0.74)] border border-white/12 rounded-md shadow-[0_4px_14px_rgba(0,0,0,0.42)] ${
            isTouchVisible
              ? 'px-2 py-1.5 min-w-[116px] sm:min-w-[144px] max-w-[172px]'
              : 'px-3 py-2 min-w-[196px] max-w-[248px]'
          }`}
        >
          {/* Health Header + Numeric */}
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9ca8a3]">
              Hull
            </span>
            <span
              className={`font-mono-num font-bold hud-text-stroke ${
                isTouchVisible ? 'text-xs' : 'text-sm'
              } ${hud.lowHp ? 'text-[#fca5a5]' : 'text-[#f4f7f5]'}`}
            >
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          {/* Primary Health Bar */}
          <div className="relative h-2 w-full bg-[rgba(5,7,8,0.85)] border border-white/10 rounded-xs overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#f59e0b]/55 transition-all duration-300"
              style={{ width: `${ghostPct}%` }}
            />
            <div
              className={`absolute inset-y-0 left-0 transition-all duration-100 ${
                hud.lowHp ? 'bg-[#ef4444]' : 'bg-[#76ff3a]'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>

          {/* Secondary Shield/Armor Bar (if supported) */}
          {hud.maxShield > 0 && (
            <div
              className="mt-1 flex items-center gap-1.5"
              aria-label={`Shield ${Math.round(hud.shield)} of ${hud.maxShield}`}
            >
              <div className="relative h-1.5 flex-1 bg-[rgba(5,7,8,0.85)] border border-white/10 rounded-xs overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-[#38bdf8] transition-all duration-100"
                  style={{ width: `${shieldPct}%` }}
                />
              </div>
              {!isMinimal && (
                <span className="font-mono-num text-[9px] text-[#7dd3fc] leading-none">
                  {Math.round(hud.shield)}
                </span>
              )}
            </div>
          )}

          {/* Level & XP Bar */}
          {!isMinimal && (
            <div className="mt-1.5">
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="font-mono-num text-[10px] font-semibold text-[#76ff3a]">
                  LVL {hud.level}
                </span>
                {hud.pendingMutations > 0 ? (
                  <span className="font-mono-num text-[9px] font-bold px-1 rounded bg-[#76ff3a]/20 border border-[#76ff3a]/60 text-[#bef264] animate-pulse">
                    {hud.pendingMutations} MUTATE
                  </span>
                ) : (
                  <span className="font-mono-num text-[9px] text-[#9ca8a3]">
                    {hud.xp}/{hud.xpToNext}
                  </span>
                )}
              </div>
              <div className="w-full h-1.5 bg-[rgba(5,7,8,0.85)] border border-white/10 rounded-xs overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.pendingMutations > 0 ? 'bg-[#76ff3a]' : 'bg-[#38bdf8]'
                  }`}
                  style={{ width: `${hud.pendingMutations > 0 ? 100 : xpPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Active Mutations Strip (Full visibility mode) */}
          {isFull && activeMutations.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1 mt-1.5 pt-1 border-t border-white/10"
              aria-label="Active mutations"
            >
              {activeMutations.map(([mutId, stacks]) => {
                const def = MUTATIONS[mutId];
                const icon = renderMutationArtworkDataUrl(mutId, 2);
                return (
                  <div
                    key={mutId}
                    title={`${def.name} (Rank ${stacks}/${def.maxStacks})`}
                    className="relative w-5 h-5 bg-[rgba(8,10,12,0.9)] border border-white/15 rounded flex items-center justify-center"
                  >
                    {icon && (
                      <img
                        src={icon}
                        alt={def.name}
                        className="w-3.5 h-3.5 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    )}
                    {stacks > 1 && (
                      <span className="absolute -bottom-1 -right-1 px-0.5 bg-[#090b0c] text-[8px] font-mono-num font-bold text-[#76ff3a] leading-none">
                        {stacks}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Co-op Squad Bar */}
          {hud.coopRoomCode && (
            <div
              data-testid="hud-coop-squad"
              className="mt-1.5 pt-1 border-t border-white/10 space-y-1"
            >
              <div className="flex items-center justify-between text-[9px] font-mono-num">
                <span className="text-[#7dd3fc] font-bold">ROOM {hud.coopRoomCode}</span>
                <span className="text-[#9ca8a3]">{hud.coopIsHost ? 'HOST' : 'SQUAD'}</span>
              </div>
              {hud.coopSquad && hud.coopSquad.length > 0 && (
                <div className="space-y-1">
                  {hud.coopSquad.map((mate) => {
                    const matePct = Math.max(
                      0,
                      Math.min(100, (mate.hp / Math.max(1, mate.maxHp)) * 100),
                    );
                    return (
                      <div key={mate.id} className="flex items-center gap-1.5 text-[9px]">
                        <img
                          src={squadPortraits[mate.id]}
                          alt={mate.name}
                          className="w-3.5 h-3.5 object-contain shrink-0"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-semibold text-[#e2e8f0]">
                              {mate.name}
                            </span>
                            {mate.down ? (
                              <span className="font-mono-num text-[8px] font-bold text-[#ef4444]">
                                DOWN
                              </span>
                            ) : !mate.connected ? (
                              <span className="font-mono-num text-[8px] text-[#9ca8a3]">
                                OFFLINE
                              </span>
                            ) : (
                              <span className="font-mono-num text-[8px] text-[#9ca8a3]">
                                {mate.hp}
                              </span>
                            )}
                          </div>
                          <div className="h-1 w-full bg-[#090b0c] rounded-xs overflow-hidden">
                            <div
                              className={`h-full ${
                                mate.down ? 'bg-[#ef4444]' : 'bg-[#38bdf8]'
                              }`}
                              style={{ width: `${mate.down ? 100 : matePct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* TOP-CENTER: Boss Health Bar, Wave Banner, Secret Clue (stays pinned to top edge) */}
        <div
          style={{
            transform: `scale(${hudScale})`,
            transformOrigin: 'top center',
          }}
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-2 sm:static sm:translate-x-0 flex-1 max-w-[min(86vw,360px)] sm:max-w-[340px] mx-auto flex flex-col items-center gap-1 max-sm:top-[76px]"
        >
          {hud.boss && (
            <div className="w-full bg-[rgba(12,15,18,0.88)] border border-[#ef4444]/45 rounded-md px-2.5 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <div className="truncate">
                  <span className="font-display text-xs sm:text-sm font-bold tracking-wide text-[#f8fafc]">
                    {hud.boss.name}
                  </span>
                  <span className="hidden lg:inline text-[11px] text-[#9ca8a3] ml-2">
                    {hud.boss.subtitle}
                  </span>
                </div>
                <span className="font-mono-num text-[11px] font-bold text-[#fca5a5] shrink-0">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="h-1.5 sm:h-2 w-full bg-[#090b0c] border border-white/10 rounded-xs overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%`,
                    backgroundColor: hud.boss.accentColor,
                  }}
                />
              </div>
            </div>
          )}

          {hud.downed && (
            <div className="w-full bg-[#2b0d11]/92 border border-[#ef4444]/70 px-3 py-1.5 rounded-md text-center space-y-1">
              <div className="font-display text-xs font-bold tracking-wider text-[#fecaca]">
                DOWNED — CRAWL TO SQUADMATE
              </div>
              {(hud.reviveProgress ?? 0) > 0 && (
                <div className="h-1.5 w-full bg-[#090b0c] rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-[#76ff3a]"
                    style={{ width: `${Math.min(100, (hud.reviveProgress ?? 0) * 100)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {!hud.downed && (hud.reviveProgress ?? 0) > 0 && (
            <div className="w-56 bg-[rgba(12,15,18,0.88)] border border-[#76ff3a]/60 px-2.5 py-1 rounded-md text-center space-y-1">
              <div className="font-mono-num text-[10px] font-bold text-[#76ff3a]">
                REVIVING... {Math.round((hud.reviveProgress ?? 0) * 100)}%
              </div>
              <div className="h-1 w-full bg-[#090b0c] rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#76ff3a]"
                  style={{ width: `${Math.min(100, (hud.reviveProgress ?? 0) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {showSecretBanner && hud.activeSecretArena && (
            <div
              data-testid="secret-arena-entry-banner"
              className="bg-[rgba(10,14,16,0.92)] border border-[#38bdf8]/70 px-4 py-2 rounded-md text-center shadow-[0_6px_20px_rgba(0,0,0,0.65)] space-y-0.5 animate-pulse"
            >
              <div
                className="font-display text-sm sm:text-base font-extrabold tracking-wider"
                style={{ color: hud.activeSecretArena.accentColor }}
              >
                {hud.activeSecretArena.name}
              </div>
              <div className="font-mono-num text-[11px] text-[#7dd3fc]">
                {hud.secretClueText || hud.activeSecretArena.challengeTitle}
              </div>
            </div>
          )}

          {hud.bannerText && !showSecretBanner && (
            <div className="bg-[rgba(10,14,16,0.84)] border border-[#f59e0b]/45 px-3 py-0.5 rounded-md text-center">
              <span className="font-display text-xs sm:text-sm font-bold tracking-wider text-[#fef08a] whitespace-nowrap">
                {hud.bannerText}
              </span>
            </div>
          )}

          {hud.secretClueText && !showSecretBanner && !hud.activeSecretArena && (
            <div
              data-testid="hud-secret-clue"
              className="bg-[rgba(8,22,29,0.88)] border border-[#38bdf8]/55 px-2.5 py-0.5 rounded-md text-center"
            >
              <span className="font-mono-num text-[10px] font-semibold text-[#7dd3fc]">
                {hud.secretClueText}
              </span>
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Compact Weapon & Ammo on Mobile + Utility Icons (Points, wave, scrap hidden until death) */}
        <div
          style={{
            transform: `scale(${hudScale})`,
            transformOrigin: 'top right',
          }}
          className="flex items-start gap-1.5"
        >
          <div className="bg-[rgba(10,14,16,0.74)] border border-white/12 rounded-md px-2.5 py-1.5 text-right shadow-[0_4px_14px_rgba(0,0,0,0.42)]">
            {/* Mobile Top-Right Weapon + Ammo Readout (keeps arena center 100% clear!) */}
            {isTouchVisible && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSwitchWeapon();
                }}
                aria-label="Current weapon and ammunition"
                className="pointer-events-auto w-full flex items-center justify-end gap-2 text-right cursor-pointer"
              >
                {activeWeaponIcon && (
                  <img
                    src={activeWeaponIcon}
                    alt={activeWeapon.name}
                    className="w-7 h-3.5 object-contain shrink-0"
                    style={{ imageRendering: 'pixelated' }}
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center justify-end gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-xs shrink-0"
                      style={{
                        backgroundColor:
                          activeWeapon.specialAccentColor ??
                          RARITY_MULTIPLIERS[activeWeapon.rarity].color,
                      }}
                    />
                    <span className="font-display text-xs font-bold text-[#f4f7f5] truncate max-w-[96px] sm:max-w-[126px]">
                      {activeWeapon.name}
                    </span>
                    {!activeWeapon.isTemporarySpecial && (activeWeapon.upgradeLevel ?? 1) > 1 && (
                      <span className="font-mono-num text-[9px] font-bold text-[#76ff3a]">
                        L{activeWeapon.upgradeLevel}
                      </span>
                    )}
                  </div>
                  <div
                    className="font-mono-num text-[11px] font-bold leading-tight"
                    style={{
                      color: activeWeapon.isTemporarySpecial
                        ? activeWeapon.specialAccentColor ?? '#38bdf8'
                        : '#fef08a',
                    }}
                  >
                    {activeWeapon.isTemporarySpecial
                      ? `CHG ${activeWeapon.finiteCharges ?? 0}/${activeWeapon.maxFiniteCharges ?? 1}`
                      : activeWeapon.reloading
                        ? `RLD ${Math.round(activeWeapon.reloadProgress * 100)}%`
                        : `${activeWeapon.magAmmo} / ${activeWeapon.reserveAmmo}`}
                  </div>
                </div>
              </button>
            )}

            {/* Keycard / Fragments / Objective (only when active & permitted) */}
            {(hud.hasKeycard || (hud.fragmentsCount ?? 0) > 0) && isFull && (
              <div className="flex items-center justify-end gap-1.5 mt-1 pt-1 border-t border-white/10 font-mono-num text-[9px]">
                {hud.hasKeycard && (
                  <span
                    data-testid="hud-keycard"
                    className="px-1 py-0.5 rounded bg-[#0c2734] border border-[#38bdf8]/60 text-[#7dd3fc] font-bold"
                  >
                    KEYCARD
                  </span>
                )}
                <span className="text-[#9ca8a3]">FRAGS {hud.fragmentsCount ?? 0}/10</span>
              </div>
            )}

            {hud.waveObjectiveText && showObjective && (
              <div
                data-testid="hud-wave-objective"
                className="hidden sm:block font-mono-num text-[10px] text-[#cbd5e1] mt-1 pt-1 border-t border-white/10"
              >
                {hud.waveObjectiveText}
              </div>
            )}
          </div>

          {/* Utility Icon Buttons */}
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              tabIndex={-1}
              aria-label={settings.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 bg-[rgba(10,14,16,0.74)] hover:bg-[rgba(26,34,38,0.88)] border border-white/14 rounded-md flex items-center justify-center text-[#e8ecea] transition-all duration-100 active:scale-90 cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {settings.muted ? (
                  <path d="M23 9l-6 6M17 9l6 6" stroke="#ef4444" />
                ) : (
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="#76ff3a" />
                )}
              </svg>
            </button>

            {!isTouchVisible && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Restart run"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="hidden sm:flex w-9 h-9 bg-[rgba(10,14,16,0.74)] hover:bg-[rgba(26,34,38,0.88)] border border-white/14 rounded-md items-center justify-center text-[#e8ecea] transition-all duration-100 active:scale-90 cursor-pointer"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label={`Pause game (${pauseKeyLabel})`}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 bg-[rgba(10,14,16,0.74)] hover:bg-[rgba(26,34,38,0.88)] border border-white/14 rounded-md flex items-center justify-center text-[#e8ecea] transition-all duration-100 active:scale-90 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* CONTEXTUAL PROXIMITY PROMPT (Ground weapon choice, Shrine, Extraction / Loop Rift) */}
      {hud.nearbyPrompt && (
        <div
          data-testid="hud-nearby-prompt"
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 ${
            isTouchVisible ? 'bottom-28' : 'bottom-20'
          }`}
        >
          <div
            className="bg-[rgba(10,14,16,0.88)] border rounded-md px-3 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.55)] flex items-center gap-2 text-xs"
            style={{ borderColor: `${hud.nearbyPrompt.accentColor}88` }}
          >
            <span
              className="font-mono-num font-bold px-1.5 py-0.5 rounded bg-[#090b0c] border border-white/15"
              style={{ color: hud.nearbyPrompt.accentColor }}
            >
              {isTouchVisible ? 'USE' : hud.nearbyPrompt.keyLabel}
            </span>
            <span className="font-semibold text-[#f4f7f5] whitespace-nowrap max-w-[72vw] truncate">
              {hud.nearbyPrompt.label}
            </span>
          </div>
        </div>
      )}

      {/* DESKTOP BOTTOM PERIMETER (Completely omitted in Mobile Mode so center & touch corners stay clear) */}
      {!isTouchVisible && (
        <div className="flex items-end justify-between gap-3">
          {/* Bottom-Left: Weapon + Ammo + Dash/Special Cooldowns */}
          <div
            style={{
              transform: `scale(${hudScale})`,
              transformOrigin: 'bottom left',
            }}
            className="pointer-events-auto flex items-center gap-3 bg-[rgba(10,14,16,0.76)] border border-white/12 rounded-md px-3 py-2 shadow-[0_4px_14px_rgba(0,0,0,0.42)]"
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onSwitchWeapon();
              }}
              aria-label="Switch active weapon"
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              {activeWeaponIcon && (
                <div
                  className="w-12 h-6 shrink-0 bg-[rgba(6,8,10,0.85)] border rounded flex items-center justify-center overflow-hidden"
                  style={{
                    borderColor: activeWeapon.isTemporarySpecial
                      ? `${activeWeapon.specialAccentColor ?? '#38bdf8'}88`
                      : 'rgba(255,255,255,0.1)',
                  }}
                >
                  <img
                    src={activeWeaponIcon}
                    alt={activeWeapon.name}
                    className="w-10 h-5 object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{
                      backgroundColor:
                        activeWeapon.specialAccentColor ??
                        RARITY_MULTIPLIERS[activeWeapon.rarity].color,
                    }}
                  />
                  <span className="font-display text-sm font-bold text-[#f4f7f5] whitespace-nowrap">
                    {activeWeapon.name}
                  </span>
                  {activeWeapon.isTemporarySpecial ? (
                    <span
                      className="font-mono-num text-[9px] font-bold px-1 rounded bg-[#0c1a24] border border-white/15"
                      style={{ color: activeWeapon.specialAccentColor ?? '#38bdf8' }}
                    >
                      TEMP
                    </span>
                  ) : (
                    (activeWeapon.upgradeLevel ?? 1) > 1 && (
                      <span className="font-mono-num text-[10px] font-bold text-[#76ff3a]">
                        LVL {activeWeapon.upgradeLevel}
                      </span>
                    )
                  )}
                  {!activeWeapon.isTemporarySpecial && activeWeaponAttachCount > 0 && (
                    <span
                      className="font-mono-num text-[10px] text-[#38bdf8]"
                      title={`${activeWeaponAttachCount} attachments equipped`}
                    >
                      +{activeWeaponAttachCount} MOD
                    </span>
                  )}
                  {w1 && (
                    <span className="font-mono-num text-[10px] text-[#9ca8a3]">
                      [{hud.activeSlot + 1}/2 · {switchKeyLabel}]
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 mt-0.5">
                  {activeWeapon.isTemporarySpecial ? (
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono-num text-sm font-bold"
                        style={{ color: activeWeapon.specialAccentColor ?? '#38bdf8' }}
                      >
                        {activeWeapon.finiteCharges ?? 0} / {activeWeapon.maxFiniteCharges ?? 1} CHG
                      </span>
                      <span className="text-[10px] font-mono-num text-[#9ca8a3]">
                        FINITE · LMB FIRE
                      </span>
                    </div>
                  ) : (
                    <>
                      <span className="font-mono-num text-sm font-bold text-[#fef08a]">
                        {activeWeapon.reloading
                          ? `RELOADING ${Math.round(activeWeapon.reloadProgress * 100)}%`
                          : `${activeWeapon.magAmmo} / ${activeWeapon.reserveAmmo}`}
                      </span>
                      {isFull && (
                        <span className="text-[10px] font-mono-num text-[#9ca8a3]">
                          [{reloadKeyLabel}] Reload
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            </button>

            {!isMinimal && (
              <div className="border-l border-white/12 pl-3 flex items-center gap-3.5 text-xs">
                <div className="min-w-[74px]">
                  <div className="flex items-center justify-between text-[10px] uppercase text-[#9ca8a3]">
                    <span>Dash</span>
                    <span className="font-mono-num text-[#cbd5e1]">[{dashKeyLabel}]</span>
                  </div>
                  <div className="h-1 w-full bg-[#090b0c] rounded-xs overflow-hidden my-1">
                    <div
                      className="h-full bg-[#38bdf8] transition-all duration-100"
                      style={{ width: `${dashPct}%` }}
                    />
                  </div>
                  <div className="font-mono-num text-[11px] font-semibold text-[#7dd3fc] leading-none">
                    {dashReady ? 'READY' : `${hud.dashCooldown.toFixed(1)}s`}
                  </div>
                </div>

                <div className="min-w-[114px]">
                  <div className="flex items-center justify-between text-[10px] uppercase text-[#9ca8a3] gap-2">
                    <span className="truncate max-w-[110px]">{hud.specialName}</span>
                    <span className="font-mono-num text-[#cbd5e1] shrink-0">[RMB]</span>
                  </div>
                  <div className="h-1 w-full bg-[#090b0c] rounded-xs overflow-hidden my-1">
                    <div
                      className="h-full bg-[#76ff3a] transition-all duration-100"
                      style={{ width: `${specialPct}%` }}
                    />
                  </div>
                  <div className="font-mono-num text-[11px] font-semibold text-[#76ff3a] leading-none">
                    {specialReady ? 'READY' : `${hud.specialCooldown.toFixed(1)}s`}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom-Right: Minimal Tactical Status */}
          {showCombatStats && (
            <div
              style={{
                transform: `scale(${hudScale})`,
                transformOrigin: 'bottom right',
              }}
              className="bg-[rgba(10,14,16,0.74)] border border-white/10 rounded-md px-2.5 py-1.5 text-[11px] text-[#cbd5e1] font-mono-num shadow-[0_4px_14px_rgba(0,0,0,0.4)]"
            >
              {hud.portalActive
                ? 'PORTAL OPEN — ENTER TO ADVANCE'
                : `HOSTILES ${hud.enemiesRemaining}`}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
