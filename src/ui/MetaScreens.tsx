import { useMemo, useState } from 'react';
import {
  CHARACTER_LIST,
  EVOLUTION_COSTS,
  getDefaultVariantId,
  getVariantsForCharacter,
} from '../game/data/characters';
import { WEAPON_LIST } from '../game/data/weapons';
import { renderCharacterPortraitDataUrl } from '../game/rendering/CharacterSprites';
import { renderWeaponPortraitDataUrl } from '../game/rendering/WeaponSprites';
import { getPermanentUpgradeCost, PERMANENT_UPGRADES } from '../game/systems/SaveSystem';
import { CodexDashboard } from './CodexDashboard';
import type {
  CharacterId,
  ControlSettings,
  MenuModal,
  PermanentUpgradeId,
  SaveData,
  WeaponId,
} from '../game/types';

interface MetaModalProps {
  activeModal: Exclude<MenuModal, 'none' | 'multiplayer'>;
  saveData: SaveData;
  onClose: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onUnlockCharacter: (id: CharacterId) => void;
  onSelectVariant: (charId: CharacterId, variantId: string) => void;
  onUnlockVariant: (variantId: string) => void;
  onEvolveCharacter: (id: CharacterId) => void;
  onUnlockWeapon: (id: WeaponId) => void;
  onBuyUpgrade: (id: PermanentUpgradeId) => void;
  onUpdateSettings: (partial: Partial<ControlSettings>) => void;
  onResetControls: () => void;
  onResetSave: () => void;
}

