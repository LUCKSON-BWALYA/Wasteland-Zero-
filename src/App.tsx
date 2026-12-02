import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHARACTERS, getDefaultVariantId, getVariantById } from './game/data/characters';
import { formatKeyCodeLabel } from './game/data/loopProgression';
import { GameController } from './game/GameController';
import type { MultiplayerClientState } from './game/net/MultiplayerClient';
import { renderCharacterPortraitDataUrl } from './game/rendering/CharacterSprites';
import type {
  CharacterId,
  ControlSettings,
  GameMode,
  GameScreenState,
  HUDStateSnapshot,
  MenuModal,
  MutationDef,
  MutationId,
  PermanentUpgradeId,
  RunSummary,
  SaveData,
  SpecialWeaponId,
  WeaponAttachmentId,
  WeaponAttachmentSlot,
  WeaponId,
  WeaponUpgradeStatKey,
} from './game/types';
import { normalizeRoomCode } from './shared/multiplayerProtocol';
import { SpecialWeaponUnlockModal } from './ui/ArmoryWorkbench';
import { HUD } from './ui/HUD';
import { MetaModal } from './ui/MetaScreens';
import { MobileControls } from './ui/MobileControls';
import { MutationModal, PauseModal, RunEndModal } from './ui/Modals';
import { MultiplayerModal } from './ui/MultiplayerModal';
import { TitleEmblem } from './ui/TitleEmblem';

const INITIAL_HUD: HUDStateSnapshot = {
  hp: 110,
  maxHp: 110,
  shield: 0,
  maxShield: 0,
  xp: 0,
  xpToNext: 55,
  level: 1,
  pendingMutations: 0,
  wave: 1,
  regionId: 'dustlands',
  regionName: 'THE DUSTLANDS',
  enemiesRemaining: 0,
  portalActive: false,
  score: 0,
  scrapEarned: 0,
  kills: 0,
  elapsedSeconds: 0,
  specialCooldown: 0,
  specialMaxCooldown: 7.5,
  specialName: 'Overcharge Volley',
  dashCooldown: 0,
  dashMaxCooldown: 1.7,
  activeSlot: 0,
  weapons: [
    {
      id: 'revolver',
      name: 'Rustfang Revolver',
      role: 'Precision Sidearm',
      rarity: 'common',
      magAmmo: 6,
      magSize: 6,
      reserveAmmo: 78,
      reloading: false,
      reloadProgress: 0,
      ammoType: 'bullet',
    },
    null,
  ],
  mutations: {},
  boss: null,
  bannerText: null,
  lowHp: false,
};

