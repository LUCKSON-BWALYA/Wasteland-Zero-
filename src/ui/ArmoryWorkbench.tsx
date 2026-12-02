import { useMemo, useState } from 'react';
import {
  ATTACHMENT_LIST,
  ATTACHMENT_SLOTS,
  ATTACHMENTS,
  isAttachmentCompatibleWithWeapon,
} from '../game/data/attachments';
import {
  computeSpecialWeaponStats,
  evaluateSpecialWeaponChallenge,
  getSpecialWeaponUpgradeCost,
  SPECIAL_WEAPON_LIST,
  SPECIAL_WEAPONS,
} from '../game/data/specialWeapons';
import {
  canAffordCost,
  createDefaultWeaponProgress,
  computeModifiedWeaponStats,
  getWeaponLevelUpgradeCost,
  getWeaponStatAvailableCap,
  getWeaponStatMaxCap,
  getWeaponStatUpgradeCost,
  MAX_WEAPON_LEVEL,
  WEAPON_STAT_CATEGORIES,
} from '../game/data/weaponProgression';
import { WEAPON_LIST, WEAPONS } from '../game/data/weapons';
import {
  renderCustomizedWeaponPortraitDataUrl,
  renderSpecialWeaponPortraitDataUrl,
} from '../game/rendering/WeaponSprites';
import type {
  SaveData,
  SpecialWeaponId,
  WeaponAttachmentId,
  WeaponAttachmentSlot,
  WeaponId,
  WeaponMaterials,
  WeaponUpgradeStatKey,
} from '../game/types';

export interface ArmoryWorkbenchProps {
  saveData: SaveData;
  onUnlockWeapon: (id: WeaponId) => void;
  onUpgradeWeaponLevel: (id: WeaponId) => void;
  onUpgradeWeaponStat: (id: WeaponId, stat: WeaponUpgradeStatKey) => void;
  onUnlockAttachment: (attId: WeaponAttachmentId) => void;
  onEquipAttachment: (
    weaponId: WeaponId,
    slot: WeaponAttachmentSlot,
    attId: WeaponAttachmentId | null,
  ) => void;
  onSaveWeaponBuild: (weaponId: WeaponId, name: string) => void;
  onRenameWeaponBuild: (weaponId: WeaponId, buildId: string, name: string) => void;
  onApplyWeaponBuild: (weaponId: WeaponId, buildId: string) => void;
  onDeleteWeaponBuild: (weaponId: WeaponId, buildId: string) => void;
  onRestoreDefaultWeapon: (weaponId: WeaponId) => void;
  onUnlockSpecialWeapon: (id: SpecialWeaponId) => void;
  onUpgradeSpecialWeapon: (id: SpecialWeaponId) => void;
}

type ArmoryFilter = 'all' | 'firearms' | 'prototypes';
type ArmorySelection =
  | { kind: 'weapon'; id: WeaponId }
  | { kind: 'special'; id: SpecialWeaponId };

function formatCostInline(scrap: number, materials: Partial<WeaponMaterials>, fragments?: number): string {
  const parts: string[] = [];
  if (scrap > 0) parts.push(`${scrap} Scrap`);
  if ((materials.weaponParts ?? 0) > 0) parts.push(`${materials.weaponParts} Parts`);
  if ((materials.advancedComponents ?? 0) > 0) parts.push(`${materials.advancedComponents} Adv`);
  if ((materials.energyCores ?? 0) > 0) parts.push(`${materials.energyCores} Cores`);
  if (fragments && fragments > 0) parts.push(`${fragments} Frags`);
  return parts.join(' · ') || 'Free';
}

