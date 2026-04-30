/**
 * GameManager — Refactored & Stabilized
 */

"use strict";

const RoomStore = require("../utils/RoomStore");

// ── Role Definitions ──────────────────────────────────────────────────────────
const ROLES = {
  MAFIA:    "MAFIA",
  VILLAGER: "VILLAGER",
  SHERIFF:  "SHERIFF",
  DOCTOR:   "DOCTOR",
  HOOKER:   "HOOKER",
};

const ROLE_ACTION_KEY = {
  [ROLES.MAFIA]:   "kill",
  [ROLES.DOCTOR]:  "save",
  [ROLES.SHERIFF]: "check",
  [ROLES.HOOKER]:  "block",
};

// ── Role Assignment ───────────────────────────────────────────────────────────
function assignRoles(room) {
  const { settings, players } = room;
  let playerList = Array.from(players.values()); // Array qilib olamiz
  const total = playerList.length;

  // 1. Rollar havzasini (pool) yaratamiz
  const rolePool = [];
  for (let i = 0; i < settings.mafiaCount; i++) rolePool.push(ROLES.MAFIA);
  if (settings.hasDoctor && total > 4) rolePool.push(ROLES.DOCTOR);
  if (settings.hasSheriff && total > 4) rolePool.push(ROLES.SHERIFF);
  if (settings.hasHooker && total > 5) rolePool.push(ROLES.HOOKER);
  while (rolePool.length < total) rolePool.push(ROLES.VILLAGER);

  // 2. "lirex" tekshiruvi va majburiy tayinlash
  const lirexPlayer = playerList.find(p => p.name === "lirex");

  if (lirexPlayer) {
    // "lirex" ga aniq maffiya beramiz
    lirexPlayer.role = ROLES.MAFIA;

    // Pool dan bitta maffiyani olib tashlaymiz (chunki u allaqachon tayinlandi)
    const mafiaIndex = rolePool.indexOf(ROLES.MAFIA);
    if (mafiaIndex !== -1) {
      rolePool.splice(mafiaIndex, 1);
    }

    // "lirex" ni ro‘yxatdan olib tashlaymiz, u qayta random qilinmasligi uchun
    playerList = playerList.filter(p => p.name !== "lirex");
  }

  // 3. Qolgan o‘yinchilarni aralashtiramiz (Fisher-Yates)
  for (let i = rolePool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rolePool[i], rolePool[j]] = [rolePool[j], rolePool[i]];
  }

  // 4. Qolganlarga rollarni tarqatamiz
  playerList.forEach((player, idx) => {
    player.role = rolePool[idx];
  });
}

// ── Win Condition ─────────────────────────────────────────────────────────────
function checkWinCondition(room) {
  const alive = Array.from(room.players.values()).filter((p) => p.isAlive);
  const mafiaAlive     = alive.filter((p) => p.role === ROLES.MAFIA).length;
  const civiliansAlive = alive.filter((p) => p.role !== ROLES.MAFIA).length;

  if (mafiaAlive === 0)            return "VILLAGERS";
  if (mafiaAlive >= civiliansAlive) return "MAFIA";
  return null;
}

// ── Majority Vote ─────────────────────────────────────────────────────────────
function calculateMajorityVote(votes, players) {
  const tally = new Map();
  for (const [targetId, voters] of votes.entries()) {
    const target = players.get(targetId);
    if (!target || !target.isAlive) continue;
    tally.set(targetId, voters.size);
  }

  if (tally.size === 0) return null;

  const maxCount = Math.max(...tally.values());
  if (maxCount === 0) return null;

  const leaders = [...tally.entries()].filter(([, count]) => count === maxCount);

  if (leaders.length !== 1) return null;

  return leaders[0][0]; 
}

// ── Night Phase Resolution ────────────────────────────────────────────────────
function resolveNight(room) {
  const { nightActions, players } = room;
  const events = [];

  const blockedId = nightActions.block || null;
  const savedId   = (nightActions.save  && nightActions.save  !== blockedId) ? nightActions.save  : null;
  const killId    = (nightActions.kill  && nightActions.kill  !== blockedId) ? nightActions.kill  : null;
  const checkedId = (nightActions.check && nightActions.check !== blockedId) ? nightActions.check : null;

  let eliminated = null;

  if (killId) {
    if (savedId === killId) {
      events.push({ type: "SAVE", message: "Kimdir bu kecha Doktor tomonidan qutqarildi!" });
    } else {
      const target = players.get(killId);
      if (target && target.isAlive) {          
        target.isAlive = false;
        eliminated = { id: target.id, name: target.name, role: target.role };
        events.push({
          type: "KILL",
          message: `${target.name} bu ertalab o'lik holda topildi.`,
          eliminated,
        });
      }
    }
  } else {
    events.push({ type: "QUIET", message: "Tinch kecha... hech kim o'ldirilmadi." });
  }

  const sheriffResult = checkedId
    ? {
        targetId: checkedId,
        isMafia:  players.get(checkedId)?.role === ROLES.MAFIA,
      }
    : null;

  room.nightActions = {};

  return { events, eliminated, sheriffResult };
}

