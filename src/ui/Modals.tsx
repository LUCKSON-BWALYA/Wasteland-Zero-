import { useMemo } from 'react';
import { CHARACTERS, getVariantById } from '../game/data/characters';
import { LOOP_CHARACTER_ASCENSIONS } from '../game/data/loopProgression';
import { MUTATIONS } from '../game/data/mutations';
import { SPECIAL_WEAPONS } from '../game/data/specialWeapons';
import { WEAPONS } from '../game/data/weapons';
import { renderMutationArtworkDataUrl } from '../game/rendering/MutationSprites';
import type { MutationDef, MutationId, RunSummary } from '../game/types';

interface MutationModalProps {
  level: number;
  wave: number;
  pendingCount: number;
  choices: MutationDef[];
  currentMutations: Partial<Record<MutationId, number>>;
  onSelect: (id: MutationId) => void;
}

export function MutationModal({
  level,
  wave,
  pendingCount,
  choices,
  currentMutations,
  onSelect,
}: MutationModalProps) {
  const artworkUrls = useMemo(() => {
    const map: Partial<Record<MutationId, string>> = {};
    for (const c of choices) {
      map[c.id] = renderMutationArtworkDataUrl(c.id, 4);
    }
    return map;
  }, [choices]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select Mutation"
      className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-3 sm:p-4 safe-area-pad"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto wz-scroll bg-[#111517] border border-white/15 rounded-lg p-4 sm:p-6">
        <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-3 mb-4 sm:mb-5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#76ff3a]">
              WAVE {wave} CLEAR · MUTATION LVL {level}
            </h2>
            <p className="text-xs sm:text-sm text-[#9ca8a3] mt-0.5">
              Choose one genetic adaptation to permanently alter this run.
              {pendingCount > 1 && (
                <span className="ml-2 font-mono-num text-[#bef264] font-semibold">
                  ({pendingCount} evolutions ready)
                </span>
              )}
            </p>
          </div>
          <span className="font-mono-num text-xs text-[#9ca8a3] hidden sm:inline">
            Press 1, 2, or 3
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {choices.map((m, idx) => {
            const stacks = currentMutations[m.id] ?? 0;
            const nextRank = stacks + 1;
            const iconSrc = artworkUrls[m.id];
            const excludesNames = (m.incompatibleWith ?? [])
              .map((id) => MUTATIONS[id]?.name)
              .filter(Boolean);

            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelect(m.id)}
                className="group text-left bg-[#171d20] hover:bg-[#1e262a] border border-white/15 hover:border-[#76ff3a]/80 rounded-md p-4 flex flex-col justify-between transition-colors cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded bg-[#0c1012] border border-white/10 text-[#cbd5e1]">
                      [{idx + 1}] {m.category.toUpperCase()}
                    </span>
                    <span
                      className="font-mono-num text-xs font-bold"
                      style={{ color: m.accentColor }}
                    >
                      RANK {nextRank}/{m.maxStacks}
                    </span>
                  </div>

                  {/* Pixel-Art Mutation Emblem */}
                  <div
                    className="w-20 h-20 mx-auto mb-3.5 rounded-md bg-[#0b0e10] border border-white/12 flex items-center justify-center relative overflow-hidden"
                    style={{
                      boxShadow: `inset 0 0 20px ${m.accentColor}24`,
                    }}
                  >
                    {iconSrc && (
                      <img
                        src={iconSrc}
                        alt={`${m.name} mutation icon`}
                        className="w-14 h-14 object-contain transition-transform duration-150 group-hover:scale-110"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    )}
                  </div>

                  <h3 className="font-display text-xl font-bold text-[#f4f7f5] text-center">
                    {m.name}
                  </h3>

                  {/* Rank Pips */}
                  <div className="flex items-center justify-center gap-1.5 my-2">
                    {Array.from({ length: m.maxStacks }, (_, pipIdx) => (
                      <span
                        key={pipIdx}
                        className="h-1.5 w-6 rounded-xs"
                        style={{
                          backgroundColor:
                            pipIdx < stacks
                              ? m.accentColor
                              : pipIdx === stacks
                                ? '#f8fafc'
                                : '#090b0c',
                          border: '1px solid rgba(255,255,255,0.12)',
                        }}
                      />
                    ))}
                  </div>

                  <p className="text-xs sm:text-sm text-[#b7c2bd] mt-1.5 leading-snug text-center">
                    {m.summary}
                  </p>

                  {excludesNames.length > 0 && (
                    <div className="mt-2 text-[10px] font-mono-num text-[#fca5a5] text-center">
                      Locks out: {excludesNames.join(', ')}
                    </div>
                  )}
                </div>

                <div
                  className="mt-4 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs font-bold"
                  style={{ color: m.accentColor }}
                >
                  <span>{stacks === 0 ? 'NEW ADAPTATION' : 'UPGRADE STACK'}</span>
                  <span className="text-[#76ff3a]">Select [{idx + 1}] →</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onExitToTitle: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onOpenSettings,
  onExitToTitle,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
      className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4 safe-area-pad"
    >
      <div className="w-full max-w-sm bg-[#111517] border border-white/15 rounded-lg p-6">
        <h2 className="font-display text-3xl font-bold text-[#f4f7f5] mb-1">
          PAUSED
        </h2>
        <p className="text-sm text-[#9ca8a3] mb-5">
          Simulation suspended.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 bg-[#76ff3a] hover:bg-[#8bff57] text-[#090b0c] font-bold rounded-md transition-colors cursor-pointer"
          >
            Resume Run
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 bg-[#1c2326] hover:bg-[#263034] border border-white/15 text-[#f4f7f5] font-semibold rounded-md transition-colors cursor-pointer"
          >
            Restart Run
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 px-4 bg-[#1c2326] hover:bg-[#263034] border border-white/15 text-[#f4f7f5] font-semibold rounded-md transition-colors cursor-pointer"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="w-full py-2.5 px-4 bg-transparent hover:bg-white/5 border border-white/12 text-[#9ca8a3] hover:text-[#f4f7f5] font-semibold rounded-md transition-colors cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface RunEndModalProps {
  summary: RunSummary;
  onRetry: () => void;
  onExitToTitle: () => void;
}

export function RunEndModal({ summary, onRetry, onExitToTitle }: RunEndModalProps) {
  const mins = Math.floor(summary.elapsedSeconds / 60);
  const secs = Math.floor(summary.elapsedSeconds % 60);
  const charName = CHARACTERS[summary.characterId].name;
  const variantName = getVariantById(summary.variantId)?.name;
  const displayChar =
    variantName && variantName !== 'Standard' ? `${charName} (${variantName})` : charName;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={summary.victory ? 'Reactor Neutralized' : 'Survivor Down'}
      className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4 safe-area-pad"
    >
      <div className="w-full max-w-md bg-[#111517] border border-white/15 rounded-lg p-6">
        <div className="border-b border-white/10 pb-3 mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className={`font-display text-3xl sm:text-4xl font-extrabold ${
                summary.victory ? 'text-[#76ff3a]' : 'text-[#ef4444]'
              }`}
            >
              {summary.victory ? 'CORE STABILIZED' : 'SIGNAL LOST'}
            </h2>
            {(summary.loopCount ?? 0) > 0 && (
              <span
                data-testid="run-summary-loop-badge"
                className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-[#241333] border border-[#c084fc]/60 text-[#e9d5ff]"
              >
                LOOP {summary.loopCount}
              </span>
            )}
          </div>
          <p className="text-sm text-[#9ca8a3] mt-1">
            {displayChar} · {summary.mode.toUpperCase()} · {summary.regionName}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-5 font-mono-num">
          <div className="bg-[#181e21] border border-white/10 rounded-md p-3">
            <div className="text-xs text-[#9ca8a3]">Score</div>
            <div className="text-xl font-bold text-[#f4f7f5] mt-0.5">
              {summary.score}
              {summary.isNewBest && (
                <span className="text-xs text-[#f59e0b] ml-2">NEW BEST</span>
              )}
            </div>
          </div>
          <div className="bg-[#181e21] border border-white/10 rounded-md p-3">
            <div className="text-xs text-[#9ca8a3]">Best Score</div>
            <div className="text-xl font-bold text-[#f4f7f5] mt-0.5">
              {summary.highScore}
            </div>
          </div>
          <div className="bg-[#181e21] border border-white/10 rounded-md p-3">
            <div className="text-xs text-[#9ca8a3]">Wave / Level</div>
            <div className="text-lg font-bold text-[#f4f7f5] mt-0.5">
              W{summary.wave} · L{summary.level}
            </div>
          </div>
          <div className="bg-[#181e21] border border-white/10 rounded-md p-3">
            <div className="text-xs text-[#9ca8a3]">Kills / Scrap</div>
            <div className="text-lg font-bold text-[#fbbf24] mt-0.5">
              {summary.kills} · +{summary.scrapEarned}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#9ca8a3] mb-4 font-mono-num">
          <span>Survival Time: {mins}m {secs}s</span>
          {summary.bossHpRemainingPct !== undefined && !summary.victory && (
            <span className="text-[#fca5a5]">
              Boss Remaining: {summary.bossHpRemainingPct}%
            </span>
          )}
        </div>

        {summary.materialsEarned &&
          ((summary.materialsEarned.weaponParts ?? 0) > 0 ||
            (summary.materialsEarned.advancedComponents ?? 0) > 0 ||
            (summary.materialsEarned.energyCores ?? 0) > 0) && (
            <div className="mb-3 bg-[#151b1e] border border-white/10 rounded-md px-3 py-2 flex items-center justify-between text-xs font-mono-num">
              <span className="text-[#9ca8a3]">Materials Salvaged</span>
              <span className="text-[#7dd3fc] font-semibold">
                {[
                  summary.materialsEarned.weaponParts
                    ? `+${summary.materialsEarned.weaponParts} Parts`
                    : null,
                  summary.materialsEarned.advancedComponents
                    ? `+${summary.materialsEarned.advancedComponents} Adv`
                    : null,
                  summary.materialsEarned.energyCores
                    ? `+${summary.materialsEarned.energyCores} Cores`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          )}

        {summary.newlyUnlockedHiddenWeapons && summary.newlyUnlockedHiddenWeapons.length > 0 && (
          <div className="mb-3 bg-[#1d122b] border border-[#c084fc]/55 rounded-md px-3 py-2 text-xs text-[#e9d5ff]">
            Loop Hidden Weapon Unlocked:{' '}
            {summary.newlyUnlockedHiddenWeapons
              .map((id) => WEAPONS[id]?.name ?? id)
              .join(', ')}
          </div>
        )}

        {summary.newlyUnlockedLoopAbilities && summary.newlyUnlockedLoopAbilities.length > 0 && (
          <div className="mb-3 bg-[#122029] border border-[#38bdf8]/55 rounded-md px-3 py-2 text-xs text-[#bae6fd]">
            Loop Ascension Unlocked:{' '}
            {summary.newlyUnlockedLoopAbilities
              .map((id) => `${CHARACTERS[id]?.name ?? id} — ${LOOP_CHARACTER_ASCENSIONS[id]?.name ?? id}`)
              .join(', ')}
          </div>
        )}

        {summary.newlyDiscoveredSpecials && summary.newlyDiscoveredSpecials.length > 0 && (
          <div className="mb-3 bg-[#17212b] border border-[#38bdf8]/55 rounded-md px-3 py-2 text-xs text-[#bae6fd]">
            Prototype Discovered:{' '}
            {summary.newlyDiscoveredSpecials
              .map((id) => SPECIAL_WEAPONS[id]?.name ?? id)
              .join(', ')}
          </div>
        )}

        {summary.newlyUnlockedVariants && summary.newlyUnlockedVariants.length > 0 && (
          <div className="mb-3 bg-[#182218] border border-[#76ff3a]/50 rounded-md px-3 py-2 text-xs text-[#bef264]">
            Variant Unlocked: {summary.newlyUnlockedVariants.join(', ')}
          </div>
        )}

        {summary.achievementsEarned && summary.achievementsEarned.length > 0 && (
          <div className="mb-4 bg-[#221a10] border border-[#fbbf24]/50 rounded-md px-3 py-2 text-xs text-[#fde68a]">
            Milestones: {summary.achievementsEarned.join(' · ')}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="flex-1 py-2.5 px-4 bg-[#76ff3a] hover:bg-[#8bff57] text-[#090b0c] font-bold rounded-md transition-colors cursor-pointer"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="flex-1 py-2.5 px-4 bg-[#1c2326] hover:bg-[#263034] border border-white/15 text-[#f4f7f5] font-semibold rounded-md transition-colors cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