export function ArmoryWorkbench({
  saveData,
  onUnlockWeapon,
  onUpgradeWeaponLevel,
  onUpgradeWeaponStat,
  onUnlockAttachment,
  onEquipAttachment,
  onSaveWeaponBuild,
  onRenameWeaponBuild,
  onApplyWeaponBuild,
  onDeleteWeaponBuild,
  onRestoreDefaultWeapon,
  onUnlockSpecialWeapon,
  onUpgradeSpecialWeapon,
}: ArmoryWorkbenchProps) {
  const [armoryFilter, setArmoryFilter] = useState<ArmoryFilter>('all');
  const [selection, setSelection] = useState<ArmorySelection>({
    kind: 'weapon',
    id: 'assault_rifle',
  });
  const [subTab, setSubTab] = useState<'upgrades' | 'attachments' | 'builds'>('upgrades');
  const [activeSlot, setActiveSlot] = useState<WeaponAttachmentSlot>('optic');
  const [hoveredAttachmentId, setHoveredAttachmentId] = useState<WeaponAttachmentId | null>(null);
  const [hoveredStatKey, setHoveredStatKey] = useState<WeaponUpgradeStatKey | null>(null);
  const [inspectRecoil, setInspectRecoil] = useState(false);
  const [buildNameInput, setBuildNameInput] = useState('');
  const [editingBuildId, setEditingBuildId] = useState<string | null>(null);
  const [editingBuildName, setEditingBuildName] = useState('');

  const selectedWeaponId: WeaponId =
    selection.kind === 'weapon' ? selection.id : 'assault_rifle';
  const selectedSpecialId: SpecialWeaponId =
    selection.kind === 'special' ? selection.id : 'thunder_hammer';

  const selectedWeapon = WEAPONS[selectedWeaponId];
  const weaponUnlocked = saveData.unlockedWeapons.includes(selectedWeaponId);
  const prog = saveData.weaponProgression[selectedWeaponId] ?? createDefaultWeaponProgress();

  const baseStats = useMemo(
    () => computeModifiedWeaponStats(selectedWeaponId, createDefaultWeaponProgress()),
    [selectedWeaponId],
  );
  const currentStats = useMemo(
    () => computeModifiedWeaponStats(selectedWeaponId, prog),
    [selectedWeaponId, prog],
  );

  const previewStats = useMemo(() => {
    if (hoveredAttachmentId) {
      const def = ATTACHMENTS[hoveredAttachmentId];
      const compat = isAttachmentCompatibleWithWeapon(hoveredAttachmentId, selectedWeaponId);
      if (def && compat.compatible) {
        return computeModifiedWeaponStats(selectedWeaponId, prog, {
          ...prog.attachments,
          [def.slot]: hoveredAttachmentId,
        });
      }
    }
    if (hoveredStatKey) {
      const curRank = prog.statRanks[hoveredStatKey] ?? 0;
      const cap = getWeaponStatAvailableCap(selectedWeaponId, prog.level, hoveredStatKey);
      if (curRank < cap) {
        return computeModifiedWeaponStats(selectedWeaponId, {
          ...prog,
          statRanks: { ...prog.statRanks, [hoveredStatKey]: curRank + 1 },
        });
      }
    }
    return null;
  }, [hoveredAttachmentId, hoveredStatKey, prog, selectedWeaponId]);

  const displayedStats = previewStats ?? currentStats;

  const inspectSpriteUrl = useMemo(
    () =>
      renderCustomizedWeaponPortraitDataUrl(
        selectedWeaponId,
        prog.attachments,
        prog.level,
        5,
      ),
    [selectedWeaponId, prog.attachments, prog.level],
  );

  const weaponThumbnails = useMemo(() => {
    const map: Partial<Record<WeaponId, string>> = {};
    for (const w of WEAPON_LIST) {
      const wp = saveData.weaponProgression[w.id] ?? createDefaultWeaponProgress();
      map[w.id] = renderCustomizedWeaponPortraitDataUrl(w.id, wp.attachments, wp.level, 2);
    }
    return map;
  }, [saveData.weaponProgression]);

  const specialPortraits = useMemo(() => {
    const map: Partial<Record<SpecialWeaponId, string>> = {};
    for (const sw of SPECIAL_WEAPON_LIST) {
      map[sw.id] = renderSpecialWeaponPortraitDataUrl(sw.id, 4);
    }
    return map;
  }, []);

  const levelCost = getWeaponLevelUpgradeCost(selectedWeaponId, prog.level);
  const canUpgradeLevel =
    weaponUnlocked &&
    levelCost !== null &&
    canAffordCost(saveData.scrap, saveData.materials, levelCost);

  const mountedCount = Object.values(prog.attachments).filter(Boolean).length;

  const triggerInspectKick = () => {
    setInspectRecoil(true);
    window.setTimeout(() => setInspectRecoil(false), 140);
  };

  const renderStatRow = (
    label: string,
    baseVal: number,
    curVal: number,
    prevVal: number,
    unit = '',
    lowerIsBetter = false,
  ) => {
    const compareTarget = previewStats ? prevVal : curVal;
    const reference = previewStats ? curVal : baseVal;
    const diff = Number((compareTarget - reference).toFixed(2));
    const improved = lowerIsBetter ? diff < 0 : diff > 0;
    const worsened = lowerIsBetter ? diff > 0 : diff < 0;

    return (
      <div
        key={label}
        className="bg-[#101416] border border-white/8 rounded px-2.5 py-1.5 flex items-baseline justify-between gap-2"
      >
        <span className="text-[11px] text-[#9ca8a3]">{label}</span>
        <div className="font-mono-num text-xs font-bold flex items-baseline gap-1.5">
          <span
            className={
              improved
                ? 'text-[#76ff3a]'
                : worsened
                  ? 'text-[#f59e0b]'
                  : 'text-[#f4f7f5]'
            }
          >
            {compareTarget}
            {unit}
          </span>
          {diff !== 0 && (
            <span
              className={`text-[10px] ${
                improved ? 'text-[#76ff3a]' : 'text-[#f59e0b]'
              }`}
            >
              ({diff > 0 ? `+${diff}` : diff}
              {unit})
            </span>
          )}
        </div>
      </div>
    );
  };

  const firearmsList = useMemo(
    () =>
      WEAPON_LIST.filter((w) => {
        if (armoryFilter === 'firearms') return !w.isLoopHidden;
        if (armoryFilter === 'prototypes') return Boolean(w.isLoopHidden);
        return true;
      }),
    [armoryFilter],
  );
  const showSpecialPrototypes = armoryFilter === 'all' || armoryFilter === 'prototypes';
  const totalCount = WEAPON_LIST.length + SPECIAL_WEAPON_LIST.length;
  const firearmsCount = WEAPON_LIST.filter((w) => !w.isLoopHidden).length;
  const protoCount =
    WEAPON_LIST.filter((w) => Boolean(w.isLoopHidden)).length + SPECIAL_WEAPON_LIST.length;

  return (
    <div data-testid="armory-workbench" className="space-y-4">
      {/* Top Resource Strip + Unified Armory Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#151b1e] border border-white/10 rounded-md px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-xs">
          <span className="text-[#fbbf24] font-bold" data-testid="armory-scrap-readout">
            {saveData.scrap} SCRAP
          </span>
          <span className="text-[#cbd5e1]" data-testid="armory-parts-readout">
            {saveData.materials.weaponParts} WEAPON PARTS
          </span>
          <span className="text-[#38bdf8]" data-testid="armory-components-readout">
            {saveData.materials.advancedComponents} ADV. COMPONENTS
          </span>
          <span className="text-[#c084fc]" data-testid="armory-cores-readout">
            {saveData.materials.energyCores} ENERGY CORES
          </span>
        </div>

        <div className="inline-flex flex-wrap bg-[#0e1214] border border-white/12 rounded-md p-0.5 gap-1">
          <button
            type="button"
            data-testid="armory-tab-all"
            onClick={() => setArmoryFilter('all')}
            className={`px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
              armoryFilter === 'all'
                ? 'bg-[#76ff3a] text-[#090b0c]'
                : 'text-[#cbd5e1] hover:text-white'
            }`}
          >
            All Armory ({totalCount})
          </button>
          <button
            type="button"
            data-testid="armory-tab-arsenal"
            onClick={() => {
              setArmoryFilter('firearms');
              if (selection.kind === 'special' || WEAPONS[selectedWeaponId]?.isLoopHidden) {
                setSelection({ kind: 'weapon', id: 'assault_rifle' });
              }
            }}
            className={`px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
              armoryFilter === 'firearms'
                ? 'bg-[#76ff3a] text-[#090b0c]'
                : 'text-[#cbd5e1] hover:text-white'
            }`}
          >
            Firearms ({firearmsCount})
          </button>
          <button
            type="button"
            data-testid="armory-tab-special"
            onClick={() => {
              setArmoryFilter('prototypes');
              if (selection.kind === 'weapon' && !WEAPONS[selectedWeaponId]?.isLoopHidden) {
                setSelection({ kind: 'special', id: 'thunder_hammer' });
              }
            }}
            className={`px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
              armoryFilter === 'prototypes'
                ? 'bg-[#38bdf8] text-[#090b0c]'
                : 'text-[#cbd5e1] hover:text-white'
            }`}
          >
            Prototypes &amp; Loop ({protoCount})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Unified Armory Selector (Firearms, Loop Hidden Weapons, & Temporary Special Prototypes) */}
        <div className="lg:col-span-4 lg:sticky lg:top-0 space-y-2 max-h-[580px] overflow-y-auto wz-scroll pr-1">
          {firearmsList.map((w) => {
            const unlocked = saveData.unlockedWeapons.includes(w.id);
            const wp = saveData.weaponProgression[w.id] ?? createDefaultWeaponProgress();
            const isSelected = selection.kind === 'weapon' && selection.id === w.id;
            const attachCount = Object.values(wp.attachments).filter(Boolean).length;
            return (
              <button
                key={w.id}
                type="button"
                data-testid={`armory-weapon-${w.id}`}
                onClick={() => {
                  setSelection({ kind: 'weapon', id: w.id });
                  setHoveredAttachmentId(null);
                  setHoveredStatKey(null);
                }}
                className={`w-full text-left bg-[#171d20] hover:bg-[#1e262b] border rounded-md p-2.5 flex items-center gap-3 transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#76ff3a]'
                    : unlocked
                      ? 'border-white/12'
                      : 'border-white/8 opacity-85'
                }`}
              >
                <div className="w-14 h-7 shrink-0 bg-[#0d1113] border border-white/10 rounded flex items-center justify-center overflow-hidden">
                  {weaponThumbnails[w.id] && (
                    <img
                      src={weaponThumbnails[w.id]}
                      alt={w.name}
                      className="w-12 h-6 object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#f4f7f5] truncate">
                      {w.name}
                    </span>
                    <span
                      className={`font-mono-num text-[10px] font-bold shrink-0 ${
                        unlocked
                          ? 'text-[#76ff3a]'
                          : w.isLoopHidden
                            ? 'text-[#c084fc]'
                            : 'text-[#fbbf24]'
                      }`}
                    >
                      {unlocked
                        ? `LVL ${wp.level}`
                        : w.isLoopHidden
                          ? `LOOP ${w.loopUnlockRequirement ?? 1}`
                          : `${w.unlockCost}S`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="text-[11px] text-[#9ca8a3] truncate">
                      {w.isLoopHidden ? 'LOOP HIDDEN' : w.category.toUpperCase()} · {w.role}
                    </span>
                    {unlocked && (
                      <div className="flex items-center gap-0.5 shrink-0" title={`${attachCount}/5 attachments`}>
                        {ATTACHMENT_SLOTS.map((slot) => (
                          <span
                            key={slot.id}
                            className={`w-1.5 h-1.5 rounded-xs ${
                              wp.attachments[slot.id] ? 'bg-[#38bdf8]' : 'bg-white/15'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          {showSpecialPrototypes && (
            <>
              <div className="pt-2 pb-1 px-1 flex items-center justify-between text-[10px] font-mono-num uppercase tracking-wider text-[#38bdf8]">
                <span>Special Prototypes (In-Run Finds)</span>
                <span className="text-[#9ca8a3]">Finite Charges</span>
              </div>
              {SPECIAL_WEAPON_LIST.map((sw) => {
                const entry = saveData.specialWeapons[sw.id] ?? {
                  state: 'unknown' as const,
                  level: 1,
                  fragments: 0,
                };
                const isSelected = selection.kind === 'special' && selection.id === sw.id;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    data-testid={`armory-special-${sw.id}`}
                    onClick={() => {
                      setSelection({ kind: 'special', id: sw.id });
                      setHoveredAttachmentId(null);
                      setHoveredStatKey(null);
                    }}
                    className={`w-full text-left bg-[#171d20] hover:bg-[#1e262b] border rounded-md p-2.5 flex items-center gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#38bdf8]'
                        : entry.state === 'unlocked'
                          ? 'border-white/16'
                          : 'border-white/8 opacity-85'
                    }`}
                  >
                    <div
                      className="w-14 h-7 shrink-0 bg-[#0d1113] border rounded flex items-center justify-center overflow-hidden"
                      style={{ borderColor: entry.state === 'unknown' ? 'rgba(255,255,255,0.1)' : `${sw.accentColor}66` }}
                    >
                      {specialPortraits[sw.id] && (
                        <img
                          src={specialPortraits[sw.id]}
                          alt={entry.state === 'unknown' ? 'Classified prototype' : sw.name}
                          className={`w-12 h-6 object-contain ${
                            entry.state === 'unknown' ? 'brightness-0 invert opacity-25' : ''
                          }`}
                          style={{ imageRendering: 'pixelated' }}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#f4f7f5] truncate">
                          {entry.state === 'unknown' ? `${sw.orderNumber}. CLASSIFIED` : sw.name}
                        </span>
                        <span
                          className="font-mono-num text-[10px] font-bold shrink-0"
                          style={{ color: entry.state === 'unlocked' ? '#76ff3a' : sw.accentColor }}
                        >
                          {entry.state === 'unlocked'
                            ? `LVL ${entry.level}`
                            : entry.state === 'discovered'
                              ? `${entry.fragments}/${sw.fragmentsRequired}F`
                              : 'LOCKED'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="text-[11px] text-[#9ca8a3] truncate">
                          PROTOTYPE · IN-RUN DROP
                        </span>
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: sw.accentColor }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </>
          )}
        </div>

        {/* Right Column: Workbench OR Special Prototype Inspector */}
        {selection.kind === 'weapon' ? (
          <div className="lg:col-span-8 bg-[#151b1e] border border-white/12 rounded-md p-4 space-y-4">
            {/* Weapon Header + Interactive Inspection Stage */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#101416] border border-white/12 text-[#38bdf8]">
                    {selectedWeapon.category.toUpperCase()}
                  </span>
                  {selectedWeapon.isLoopHidden && (
                    <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#241333] border border-[#c084fc]/50 text-[#e9d5ff]">
                      LOOP {selectedWeapon.loopUnlockRequirement ?? 1} HIDDEN
                    </span>
                  )}
                  <span className="font-mono-num text-[11px] font-bold text-[#76ff3a]">
                    LEVEL {prog.level} / {MAX_WEAPON_LEVEL}
                  </span>
                  <span className="text-xs text-[#9ca8a3]">{selectedWeapon.role}</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#f4f7f5] mt-1">
                  {selectedWeapon.name}
                </h3>
              </div>

              {!weaponUnlocked ? (
                selectedWeapon.isLoopHidden ? (
                  <div
                    data-testid="loop-locked-weapon-badge"
                    className="px-3.5 py-2 rounded-md bg-[#20132e] border border-[#c084fc]/45 text-xs font-semibold text-[#e9d5ff]"
                  >
                    Enter Campaign Loop {selectedWeapon.loopUnlockRequirement ?? 1} to Unlock
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="unlock-selected-weapon-btn"
                    disabled={saveData.scrap < selectedWeapon.unlockCost}
                    onClick={() => onUnlockWeapon(selectedWeaponId)}
                    className={`px-4 py-2 rounded-md text-xs font-bold ${
                      saveData.scrap >= selectedWeapon.unlockCost
                        ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090b0c] cursor-pointer'
                        : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                    }`}
                  >
                    Unlock Blueprint ({selectedWeapon.unlockCost} Scrap)
                  </button>
                )
              ) : levelCost ? (
                <button
                  type="button"
                  data-testid="upgrade-weapon-level-btn"
                  disabled={!canUpgradeLevel}
                  onClick={() => onUpgradeWeaponLevel(selectedWeaponId)}
                  className={`px-3.5 py-2 rounded-md text-xs font-bold text-right ${
                    canUpgradeLevel
                      ? 'bg-[#76ff3a] hover:bg-[#8bff57] text-[#090b0c] cursor-pointer'
                      : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                  }`}
                >
                  <div>Upgrade to LVL {prog.level + 1}</div>
                  <div className="font-mono-num text-[10px] opacity-85">
                    {formatCostInline(levelCost.scrap, levelCost.materials)}
                  </div>
                </button>
              ) : (
                <div className="px-3 py-1.5 rounded bg-[#101c13] border border-[#76ff3a]/50 font-mono-num text-xs font-bold text-[#76ff3a]">
                  MAX CHASSIS LVL 5
                </div>
              )}
            </div>

            {/* Interactive Inspection Stage */}
            <div className="bg-[#0b0f11] border border-white/10 rounded-md p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <button
                type="button"
                onClick={triggerInspectKick}
                title="Click to test-cycle weapon action"
                className="flex-1 flex flex-col items-center justify-center py-2 cursor-pointer group focus:outline-none"
              >
                <div
                  className="transition-transform duration-150 group-hover:scale-105"
                  style={{
                    transform: inspectRecoil
                      ? 'translateX(-10px) rotate(-6deg)'
                      : 'translateX(0) rotate(0deg)',
                  }}
                >
                  {inspectSpriteUrl && (
                    <img
                      data-testid="armory-weapon-preview-img"
                      src={inspectSpriteUrl}
                      alt={`${selectedWeapon.name} customized view`}
                      className="w-44 h-20 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  )}
                </div>
                <span className="text-[10px] font-mono-num text-[#64748b] mt-1">
                  CLICK WEAPON TO CYCLE ACTION · {mountedCount}/5 ATTACHMENTS MOUNTED
                </span>
              </button>

              {/* Mounted Slot Summary */}
              <div className="w-full sm:w-56 space-y-1">
                {ATTACHMENT_SLOTS.map((slot) => {
                  const eqId = prog.attachments[slot.id];
                  const eqDef = eqId ? ATTACHMENTS[eqId] : null;
                  return (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between gap-2 bg-[#13181b] border border-white/8 rounded px-2 py-1 text-[11px]"
                    >
                      <span className="font-mono-num text-[#9ca8a3]">{slot.short}</span>
                      <span
                        className={`truncate font-semibold ${
                          eqDef ? 'text-[#f4f7f5]' : 'text-[#475569]'
                        }`}
                        style={eqDef ? { color: eqDef.accentColor } : undefined}
                      >
                        {eqDef ? eqDef.name : 'Empty'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Stat Comparison Grid */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-[#9ca8a3]">
                  Performance Profile {previewStats ? '(Previewing Change)' : '(Base → Current)'}
                </span>
                <span className="font-mono-num text-[#7dd3fc]">
                  DMG TYPE: {displayedStats.damageType.toUpperCase()}
                  {displayedStats.armorPenetration > 0
                    ? ` · AP ${Math.round(displayedStats.armorPenetration * 100)}%`
                    : ''}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {renderStatRow(
                  'Damage',
                  baseStats.damage,
                  currentStats.damage,
                  displayedStats.damage,
                  selectedWeapon.pellets > 1 ? ` x${selectedWeapon.pellets}` : '',
                )}
                {renderStatRow(
                  'Est. DPS',
                  baseStats.estimatedDps,
                  currentStats.estimatedDps,
                  displayedStats.estimatedDps,
                )}
                {renderStatRow(
                  'Fire Rate',
                  baseStats.fireRate,
                  currentStats.fireRate,
                  displayedStats.fireRate,
                  '/s',
                )}
                {renderStatRow(
                  'Magazine',
                  baseStats.magSize,
                  currentStats.magSize,
                  displayedStats.magSize,
                )}
                {renderStatRow(
                  'Reload',
                  baseStats.reloadTime,
                  currentStats.reloadTime,
                  displayedStats.reloadTime,
                  's',
                  true,
                )}
                {renderStatRow(
                  'Spread',
                  baseStats.spreadDeg,
                  currentStats.spreadDeg,
                  displayedStats.spreadDeg,
                  '°',
                  true,
                )}
                {renderStatRow(
                  'Recoil',
                  Math.round(baseStats.recoilMult * 100),
                  Math.round(currentStats.recoilMult * 100),
                  Math.round(displayedStats.recoilMult * 100),
                  '%',
                  true,
                )}
                {renderStatRow(
                  'Crit Chance',
                  Math.round((0.05 + baseStats.critChanceBonus) * 100),
                  Math.round((0.05 + currentStats.critChanceBonus) * 100),
                  Math.round((0.05 + displayedStats.critChanceBonus) * 100),
                  '%',
                )}
                {renderStatRow(
                  'Crit Mult',
                  Number((1.85 + baseStats.critDamageBonus).toFixed(2)),
                  Number((1.85 + currentStats.critDamageBonus).toFixed(2)),
                  Number((1.85 + displayedStats.critDamageBonus).toFixed(2)),
                  'x',
                )}
                {renderStatRow(
                  'Velocity',
                  baseStats.projectileSpeed,
                  currentStats.projectileSpeed,
                  displayedStats.projectileSpeed,
                )}
                {renderStatRow(
                  'Range',
                  baseStats.range,
                  currentStats.range,
                  displayedStats.range,
                )}
                {renderStatRow(
                  'Noise',
                  Math.round(baseStats.noiseScale * 100),
                  Math.round(currentStats.noiseScale * 100),
                  Math.round(displayedStats.noiseScale * 100),
                  '%',
                  true,
                )}
              </div>
            </div>

            {/* Sub-navigation: Upgrades (9) | Attachments (5 Slots) | Builds */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 pb-2.5">
              {(
                [
                  ['upgrades', 'Stat Upgrades (9)'],
                  ['attachments', 'Modular Attachments (5)'],
                  ['builds', `Saved Builds (${prog.savedBuilds.length}/4)`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`armory-subtab-${id}`}
                  onClick={() => {
                    setSubTab(id);
                    setHoveredAttachmentId(null);
                    setHoveredStatKey(null);
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-bold transition-colors cursor-pointer ${
                    subTab === id
                      ? 'bg-[#263238] text-[#76ff3a] border border-[#76ff3a]/50'
                      : 'bg-[#101416] text-[#cbd5e1] border border-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* SUB-VIEW 1: 9 STAT UPGRADES */}
            {subTab === 'upgrades' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {WEAPON_STAT_CATEGORIES.map((cat) => {
                  const rank = prog.statRanks[cat.key] ?? 0;
                  const maxCap = getWeaponStatMaxCap(selectedWeaponId, cat.key);
                  const availCap = getWeaponStatAvailableCap(
                    selectedWeaponId,
                    prog.level,
                    cat.key,
                  );
                  const cost = getWeaponStatUpgradeCost(selectedWeaponId, cat.key, rank);
                  const maxed = rank >= maxCap;
                  const levelGated = !maxed && rank >= availCap;
                  const affordable =
                    weaponUnlocked &&
                    !maxed &&
                    !levelGated &&
                    cost !== null &&
                    canAffordCost(saveData.scrap, saveData.materials, cost);

                  return (
                    <div
                      key={cat.key}
                      onMouseEnter={() => setHoveredStatKey(cat.key)}
                      onMouseLeave={() => setHoveredStatKey(null)}
                      className="bg-[#101416] border border-white/10 rounded-md p-3 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[#f4f7f5]">
                            {cat.label}
                          </span>
                          <span className="font-mono-num text-[11px] font-bold text-[#76ff3a]">
                            {rank}/{maxCap}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9ca8a3] mt-0.5">
                          {cat.perRankSummary}
                        </div>

                        {/* Rank Pips */}
                        <div className="flex items-center gap-1 mt-2">
                          {Array.from({ length: maxCap }).map((_, idx) => {
                            const filled = idx < rank;
                            const unlockedSlot = idx < availCap;
                            return (
                              <span
                                key={idx}
                                className={`h-1.5 flex-1 rounded-xs ${
                                  filled
                                    ? 'bg-[#76ff3a]'
                                    : unlockedSlot
                                      ? 'bg-white/20'
                                      : 'bg-white/6 border border-white/10'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {!weaponUnlocked ? (
                        <div className="text-[10px] font-mono-num text-[#64748b]">
                          Unlock weapon first
                        </div>
                      ) : maxed ? (
                        <div className="text-[11px] font-mono-num font-bold text-[#76ff3a]">
                          CATEGORY MAXED
                        </div>
                      ) : levelGated ? (
                        <div className="text-[10px] font-mono-num text-[#f59e0b]">
                          Requires Weapon LVL {prog.level + 1}
                        </div>
                      ) : cost ? (
                        <button
                          type="button"
                          data-testid={`upgrade-stat-${cat.key}`}
                          disabled={!affordable}
                          onClick={() => onUpgradeWeaponStat(selectedWeaponId, cat.key)}
                          className={`w-full py-1.5 px-2 rounded text-[11px] font-bold ${
                            affordable
                              ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#090b0c] cursor-pointer'
                              : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                          }`}
                        >
                          Upgrade ({formatCostInline(cost.scrap, cost.materials)})
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            {/* SUB-VIEW 2: MODULAR ATTACHMENTS (5 SLOTS) */}
            {subTab === 'attachments' && (
              <div className="space-y-3">
                {/* Slot Tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {ATTACHMENT_SLOTS.map((slot) => {
                    const equippedId = prog.attachments[slot.id];
                    const active = activeSlot === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        data-testid={`attachment-slot-${slot.id}`}
                        onClick={() => {
                          setActiveSlot(slot.id);
                          setHoveredAttachmentId(null);
                        }}
                        className={`px-3 py-1.5 rounded text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                          active
                            ? 'bg-[#1d2830] border-[#38bdf8] text-[#f4f7f5]'
                            : 'bg-[#101416] border-white/10 text-[#9ca8a3] hover:text-white'
                        }`}
                      >
                        <span>{slot.label}</span>
                        {equippedId && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#76ff3a]" />
                        )}
                      </button>
                    );
                  })}
                  {prog.attachments[activeSlot] && weaponUnlocked && (
                    <button
                      type="button"
                      onClick={() => onEquipAttachment(selectedWeaponId, activeSlot, null)}
                      className="ml-auto px-2.5 py-1 rounded text-[11px] font-semibold bg-[#271518] border border-[#ef4444]/40 text-[#fca5a5] hover:bg-[#381b20] cursor-pointer"
                    >
                      Remove {ATTACHMENT_SLOTS.find((s) => s.id === activeSlot)?.label}
                    </button>
                  )}
                </div>

                {/* Attachments List for Selected Slot (includes explicit incompatibility reasons) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ATTACHMENT_LIST.filter((a) => a.slot === activeSlot).map((att) => {
                    const compat = isAttachmentCompatibleWithWeapon(att.id, selectedWeaponId);
                    const unlocked = saveData.unlockedAttachments.includes(att.id);
                    const equipped = prog.attachments[activeSlot] === att.id;
                    const canCraft =
                      !unlocked &&
                      canAffordCost(saveData.scrap, saveData.materials, att.unlockCost);

                    return (
                      <div
                        key={att.id}
                        data-testid={`attachment-card-${att.id}`}
                        onMouseEnter={() => compat.compatible && setHoveredAttachmentId(att.id)}
                        onMouseLeave={() => setHoveredAttachmentId(null)}
                        className={`bg-[#101416] border rounded-md p-3 flex flex-col justify-between gap-2 ${
                          equipped
                            ? 'border-[#76ff3a]'
                            : !compat.compatible
                              ? 'border-[#ef4444]/30 opacity-80'
                              : 'border-white/12'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span
                                className="font-display text-sm font-bold"
                                style={{ color: att.accentColor }}
                              >
                                {att.name}
                              </span>
                              <span className="ml-2 font-mono-num text-[10px] text-[#9ca8a3]">
                                T{att.tier}
                              </span>
                            </div>
                            {equipped && (
                              <span className="font-mono-num text-[10px] font-bold text-[#76ff3a]">
                                MOUNTED
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-[#9ca8a3] leading-snug">
                            {att.desc}
                          </p>

                          <div className="space-y-0.5 text-[11px] font-mono-num">
                            {att.pros.map((p) => (
                              <div key={p} className="text-[#76ff3a] flex items-baseline gap-1.5">
                                <span aria-hidden="true">▲</span>
                                <span>{p}</span>
                              </div>
                            ))}
                            {att.cons.map((c) => (
                              <div key={c} className="text-[#fbbf24] flex items-baseline gap-1.5">
                                <span aria-hidden="true">▼</span>
                                <span>{c}</span>
                              </div>
                            ))}
                          </div>

                          {!compat.compatible && (
                            <div
                              data-testid={`incompatible-reason-${att.id}`}
                              className="bg-[#2a1215] border border-[#ef4444]/40 rounded px-2 py-1 text-[11px] font-semibold text-[#fca5a5]"
                            >
                              Incompatible: {compat.reason}
                            </div>
                          )}
                        </div>

                        <div className="pt-1.5 border-t border-white/8">
                          {!unlocked ? (
                            <button
                              type="button"
                              data-testid={`craft-attachment-${att.id}`}
                              disabled={!canCraft}
                              onClick={() => onUnlockAttachment(att.id)}
                              className={`w-full py-1.5 px-2.5 rounded text-xs font-bold ${
                                canCraft
                                  ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090b0c] cursor-pointer'
                                  : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                              }`}
                            >
                              Craft ({formatCostInline(att.unlockCost.scrap, att.unlockCost.materials)})
                            </button>
                          ) : !weaponUnlocked ? (
                            <div className="text-[11px] font-mono-num text-[#64748b]">
                              Unlock weapon to equip
                            </div>
                          ) : !compat.compatible ? (
                            <button
                              type="button"
                              disabled
                              className="w-full py-1.5 px-2.5 rounded text-xs font-bold bg-[#1c2326] text-[#64748b] cursor-not-allowed"
                            >
                              Incompatible Class
                            </button>
                          ) : (
                            <button
                              type="button"
                              data-testid={`equip-attachment-${att.id}`}
                              onClick={() =>
                                onEquipAttachment(
                                  selectedWeaponId,
                                  activeSlot,
                                  equipped ? null : att.id,
                                )
                              }
                              className={`w-full py-1.5 px-2.5 rounded text-xs font-bold cursor-pointer ${
                                equipped
                                  ? 'bg-[#261618] hover:bg-[#381d20] border border-[#ef4444]/40 text-[#fca5a5]'
                                  : 'bg-[#76ff3a] hover:bg-[#8bff57] text-[#090b0c]'
                              }`}
                            >
                              {equipped ? 'Unequip' : 'Equip Attachment'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SUB-VIEW 3: SAVED BUILDS & FACTORY DEFAULT */}
            {subTab === 'builds' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={buildNameInput}
                    maxLength={24}
                    onChange={(e) => setBuildNameInput(e.target.value)}
                    placeholder="Build name (e.g. Crit Sniper)"
                    className="flex-1 min-w-[180px] bg-[#0e1214] border border-white/15 rounded px-3 py-1.5 text-xs text-[#f4f7f5] placeholder-[#64748b] focus:outline-none focus:border-[#76ff3a]"
                  />
                  <button
                    type="button"
                    data-testid="save-weapon-build-btn"
                    disabled={!weaponUnlocked}
                    onClick={() => {
                      onSaveWeaponBuild(
                        selectedWeaponId,
                        buildNameInput.trim() || `Loadout ${prog.savedBuilds.length + 1}`,
                      );
                      setBuildNameInput('');
                    }}
                    className={`px-3.5 py-1.5 rounded text-xs font-bold ${
                      weaponUnlocked
                        ? 'bg-[#76ff3a] hover:bg-[#8bff57] text-[#090b0c] cursor-pointer'
                        : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                    }`}
                  >
                    Save Current Build
                  </button>
                  <button
                    type="button"
                    data-testid="restore-default-build-btn"
                    disabled={!weaponUnlocked || mountedCount === 0}
                    onClick={() => onRestoreDefaultWeapon(selectedWeaponId)}
                    className={`px-3 py-1.5 rounded text-xs font-semibold border ${
                      weaponUnlocked && mountedCount > 0
                        ? 'bg-[#1c2326] hover:bg-[#273136] border-white/15 text-[#cbd5e1] cursor-pointer'
                        : 'bg-[#131719] border-white/8 text-[#475569] cursor-not-allowed'
                    }`}
                  >
                    Restore Factory Default
                  </button>
                </div>

                {prog.savedBuilds.length === 0 ? (
                  <div className="bg-[#101416] border border-white/10 rounded p-4 text-xs text-[#9ca8a3]">
                    No saved builds for {selectedWeapon.name} yet. Mount attachments and save up to 4 custom presets.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {prog.savedBuilds.map((build) => {
                      const isActive = prog.activeBuildId === build.id;
                      const isEditing = editingBuildId === build.id;
                      const mountedList = ATTACHMENT_SLOTS.map((s) => {
                        const id = build.attachments[s.id];
                        return id ? ATTACHMENTS[id]?.name : null;
                      }).filter(Boolean);

                      return (
                        <div
                          key={build.id}
                          className={`bg-[#101416] border rounded-md p-3 flex flex-wrap items-center justify-between gap-2 ${
                            isActive ? 'border-[#76ff3a]' : 'border-white/10'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={editingBuildName}
                                  maxLength={24}
                                  onChange={(e) => setEditingBuildName(e.target.value)}
                                  className="bg-[#0b0f11] border border-[#38bdf8] rounded px-2 py-1 text-xs text-[#f4f7f5]"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    onRenameWeaponBuild(
                                      selectedWeaponId,
                                      build.id,
                                      editingBuildName,
                                    );
                                    setEditingBuildId(null);
                                  }}
                                  className="px-2 py-1 rounded bg-[#38bdf8] text-[#090b0c] text-[11px] font-bold cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="font-display text-sm font-bold text-[#f4f7f5]">
                                  {build.name}
                                </span>
                                {isActive && (
                                  <span className="font-mono-num text-[10px] font-bold text-[#76ff3a]">
                                    ACTIVE
                                  </span>
                                )}
                              </div>
                            )}
                            <div className="text-[11px] text-[#9ca8a3] mt-0.5 truncate">
                              {mountedList.length > 0 ? mountedList.join(' · ') : 'Factory Stock'}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onApplyWeaponBuild(selectedWeaponId, build.id)}
                              className="px-2.5 py-1 rounded bg-[#1d2a20] hover:bg-[#27392b] border border-[#76ff3a]/40 text-[#76ff3a] text-[11px] font-bold cursor-pointer"
                            >
                              Apply
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBuildId(build.id);
                                setEditingBuildName(build.name);
                              }}
                              className="px-2.5 py-1 rounded bg-[#1c2326] hover:bg-[#263034] border border-white/12 text-[#cbd5e1] text-[11px] font-semibold cursor-pointer"
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteWeaponBuild(selectedWeaponId, build.id)}
                              className="px-2.5 py-1 rounded bg-[#261618] hover:bg-[#381d20] border border-[#ef4444]/35 text-[#fca5a5] text-[11px] font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* RIGHT COLUMN: SPECIAL PROTOTYPE BLUEPRINT INSPECTOR (TEMPORARY IN-RUN FINDS, NO [F] SLOT) */
          (() => {
            const sw = SPECIAL_WEAPONS[selectedSpecialId];
            const entry = saveData.specialWeapons[sw.id] ?? {
              state: 'unknown' as const,
              level: 1,
              fragments: 0,
            };
            const evalChallenge = evaluateSpecialWeaponChallenge(
              sw.id,
              entry,
              saveData.specialChallenges,
            );
            const stats = computeSpecialWeaponStats(sw.id, entry.level);
            const upgradeCost =
              entry.state === 'unlocked' ? getSpecialWeaponUpgradeCost(entry.level) : null;
            const canCraftUnlock =
              entry.state !== 'unlocked' &&
              evalChallenge.canUnlock &&
              canAffordCost(saveData.scrap, saveData.materials, sw.craftCost);
            const canUpgrade =
              entry.state === 'unlocked' &&
              upgradeCost !== null &&
              entry.fragments >= upgradeCost.fragments &&
              canAffordCost(saveData.scrap, saveData.materials, {
                scrap: upgradeCost.scrap,
                materials: upgradeCost.materials,
              });

            return (
              <div
                data-testid={`special-weapon-card-${sw.id}`}
                className="lg:col-span-8 bg-[#151b1e] border border-white/12 rounded-md p-4 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#101416] border border-white/12"
                        style={{ color: sw.accentColor }}
                      >
                        {sw.orderNumber}. {sw.shortTag}
                      </span>
                      <span className="font-mono-num text-[11px] font-bold text-[#38bdf8]">
                        {entry.state === 'unlocked'
                          ? `FORGED · LVL ${entry.level}/5`
                          : entry.state === 'discovered'
                            ? 'DISCOVERED'
                            : 'CLASSIFIED'}
                      </span>
                      <span className="text-xs text-[#9ca8a3]">
                        {entry.state === 'unknown' ? sw.unknownTeaser : sw.categoryLabel}
                      </span>
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#f4f7f5] mt-1">
                      {entry.state === 'unknown' ? `${sw.orderNumber}. CLASSIFIED PROTOTYPE` : sw.name}
                    </h3>
                  </div>

                  {entry.state !== 'unlocked' ? (
                    <button
                      type="button"
                      data-testid={`unlock-special-${sw.id}`}
                      disabled={!canCraftUnlock}
                      onClick={() => onUnlockSpecialWeapon(sw.id)}
                      className={`px-4 py-2 rounded-md text-xs font-bold ${
                        canCraftUnlock
                          ? 'bg-[#76ff3a] hover:bg-[#8bff57] text-[#090b0c] cursor-pointer'
                          : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                      }`}
                    >
                      {entry.state === 'unknown'
                        ? `Discover & Forge (${formatCostInline(sw.craftCost.scrap, sw.craftCost.materials)})`
                        : !evalChallenge.canUnlock
                          ? `Locked: ${!evalChallenge.challengeMet ? sw.challengeTitle : `${sw.fragmentsRequired} Frags Req.`}`
                          : `Forge & Unlock (${formatCostInline(sw.craftCost.scrap, sw.craftCost.materials)})`}
                    </button>
                  ) : upgradeCost ? (
                    <button
                      type="button"
                      data-testid={`upgrade-special-${sw.id}`}
                      disabled={!canUpgrade}
                      onClick={() => onUpgradeSpecialWeapon(sw.id)}
                      className={`px-3.5 py-2 rounded-md text-xs font-bold text-right ${
                        canUpgrade
                          ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090b0c] cursor-pointer'
                          : 'bg-[#1c2326] text-[#64748b] cursor-not-allowed'
                      }`}
                    >
                      <div>Upgrade to LVL {entry.level + 1}</div>
                      <div className="font-mono-num text-[10px] opacity-85">
                        {formatCostInline(upgradeCost.scrap, upgradeCost.materials, upgradeCost.fragments)}
                      </div>
                    </button>
                  ) : (
                    <div className="px-3 py-1.5 rounded bg-[#101c13] border border-[#76ff3a]/50 font-mono-num text-xs font-bold text-[#76ff3a]">
                      MAX PROTOTYPE LVL 5
                    </div>
                  )}
                </div>

                {/* Prototype Inspection Stage */}
                <div className="bg-[#0b0f11] border border-white/10 rounded-md p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={triggerInspectKick}
                    className="flex-1 flex flex-col items-center justify-center py-2 cursor-pointer group focus:outline-none"
                  >
                    <div
                      className="transition-transform duration-150 group-hover:scale-105"
                      style={{
                        transform: inspectRecoil
                          ? 'translateX(-10px) rotate(-6deg)'
                          : 'translateX(0) rotate(0deg)',
                      }}
                    >
                      {specialPortraits[sw.id] && (
                        <img
                          src={specialPortraits[sw.id]}
                          alt={entry.state === 'unknown' ? 'Classified prototype' : sw.name}
                          className={`w-44 h-20 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)] ${
                            entry.state === 'unknown' ? 'brightness-0 invert opacity-25' : ''
                          }`}
                          style={{ imageRendering: 'pixelated' }}
                        />
                      )}
                    </div>
                    <span className="text-[10px] font-mono-num text-[#64748b] mt-1">
                      TEMPORARY IN-RUN FIND · FINITE CHARGES (LMB FIRE)
                    </span>
                  </button>

                  <div className="w-full sm:w-60 space-y-1.5 text-xs">
                    <div className="bg-[#13181b] border border-white/10 rounded px-2.5 py-1.5 flex items-center justify-between">
                      <span className="text-[#9ca8a3]">Prototype Damage</span>
                      <span className="font-mono-num font-bold text-[#76ff3a]">{stats.damage}</span>
                    </div>
                    <div className="bg-[#13181b] border border-white/10 rounded px-2.5 py-1.5 flex items-center justify-between">
                      <span className="text-[#9ca8a3]">In-Run Charges</span>
                      <span className="font-mono-num font-bold text-[#fbbf24]">
                        {stats.inRunCharges} CHG
                      </span>
                    </div>
                    <div className="bg-[#13181b] border border-white/10 rounded px-2.5 py-1.5 flex items-center justify-between">
                      <span className="text-[#9ca8a3]">Fire Interval</span>
                      <span className="font-mono-num font-bold text-[#cbd5e1]">
                        {stats.cooldown}s
                      </span>
                    </div>
                  </div>
                </div>

                {/* Acquisition & Field Drop Rules Banner */}
                <div className="bg-[#101416] border border-[#38bdf8]/30 rounded-md px-3.5 py-2.5 text-xs text-[#cbd5e1] leading-relaxed">
                  <strong className="text-[#38bdf8]">Field Drop Protocol:</strong> Forged Special Weapons enter your active run loot table (Bosses, Mini-Bosses, Secret Vaults &amp; Loops). Pick them up into a primary weapon slot and fire with <strong className="text-[#f4f7f5]">Left Click</strong> — charges are finite and cannot be refilled, auto-discarding when depleted.
                </div>

                {entry.state === 'unknown' ? (
                  <div className="bg-[#101416] border border-white/10 rounded-md p-3.5 space-y-2 text-xs">
                    <div className="font-semibold text-[#f4f7f5]">Discovery Intel</div>
                    <p className="text-[#9ca8a3]">{sw.discoveryHint}</p>
                    <div className="flex items-center justify-between font-mono-num pt-1">
                      <span className="text-[#fbbf24]">
                        Fragments: {entry.fragments} / {sw.fragmentsRequired}
                      </span>
                      <span className="text-[#7dd3fc]">{evalChallenge.progressText}</span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="bg-[#101416] border border-white/10 rounded-md p-3 space-y-1">
                      <div className="font-display text-sm font-bold" style={{ color: sw.accentColor }}>
                        SIGNATURE PAYLOAD: {sw.signatureAbilityName}
                      </div>
                      <p className="text-xs text-[#cbd5e1] leading-relaxed">{sw.signatureAbilityDesc}</p>
                    </div>

                    <p className="text-xs text-[#9ca8a3] leading-relaxed">{sw.lore}</p>

                    {entry.state === 'discovered' && (
                      <div className="space-y-1.5 bg-[#101416] border border-white/10 rounded-md p-3">
                        <div className="flex items-center justify-between text-xs font-mono-num">
                          <span className="text-[#f4f7f5] font-bold">{sw.challengeTitle}</span>
                          <span className={evalChallenge.fragmentsMet ? 'text-[#76ff3a]' : 'text-[#fbbf24]'}>
                            Fragments {entry.fragments}/{sw.fragmentsRequired}
                          </span>
                        </div>
                        <div className="text-xs text-[#9ca8a3]">{evalChallenge.progressText}</div>
                        <div className="h-1.5 w-full bg-[#090b0c] rounded-xs overflow-hidden">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${Math.round(evalChallenge.progressRatio * 100)}%`,
                              backgroundColor: sw.accentColor,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
}

interface SpecialWeaponUnlockModalProps {
  specialId: SpecialWeaponId;
  onClose: () => void;
}

export function SpecialWeaponUnlockModal({
  specialId,
  onClose,
}: SpecialWeaponUnlockModalProps) {
  const def = SPECIAL_WEAPONS[specialId];
  const sprite = useMemo(() => renderSpecialWeaponPortraitDataUrl(specialId, 6), [specialId]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${def.name} Unlocked`}
      data-testid="special-weapon-unlock-modal"
      className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4 safe-area-pad"
    >
      <div
        className="w-full max-w-md bg-[#111517] border-2 rounded-lg p-6 text-center space-y-4 shadow-[0_18px_48px_rgba(0,0,0,0.85)]"
        style={{ borderColor: def.accentColor }}
      >
        <div className="font-mono-num text-xs font-bold tracking-widest uppercase" style={{ color: def.accentColor }}>
          PROTOTYPE FORGED · {def.orderNumber}
        </div>
        <h2 className="font-display text-3xl font-extrabold text-[#f4f7f5]">
          {def.name}
        </h2>
        <div className="text-xs text-[#9ca8a3]">Added to In-Run Prototype Drop Pool</div>

        <div
          className="mx-auto w-56 h-28 bg-[#0b0f11] border rounded-md flex items-center justify-center relative overflow-hidden"
          style={{
            borderColor: `${def.accentColor}66`,
            boxShadow: `0 0 28px ${def.accentColor}30`,
          }}
        >
          {sprite && (
            <img
              src={sprite}
              alt={def.name}
              className="w-44 h-20 object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
          )}
        </div>

        <div className="bg-[#161c1f] border border-white/10 rounded-md p-3 text-left space-y-1">
          <div className="font-display text-sm font-bold" style={{ color: def.accentColor }}>
            SIGNATURE: {def.signatureAbilityName}
          </div>
          <p className="text-xs text-[#cbd5e1] leading-relaxed">{def.signatureAbilityDesc}</p>
        </div>

        <div className="pt-1">
          <button
            type="button"
            data-testid="special-unlock-confirm"
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-md text-sm font-bold text-[#090b0c] cursor-pointer"
            style={{ backgroundColor: def.accentColor }}
          >
            Acknowledge Blueprint
          </button>
        </div>
      </div>
    </div>
  );
}