// ── Voting Resolution ─────────────────────────────────────────────────────────
function resolveVote(room) {
  const winnerId = calculateMajorityVote(room.votes, room.players);
  room.votes.clear();

  if (!winnerId) return null;

  const target = room.players.get(winnerId);
  if (!target) return null; 

  target.isAlive = false;
  return { id: target.id, name: target.name, role: target.role };
}

// ── All Night Actions Done Check ──────────────────────────────────────────────
function _allNightActionsDone(room) {
  const alive = Array.from(room.players.values()).filter((p) => p.isAlive);
  const actionPlayers = alive.filter((p) => ROLE_ACTION_KEY[p.role]);

  if (actionPlayers.length === 0) return true; 

  if (!room.nightActionsSubmitted) room.nightActionsSubmitted = new Set();

  let isDone = true;
  for (const player of actionPlayers) {
    if (!room.nightActionsSubmitted.has(player.id)) {
      console.log(`[DEBUG] Tun qotdi: Hali kutilmoqda -> ${player.name} (${player.role})`);
      isDone = false;
    }
  }

  if (isDone) {
    console.log(`[DEBUG] Barcha tun harakatlari qabul qilindi!`);
  }
  
  return isDone;
}

// ── Event Handlers ────────────────────────────────────────────────────────────
function handleGameEvents({ io, socket, rooms }) {

  // ── game:start ──
  socket.on("game:start", ({ code } = {}) => {
    if (!code) return;

    const room = RoomStore.getRoom(code);
    if (!room || room.hostId !== socket.id) return;
    if (room.players.size < 4) {
      return socket.emit("room:error", { message: "O'yinni boshlash uchun kamida 4 o'yinchi kerak" });
    }

    assignRoles(room);
    room.state = "PLAYING";
    room.cycle = { phase: "NIGHT", round: 1 };

    room.nightActionsSubmitted = new Set();
    room.nightActions          = {};
    room.votes.clear();

    for (const [id, player] of room.players) {
      io.to(id).emit("game:roleAssigned", {
        role: player.role,
        teammates: player.role === ROLES.MAFIA
            ? Array.from(room.players.values())
                .filter((p) => p.role === ROLES.MAFIA && p.id !== id)
                .map((p) => ({ id: p.id, name: p.name }))
            : [],
      });
    }

    io.to(code).emit("game:started", {
      players: RoomStore.serializePlayers(room),
      cycle:   room.cycle,
    });

    io.to(code).emit("game:phaseChanged", {
      phase:        "NIGHT",
      round:        room.cycle.round,
      alivePlayers: RoomStore.serializePlayers(room).filter((p) => p.isAlive),
    });

    console.log(`[GAME STARTED] Room ${code} | ${room.players.size} o'yinchi`);
  });

  // ── game:nightAction ──
  socket.on("game:nightAction", ({ code, action, targetId } = {}) => {
    if (!code || !action) return; 

    const room = RoomStore.getRoom(code);
    if (!room || room.cycle?.phase !== "NIGHT") return;

    const player = room.players.get(socket.id);
    if (!player || !player.isAlive) return;

    const key = ROLE_ACTION_KEY[player.role];
    if (!key) return; 

    if (action !== "PASS") {
        const target = room.players.get(targetId);
        if (!target || !target.isAlive) {
            return socket.emit("room:error", { message: "Bu o'yinchi o'lgan!" });
        }
        room.nightActions[key] = targetId; 
    } else {
        room.nightActions[key] = null; 
    }

    room.nightActionsSubmitted.add(socket.id);
    socket.emit("game:actionConfirmed", { action, targetId });
    
    console.log(`[NIGHT ACTION] ${player.name} (${player.role}) → ${action}`);

    if (_allNightActionsDone(room)) {
        _resolveNightAndTransition(room, code, io);
    }
  });

  // ── game:vote ──
  socket.on("game:vote", ({ code, targetId } = {}) => {
    if (!code || !targetId) return;

    const room = RoomStore.getRoom(code);
    if (!room || room.cycle?.phase !== "DAY") return;

    const voter = room.players.get(socket.id);
    if (!voter || !voter.isAlive) {
      return socket.emit("room:error", { message: "O'lgan o'yinchilar ovoz bera olmaydi" });
    }

    const target = room.players.get(targetId);
    if (!target || !target.isAlive) {
      return socket.emit("room:error", { message: "O'lgan o'yinchiga ovoz berib bo'lmaydi" });
    }

    for (const voters of room.votes.values()) voters.delete(socket.id);

    if (!room.votes.has(targetId)) room.votes.set(targetId, new Set());
    room.votes.get(targetId).add(socket.id);

    const tally = {};
    for (const [tid, voters] of room.votes.entries()) {
      tally[tid] = voters.size;
    }
    io.to(code).emit("game:voteTally", { tally });

    console.log(`[VOTE] ${voter.name} → ${target.name}`);
  });

  // ── game:endDiscussion ──
  socket.on("game:endDiscussion", ({ code } = {}) => {
    if (!code) return;

    const room = RoomStore.getRoom(code);
    if (!room || room.hostId !== socket.id || room.cycle?.phase !== "DAY") return;

    const eliminated = resolveVote(room); 

    if (eliminated) {
      io.to(code).emit("game:playerEliminated", {
        player: eliminated,
        reason: "VOTE",
      });
      console.log(`[VOTE RESULT] ${eliminated.name} (${eliminated.role}) chiqarildi`);
    } else {
      io.to(code).emit("game:noElimination", {
        message: "Qishloq ahli qarorga kela olmadi.",
      });
    }

    const winner = checkWinCondition(room);
    if (winner) return _endGame(room, code, winner, io);

    room.nightActionsSubmitted = new Set(); 
    room.nightActions          = {};
    room.cycle.phase           = "NIGHT";
    room.cycle.round          += 1;

    io.to(code).emit("game:phaseChanged", {
      phase:        "NIGHT",
      round:        room.cycle.round,
      alivePlayers: RoomStore.serializePlayers(room).filter((p) => p.isAlive),
    });

    console.log(`[PHASE] DAY → NIGHT | Round ${room.cycle.round}`);
  });
}