const MODE_LABELS: Array<{ id: GameMode; name: string; desc: string }> = [
  {
    id: 'survival',
    name: 'Survival',
    desc: 'Escalating waves across rotating wasteland regions',
  },
  {
    id: 'campaign',
    name: 'Campaign',
    desc: 'Conquer all 4 sectors and defeat The Reactor',
  },
  {
    id: 'endless',
    name: 'Endless',
    desc: 'Unbounded chaos for maximum score and scrap',
  },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GameController | null>(null);

  const [screen, setScreen] = useState<GameScreenState>('title');
  const [menuModal, setMenuModal] = useState<MenuModal>('none');
  const [settingsOpenInPause, setSettingsOpenInPause] = useState(false);
  const [hud, setHud] = useState<HUDStateSnapshot>(INITIAL_HUD);
  const [mutationChoices, setMutationChoices] = useState<MutationDef[]>([]);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [saveData, setSaveData] = useState<SaveData | null>(null);
  const [newlyUnlockedSpecialModal, setNewlyUnlockedSpecialModal] =
    useState<SpecialWeaponId | null>(null);
  const [isTouchEnv, setIsTouchEnv] = useState(false);
  const [mpState, setMpState] = useState<MultiplayerClientState>({
    phase: 'disconnected',
    serverEndpoint: '',
    playerId: null,
    room: null,
    error: null,
  });
  const [inviteRoomCode, setInviteRoomCode] = useState<string>('');
  const [inviteServerEndpoint, setInviteServerEndpoint] = useState<string>('');

  const screenRef = useRef<GameScreenState>('title');
  screenRef.current = screen;

  const syncBodyDataset = useCallback((nextScreen: GameScreenState) => {
    const mapped =
      nextScreen === 'title'
        ? 'title'
        : nextScreen === 'playing'
          ? 'playing'
          : nextScreen === 'paused' || nextScreen === 'mutation'
            ? 'paused'
            : 'gameover';
    document.body.dataset.state = mapped;
  }, []);

  useEffect(() => {
    syncBodyDataset(screen);
  }, [screen, syncBodyDataset]);

  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const small = window.innerWidth <= 900;
      const touchPoints =
        typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
      setIsTouchEnv(coarse || (touchPoints && small) || small);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const launchSceneRun = useCallback(
    (modeOverride?: GameMode, useCoop = false) => {
      const ctrl = controllerRef.current;
      if (!ctrl) return;
      const data = ctrl.saveSys.getData();
      setMenuModal('none');
      setSettingsOpenInPause(false);
      setRunSummary(null);
      setMutationChoices([]);
      setScreen('playing');
      syncBodyDataset('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      ctrl.startNewRun(
        modeOverride ?? data.selectedMode,
        data.selectedCharacter,
        ctrl.saveSys.getSelectedVariantId(data.selectedCharacter),
        useCoop,
      );
      const canvas = mountRef.current?.querySelector('canvas');
      canvas?.focus();
    },
    [syncBodyDataset],
  );

  const handleStartRun = useCallback(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    if (ctrl.mpClient.isInActiveRoom()) {
      if (ctrl.mpClient.isHost()) {
        if (screenRef.current === 'title') {
          ctrl.mpClient.send({ type: 'game:start' });
        } else {
          ctrl.mpClient.send({ type: 'game:restart' });
        }
      } else if (screenRef.current === 'title') {
        setMenuModal('multiplayer');
      }
      return;
    }
    launchSceneRun(undefined, false);
  }, [launchSceneRun]);

  useEffect(() => {
    const ctrl = new GameController({
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onMutationChoice: (choices) => {
        setMutationChoices(choices);
        setScreen('mutation');
      },
      onPauseRequested: () => {
        setScreen('paused');
      },
      onRunEnded: (summary) => {
        setSaveData({ ...ctrl.saveSys.getData() });
        setRunSummary(summary);
        setScreen(summary.victory ? 'victory' : 'gameover');
      },
    });
    controllerRef.current = ctrl;
    (window as unknown as { __wzController?: GameController }).__wzController = ctrl;
    setSaveData({ ...ctrl.saveSys.getData() });

    const unsubMpState = ctrl.mpClient.subscribeState((next) => {
      setMpState(next);
    });
    const unsubMpMsg = ctrl.mpClient.subscribeMessages((msg) => {
      if (msg.type === 'game:started' || msg.type === 'game:restarted') {
        launchSceneRun(msg.room.mode, true);
      } else if (msg.type === 'game:paused') {
        if (screenRef.current === 'playing' || screenRef.current === 'paused') {
          if (msg.paused) {
            ctrl.pauseGame();
            setScreen('paused');
          } else {
            ctrl.resumeGame();
            setScreen('playing');
          }
        }
      }
    });

    if (mountRef.current) {
      ctrl.mount(mountRef.current);
    }

    const params = new URLSearchParams(window.location.search);
    const roomParam = normalizeRoomCode(params.get('room'));
    const serverParam = (params.get('server') ?? '').trim();
    if (roomParam.length === 4) {
      setInviteRoomCode(roomParam);
      if (serverParam) setInviteServerEndpoint(serverParam);
      setMenuModal('multiplayer');
    } else if (params.get('autostart') === '1') {
      // Wait 1 frame for BootScene texture generation
      window.setTimeout(() => {
        launchSceneRun(undefined, false);
      }, 150);
    }

    return () => {
      unsubMpMsg();
      unsubMpState();
      delete (window as unknown as { __wzController?: GameController }).__wzController;
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, [launchSceneRun]);

  // Global keyboard shortcuts for Title, Mutation cards, Mute, and Pause Resume
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const ctrl = controllerRef.current;
      if (!ctrl) return;

      if (e.code === 'KeyM') {
        const cur = ctrl.saveSys.getData().settings.muted;
        const next = ctrl.saveSys.updateSettings({ muted: !cur });
        ctrl.applySettingsToRuntime(next.settings);
        setSaveData({ ...next });
        return;
      }

      if (screenRef.current === 'title' && menuModal === 'none') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartRun();
        }
      } else if (screenRef.current === 'mutation' && mutationChoices.length > 0) {
        if (e.code === 'Digit1' && mutationChoices[0]) {
          const picked = mutationChoices[0].id;
          setMutationChoices([]);
          setScreen('playing');
          ctrl.applyMutation(picked);
        } else if (e.code === 'Digit2' && mutationChoices[1]) {
          const picked = mutationChoices[1].id;
          setMutationChoices([]);
          setScreen('playing');
          ctrl.applyMutation(picked);
        } else if (e.code === 'Digit3' && mutationChoices[2]) {
          const picked = mutationChoices[2].id;
          setMutationChoices([]);
          setScreen('playing');
          ctrl.applyMutation(picked);
        }
      } else if (screenRef.current === 'paused' && !settingsOpenInPause) {
        const pauseCode = ctrl.saveSys.getData().settings.keyBindings.pause;
        if (e.code === pauseCode || e.code === 'Escape' || e.code === 'KeyP') {
          ctrl.resumeGame();
          setScreen('playing');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStartRun, menuModal, mutationChoices, settingsOpenInPause]);

  const isTouchControlsVisible = useMemo(() => {
    const mode = saveData?.settings.controlMode;
    if (mode === 'mobile') return true;
    if (mode === 'desktop') return false;
    const pref = saveData?.settings.showTouchControls ?? 'auto';
    if (pref === 'always') return true;
    if (pref === 'off') return false;
    return isTouchEnv;
  }, [isTouchEnv, saveData?.settings.controlMode, saveData?.settings.showTouchControls]);

  useEffect(() => {
    controllerRef.current?.inputMgr.setTouchControlsActive(isTouchControlsVisible);
  }, [isTouchControlsVisible]);

  const refreshSave = () => {
    if (controllerRef.current) {
      setSaveData({ ...controllerRef.current.saveSys.getData() });
    }
  };

  const handleSelectMode = (mode: GameMode) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.audio.playUiClick();
    ctrl.saveSys.selectMode(mode);
    if (ctrl.mpClient.isInActiveRoom() && ctrl.mpClient.isHost()) {
      ctrl.mpClient.send({ type: 'player:update_profile', mode });
    }
    refreshSave();
  };

  const handleSelectCharacter = (id: CharacterId) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.audio.playUiClick();
    ctrl.saveSys.selectCharacter(id);
    if (ctrl.mpClient.isInActiveRoom()) {
      ctrl.mpClient.send({
        type: 'player:update_profile',
        characterId: id,
        variantId: ctrl.saveSys.getSelectedVariantId(id),
      });
    }
    refreshSave();
  };

  const handleUnlockCharacter = (id: CharacterId) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.unlockCharacter(id);
    refreshSave();
  };

  const handleSelectVariant = (charId: CharacterId, variantId: string) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.audio.playUiClick();
    ctrl.saveSys.selectVariant(charId, variantId);
    if (ctrl.mpClient.isInActiveRoom() && ctrl.saveSys.getData().selectedCharacter === charId) {
      ctrl.mpClient.send({
        type: 'player:update_profile',
        characterId: charId,
        variantId,
      });
    }
    refreshSave();
  };

  const handleUnlockVariant = (variantId: string) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.unlockVariantWithScrap(variantId);
    refreshSave();
  };

  const handleEvolveCharacter = (id: CharacterId) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.evolveSurvivor(id);
    refreshSave();
  };

  const handleUnlockWeapon = (id: WeaponId) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.unlockWeapon(id);
    refreshSave();
  };

  const handleUpgradeWeaponLevel = (id: WeaponId) => {
    if (!controllerRef.current) return;
    const res = controllerRef.current.saveSys.upgradeWeaponLevel(id);
    if (res.ok) controllerRef.current.audio.playWeaponUpgrade();
    refreshSave();
  };

  const handleUpgradeWeaponStat = (id: WeaponId, stat: WeaponUpgradeStatKey) => {
    if (!controllerRef.current) return;
    const res = controllerRef.current.saveSys.upgradeWeaponStat(id, stat);
    if (res.ok) controllerRef.current.audio.playWeaponUpgrade();
    refreshSave();
  };

  const handleUnlockAttachment = (attId: WeaponAttachmentId) => {
    if (!controllerRef.current) return;
    const res = controllerRef.current.saveSys.unlockAttachment(attId);
    if (res.ok) controllerRef.current.audio.playWeaponUpgrade();
    refreshSave();
  };

  const handleEquipAttachment = (
    weaponId: WeaponId,
    slot: WeaponAttachmentSlot,
    attId: WeaponAttachmentId | null,
  ) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.equipAttachment(weaponId, slot, attId);
    refreshSave();
  };

  const handleSaveWeaponBuild = (weaponId: WeaponId, name: string) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.saveWeaponBuild(weaponId, name);
    refreshSave();
  };

  const handleRenameWeaponBuild = (weaponId: WeaponId, buildId: string, name: string) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.renameWeaponBuild(weaponId, buildId, name);
    refreshSave();
  };

  const handleApplyWeaponBuild = (weaponId: WeaponId, buildId: string) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.applyWeaponBuild(weaponId, buildId);
    refreshSave();
  };

  const handleDeleteWeaponBuild = (weaponId: WeaponId, buildId: string) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.deleteWeaponBuild(weaponId, buildId);
    refreshSave();
  };

  const handleRestoreDefaultWeapon = (weaponId: WeaponId) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.restoreDefaultWeaponConfig(weaponId);
    refreshSave();
  };

  const handleUnlockSpecialWeapon = (id: SpecialWeaponId) => {
    if (!controllerRef.current) return;
    const res = controllerRef.current.saveSys.unlockSpecialWeapon(id);
    if (res.ok) {
      controllerRef.current.audio.playSpecialWeaponUnlock();
      setNewlyUnlockedSpecialModal(id);
    }
    refreshSave();
  };

  const handleUpgradeSpecialWeapon = (id: SpecialWeaponId) => {
    if (!controllerRef.current) return;
    const res = controllerRef.current.saveSys.upgradeSpecialWeapon(id);
    if (res.ok) controllerRef.current.audio.playWeaponUpgrade();
    refreshSave();
  };

  const handleBuyUpgrade = (id: PermanentUpgradeId) => {
    if (!controllerRef.current) return;
    controllerRef.current.audio.playUiClick();
    controllerRef.current.saveSys.buyPermanentUpgrade(id);
    refreshSave();
  };

  const handleUpdateSettings = (partial: Partial<ControlSettings>) => {
    if (!controllerRef.current) return;
    const next = controllerRef.current.saveSys.updateSettings(partial);
    controllerRef.current.applySettingsToRuntime(next.settings);
    setSaveData({ ...next });
  };

  const handleResetControls = () => {
    if (!controllerRef.current) return;
    const next = controllerRef.current.saveSys.resetControlSettings();
    controllerRef.current.applySettingsToRuntime(next.settings);
    setSaveData({ ...next });
  };

  const handleResetSave = () => {
    if (!controllerRef.current) return;
    controllerRef.current.saveSys.resetProgress();
    controllerRef.current.applySettingsToRuntime();
    refreshSave();
  };

  const handleExitToTitle = () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    if (ctrl.mpClient.isInActiveRoom()) {
      ctrl.mpClient.leaveRoom();
    }
    setSettingsOpenInPause(false);
    setRunSummary(null);
    setMutationChoices([]);
    setScreen('title');
    ctrl.startMenuAmbience();
  };

  const activeChar = saveData ? CHARACTERS[saveData.selectedCharacter] : CHARACTERS.raven;
  const activeVariantId = saveData
    ? saveData.selectedVariants[activeChar.id] ?? getDefaultVariantId(activeChar.id)
    : 'raven_standard';
  const activeVariant = getVariantById(activeVariantId);
  const activePortrait = useMemo(
    () => renderCharacterPortraitDataUrl(activeChar.id, activeVariantId, 2),
    [activeChar.id, activeVariantId],
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0d0e]">
      {/* Isolated Phaser Canvas Mount */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 pixel-canvas"
      />

      {/* TITLE SCREEN OVERLAY */}
      {screen === 'title' && saveData && (
        <main className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 safe-area-pad bg-gradient-to-r from-[#090b0c]/92 via-[#090b0c]/72 to-transparent">
          {/* Top-left compact survivor, scrap & high score readout */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#9ca8a3] font-mono-num">
              <img
                src={activePortrait}
                alt={activeChar.name}
                className="w-7 h-8 object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
              <div>
                <span>
                  SURVIVOR: {activeChar.name}
                  {activeVariant && activeVariant.name !== 'Standard'
                    ? ` (${activeVariant.name})`
                    : ''}
                </span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="text-[#fbbf24]">{saveData.scrap} SCRAP</span>
                {saveData.stats.highScore > 0 && (
                  <>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>BEST {saveData.stats.highScore}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Center-Left Hero Menu Block */}
          <div className="my-auto max-w-2xl space-y-6">
            <TitleEmblem />

            {/* Mode Selector */}
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#9ca8a3]">
                Deployment Mode
              </div>
              <div className="inline-flex bg-[#121618] border border-white/12 rounded-md p-1 gap-1">
                {MODE_LABELS.map((m) => {
                  const active = saveData.selectedMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectMode(m.id)}
                      className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#76ff3a] text-[#090b0c]'
                          : 'text-[#cbd5e1] hover:text-white'
                      }`}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#9ca8a3]">
                {MODE_LABELS.find((m) => m.id === saveData.selectedMode)?.desc}
              </p>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={handleStartRun}
                  className="px-10 py-3.5 bg-[#76ff3a] hover:bg-[#8bff57] text-[#090b0c] font-display text-2xl font-extrabold tracking-wide rounded-md transition-colors cursor-pointer"
                >
                  {mpState.room ? 'DEPLOY SQUAD' : 'PLAY'}
                </button>
                <button
                  type="button"
                  data-testid="open-coop-btn"
                  onClick={() => {
                    controllerRef.current?.audio.playUiClick();
                    setMenuModal('multiplayer');
                  }}
                  className={`px-5 py-3.5 rounded-md font-display text-lg font-extrabold tracking-wide border transition-colors cursor-pointer ${
                    mpState.room
                      ? 'bg-[#0f2430] hover:bg-[#163445] border-[#38bdf8]/60 text-[#7dd3fc]'
                      : 'bg-[#14191c]/95 hover:bg-[#1e262b] border-white/20 text-[#f4f7f5]'
                  }`}
                >
                  {mpState.room
                    ? `SQUAD · ${mpState.room.code} (${mpState.room.players.length}/4)`
                    : 'CO-OP / WI-FI'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['characters', 'CHARACTERS'],
                    ['armory', 'ARMORY'],
                    ['upgrades', 'UPGRADES'],
                    ['codex', 'CODEX'],
                    ['statistics', 'STATISTICS'],
                    ['settings', 'SETTINGS'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      controllerRef.current?.audio.playUiClick();
                      setMenuModal(key);
                    }}
                    className="px-3.5 py-2 bg-[#14191c]/95 hover:bg-[#1e262b] border border-white/15 rounded-md text-xs sm:text-sm font-semibold text-[#e8ecea] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Flat Control Hint Footer */}
          {!isTouchControlsVisible && (() => {
            const kb = saveData.settings.keyBindings;
            const moveLbl = `${formatKeyCodeLabel(kb.moveUp)}${formatKeyCodeLabel(kb.moveLeft)}${formatKeyCodeLabel(kb.moveDown)}${formatKeyCodeLabel(kb.moveRight)}`;
            return (
              <div data-testid="title-control-hint" className="text-xs text-[#889690] font-mono-num">
                {moveLbl} Move · Mouse Aim · LMB Fire · RMB/{formatKeyCodeLabel(kb.special)} Pulse · {formatKeyCodeLabel(kb.interact)} Pick Up/Use · {formatKeyCodeLabel(kb.reload)} Reload · {formatKeyCodeLabel(kb.switchWeapon)}/Scroll Switch · {formatKeyCodeLabel(kb.dash)} Dash · {formatKeyCodeLabel(kb.pause)} Pause
              </div>
            );
          })()}
        </main>
      )}

      {/* GAMEPLAY HUD & MOBILE CONTROLS */}
      {(screen === 'playing' || screen === 'paused' || screen === 'mutation') && saveData && (
        <>
          <HUD
            hud={hud}
            settings={saveData.settings}
            isTouchVisible={isTouchControlsVisible}
            onToggleMute={() =>
              handleUpdateSettings({ muted: !saveData.settings.muted })
            }
            onPause={() => {
              controllerRef.current?.pauseGame();
              setScreen('paused');
            }}
            onRestart={handleStartRun}
            onSwitchWeapon={() =>
              controllerRef.current?.inputMgr.triggerTouchAction('switch')
            }
          />
          {screen === 'playing' && isTouchControlsVisible && controllerRef.current && (
            <MobileControls
              inputMgr={controllerRef.current.inputMgr}
              settings={saveData.settings}
              hud={hud}
              onPause={() => {
                controllerRef.current?.pauseGame();
                setScreen('paused');
              }}
            />
          )}
        </>
      )}

      {/* MUTATION SELECTION MODAL */}
      {screen === 'mutation' && mutationChoices.length > 0 && (
        <MutationModal
          level={hud.level}
          wave={hud.wave}
          pendingCount={hud.pendingMutations}
          choices={mutationChoices}
          currentMutations={hud.mutations}
          onSelect={(id: MutationId) => {
            setMutationChoices([]);
            setScreen('playing');
            controllerRef.current?.applyMutation(id);
          }}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'paused' && !settingsOpenInPause && (
        <PauseModal
          onResume={() => {
            controllerRef.current?.resumeGame();
            setScreen('playing');
          }}
          onRestart={handleStartRun}
          onOpenSettings={() => setSettingsOpenInPause(true)}
          onExitToTitle={handleExitToTitle}
        />
      )}

      {/* IN-PAUSE SETTINGS */}
      {screen === 'paused' && settingsOpenInPause && saveData && (
        <MetaModal
          activeModal="settings"
          saveData={saveData}
          onClose={() => setSettingsOpenInPause(false)}
          onSelectCharacter={handleSelectCharacter}
          onUnlockCharacter={handleUnlockCharacter}
          onSelectVariant={handleSelectVariant}
          onUnlockVariant={handleUnlockVariant}
          onEvolveCharacter={handleEvolveCharacter}
          onUnlockWeapon={handleUnlockWeapon}
          onUpgradeWeaponLevel={handleUpgradeWeaponLevel}
          onUpgradeWeaponStat={handleUpgradeWeaponStat}
          onUnlockAttachment={handleUnlockAttachment}
          onEquipAttachment={handleEquipAttachment}
          onSaveWeaponBuild={handleSaveWeaponBuild}
          onRenameWeaponBuild={handleRenameWeaponBuild}
          onApplyWeaponBuild={handleApplyWeaponBuild}
          onDeleteWeaponBuild={handleDeleteWeaponBuild}
          onRestoreDefaultWeapon={handleRestoreDefaultWeapon}
          onUnlockSpecialWeapon={handleUnlockSpecialWeapon}
          onUpgradeSpecialWeapon={handleUpgradeSpecialWeapon}
          onBuyUpgrade={handleBuyUpgrade}
          onUpdateSettings={handleUpdateSettings}
          onResetControls={handleResetControls}
          onResetSave={handleResetSave}
        />
      )}

      {/* MENU META MODAL */}
      {screen === 'title' && menuModal !== 'none' && menuModal !== 'multiplayer' && saveData && (
        <MetaModal
          activeModal={menuModal}
          saveData={saveData}
          onClose={() => setMenuModal('none')}
          onSelectCharacter={handleSelectCharacter}
          onUnlockCharacter={handleUnlockCharacter}
          onSelectVariant={handleSelectVariant}
          onUnlockVariant={handleUnlockVariant}
          onEvolveCharacter={handleEvolveCharacter}
          onUnlockWeapon={handleUnlockWeapon}
          onUpgradeWeaponLevel={handleUpgradeWeaponLevel}
          onUpgradeWeaponStat={handleUpgradeWeaponStat}
          onUnlockAttachment={handleUnlockAttachment}
          onEquipAttachment={handleEquipAttachment}
          onSaveWeaponBuild={handleSaveWeaponBuild}
          onRenameWeaponBuild={handleRenameWeaponBuild}
          onApplyWeaponBuild={handleApplyWeaponBuild}
          onDeleteWeaponBuild={handleDeleteWeaponBuild}
          onRestoreDefaultWeapon={handleRestoreDefaultWeapon}
          onUnlockSpecialWeapon={handleUnlockSpecialWeapon}
          onUpgradeSpecialWeapon={handleUpgradeSpecialWeapon}
          onBuyUpgrade={handleBuyUpgrade}
          onUpdateSettings={handleUpdateSettings}
          onResetControls={handleResetControls}
          onResetSave={handleResetSave}
        />
      )}

      {/* SPECIAL WEAPON UNLOCK CELEBRATION MODAL */}
      {newlyUnlockedSpecialModal && (
        <SpecialWeaponUnlockModal
          specialId={newlyUnlockedSpecialModal}
          onClose={() => setNewlyUnlockedSpecialModal(null)}
        />
      )}

      {/* MULTIPLAYER CO-OP & WI-FI PORTABILITY MODAL */}
      {screen === 'title' && menuModal === 'multiplayer' && saveData && controllerRef.current && (
        <MultiplayerModal
          mpClient={controllerRef.current.mpClient}
          mpState={mpState}
          saveData={saveData}
          initialRoomCode={inviteRoomCode}
          initialServerEndpoint={inviteServerEndpoint}
          onClose={() => setMenuModal('none')}
          onSelectMode={handleSelectMode}
        />
      )}

      {/* GAME OVER / VICTORY MODAL */}
      {(screen === 'gameover' || screen === 'victory') && runSummary && (
        <RunEndModal
          summary={runSummary}
          onRetry={handleStartRun}
          onExitToTitle={handleExitToTitle}
        />
      )}
    </div>
  );
}
