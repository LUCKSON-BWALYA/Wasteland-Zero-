import { useEffect, useMemo, useState } from 'react';
import { CHARACTERS, getDefaultVariantId, getVariantById } from '../game/data/characters';
import type {
  MultiplayerClient,
  MultiplayerClientState,
  NetworkInfoResponse,
} from '../game/net/MultiplayerClient';
import { renderCharacterPortraitDataUrl } from '../game/rendering/CharacterSprites';
import type { GameMode, SaveData } from '../game/types';
import { normalizeRoomCode, sanitizePlayerName } from '../shared/multiplayerProtocol';

interface MultiplayerModalProps {
  mpClient: MultiplayerClient;
  mpState: MultiplayerClientState;
  saveData: SaveData;
  initialRoomCode?: string;
  initialServerEndpoint?: string;
  onClose: () => void;
  onSelectMode: (mode: GameMode) => void;
}

const MODE_OPTIONS: Array<{ id: GameMode; label: string }> = [
  { id: 'survival', label: 'Survival' },
  { id: 'campaign', label: 'Campaign' },
  { id: 'endless', label: 'Endless' },
];

export function MultiplayerModal({
  mpClient,
  mpState,
  saveData,
  initialRoomCode = '',
  initialServerEndpoint = '',
  onClose,
  onSelectMode,
}: MultiplayerModalProps) {
  const [callsign, setCallsign] = useState<string>(() => {
    try {
      return window.localStorage.getItem('wz_coop_callsign') || 'Survivor';
    } catch {
      return 'Survivor';
    }
  });
  const [joinCode, setJoinCode] = useState<string>(() => normalizeRoomCode(initialRoomCode));
  const [serverEndpoint, setServerEndpoint] = useState<string>(
    () => initialServerEndpoint || mpState.serverEndpoint || '',
  );
  const [netInfo, setNetInfo] = useState<NetworkInfoResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const selectedChar = saveData.selectedCharacter;
  const selectedVariant =
    saveData.selectedVariants[selectedChar] ?? getDefaultVariantId(selectedChar);

  useEffect(() => {
    let active = true;
    mpClient.fetchNetworkInfo(serverEndpoint).then((info) => {
      if (active) setNetInfo(info);
    });
    return () => {
      active = false;
    };
  }, [mpClient, serverEndpoint]);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCode(normalizeRoomCode(initialRoomCode));
    }
  }, [initialRoomCode]);

  const portraits = useMemo(() => {
    const map: Record<string, string> = {};
    if (mpState.room) {
      for (const p of mpState.room.players) {
        map[p.id] = renderCharacterPortraitDataUrl(p.characterId, p.variantId, 3);
      }
    }
    return map;
  }, [mpState.room]);

  const saveCallsign = (raw: string): string => {
    const clean = sanitizePlayerName(raw);
    try {
      window.localStorage.setItem('wz_coop_callsign', clean);
    } catch {
      // ignore storage errors
    }
    return clean;
  };

  const handleCreateRoom = async () => {
    setLocalError(null);
    setBusy(true);
    try {
      const cleanName = saveCallsign(callsign);
      setCallsign(cleanName);
      await mpClient.createRoom({
        endpoint: serverEndpoint.trim(),
        name: cleanName,
        characterId: selectedChar,
        variantId: selectedVariant,
        mode: saveData.selectedMode,
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to create room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    const code = normalizeRoomCode(joinCode);
    if (code.length !== 4) {
      setLocalError('Enter a 4-character room code.');
      return;
    }
    setLocalError(null);
    setBusy(true);
    try {
      const cleanName = saveCallsign(callsign);
      setCallsign(cleanName);
      await mpClient.joinRoom({
        endpoint: serverEndpoint.trim(),
        code,
        name: cleanName,
        characterId: selectedChar,
        variantId: selectedVariant,
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to join room.');
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(`Copied ${label}`);
      window.setTimeout(() => setCopiedMsg(null), 2000);
    } catch {
      setCopiedMsg('Copy blocked — share URL manually');
      window.setTimeout(() => setCopiedMsg(null), 2400);
    }
  };

  const room = mpState.room;
  const me = room?.players.find((p) => p.id === mpState.playerId) ?? null;
  const isHost = mpClient.isHost();

  const onlineShareUrl =
    typeof window !== 'undefined' && room
      ? `${window.location.origin}/?room=${room.code}`
      : '';
  const lanShareUrls =
    room && netInfo
      ? netInfo.lanUrls.map((u) => `${u}/?room=${room.code}`)
      : [];

  const displayError = localError || mpState.error;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Squad Co-op and Wi-Fi Portability"
      className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-6 safe-area-pad"
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#111517] border border-white/15 rounded-lg flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#f4f7f5]">
              SQUAD CO-OP · ONLINE & WI-FI
            </h2>
            <span
              className={`font-mono-num text-xs px-2 py-0.5 rounded border ${
                mpState.phase === 'connected'
                  ? 'bg-[#76ff3a]/15 border-[#76ff3a]/50 text-[#76ff3a]'
                  : mpState.phase === 'connecting' || mpState.phase === 'reconnecting'
                    ? 'bg-[#fbbf24]/15 border-[#fbbf24]/50 text-[#fbbf24]'
                    : 'bg-white/5 border-white/15 text-[#9ca8a3]'
              }`}
            >
              {mpState.phase.toUpperCase()}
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
        <div className="p-5 overflow-y-auto wz-scroll flex-1 space-y-5">
          {displayError && (
            <div className="px-3.5 py-2.5 bg-[#ef4444]/15 border border-[#ef4444]/45 rounded-md text-xs sm:text-sm text-[#fecaca]">
              {displayError}
            </div>
          )}

          {copiedMsg && (
            <div className="px-3.5 py-2 bg-[#76ff3a]/15 border border-[#76ff3a]/45 rounded-md text-xs font-mono-num text-[#bef264]">
              {copiedMsg}
            </div>
          )}

          {!room ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left: Callsign & Create Room */}
              <div className="bg-[#161c1f] border border-white/10 rounded-md p-4 space-y-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#f4f7f5]">
                    HOST SQUAD ROOM
                  </h3>
                  <p className="text-xs text-[#9ca8a3] mt-0.5">
                    Up to 4 survivors share waves, mutations, revives & boss fights.
                  </p>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#9ca8a3]">
                    Callsign
                  </span>
                  <input
                    type="text"
                    maxLength={16}
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value)}
                    placeholder="Survivor"
                    className="w-full px-3 py-2 bg-[#0b0e10] border border-white/15 rounded-md text-sm text-[#f4f7f5] font-mono-num focus:outline-none focus:border-[#76ff3a]"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#9ca8a3]">
                    Squad Mode
                  </span>
                  <div className="flex gap-1.5">
                    {MODE_OPTIONS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMode(m.id)}
                        className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                          saveData.selectedMode === m.id
                            ? 'bg-[#76ff3a] text-[#090b0c] border-[#76ff3a]'
                            : 'bg-[#0b0e10] text-[#cbd5e1] border-white/12 hover:border-white/30'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreateRoom}
                  className="w-full py-2.5 bg-[#76ff3a] hover:bg-[#8bff57] disabled:opacity-50 text-[#090b0c] font-display text-lg font-extrabold rounded-md cursor-pointer transition-colors"
                >
                  {busy ? 'CONNECTING...' : 'CREATE ROOM'}
                </button>
              </div>

              {/* Right: Join by Code & Same-Wi-Fi Server Endpoint */}
              <div className="bg-[#161c1f] border border-white/10 rounded-md p-4 space-y-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#f4f7f5]">
                    JOIN BY CODE
                  </h3>
                  <p className="text-xs text-[#9ca8a3] mt-0.5">
                    Enter a teammate&apos;s 4-character room code or open their invite link.
                  </p>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                    placeholder="WZ4K"
                    aria-label="Room code"
                    className="flex-1 px-3 py-2 bg-[#0b0e10] border border-white/15 rounded-md text-lg font-mono-num font-bold tracking-widest text-[#76ff3a] uppercase focus:outline-none focus:border-[#38bdf8]"
                  />
                  <button
                    type="button"
                    disabled={busy || joinCode.length !== 4}
                    onClick={handleJoinRoom}
                    className="px-5 py-2 bg-[#38bdf8] hover:bg-[#7dd3fc] disabled:opacity-50 text-[#090b0c] font-display text-base font-extrabold rounded-md cursor-pointer transition-colors"
                  >
                    JOIN
                  </button>
                </div>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#9ca8a3]">
                      Wi-Fi / Portable Host Address (Optional)
                    </span>
                    <input
                      type="text"
                      value={serverEndpoint}
                      onChange={(e) => setServerEndpoint(e.target.value)}
                      placeholder="Leave blank for this URL, or e.g. 192.168.1.42:3000"
                      className="w-full px-3 py-1.5 bg-[#0b0e10] border border-white/15 rounded-md text-xs font-mono-num text-[#cbd5e1] focus:outline-none focus:border-[#38bdf8]"
                    />
                  </label>
                  <p className="text-[11px] text-[#889690]">
                    For Android/iOS Capacitor apps on the same Wi-Fi, enter the host machine&apos;s LAN IP and port.
                  </p>
                  {netInfo && netInfo.lanUrls.length > 0 && (
                    <div className="text-[11px] font-mono-num text-[#7dd3fc] bg-[#0b0e10] border border-white/10 rounded px-2.5 py-1.5">
                      Detected Same-Wi-Fi Host: {netInfo.lanUrls[0]}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* ACTIVE ROOM LOBBY */
            <div className="space-y-4">
              {/* Room Banner + Invite Sharing */}
              <div className="bg-[#161c1f] border border-[#76ff3a]/30 rounded-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-[#9ca8a3]">
                    Active Squad Room · {room.players.length}/4 Survivors
                  </div>
                  <div className="flex items-baseline gap-3 mt-1">
                    <span
                      data-testid="coop-room-code"
                      className="font-mono-num text-3xl font-extrabold tracking-widest text-[#76ff3a]"
                    >
                      {room.code}
                    </span>
                    <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded bg-[#0b0e10] border border-white/15 text-[#cbd5e1]">
                      {room.mode}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onlineShareUrl && (
                    <button
                      type="button"
                      onClick={() => copyText(onlineShareUrl, 'invite link')}
                      className="px-3 py-1.5 bg-[#1c2326] hover:bg-[#263034] border border-white/15 rounded-md text-xs font-semibold text-[#e8ecea] cursor-pointer"
                    >
                      Copy Invite Link
                    </button>
                  )}
                  {lanShareUrls.map((url) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => copyText(url, 'Same-Wi-Fi LAN link')}
                      className="px-3 py-1.5 bg-[#0f2430] hover:bg-[#163445] border border-[#38bdf8]/40 rounded-md text-xs font-mono-num text-[#7dd3fc] cursor-pointer"
                    >
                      Copy Wi-Fi: {url.replace(/^https?:\/\//, '')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Host mode quick switch */}
              {isHost && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#9ca8a3]">
                    Squad Mode:
                  </span>
                  {MODE_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onSelectMode(m.id);
                        mpClient.send({ type: 'player:update_profile', mode: m.id });
                      }}
                      className={`px-3 py-1 rounded text-xs font-semibold border cursor-pointer ${
                        room.mode === m.id
                          ? 'bg-[#76ff3a] text-[#090b0c] border-[#76ff3a]'
                          : 'bg-[#0b0e10] text-[#cbd5e1] border-white/12'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Squad Roster */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="coop-roster">
                {room.players.map((p) => {
                  const charDef = CHARACTERS[p.characterId];
                  const variantDef = getVariantById(p.variantId);
                  const isMe = p.id === mpState.playerId;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-md border ${
                        isMe
                          ? 'bg-[#17211d] border-[#76ff3a]/40'
                          : 'bg-[#161c1f] border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={portraits[p.id]}
                          alt={p.name}
                          className="w-10 h-11 object-contain shrink-0 bg-[#0b0e10] border border-white/10 rounded"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-base text-[#f4f7f5] truncate">
                              {p.name}
                            </span>
                            {p.isHost && (
                              <span className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-[#fbbf24]/20 border border-[#fbbf24]/50 text-[#fbbf24]">
                                HOST
                              </span>
                            )}
                            {isMe && (
                              <span className="text-[10px] font-mono-num text-[#76ff3a]">
                                (YOU)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#9ca8a3] truncate">
                            {charDef?.name ?? p.characterId}
                            {variantDef && variantDef.name !== 'Standard'
                              ? ` · ${variantDef.name}`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-[11px] font-mono-num font-bold px-2 py-0.5 rounded border ${
                            !p.connected
                              ? 'bg-[#ef4444]/15 border-[#ef4444]/40 text-[#fca5a5]'
                              : p.isHost || p.ready
                                ? 'bg-[#76ff3a]/15 border-[#76ff3a]/50 text-[#76ff3a]'
                                : 'bg-white/5 border-white/15 text-[#9ca8a3]'
                          }`}
                        >
                          {!p.connected ? 'OFFLINE' : p.isHost ? 'LEADER' : p.ready ? 'READY' : 'WAITING'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Footer Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => mpClient.leaveRoom()}
                  className="px-4 py-2 bg-[#241618] hover:bg-[#341c20] border border-[#ef4444]/40 rounded-md text-xs sm:text-sm font-semibold text-[#fecaca] cursor-pointer"
                >
                  Leave Room
                </button>

                <div className="flex items-center gap-2.5">
                  {!isHost && me && (
                    <button
                      type="button"
                      onClick={() =>
                        mpClient.send({ type: 'player:update_profile', ready: !me.ready })
                      }
                      className={`px-5 py-2.5 rounded-md font-display text-base font-extrabold cursor-pointer transition-colors ${
                        me.ready
                          ? 'bg-[#1c2326] border border-white/20 text-[#e8ecea]'
                          : 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#090b0c]'
                      }`}
                    >
                      {me.ready ? 'UNREADY' : 'READY UP'}
                    </button>
                  )}

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => mpClient.send({ type: 'game:start' })}
                      className="px-6 py-2.5 bg-[#76ff3a] hover:bg-[#8bff57] text-[#090b0c] font-display text-lg font-extrabold rounded-md cursor-pointer transition-colors"
                    >
                      DEPLOY SQUAD
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
