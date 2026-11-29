import assert from 'node:assert/strict';
import test from 'node:test';
import type { ServerMessage } from '../shared/multiplayerProtocol.ts';
import { MultiplayerRoomManager, type SocketSender } from './multiplayerServer.ts';

function createMockSocket() {
  const sent: ServerMessage[] = [];
  let open = true;
  const sender: SocketSender = {
    sendJson(msg) {
      sent.push(msg);
    },
    isOpen() {
      return open;
    },
  };
  return {
    sender,
    sent,
    close() {
      open = false;
    },
  };
}

test('room create, join, capacity limit, and host migration work cleanly', () => {
  const mgr = new MultiplayerRoomManager();
  const s1 = createMockSocket();
  const s2 = createMockSocket();
  const s3 = createMockSocket();
  const s4 = createMockSocket();
  const s5 = createMockSocket();

  for (const s of [s1, s2, s3, s4, s5]) {
    mgr.registerSocket(s.sender);
  }

  mgr.handleMessage(s1.sender, {
    type: 'room:create',
    name: 'Host<>!',
    characterId: 'raven',
    variantId: 'raven_standard',
    mode: 'survival',
  });

  const welcome1 = s1.sent.find((m) => m.type === 'session:welcome');
  assert.ok(welcome1 && welcome1.type === 'session:welcome');
  assert.equal(welcome1.room.players[0].name, 'Host');
  const code = welcome1.room.code;

  for (const [idx, s] of [s2, s3, s4].entries()) {
    mgr.handleMessage(s.sender, {
      type: 'room:join',
      code,
      name: `Ally${idx + 2}`,
      characterId: 'vex',
      variantId: 'vex_standard',
    });
  }

  // 5th player rejected due to 4-player cap
  mgr.handleMessage(s5.sender, {
    type: 'room:join',
    code,
    name: 'Extra',
    characterId: 'nyx',
    variantId: 'nyx_standard',
  });
  const err5 = s5.sent.find((m) => m.type === 'room:error');
  assert.ok(err5);

  // Host disconnects in lobby -> s2 promoted to host
  s1.close();
  mgr.handleDisconnect(s1.sender);
  const lastState2 = [...s2.sent].reverse().find((m) => m.type === 'room:state');
  assert.ok(lastState2 && lastState2.type === 'room:state');
  assert.equal(lastState2.room.players.length, 3);
  assert.equal(lastState2.room.hostId, lastState2.room.players[0].id);
});

test('reconnectToken restores same slot idempotently during an active match', () => {
  const mgr = new MultiplayerRoomManager();
  const s1 = createMockSocket();
  const s2 = createMockSocket();
  const s2Rejoin = createMockSocket();

  mgr.registerSocket(s1.sender);
  mgr.registerSocket(s2.sender);

  mgr.handleMessage(s1.sender, {
    type: 'room:create',
    name: 'Alpha',
    characterId: 'raven',
    variantId: 'raven_standard',
    mode: 'survival',
  });
  const w1 = s1.sent.find((m) => m.type === 'session:welcome');
  assert.ok(w1 && w1.type === 'session:welcome');

  mgr.handleMessage(s2.sender, {
    type: 'room:join',
    code: w1.room.code,
    name: 'Bravo',
    characterId: 'toxin',
    variantId: 'toxin_standard',
  });
  const w2 = s2.sent.find((m) => m.type === 'session:welcome');
  assert.ok(w2 && w2.type === 'session:welcome');

  mgr.handleMessage(s1.sender, { type: 'game:start' });

  // Guest drops and reconnects with reconnectToken
  s2.close();
  mgr.handleDisconnect(s2.sender);

  mgr.registerSocket(s2Rejoin.sender);
  mgr.handleMessage(s2Rejoin.sender, {
    type: 'room:join',
    code: w1.room.code,
    name: 'Bravo',
    characterId: 'toxin',
    variantId: 'toxin_standard',
    reconnectToken: w2.reconnectToken,
  });

  const w2Back = s2Rejoin.sent.find((m) => m.type === 'session:welcome');
  assert.ok(w2Back && w2Back.type === 'session:welcome');
  assert.equal(w2Back.playerId, w2.playerId);
  assert.equal(w2Back.room.players.length, 2);
  assert.equal(w2Back.room.players[1].connected, true);
});
