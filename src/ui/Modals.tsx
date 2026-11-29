import { CHARACTERS, getVariantById } from '../game/data/characters';
import type { MutationDef, MutationId, RunSummary } from '../game/types';

interface MutationModalProps {
  level: number;
  choices: MutationDef[];
  currentMutations: Partial<Record<MutationId, number>>;
  onSelect: (id: MutationId) => void;
}

export function MutationModal({
  level,
  choices,
  currentMutations,
  onSelect,
}: MutationModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select Mutation"
      className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4 safe-area-pad"
    >
      <div className="w-full max-w-3xl bg-[#111517] border border-white/15 rounded-lg p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-3 mb-5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#76ff3a]">
              MUTATION EVOLVED · LEVEL {level}
            </h2>
            <p className="text-xs sm:text-sm text-[#9ca8a3] mt-0.5">
              Choose one adaptation to permanently alter this run.
            </p>
          </div>
          <span className="font-mono-num text-xs text-[#9ca8a3] hidden sm:inline">
            Press 1, 2, or 3
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {choices.map((m, idx) => {
            const stacks = currentMutations[m.id] ?? 0;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelect(m.id)}
                className="text-left bg-[#181e21] hover:bg-[#20282c] border border-white/15 hover:border-[#76ff3a]/70 rounded-md p-4 flex flex-col justify-between transition-colors cursor-pointer min-h-[140px]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="font-mono-num text-xs font-bold"
                      style={{ color: m.accentColor }}
                    >
                      [{idx + 1}] RANK {stacks + 1}/{m.maxStacks}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#f4f7f5]">
                    {m.name}
                  </h3>
                  <p className="text-sm text-[#b7c2bd] mt-1.5 leading-snug">
                    {m.summary}
                  </p>
                </div>
                <div className="mt-4 text-xs font-semibold text-[#76ff3a]">
                  Apply Mutation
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
          <h2
            className={`font-display text-3xl sm:text-4xl font-extrabold ${
              summary.victory ? 'text-[#76ff3a]' : 'text-[#ef4444]'
            }`}
          >
            {summary.victory ? 'CORE STABILIZED' : 'SIGNAL LOST'}
          </h2>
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

        {summary.newlyUnlockedVariants && summary.newlyUnlockedVariants.length > 0 && (
          <div className="mb-4 bg-[#182218] border border-[#76ff3a]/50 rounded-md px-3 py-2 text-xs text-[#bef264]">
            Variant Unlocked: {summary.newlyUnlockedVariants.join(', ')}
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