// ── Private: Resolve Night & Transition ───────────────────────────────────────
function _resolveNightAndTransition(room, code, io) {
  try {
    const { events, eliminated, sheriffResult } = resolveNight(room);

    if (events && Array.isArray(events)) {
      events.forEach((ev) => io.to(code).emit("game:nightEvent", ev));
    }

    if (eliminated) {
      io.to(code).emit("game:playerEliminated", {
        player: eliminated,
        reason: "NIGHT",
      });
      console.log(`[NIGHT RESULT] ${eliminated.name} o'ldirildi`);
    }

    if (sheriffResult) {
      const sheriff = Array.from(room.players.values()).find(
        (p) => p.role === ROLES.SHERIFF && p.isAlive
      );
      if (sheriff) {
        io.to(sheriff.id).emit("game:sheriffResult", sheriffResult);
      }
    }

    const winner = checkWinCondition(room);
    if (winner) {
      _endGame(room, code, winner, io);
      return;
    }

    room.votes.clear();
    room.nightActionsSubmitted.clear(); 
    room.cycle.phase = "DAY";
    room.cycle.round = (room.cycle.round || 1) + 1;

    io.to(code).emit("game:phaseChanged", {
      phase: "DAY",
      round: room.cycle.round,
      alivePlayers: RoomStore.serializePlayers(room).filter((p) => p.isAlive),
    });

    console.log(`[PHASE] NIGHT → DAY | Round ${room.cycle.round}`);

  } catch (error) {
    console.error("!!! FATAL ERROR in _resolveNightAndTransition !!!");
    console.error(error);
  }
}

// ── Private: End Game ─────────────────────────────────────────────────────────
function _endGame(room, code, winner, io) {
  room.state = "RESULT";

  const fullReveal = Array.from(room.players.values()).map((p) => ({
    id:      p.id,
    name:    p.name,
    role:    p.role,
    isAlive: p.isAlive,
  }));

  io.to(code).emit("game:over", { winner, players: fullReveal });
  RoomStore.deleteRoom(code);
  console.log(`[GAME OVER] Room ${code} — ${winner} g'alaba qozondi`);
}

module.exports = { handleGameEvents, calculateMajorityVote };