export function MetaModal({
  activeModal,
  saveData,
  onClose,
  onSelectCharacter,
  onUnlockCharacter,
  onSelectVariant,
  onUnlockVariant,
  onEvolveCharacter,
  onUnlockWeapon,
  onBuyUpgrade,
  onUpdateSettings,
  onResetControls,
  onResetSave,
}: MetaModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [inspectChar, setInspectChar] = useState<CharacterId>(saveData.selectedCharacter);
  const [inspectUpgrade, setInspectUpgrade] = useState<PermanentUpgradeId>('hull_plating');

  const portraits = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of CHARACTER_LIST) {
      for (const v of getVariantsForCharacter(c.id)) {
        map[v.id] = renderCharacterPortraitDataUrl(c.id, v.id, 4);
      }
    }
    return map;
  }, []);

  const weaponPortraits = useMemo(() => {
    const map: Partial<Record<WeaponId, string>> = {};
    for (const w of WEAPON_LIST) {
      map[w.id] = renderWeaponPortraitDataUrl(w.id, 3);
    }
    return map;
  }, []);

  const titles: Record<Exclude<MenuModal, 'none' | 'multiplayer'>, string> = {
    characters: 'SURVIVOR ROSTER',
    armory: 'WASTELAND ARMORY',
    upgrades: 'FIELD UPGRADES',
    codex: 'WASTELAND CODEX',
    statistics: 'COMBAT RECORD',
    settings: 'CONTROLS & AUDIO',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titles[activeModal]}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-6 safe-area-pad"
    >
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#111517] border border-white/15 rounded-lg flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-baseline gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#f4f7f5]">
              {titles[activeModal]}
            </h2>
            <span className="font-mono-num text-sm font-semibold text-[#fbbf24]">
              {saveData.scrap} SCRAP
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 bg-[#1c2326] hover:bg-[#263034] border border-white/15 rounded-md text-sm font-semibold text-[#e8ecea] cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto wz-scroll flex-1">
          {activeModal === 'characters' && (() => {
            const focused =
              CHARACTER_LIST.find((ch) => ch.id === inspectChar) ?? CHARACTER_LIST[0];
            const focusedUnlocked = saveData.unlockedCharacters.includes(focused.id);
            const focusedSelected = saveData.selectedCharacter === focused.id;
            const focusedRank = saveData.survivorRanks[focused.id] ?? 0;
            const focusedMaxed = focusedRank >= EVOLUTION_COSTS.length;
            const evoCost = focusedMaxed ? 0 : EVOLUTION_COSTS[focusedRank];
            const canEvolve = focusedUnlocked && !focusedMaxed && saveData.scrap >= evoCost;
            const variants = getVariantsForCharacter(focused.id);
            const activeVariantId =
              saveData.selectedVariants[focused.id] ?? getDefaultVariantId(focused.id);

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left: 10-Survivor Roster Grid */}
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
                  {CHARACTER_LIST.map((c) => {
                    const unlocked = saveData.unlockedCharacters.includes(c.id);
                    const deployed = saveData.selectedCharacter === c.id;
                    const viewing = focused.id === c.id;
                    const rank = saveData.survivorRanks[c.id] ?? 0;
                    const cVarId =
                      saveData.selectedVariants[c.id] ?? getDefaultVariantId(c.id);
                    const spriteSrc = portraits[cVarId];

                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setInspectChar(c.id)}
                        className={`text-left bg-[#171d20] hover:bg-[#1d2529] border rounded-md p-3 flex items-center gap-3 transition-colors cursor-pointer ${
                          viewing
                            ? 'border-[#76ff3a]'
                            : deployed
                              ? 'border-[#38bdf8]/70'
                              : 'border-white/12'
                        }`}
                      >
                        <div className="w-16 h-16 shrink-0 bg-[#111517] border border-white/10 rounded-md flex items-center justify-center overflow-hidden">
                          {spriteSrc && (
                            <img
                              src={spriteSrc}
                              alt={`${c.name} pixel sprite`}
                              className="w-13 h-14 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-lg font-bold text-[#f4f7f5] truncate">
                              {c.name}
                            </h3>
                            <span className="font-mono-num text-[11px] text-[#9ca8a3]">
                              {unlocked
                                ? deployed
                                  ? 'ACTIVE'
                                  : rank > 0
                                    ? `EVO ${rank}`
                                    : 'READY'
                                : `${c.unlockCost} SCRAP`}
                            </span>
                          </div>
                          <div className="text-xs text-[#9ca8a3] truncate">{c.role}</div>
                          <div className="text-[11px] font-mono-num text-[#cbd5e1] mt-1">
                            HP {c.maxHp + rank * 8} · SPD {c.moveSpeed + rank * 3}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right: Selected Survivor Dossier, Evolution & Variants */}
                <div className="lg:col-span-5 bg-[#151b1e] border border-white/12 rounded-md p-3.5 flex flex-col justify-between gap-3">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-16 h-16 shrink-0 bg-[#ddd6c4] border border-white/20 rounded-md flex items-center justify-center overflow-hidden">
                        {portraits[activeVariantId] && (
                          <img
                            src={portraits[activeVariantId]}
                            alt={`${focused.name} active variant`}
                            className="w-14 h-14 object-contain"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-mono-num text-[#9ca8a3]">
                          {focused.role} · EVO RANK {focusedRank}/3
                        </div>
                        <h3 className="font-display text-2xl font-bold text-[#f4f7f5] leading-tight">
                          {focused.name}
                        </h3>
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-mono-num text-[#cbd5e1] mt-0.5">
                          <span>HP {focused.maxHp + focusedRank * 8}</span>
                          <span>SPD {focused.moveSpeed + focusedRank * 3}</span>
                          <span>
                            DMG {Math.round(focused.damageMultiplier * (1 + focusedRank * 0.04) * 100)}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-[#b7c2bd] border-t border-white/10 pt-2.5">
                      <p>
                        <strong className="text-[#f4f7f5]">{focused.passiveName}:</strong>{' '}
                        {focused.passiveDesc}
                      </p>
                      <p>
                        <strong className="text-[#76ff3a]">{focused.specialName}:</strong>{' '}
                        {focused.specialDesc} ({focused.specialCooldown}s)
                      </p>
                    </div>

                    {/* Evolution Upgrade */}
                    {focusedUnlocked && (
                      <div className="bg-[#111517] border border-white/10 rounded-md px-3 py-2 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-[#f4f7f5]">
                            Survivor Evolution ({focusedRank}/3)
                          </div>
                          <div className="text-[11px] text-[#9ca8a3]">
                            +8 HP · +4% DMG · +3 SPD per rank
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canEvolve}
                          onClick={() => onEvolveCharacter(focused.id)}
                          className={`px-3 py-1.5 rounded-md text-xs font-bold shrink-0 ${
                            focusedMaxed
                              ? 'bg-[#1c2326] text-[#76ff3a] cursor-default'
                              : canEvolve
                                ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#090b0c] cursor-pointer'
                                : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                          }`}
                        >
                          {focusedMaxed ? 'Max Evolved' : `Evolve (${evoCost})`}
                        </button>
                      </div>
                    )}

                    {/* Variants List */}
                    <div className="space-y-2 border-t border-white/10 pt-2.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9ca8a3]">
                        Combat Variants
                      </div>
                      {variants.map((v) => {
                        const vUnlocked =
                          v.unlockType === 'default' ||
                          saveData.unlockedVariants.includes(v.id);
                        const vSelected = activeVariantId === v.id;
                        const canBuyVar =
                          !vUnlocked &&
                          focusedUnlocked &&
                          saveData.scrap >= (v.unlockCost ?? 120);

                        return (
                          <div
                            key={v.id}
                            className={`bg-[#111517] border rounded-md p-2 flex items-center gap-2.5 ${
                              vSelected ? 'border-[#76ff3a]' : 'border-white/10'
                            }`}
                          >
                            <div className="w-12 h-12 shrink-0 bg-[#e6dfd1] border border-white/15 rounded-md flex items-center justify-center overflow-hidden">
                              {portraits[v.id] && (
                                <img
                                  src={portraits[v.id]}
                                  alt={`${focused.name} ${v.name}`}
                                  className="w-10 h-10 object-contain"
                                  style={{ imageRendering: 'pixelated' }}
                                />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="font-display text-sm font-bold text-[#f4f7f5]">
                                  {focused.name} — {v.name}
                                </span>
                                <span
                                  className="text-[10px] font-mono-num font-semibold shrink-0"
                                  style={{ color: v.accentColor }}
                                >
                                  {v.unlockLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#b7c2bd] leading-snug mt-0.5">
                                {v.summary}
                              </p>
                            </div>
                            {focusedUnlocked && (
                              <div className="shrink-0">
                                {vUnlocked ? (
                                  <button
                                    type="button"
                                    disabled={vSelected}
                                    onClick={() => onSelectVariant(focused.id, v.id)}
                                    className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                                      vSelected
                                        ? 'bg-[#76ff3a]/20 text-[#76ff3a] cursor-default'
                                        : 'bg-[#1f2930] hover:bg-[#2a3740] text-[#f4f7f5] cursor-pointer'
                                    }`}
                                  >
                                    {vSelected ? 'Equipped' : 'Equip'}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!canBuyVar}
                                    onClick={() => onUnlockVariant(v.id)}
                                    className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                                      canBuyVar
                                        ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090b0c] cursor-pointer'
                                        : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                                    }`}
                                  >
                                    {v.unlockCost ?? 120} Scrap
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Deploy / Unlock Footer */}
                  <div className="pt-2.5 border-t border-white/10">
                    {focusedUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectCharacter(focused.id)}
                        disabled={focusedSelected}
                        className={`w-full py-2.5 px-3 rounded-md text-sm font-bold ${
                          focusedSelected
                            ? 'bg-[#76ff3a]/20 text-[#76ff3a] border border-[#76ff3a]/50 cursor-default'
                            : 'bg-[#76ff3a] hover:bg-[#8bff57] text-[#090b0c] cursor-pointer'
                        }`}
                      >
                        {focusedSelected ? 'Selected for Deployment' : `Deploy ${focused.name}`}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={saveData.scrap < focused.unlockCost}
                        onClick={() => onUnlockCharacter(focused.id)}
                        className={`w-full py-2.5 px-3 rounded-md text-sm font-bold ${
                          saveData.scrap >= focused.unlockCost
                            ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090b0c] cursor-pointer'
                            : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                        }`}
                      >
                        Unlock {focused.name} ({focused.unlockCost} Scrap)
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeModal === 'armory' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {WEAPON_LIST.map((w) => {
                const unlocked = saveData.unlockedWeapons.includes(w.id);
                const canAfford = saveData.scrap >= w.unlockCost;
                return (
                  <div
                    key={w.id}
                    className="bg-[#171d20] border border-white/12 rounded-md p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <div className="w-20 h-10 shrink-0 bg-[#111517] border border-white/10 rounded-md flex items-center justify-center overflow-hidden">
                          {weaponPortraits[w.id] && (
                            <img
                              src={weaponPortraits[w.id]}
                              alt={`${w.name} pixel sprite`}
                              className="w-18 h-8 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-lg sm:text-xl font-bold text-[#f4f7f5] truncate">
                            {w.name}
                          </h3>
                          <span className="text-xs text-[#9ca8a3] block truncate">{w.role}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono-num text-[#cbd5e1] mt-3">
                        <span>DMG: {w.damage}{w.pellets > 1 ? ` x${w.pellets}` : ''}</span>
                        <span>ROF: {w.fireRate}/s</span>
                        <span>MAG: {w.magSize}</span>
                        <span>RLD: {w.reloadTime}s</span>
                      </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-white/10">
                      {unlocked ? (
                        <span className="text-xs font-semibold text-[#76ff3a]">
                          Unlocked in Drop Pool
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onUnlockWeapon(w.id)}
                          className={`w-full py-1.5 px-3 rounded-md text-xs font-bold ${
                            canAfford
                              ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090b0c] cursor-pointer'
                              : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                          }`}
                        >
                          Unlock Blueprint ({w.unlockCost} Scrap)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeModal === 'upgrades' && (() => {
            const focusedUpgrade =
              PERMANENT_UPGRADES.find((u) => u.id === inspectUpgrade) ?? PERMANENT_UPGRADES[0];
            const focusedRank = saveData.permanentUpgrades[focusedUpgrade.id] ?? 0;
            const focusedMaxed = focusedRank >= focusedUpgrade.maxLevel;
            const focusedNextCost = getPermanentUpgradeCost(focusedUpgrade, focusedRank);
            const focusedCanAfford = !focusedMaxed && saveData.scrap >= focusedNextCost;
            const tiers: Array<{ tier: 1 | 2 | 3; label: string; subtitle: string }> = [
              { tier: 1, label: 'Tier I — Foundation Systems', subtitle: '150–250 Scrap start' },
              { tier: 2, label: 'Tier II — Firepower & Munitions', subtitle: '300–400 Scrap start' },
              { tier: 3, label: 'Tier III — Apex Enhancements', subtitle: '500–700+ Scrap start' },
            ];
            const deployedChar =
              CHARACTER_LIST.find((ch) => ch.id === saveData.selectedCharacter) ?? CHARACTER_LIST[0];
            const deployedEvoRank = saveData.survivorRanks[deployedChar.id] ?? 0;
            const deployedEvoMaxed = deployedEvoRank >= EVOLUTION_COSTS.length;
            const deployedEvoCost = deployedEvoMaxed ? 0 : EVOLUTION_COSTS[deployedEvoRank];
            const canEvolveDeployed = !deployedEvoMaxed && saveData.scrap >= deployedEvoCost;

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#151b1e] border border-white/10 rounded-md px-3 py-2 text-[11px] text-[#b7c2bd]">
                  <span>Inspect any node to view its rank cost ladder before investing scrap.</span>
                  <span className="font-mono-num text-[#fbbf24] font-semibold">
                    Sources: Elites, Hidden Stashes, Secret Alcoves, Objectives & Bosses
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  {/* Left: 3-Tier Upgrade Tree */}
                  <div className="lg:col-span-7 space-y-3.5">
                    {tiers.map(({ tier, label, subtitle }) => {
                      const nodes = PERMANENT_UPGRADES.filter((u) => u.tier === tier);
                      return (
                        <div
                          key={tier}
                          className="bg-[#151b1e] border border-white/10 rounded-md p-3.5 space-y-2.5"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-base sm:text-lg font-bold text-[#f4f7f5]">
                              {label}
                            </h3>
                            <span className="font-mono-num text-[11px] text-[#9ca8a3]">
                              {subtitle}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {nodes.map((u) => {
                              const rank = saveData.permanentUpgrades[u.id] ?? 0;
                              const maxed = rank >= u.maxLevel;
                              const cost = getPermanentUpgradeCost(u, rank);
                              const viewing = focusedUpgrade.id === u.id;
                              const affordable = !maxed && saveData.scrap >= cost;
                              return (
                                <button
                                  key={u.id}
                                  type="button"
                                  onClick={() => setInspectUpgrade(u.id)}
                                  className={`text-left bg-[#171d20] hover:bg-[#1e262b] border rounded-md p-3 transition-colors cursor-pointer ${
                                    viewing
                                      ? 'border-[#76ff3a]'
                                      : maxed
                                        ? 'border-[#76ff3a]/40'
                                        : 'border-white/12'
                                  }`}
                                >
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span className="font-display text-base font-bold text-[#f4f7f5] truncate">
                                      {u.name}
                                    </span>
                                    <span className="font-mono-num text-[11px] font-semibold text-[#76ff3a] shrink-0">
                                      {rank}/{u.maxLevel}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[#9ca8a3] mt-0.5 truncate">
                                    {u.statSummary}
                                  </div>
                                  <div className="flex items-center gap-1 mt-2">
                                    {Array.from({ length: u.maxLevel }, (_, idx) => (
                                      <span
                                        key={idx}
                                        className={`h-1.5 flex-1 rounded-xs ${
                                          idx < rank
                                            ? 'bg-[#76ff3a]'
                                            : 'bg-[#090b0c] border border-white/10'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                  <div className="flex items-center justify-between gap-2 mt-2 text-[11px] font-mono-num">
                                    <span className="text-[#9ca8a3] uppercase">{u.category}</span>
                                    <span
                                      className={
                                        maxed
                                          ? 'text-[#76ff3a] font-bold'
                                          : affordable
                                            ? 'text-[#fbbf24] font-bold'
                                            : 'text-[#cbd5e1]'
                                      }
                                    >
                                      {maxed ? 'MAXED' : `${cost} SCRAP`}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {/* Rare Character Evolution Node */}
                    <div className="bg-[#151b1e] border border-[#38bdf8]/35 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-mono-num text-[#38bdf8] uppercase">
                          Rare Evolution · {deployedChar.name} ({deployedEvoRank}/3)
                        </div>
                        <div className="font-display text-base font-bold text-[#f4f7f5]">
                          Survivor Core Evolution (1,000 / 1,750 / 2,750 Scrap)
                        </div>
                        <div className="text-xs text-[#9ca8a3]">
                          +8 Max HP · +4% Weapon DMG · +3 Speed per rank (inspect any survivor in Roster)
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canEvolveDeployed}
                        onClick={() => onEvolveCharacter(deployedChar.id)}
                        className={`px-3.5 py-2 rounded-md text-xs font-bold shrink-0 ${
                          deployedEvoMaxed
                            ? 'bg-[#1c2326] text-[#76ff3a] cursor-default'
                            : canEvolveDeployed
                              ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#090b0c] cursor-pointer'
                              : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                        }`}
                      >
                        {deployedEvoMaxed
                          ? 'Max Evolved'
                          : `Evolve ${deployedChar.name} (${deployedEvoCost})`}
                      </button>
                    </div>
                  </div>

                  {/* Right: Selected Upgrade Tree Inspector */}
                  <div className="lg:col-span-5 lg:sticky lg:top-0 bg-[#151b1e] border border-white/12 rounded-md p-3.5 flex flex-col justify-between gap-3">
                    <div className="space-y-2.5">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
                          <span className="text-[#fbbf24] uppercase">
                            Tier {focusedUpgrade.tier} · {focusedUpgrade.category}
                          </span>
                          <span className="text-[#76ff3a] font-semibold">
                            Rank {focusedRank}/{focusedUpgrade.maxLevel}
                          </span>
                        </div>
                        <h3 className="font-display text-xl sm:text-2xl font-bold text-[#f4f7f5] mt-0.5 leading-tight">
                          {focusedUpgrade.name}
                        </h3>
                        <p className="text-xs text-[#b7c2bd] mt-1 leading-snug">
                          {focusedUpgrade.desc}
                        </p>
                      </div>

                      <div className="bg-[#111517] border border-white/10 rounded-md px-3 py-2 space-y-0.5 text-xs">
                        <div className="text-[#9ca8a3] uppercase font-mono-num text-[10px]">
                          Per-Rank Benefit
                        </div>
                        <div className="font-mono-num font-semibold text-[#76ff3a]">
                          {focusedUpgrade.statSummary}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[10px] font-mono-num uppercase text-[#9ca8a3]">
                          Escalating Rank Cost Ladder
                        </div>
                        <div className="space-y-1">
                          {focusedUpgrade.costs.map((rankCost, idx) => {
                            const purchased = idx < focusedRank;
                            const isNext = idx === focusedRank;
                            return (
                              <div
                                key={idx}
                                className={`flex items-center justify-between px-2.5 py-1.5 rounded border text-xs font-mono-num ${
                                  purchased
                                    ? 'bg-[#76ff3a]/10 border-[#76ff3a]/40 text-[#bef264]'
                                    : isNext
                                      ? 'bg-[#1a2226] border-[#fbbf24]/60 text-[#f4f7f5]'
                                      : 'bg-[#111517] border-white/8 text-[#64748b]'
                                }`}
                              >
                                <span>
                                  Rank {idx + 1}
                                  {purchased ? ' · Active' : isNext ? ' · Next' : ''}
                                </span>
                                <span className="font-bold">
                                  {purchased ? 'OWNED' : `${rankCost} SCRAP`}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/10">
                      <button
                        type="button"
                        disabled={!focusedCanAfford}
                        onClick={() => onBuyUpgrade(focusedUpgrade.id)}
                        className={`w-full py-2 px-4 rounded-md text-sm font-bold ${
                          focusedMaxed
                            ? 'bg-[#1c2326] text-[#76ff3a] cursor-default'
                            : focusedCanAfford
                              ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090b0c] cursor-pointer'
                              : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                        }`}
                      >
                        {focusedMaxed
                          ? 'Maximum Rank Reached'
                          : `Upgrade ${focusedUpgrade.name} (${focusedNextCost} Scrap)`}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {activeModal === 'codex' && <CodexDashboard saveData={saveData} />}

          {activeModal === 'statistics' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 font-mono-num">
                <div className="bg-[#171d20] border border-white/12 rounded-md p-4">
                  <div className="text-xs text-[#9ca8a3]">High Score</div>
                  <div className="text-2xl font-bold text-[#76ff3a] mt-1">
                    {saveData.stats.highScore}
                  </div>
                </div>
                <div className="bg-[#171d20] border border-white/12 rounded-md p-4">
                  <div className="text-xs text-[#9ca8a3]">Best Wave</div>
                  <div className="text-2xl font-bold text-[#f4f7f5] mt-1">
                    {saveData.stats.bestWave}
                  </div>
                </div>
                <div className="bg-[#171d20] border border-white/12 rounded-md p-4">
                  <div className="text-xs text-[#9ca8a3]">Best Survival</div>
                  <div className="text-2xl font-bold text-[#f4f7f5] mt-1">
                    {Math.floor(saveData.stats.bestSurvivalSeconds / 60)}m{' '}
                    {saveData.stats.bestSurvivalSeconds % 60}s
                  </div>
                </div>
                <div className="bg-[#171d20] border border-white/12 rounded-md p-4">
                  <div className="text-xs text-[#9ca8a3]">Runs Played</div>
                  <div className="text-2xl font-bold text-[#f4f7f5] mt-1">
                    {saveData.stats.runsPlayed}
                  </div>
                </div>
                <div className="bg-[#171d20] border border-white/12 rounded-md p-4">
                  <div className="text-xs text-[#9ca8a3]">Total Kills</div>
                  <div className="text-2xl font-bold text-[#f4f7f5] mt-1">
                    {saveData.stats.totalKills}
                  </div>
                </div>
                <div className="bg-[#171d20] border border-white/12 rounded-md p-4">
                  <div className="text-xs text-[#9ca8a3]">Bosses Defeated</div>
                  <div className="text-2xl font-bold text-[#fbbf24] mt-1">
                    {saveData.stats.bossesDefeated}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-4">
                <span className="text-xs text-[#9ca8a3]">
                  Progress is stored locally on this device.
                </span>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-3.5 py-1.5 border border-[#ef4444]/40 text-[#fca5a5] hover:bg-[#ef4444]/15 rounded-md text-xs font-semibold cursor-pointer"
                  >
                    Reset Save Data
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetSave();
                        setConfirmReset(false);
                      }}
                      className="px-3.5 py-1.5 bg-[#ef4444] text-white rounded-md text-xs font-bold cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-1.5 bg-[#1c2326] text-[#e8ecea] rounded-md text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeModal === 'settings' && (
            <div className="space-y-5" data-testid="settings-panel">
              {/* CONTROLS SECTION */}
              <section
                aria-label="Controls"
                data-testid="settings-controls-section"
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#f4f7f5]">
                      CONTROLS &amp; HUD
                    </h3>
                    <p className="text-xs text-[#9ca8a3]">
                      Configure desktop bindings, touch layout, HUD scale, and interface visibility.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="restore-default-controls-btn"
                    onClick={onResetControls}
                    className="px-3 py-1.5 bg-[#1b2226] hover:bg-[#242e33] border border-white/15 rounded-md text-xs font-semibold text-[#e8ecea] transition-colors cursor-pointer"
                  >
                    Restore Default Controls
                  </button>
                </div>

                {/* Interface Mode & HUD Customization */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="bg-[#171d20] border border-white/12 rounded-md p-3.5">
                    <div className="text-sm font-semibold text-[#f4f7f5] mb-1">
                      Interface Mode
                    </div>
                    <div className="text-xs text-[#9ca8a3] mb-2.5">
                      Auto-detect input device or force Desktop / Mobile HUD.
                    </div>
                    <div className="flex gap-1.5">
                      {(
                        [
                          ['auto', 'Auto'],
                          ['desktop', 'Desktop'],
                          ['mobile', 'Mobile'],
                        ] as const
                      ).map(([modeId, label]) => (
                        <button
                          key={modeId}
                          type="button"
                          onClick={() => onUpdateSettings({ controlMode: modeId })}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            saveData.settings.controlMode === modeId
                              ? 'bg-[#76ff3a] text-[#090b0c]'
                              : 'bg-[#111517] text-[#9ca8a3] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-[#171d20] border border-white/12 rounded-md p-3.5">
                    <div className="text-sm font-semibold text-[#f4f7f5] mb-1">
                      HUD Visibility
                    </div>
                    <div className="text-xs text-[#9ca8a3] mb-2.5">
                      Control tactical detail density during combat.
                    </div>
                    <div className="flex gap-1.5">
                      {(
                        [
                          ['full', 'Full'],
                          ['compact', 'Compact'],
                          ['minimal', 'Minimal'],
                        ] as const
                      ).map(([visId, label]) => (
                        <button
                          key={visId}
                          type="button"
                          onClick={() => onUpdateSettings({ hudVisibility: visId })}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            saveData.settings.hudVisibility === visId
                              ? 'bg-[#76ff3a] text-[#090b0c]'
                              : 'bg-[#111517] text-[#9ca8a3] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-[#171d20] border border-white/12 rounded-md p-3.5">
                    <div className="flex justify-between text-sm font-semibold text-[#f4f7f5] mb-2">
                      <span>HUD Scale</span>
                      <span className="font-mono-num text-[#76ff3a]">
                        {Math.round(saveData.settings.hudScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="HUD Scale"
                      min="0.75"
                      max="1.25"
                      step="0.05"
                      value={saveData.settings.hudScale}
                      onChange={(e) =>
                        onUpdateSettings({ hudScale: parseFloat(e.target.value) })
                      }
                      className="w-full accent-[#76ff3a]"
                    />
                  </div>

                  <div className="bg-[#171d20] border border-white/12 rounded-md p-3.5 flex flex-col justify-between gap-2.5">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="text-sm font-semibold text-[#f4f7f5]">
                          Show Wave Objective
                        </div>
                        <div className="text-xs text-[#9ca8a3]">
                          Display optional wave challenge hint in top-right HUD
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={saveData.settings.showWaveObjective}
                        onChange={(e) =>
                          onUpdateSettings({ showWaveObjective: e.target.checked })
                        }
                        className="w-4.5 h-4.5 accent-[#76ff3a]"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 cursor-pointer border-t border-white/8 pt-2">
                      <div>
                        <div className="text-sm font-semibold text-[#f4f7f5]">
                          Show Combat Telemetry
                        </div>
                        <div className="text-xs text-[#9ca8a3]">
                          Display kills, timer, score, and remaining hostiles
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={saveData.settings.showCombatStats}
                        onChange={(e) =>
                          onUpdateSettings({ showCombatStats: e.target.checked })
                        }
                        className="w-4.5 h-4.5 accent-[#76ff3a]"
                      />
                    </label>
                  </div>
                </div>

                {/* Desktop Key Bindings & Mouse Controls Reference */}
                <div className="bg-[#151b1e] border border-white/12 rounded-md p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="font-display text-base font-bold text-[#f4f7f5]">
                      DESKTOP KEYBOARD &amp; MOUSE BINDINGS
                    </h4>
                    <span className="text-[11px] font-mono-num text-[#9ca8a3]">
                      Context menu suppressed during active combat
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                    {(
                      [
                        ['W / A / S / D', 'Move (normalized 8-way)'],
                        ['Mouse Move', 'Aim toward cursor'],
                        ['Left Click (Hold)', 'Shoot / Continuous fire'],
                        ['Right Click', 'Activate Special Ability'],
                        ['Space', 'Dash (cooldown-based)'],
                        ['R', 'Reload weapon'],
                        ['1 / 2', 'Select Primary / Secondary'],
                        ['Scroll Up / Down', 'Switch weapons'],
                        ['P / Esc · M', 'Pause game · Mute audio'],
                      ] as const
                    ).map(([binding, action]) => (
                      <div
                        key={binding}
                        className="flex items-center justify-between gap-2 bg-[#111517] border border-white/8 rounded px-2.5 py-1.5"
                      >
                        <span className="font-mono-num font-bold text-[#76ff3a] shrink-0">
                          {binding}
                        </span>
                        <span className="text-[#cbd5e1] text-right truncate">{action}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mobile Control Layout Preferences */}
                <div className="bg-[#151b1e] border border-white/12 rounded-md p-4 space-y-3">
                  <h4 className="font-display text-base font-bold text-[#f4f7f5]">
                    MOBILE TOUCH CONTROLS
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="bg-[#171d20] border border-white/10 rounded-md p-3">
                      <div className="text-sm font-semibold text-[#f4f7f5] mb-2">
                        Touch Cluster Size
                      </div>
                      <div className="flex gap-1.5">
                        {(
                          [
                            ['standard', 'Standard'],
                            ['compact', 'Compact'],
                          ] as const
                        ).map(([layoutId, label]) => (
                          <button
                            key={layoutId}
                            type="button"
                            onClick={() => onUpdateSettings({ mobileLayout: layoutId })}
                            className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                              saveData.settings.mobileLayout === layoutId
                                ? 'bg-[#76ff3a] text-[#090b0c]'
                                : 'bg-[#111517] text-[#9ca8a3] hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#171d20] border border-white/10 rounded-md p-3">
                      <div className="flex justify-between text-sm font-semibold text-[#f4f7f5] mb-2">
                        <span>Touch Control Opacity</span>
                        <span className="font-mono-num text-[#76ff3a]">
                          {Math.round(saveData.settings.controlOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Touch Control Opacity"
                        min="0.35"
                        max="1.0"
                        step="0.05"
                        value={saveData.settings.controlOpacity}
                        onChange={(e) =>
                          onUpdateSettings({ controlOpacity: parseFloat(e.target.value) })
                        }
                        className="w-full accent-[#76ff3a]"
                      />
                    </div>

                    <div className="bg-[#171d20] border border-white/10 rounded-md p-3">
                      <div className="flex justify-between text-sm font-semibold text-[#f4f7f5] mb-2">
                        <span>Joystick Sensitivity</span>
                        <span className="font-mono-num text-[#76ff3a]">
                          {saveData.settings.joystickSensitivity.toFixed(1)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Joystick Sensitivity"
                        min="0.5"
                        max="2.0"
                        step="0.1"
                        value={saveData.settings.joystickSensitivity}
                        onChange={(e) =>
                          onUpdateSettings({
                            joystickSensitivity: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-[#76ff3a]"
                      />
                    </div>

                    <div className="bg-[#171d20] border border-white/10 rounded-md p-3 flex flex-col justify-between gap-2">
                      <label className="flex items-center justify-between gap-3 cursor-pointer">
                        <div>
                          <div className="text-sm font-semibold text-[#f4f7f5]">
                            Swap Left / Right Sides
                          </div>
                          <div className="text-xs text-[#9ca8a3]">
                            Mirror movement stick and combat cluster
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={saveData.settings.swapSticks}
                          onChange={(e) => onUpdateSettings({ swapSticks: e.target.checked })}
                          className="w-4.5 h-4.5 accent-[#76ff3a]"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 cursor-pointer border-t border-white/8 pt-2">
                        <div>
                          <div className="text-sm font-semibold text-[#f4f7f5]">Auto-Fire</div>
                          <div className="text-xs text-[#9ca8a3]">
                            Automatically target and fire at nearby hostiles
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={saveData.settings.autoFire}
                          onChange={(e) => onUpdateSettings({ autoFire: e.target.checked })}
                          className="w-4.5 h-4.5 accent-[#76ff3a]"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 cursor-pointer border-t border-white/8 pt-2">
                        <div>
                          <div className="text-sm font-semibold text-[#f4f7f5]">
                            Haptic Vibration
                          </div>
                          <div className="text-xs text-[#9ca8a3]">
                            Subtle tactile feedback on touch button press
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={saveData.settings.hapticsEnabled}
                          onChange={(e) =>
                            onUpdateSettings({ hapticsEnabled: e.target.checked })
                          }
                          className="w-4.5 h-4.5 accent-[#76ff3a]"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </section>

              {/* AUDIO SECTION */}
              <section aria-label="Audio" className="space-y-3 pt-1 border-t border-white/10">
                <h3 className="font-display text-lg font-bold text-[#f4f7f5]">AUDIO</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="bg-[#171d20] border border-white/12 rounded-md p-3.5">
                    <div className="flex justify-between text-sm font-semibold text-[#f4f7f5] mb-2">
                      <span>Music Volume</span>
                      <span className="font-mono-num text-[#76ff3a]">
                        {Math.round(saveData.settings.musicVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Music Volume"
                      min="0"
                      max="1"
                      step="0.05"
                      value={saveData.settings.musicVolume}
                      onChange={(e) =>
                        onUpdateSettings({ musicVolume: parseFloat(e.target.value) })
                      }
                      className="w-full accent-[#76ff3a]"
                    />
                  </div>

                  <div className="bg-[#171d20] border border-white/12 rounded-md p-3.5">
                    <div className="flex justify-between text-sm font-semibold text-[#f4f7f5] mb-2">
                      <span>SFX Volume</span>
                      <span className="font-mono-num text-[#76ff3a]">
                        {Math.round(saveData.settings.sfxVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="SFX Volume"
                      min="0"
                      max="1"
                      step="0.05"
                      value={saveData.settings.sfxVolume}
                      onChange={(e) =>
                        onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })
                      }
                      className="w-full accent-[#76ff3a]"
                    />
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
