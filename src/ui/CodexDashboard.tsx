import { useMemo, useState } from 'react';
import { CHARACTERS, getDefaultVariantId } from '../game/data/characters';
import { BOSSES, ENEMIES } from '../game/data/enemies';
import {
  computeCodexProgress,
  DATA_FRAGMENTS,
  evaluateSecretArenaAccess,
  SECRET_ARENAS,
  SECRET_ARENA_ORDER,
  SECRET_LOCATIONS,
  SECRET_NPCS,
} from '../game/data/secrets';
import { WEAPONS } from '../game/data/weapons';
import type { SaveData, SecretArenaId } from '../game/types';

type CodexTab = 'overview' | 'arenas' | 'locations' | 'fragments' | 'contacts';
type FragmentFilter = 'all' | 'decrypted' | 'encrypted';

interface CodexDashboardProps {
  saveData: SaveData;
}

export function CodexDashboard({ saveData }: CodexDashboardProps) {
  const [activeTab, setActiveTab] = useState<CodexTab>('overview');
  const [selectedArenaId, setSelectedArenaId] = useState<SecretArenaId>('forgotten_bunker');
  const [fragmentFilter, setFragmentFilter] = useState<FragmentFilter>('all');

  const progress = useMemo(() => computeCodexProgress(saveData), [saveData]);

  const accessContext = useMemo(() => {
    const charId = saveData.selectedCharacter;
    const charDef = CHARACTERS[charId];
    return {
      save: saveData,
      characterId: charId,
      variantId: saveData.selectedVariants[charId] ?? getDefaultVariantId(charId),
      wave: Math.max(1, saveData.stats.bestWave || 1),
      equippedWeaponIds: [charDef.startingWeapon],
    };
  }, [saveData]);

  const selectedArena = SECRET_ARENAS[selectedArenaId];
  const selectedCleared = saveData.clearedSecretArenas.includes(selectedArenaId);
  const selectedDiscovered =
    selectedCleared || saveData.discoveredSecretArenas.includes(selectedArenaId);
  const selectedAccess = evaluateSecretArenaAccess(selectedArenaId, accessContext);
  const selectedBoss = BOSSES[selectedArena.bossId];

  const filteredFragments = useMemo(() => {
    return DATA_FRAGMENTS.filter((frag) => {
      const owned = saveData.collectedFragments.includes(frag.id);
      if (fragmentFilter === 'decrypted') return owned;
      if (fragmentFilter === 'encrypted') return !owned;
      return true;
    });
  }, [fragmentFilter, saveData.collectedFragments]);

  const tabs: Array<{ id: CodexTab; label: string }> = [
    { id: 'overview', label: 'All Entries' },
    { id: 'arenas', label: `Hidden Arenas (${progress.arenasDiscovered}/${progress.totalArenas})` },
    { id: 'locations', label: `Secret Locations (${progress.locationsDiscovered}/${progress.totalLocations})` },
    { id: 'fragments', label: `Data Fragments (${progress.fragmentsCollected}/${progress.totalFragments})` },
    { id: 'contacts', label: `Contacts (${progress.npcsMet}/${progress.totalNpcs})` },
  ];

  const showArenas = activeTab === 'overview' || activeTab === 'arenas';
  const showLocations = activeTab === 'overview' || activeTab === 'locations';
  const showFragments = activeTab === 'overview' || activeTab === 'fragments';
  const showContacts = activeTab === 'overview' || activeTab === 'contacts';

  return (
    <div className="space-y-5" data-testid="codex-dashboard">
      {/* Overall Recon Mastery Banner + 4 KPI Cards */}
      <div className="bg-[#151b1e] border border-white/12 rounded-md p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#9ca8a3]">
              Sector Reconnaissance Progress
            </div>
            <div className="font-display text-lg sm:text-xl font-bold text-[#f4f7f5]">
              Active Survivor: {CHARACTERS[saveData.selectedCharacter].name}
            </div>
          </div>
          <div className="text-right font-mono-num">
            <span
              data-testid="codex-progress-pct"
              className="text-xl sm:text-2xl font-bold text-[#76ff3a]"
            >
              {progress.overallPercent}%
            </span>
            <span className="text-xs text-[#9ca8a3] ml-2">RECON COMPLETE</span>
          </div>
        </div>

        <div className="h-2 w-full bg-[#090b0c] border border-white/10 rounded-xs overflow-hidden">
          <div
            className="h-full bg-[#76ff3a] transition-all duration-300"
            style={{ width: `${progress.overallPercent}%` }}
          />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 font-mono-num text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('arenas')}
            className="text-left bg-[#111517] hover:bg-[#192024] border border-white/10 rounded-md p-3 transition-colors cursor-pointer"
          >
            <div className="text-[10px] text-[#9ca8a3]">HIDDEN ARENAS</div>
            <div className="text-base font-bold text-[#76ff3a] mt-0.5">
              {progress.arenasDiscovered}/{progress.totalArenas} Found · {progress.arenasCleared}/{progress.totalArenas} Cleared
            </div>
            <div className="h-1 w-full bg-[#090b0c] rounded-xs overflow-hidden mt-2">
              <div
                className="h-full bg-[#76ff3a]"
                style={{ width: `${(progress.arenasDiscovered / progress.totalArenas) * 100}%` }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('locations')}
            className="text-left bg-[#111517] hover:bg-[#192024] border border-white/10 rounded-md p-3 transition-colors cursor-pointer"
          >
            <div className="text-[10px] text-[#9ca8a3]">SECRET LOCATIONS</div>
            <div className="text-base font-bold text-[#f59e0b] mt-0.5">
              {progress.locationsDiscovered}/{progress.totalLocations} Mechanisms
            </div>
            <div className="h-1 w-full bg-[#090b0c] rounded-xs overflow-hidden mt-2">
              <div
                className="h-full bg-[#f59e0b]"
                style={{ width: `${(progress.locationsDiscovered / progress.totalLocations) * 100}%` }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fragments')}
            className="text-left bg-[#111517] hover:bg-[#192024] border border-white/10 rounded-md p-3 transition-colors cursor-pointer"
          >
            <div className="text-[10px] text-[#9ca8a3]">DATA FRAGMENTS</div>
            <div className="text-base font-bold text-[#38bdf8] mt-0.5">
              {progress.fragmentsCollected}/{progress.totalFragments} Logs Decrypted
            </div>
            <div className="h-1 w-full bg-[#090b0c] rounded-xs overflow-hidden mt-2">
              <div
                className="h-full bg-[#38bdf8]"
                style={{ width: `${(progress.fragmentsCollected / progress.totalFragments) * 100}%` }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('contacts')}
            className="text-left bg-[#111517] hover:bg-[#192024] border border-white/10 rounded-md p-3 transition-colors cursor-pointer"
          >
            <div className="text-[10px] text-[#9ca8a3]">RARE CONTACTS</div>
            <div className="text-base font-bold text-[#c084fc] mt-0.5">
              {progress.npcsMet}/{progress.totalNpcs} Survivors Met
            </div>
            <div className="h-1 w-full bg-[#090b0c] rounded-xs overflow-hidden mt-2">
              <div
                className="h-full bg-[#c084fc]"
                style={{ width: `${(progress.npcsMet / progress.totalNpcs) * 100}%` }}
              />
            </div>
          </button>
        </div>
      </div>

      {/* Dashboard Category Navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`codex-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#76ff3a] text-[#090b0c]'
                  : 'bg-[#171d20] hover:bg-[#20282c] text-[#cbd5e1] border border-white/10'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SECTION 1: HIDDEN ARENAS + DOSSIER INSPECTOR */}
      {showArenas && (
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#9ca8a3]">
            Hidden Arenas &amp; Tactical Access Readiness
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Arena List */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SECRET_ARENA_ORDER.map((id) => {
                const arena = SECRET_ARENAS[id];
                const cleared = saveData.clearedSecretArenas.includes(id);
                const discovered = cleared || saveData.discoveredSecretArenas.includes(id);
                const access = evaluateSecretArenaAccess(id, accessContext);
                const viewing = selectedArenaId === id;

                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`codex-arena-${id}`}
                    onClick={() => setSelectedArenaId(id)}
                    className={`text-left bg-[#171d20] hover:bg-[#1e262b] border rounded-md p-3.5 space-y-2 transition-colors cursor-pointer ${
                      viewing ? 'ring-1 ring-[#76ff3a]' : ''
                    }`}
                    style={{
                      borderColor: viewing
                        ? '#76ff3a'
                        : cleared
                          ? '#76ff3a66'
                          : discovered
                            ? `${arena.accentColor}66`
                            : 'rgba(255,255,255,0.12)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3
                          className="font-display text-base font-bold leading-tight truncate"
                          style={{ color: discovered ? arena.accentColor : '#f4f7f5' }}
                        >
                          {arena.name}
                        </h3>
                        <div className="text-[11px] text-[#9ca8a3] truncate">{arena.subtitle}</div>
                      </div>
                      <span
                        className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                          cleared
                            ? 'bg-[#76ff3a]/20 text-[#76ff3a]'
                            : discovered
                              ? 'bg-[#38bdf8]/20 text-[#7dd3fc]'
                              : 'bg-[#111517] text-[#9ca8a3]'
                        }`}
                      >
                        {cleared ? 'CLEARED' : discovered ? 'DISCOVERED' : 'UNDISCOVERED'}
                      </span>
                    </div>

                    <div className="text-xs text-[#cbd5e1] line-clamp-2">
                      <strong className="text-[#f4f7f5]">{arena.challengeTitle}:</strong>{' '}
                      {arena.challengeDesc}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10 font-mono-num text-[10px]">
                      <span className={access.unlocked ? 'text-[#76ff3a]' : 'text-[#fbbf24]'}>
                        {access.unlocked ? 'ACCESS READY' : 'REQUIREMENT PENDING'}
                      </span>
                      <span className="text-[#9ca8a3]">
                        +{arena.completionScrapBonus} SCRAP
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Hidden Arena Dossier */}
            <div
              data-testid="codex-arena-dossier"
              className="lg:col-span-5 lg:sticky lg:top-0 bg-[#151b1e] border border-white/12 rounded-md p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div
                    className="text-[10px] font-mono-num uppercase font-bold"
                    style={{ color: selectedArena.accentColor }}
                  >
                    {selectedCleared
                      ? 'SECTOR CONQUERED'
                      : selectedDiscovered
                        ? 'COORDINATES LOGGED'
                        : 'UNEXPLORED ANOMALY'}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#f4f7f5] leading-tight mt-0.5">
                    {selectedArena.name}
                  </h3>
                  <div className="text-xs text-[#9ca8a3]">{selectedArena.subtitle}</div>
                </div>
                <span
                  className={`font-mono-num text-[10px] font-bold px-2 py-1 rounded shrink-0 ${
                    selectedAccess.unlocked
                      ? 'bg-[#76ff3a]/15 text-[#76ff3a] border border-[#76ff3a]/40'
                      : 'bg-[#f59e0b]/15 text-[#fbbf24] border border-[#f59e0b]/40'
                  }`}
                >
                  {selectedAccess.unlocked ? 'READY' : 'LOCKED'}
                </span>
              </div>

              <div className="bg-[#111517] border border-white/10 rounded-md p-2.5 text-xs space-y-1">
                <div className="text-[10px] font-mono-num uppercase text-[#9ca8a3]">
                  Challenge Protocol · {selectedArena.challengeTitle}
                </div>
                <p className="text-[#cbd5e1]">{selectedArena.challengeDesc}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
                <div className="bg-[#111517] border border-white/10 rounded-md p-2.5">
                  <div className="text-[10px] text-[#9ca8a3]">APEX BOSS</div>
                  <div className="font-bold text-[#fca5a5] mt-0.5">
                    {selectedDiscovered ? selectedBoss.name : 'CLASSIFIED TARGET'}
                  </div>
                  <div className="text-[10px] text-[#9ca8a3]">
                    {selectedBoss.subtitle}
                  </div>
                </div>
                <div className="bg-[#111517] border border-white/10 rounded-md p-2.5">
                  <div className="text-[10px] text-[#9ca8a3]">COMPLETION REWARD</div>
                  <div className="font-bold text-[#fbbf24] mt-0.5">
                    +{selectedArena.completionScrapBonus} Scrap
                  </div>
                  <div className="text-[10px] text-[#76ff3a]">
                    +{selectedArena.firstClearScrapBonus} First Clear Bonus
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="text-[10px] font-mono-num uppercase text-[#9ca8a3]">
                  Hostile Garrison
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedArena.enemyPool.map((eid) => (
                    <span
                      key={eid}
                      className="px-2 py-0.5 bg-[#111517] border border-white/10 rounded text-[11px] font-mono-num text-[#cbd5e1]"
                    >
                      {ENEMIES[eid].name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="text-[10px] font-mono-num uppercase text-[#9ca8a3]">
                  Exclusive Loot Pool
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedArena.lootPool.map((wid) => (
                    <span
                      key={wid}
                      className="px-2 py-0.5 bg-[#111517] border border-[#38bdf8]/30 rounded text-[11px] font-mono-num text-[#7dd3fc]"
                    >
                      {WEAPONS[wid].name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 text-[11px] font-mono-num space-y-1">
                <div className="text-[#fbbf24]">
                  ACCESS CONDITION: {selectedArena.unlockRequirementLabel}
                </div>
                <div className={selectedAccess.unlocked ? 'text-[#76ff3a]' : 'text-[#9ca8a3]'}>
                  CURRENT STATUS ({CHARACTERS[saveData.selectedCharacter].name}):{' '}
                  {selectedAccess.reason}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: SECRET LOCATIONS & EXPLORATION MECHANICS */}
      {showLocations && (
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#9ca8a3]">
            Secret Locations &amp; Discovery Mechanics
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SECRET_LOCATIONS.map((loc) => {
              const found = (saveData.discoveredSecretLocations ?? []).includes(loc.id);
              return (
                <div
                  key={loc.id}
                  data-testid={`codex-location-${loc.id}`}
                  className="bg-[#151b1e] border rounded-md p-3.5 space-y-1.5"
                  style={{
                    borderColor: found ? `${loc.accentColor}66` : 'rgba(255,255,255,0.1)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div
                        className="text-[10px] font-mono-num uppercase"
                        style={{ color: loc.accentColor }}
                      >
                        {loc.category}
                      </div>
                      <h4 className="font-display text-base font-bold text-[#f4f7f5]">
                        {loc.name}
                      </h4>
                    </div>
                    <span
                      className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                        found
                          ? 'bg-[#76ff3a]/20 text-[#76ff3a]'
                          : 'bg-[#111517] text-[#9ca8a3]'
                      }`}
                    >
                      {found ? 'DISCOVERED' : 'UNEXPLORED'}
                    </span>
                  </div>
                  <p className="text-xs text-[#cbd5e1] leading-snug">{loc.howToFind}</p>
                  <div className="text-[11px] font-mono-num text-[#9ca8a3] pt-1 border-t border-white/10">
                    <span className="text-[#fbbf24]">YIELD:</span> {loc.rewardSummary}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: LORE DATA FRAGMENTS */}
      {showFragments && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#9ca8a3]">
              Lore Data Fragments ({progress.fragmentsCollected}/{progress.totalFragments})
            </div>
            <div className="flex items-center gap-1">
              {(['all', 'decrypted', 'encrypted'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFragmentFilter(f)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono-num capitalize cursor-pointer ${
                    fragmentFilter === f
                      ? 'bg-[#38bdf8] text-[#090b0c] font-bold'
                      : 'bg-[#171d20] text-[#9ca8a3] hover:text-white border border-white/10'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredFragments.length === 0 ? (
            <div className="bg-[#151b1e] border border-white/10 rounded-md p-4 text-xs text-[#9ca8a3] font-mono-num">
              No lore fragments match this filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredFragments.map((frag) => {
                const owned = saveData.collectedFragments.includes(frag.id);
                return (
                  <div
                    key={frag.id}
                    data-testid={`codex-fragment-${frag.id}`}
                    className={`bg-[#151b1e] border rounded-md p-3 ${
                      owned ? 'border-[#38bdf8]/55' : 'border-white/10 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
                      <span className={owned ? 'text-[#7dd3fc] font-bold' : 'text-[#9ca8a3]'}>
                        {frag.code} · {owned ? frag.title : 'ENCRYPTED LOG'}
                      </span>
                      <span className="text-[10px] text-[#9ca8a3]">{frag.arenaHint}</span>
                    </div>
                    <p className="text-xs text-[#cbd5e1] mt-1 leading-snug">
                      {owned
                        ? frag.lore
                        : 'Explore cracked walls, concealed passages, and keycard vaults to recover this transmission.'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: RARE WASTELAND CONTACTS */}
      {showContacts && (
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#9ca8a3]">
            Rare Wasteland Contacts
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {SECRET_NPCS.map((npc) => {
              const met = saveData.secretNpcsMet.includes(npc.id);
              return (
                <div
                  key={npc.id}
                  data-testid={`codex-npc-${npc.id}`}
                  className="bg-[#151b1e] border rounded-md p-3 space-y-1.5"
                  style={{
                    borderColor: met ? `${npc.accentColor}66` : 'rgba(255,255,255,0.1)',
                  }}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="font-display text-base font-bold text-[#f4f7f5]">
                      {met ? npc.name : 'Unknown Signal'}
                    </div>
                    <span
                      className={`font-mono-num text-[10px] font-bold ${
                        met ? 'text-[#76ff3a]' : 'text-[#9ca8a3]'
                      }`}
                    >
                      {met ? 'MET' : 'UNMET'}
                    </span>
                  </div>
                  <div className="text-[11px]" style={{ color: npc.accentColor }}>
                    {met ? npc.title : 'Hidden in concealed wasteland alcoves'}
                  </div>
                  <div className="text-[11px] font-mono-num text-[#cbd5e1]">
                    {met ? npc.boonSummary : 'Provides tactical gear or sector coordinates'}
                  </div>
                  {met && (
                    <p className="text-[11px] italic text-[#9ca8a3] pt-1 border-t border-white/10">
                      {npc.dialogue}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
