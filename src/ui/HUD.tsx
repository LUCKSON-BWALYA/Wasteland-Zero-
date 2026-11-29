import { useEffect, useMemo, useRef } from 'react';
import { MUTATIONS } from '../game/data/mutations';
import { RARITY_MULTIPLIERS } from '../game/data/weapons';
import { renderCharacterPortraitDataUrl } from '../game/rendering/CharacterSprites';
import { renderMutationArtworkDataUrl } from '../game/rendering/MutationSprites';
import { renderWeaponPortraitDataUrl } from '../game/rendering/WeaponSprites';
import type { HUDStateSnapshot, MutationId } from '../game/types';

interface HUDProps {
  hud: HUDStateSnapshot;
  muted: boolean;
  isTouchVisible: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onSwitchWeapon: () => void;
}

function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function HUD({
  hud,
  muted,
  isTouchVisible,
  onToggleMute,
  onPause,
  onRestart,
  onSwitchWeapon,
}: HUDProps) {
  const ghostHpRef = useRef<number>(hud.hp);
  const ghostTimerRef = useRef<number>(0);

  useEffect(() => {
    if (hud.hp < ghostHpRef.current) {
      const t = window.setTimeout(() => {
        ghostHpRef.current = hud.hp;
      }, 360);
      ghostTimerRef.current = t;
      return () => window.clearTimeout(t);
    }
    ghostHpRef.current = hud.hp;
  }, [hud.hp]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (ghostHpRef.current / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const shieldPct = hud.maxShield > 0 ? Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100)) : 0;

  const w0 = hud.weapons[0];
  const w1 = hud.weapons[1];
  const activeWeapon = hud.activeSlot === 0 ? w0 : w1 ?? w0;
  const activeWeaponIcon = useMemo(
    () => renderWeaponPortraitDataUrl(activeWeapon.id, 2),
    [activeWeapon.id],
  );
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

  return (
    <div className="fixed inset-0 pointer-events-none safe-area-pad z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Peripheral critical HP vignette */}
      {hud.lowHp && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, transparent 58%, rgba(220, 38, 38, 0.34) 100%)',
          }}
        />
      )}

      {/* TOP ROW */}
      <div className="relative flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Vitality, Shield, Level/XP */}
        <div className="bg-[rgba(14,18,20,0.86)] border border-white/12 rounded-md px-2.5 sm:px-3 py-1.5 sm:py-2 min-w-[148px] sm:min-w-[230px]">
          <div className="flex items-baseline justify-between gap-2 sm:gap-3 mb-1">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#9ca8a3]">
              Hull
            </span>
            <span className="font-mono-num text-xs sm:text-base font-bold text-[#f4f7f5] hud-text-stroke">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          <div className="relative h-2 sm:h-2.5 w-full bg-[#090b0c] border border-white/10 rounded-xs overflow-hidden">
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

          {hud.maxShield > 0 && (
            <div className="relative h-1.5 w-full bg-[#090b0c] border border-white/10 rounded-xs overflow-hidden mt-1">
              <div
                className="absolute inset-y-0 left-0 bg-[#38bdf8] transition-all duration-100"
                style={{ width: `${shieldPct}%` }}
              />
            </div>
          )}

          <div className="mt-1.5">
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span className="font-mono-num text-[10px] sm:text-[11px] font-semibold text-[#76ff3a]">
                MUTATE · LVL {hud.level}
              </span>
              {hud.pendingMutations > 0 ? (
                <span className="font-mono-num text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#76ff3a]/20 border border-[#76ff3a]/60 text-[#bef264] animate-pulse">
                  {hud.pendingMutations} READY
                </span>
              ) : (
                <span className="font-mono-num text-[10px] text-[#9ca8a3]">
                  {hud.xp}/{hud.xpToNext}
                </span>
              )}
            </div>
            <div className="w-full h-2 bg-[#090b0c] border border-white/10 rounded-xs overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.pendingMutations > 0 ? 'bg-[#76ff3a]' : 'bg-[#38bdf8]'
                }`}
                style={{ width: `${hud.pendingMutations > 0 ? 100 : xpPct}%` }}
              />
            </div>
          </div>

          {activeMutations.length > 0 && (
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
                    className="relative w-6 h-6 bg-[#090b0c] border border-white/15 rounded flex items-center justify-center"
                  >
                    {icon && (
                      <img
                        src={icon}
                        alt={def.name}
                        className="w-4 h-4 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    )}
                    {stacks > 1 && (
                      <span className="absolute -bottom-1 -right-1 px-0.5 bg-[#090b0c] text-[9px] font-mono-num font-bold text-[#76ff3a] leading-none">
                        {stacks}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* CO-OP SQUAD BAR */}
          {hud.coopRoomCode && (
            <div
              data-testid="hud-coop-squad"
              className="mt-1.5 pt-1.5 border-t border-white/10 space-y-1"
            >
              <div className="flex items-center justify-between text-[10px] font-mono-num">
                <span className="text-[#7dd3fc] font-bold">
                  ROOM {hud.coopRoomCode}
                </span>
                <span className="text-[#9ca8a3]">
                  {hud.coopIsHost ? 'HOST' : 'SQUAD'}
                </span>
              </div>
              {hud.coopSquad && hud.coopSquad.length > 0 && (
                <div className="space-y-1">
                  {hud.coopSquad.map((mate) => {
                    const matePct = Math.max(
                      0,
                      Math.min(100, (mate.hp / Math.max(1, mate.maxHp)) * 100),
                    );
                    return (
                      <div key={mate.id} className="flex items-center gap-1.5 text-[10px]">
                        <img
                          src={squadPortraits[mate.id]}
                          alt={mate.name}
                          className="w-4 h-4 object-contain shrink-0"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-semibold text-[#e2e8f0]">
                              {mate.name}
                            </span>
                            {mate.down ? (
                              <span className="font-mono-num text-[9px] font-bold text-[#ef4444]">
                                DOWN
                              </span>
                            ) : !mate.connected ? (
                              <span className="font-mono-num text-[9px] text-[#9ca8a3]">
                                OFFLINE
                              </span>
                            ) : (
                              <span className="font-mono-num text-[9px] text-[#9ca8a3]">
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

        {/* Top-Center: Boss Bar, Wave/Sector Banner & Downed/Revive Prompts */}
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-16 md:static md:translate-x-0 flex-1 w-[min(90vw,420px)] md:max-w-md mx-auto flex flex-col items-center gap-1.5">
          {hud.boss && (
            <div className="w-full bg-[rgba(14,18,20,0.92)] border border-[#ef4444]/40 rounded-md px-3 py-1.5 sm:py-2">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <div className="truncate">
                  <span className="font-display text-sm sm:text-base font-bold tracking-wide text-[#f8fafc]">
                    {hud.boss.name}
                  </span>
                  <span className="hidden sm:inline text-xs text-[#9ca8a3] ml-2">
                    {hud.boss.subtitle}
                  </span>
                </div>
                <span className="font-mono-num text-xs font-bold text-[#fca5a5]">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="h-2 sm:h-2.5 w-full bg-[#090b0c] border border-white/10 rounded-xs overflow-hidden">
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
            <div className="w-full bg-[#2b0d11]/92 border border-[#ef4444]/70 px-3.5 py-2 rounded-md text-center space-y-1">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wider text-[#fecaca]">
                DOWNED — CRAWL TO A SQUADMATE FOR REVIVE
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
            <div className="w-64 bg-[rgba(14,18,20,0.92)] border border-[#76ff3a]/60 px-3 py-1.5 rounded-md text-center space-y-1">
              <div className="font-mono-num text-[11px] font-bold text-[#76ff3a]">
                REVIVING SQUADMATE... {Math.round((hud.reviveProgress ?? 0) * 100)}%
              </div>
              <div className="h-1.5 w-full bg-[#090b0c] rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#76ff3a]"
                  style={{ width: `${Math.min(100, (hud.reviveProgress ?? 0) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.bannerText && (
            <div className="bg-[rgba(14,18,20,0.9)] border border-[#f59e0b]/45 px-3.5 py-1 rounded-md text-center">
              <span className="font-display text-xs sm:text-base font-bold tracking-wider text-[#fef08a] whitespace-nowrap">
                {hud.bannerText}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Wave/Score/Scrap + Utility Buttons */}
        <div className="flex items-start gap-1.5 sm:gap-2">
          <div className="bg-[rgba(14,18,20,0.86)] border border-white/12 rounded-md px-2.5 sm:px-3 py-1.5 sm:py-2 text-right">
            <div className="flex items-center justify-end gap-2 sm:gap-3 text-[10px] sm:text-xs text-[#9ca8a3]">
              <span className="hidden sm:inline">{hud.regionName}</span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="font-mono-num text-[#f59e0b] font-semibold">
                WAVE {hud.wave}
              </span>
            </div>
            <div className="flex items-baseline justify-end gap-2 sm:gap-3 mt-0.5">
              <span className="font-mono-num text-sm sm:text-lg font-bold text-[#f4f7f5]" data-testid="hud-score">
                {hud.score}
              </span>
              <span className="font-mono-num text-[11px] sm:text-xs text-[#fbbf24]">
                {hud.scrapEarned} SCRAP
              </span>
              <span className="hidden md:inline font-mono-num text-xs text-[#9ca8a3]">
                {formatTime(hud.elapsedSeconds)}
              </span>
            </div>
            {hud.waveObjectiveText && (
              <div
                data-testid="hud-wave-objective"
                className="font-mono-num text-[10px] text-[#cbd5e1] mt-1 pt-1 border-t border-white/10"
              >
                {hud.waveObjectiveText}
              </div>
            )}
          </div>

          {/* Utility Icon Buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-10 h-10 bg-[rgba(14,18,20,0.88)] hover:bg-[#1f2629] border border-white/15 rounded-md flex items-center justify-center text-[#e8ecea] transition-colors cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {muted ? (
                  <path d="M23 9l-6 6M17 9l6 6" stroke="#ef4444" />
                ) : (
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" stroke="#76ff3a" />
                )}
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart run (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="hidden sm:flex w-10 h-10 bg-[rgba(14,18,20,0.88)] hover:bg-[#1f2629] border border-white/15 rounded-md items-center justify-center text-[#e8ecea] transition-colors cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-10 h-10 bg-[rgba(14,18,20,0.88)] hover:bg-[#1f2629] border border-white/15 rounded-md flex items-center justify-center text-[#e8ecea] transition-colors cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM CLUSTER: Weapons + Abilities (centered on mobile so joysticks stay clear) */}
      <div
        className={`flex items-end ${
          isTouchVisible ? 'justify-center mb-1' : 'justify-between'
        } gap-3`}
      >
        <div className="pointer-events-auto flex items-center gap-2 bg-[rgba(14,18,20,0.88)] border border-white/12 rounded-md px-3 py-2">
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
              <div className="w-12 h-6 sm:w-14 sm:h-7 shrink-0 bg-[#0d1113] border border-white/10 rounded flex items-center justify-center overflow-hidden">
                <img
                  src={activeWeaponIcon}
                  alt={activeWeapon.name}
                  className="w-11 h-5 sm:w-12 sm:h-5 object-contain"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: RARITY_MULTIPLIERS[activeWeapon.rarity].color }}
                />
                <span className="font-display text-sm sm:text-base font-bold text-[#f4f7f5] whitespace-nowrap">
                  {activeWeapon.name}
                </span>
                {w1 && (
                  <span className="font-mono-num text-[11px] text-[#9ca8a3]">
                    [Q {hud.activeSlot + 1}/2]
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 mt-0.5">
                <span className="font-mono-num text-sm font-bold text-[#fef08a]">
                  {activeWeapon.reloading
                    ? `RELOADING ${Math.round(activeWeapon.reloadProgress * 100)}%`
                    : `${activeWeapon.magAmmo} / ${activeWeapon.reserveAmmo}`}
                </span>
                <span className="text-[11px] text-[#9ca8a3] hidden sm:inline">
                  {activeWeapon.role}
                </span>
              </div>
            </div>
          </button>

          {!isTouchVisible && (
            <div className="border-l border-white/12 pl-3 ml-1 flex items-center gap-3 text-xs">
              <div>
                <div className="text-[10px] uppercase text-[#9ca8a3]">Dash [Space]</div>
                <div className="font-mono-num font-semibold text-[#7dd3fc]">
                  {hud.dashCooldown <= 0.05 ? 'READY' : `${hud.dashCooldown.toFixed(1)}s`}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[#9ca8a3]">
                  {hud.specialName} [E]
                </div>
                <div className="font-mono-num font-semibold text-[#76ff3a]">
                  {hud.specialCooldown <= 0.05 ? 'READY' : `${hud.specialCooldown.toFixed(1)}s`}
                </div>
              </div>
            </div>
          )}
        </div>

        {!isTouchVisible && (
          <div className="bg-[rgba(14,18,20,0.78)] border border-white/10 rounded-md px-3 py-1.5 text-xs text-[#9ca8a3] font-mono-num">
            {hud.portalActive
              ? 'PORTAL OPEN — ENTER TO ADVANCE'
              : `HOSTILES ${hud.enemiesRemaining} · KILLS ${hud.kills}`}
          </div>
        )}
      </div>
    </div>
  );
}
