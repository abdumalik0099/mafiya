/**
 * RoomStore — Single source of truth for all active rooms.
 *
 * Room shape:
 * {
 *   code: "342",
 *   hostId: "socket-id",
 *   state: "WAITING" | "PLAYING" | "RESULT",
 *   players: Map<socketId, { id, name, role, isAlive, isBlocked }>,
 *   settings: { mafiaCount, hasDoctor, hasSheriff, hasHooker },
 *   cycle: { phase: "NIGHT"|"DAY", round: number },
 *   nightActions: { kill, save, check, block },
 *   votes: Map<targetId, Set<voterId>>
 * }
 */

const rooms = new Map();

// ── Helpers ──────────────────────────────────────────────────────────────────

function generateCode() {
  let code;
  do {
    code = String(Math.floor(100 + Math.random() * 900));
  } while (rooms.has(code));
  return code;
}

function createRoom(hostSocket, hostName) {
  const code = generateCode();
  const room = {
    code,
    hostId: hostSocket.id,
    state: "WAITING",
    players: new Map([
      [
        hostSocket.id,
        {
          id: hostSocket.id,
          name: hostName,
          role: null,
          isAlive: true,
          isBlocked: false,
        },
      ],
    ]),
    settings: { mafiaCount: 1, hasDoctor: true, hasSheriff: true, hasHooker: true },
    cycle: { phase: "DAY", round: 0 },
    nightActions: {},
    votes: new Map(),
  };
  rooms.set(code, room);
  return room;
}

function getRoom(code) {
  return rooms.get(code) || null;
}

function getRoomBySocketId(socketId) {
  for (const room of rooms.values()) {
    if (room.players.has(socketId)) return room;
  }
  return null;
}

function addPlayer(code, socket, name) {
  const room = rooms.get(code);
  if (!room) return { error: "Room not found" };
  if (room.state !== "WAITING") return { error: "Game already started" };
  if (room.players.size >= 12) return { error: "Room is full" };

  room.players.set(socket.id, {
    id: socket.id,
    name,
    role: null,
    isAlive: true,
    isBlocked: false,
  });
  return { room };
}

function removePlayer(socketId, io) {
  const room = getRoomBySocketId(socketId);
  if (!room) return;

  room.players.delete(socketId);

  // If host left, reassign or destroy
  if (room.hostId === socketId) {
    if (room.players.size === 0) {
      rooms.delete(room.code);
      return;
    }
    // Promote next player to host
    const nextHost = room.players.values().next().value;
    room.hostId = nextHost.id;
    io.to(room.code).emit("host:changed", { newHostId: nextHost.id });
  }

  io.to(room.code).emit("lobby:playersUpdated", serializePlayers(room));
}

function updateSettings(code, settings) {
  const room = rooms.get(code);
  if (!room) return;
  room.settings = { ...room.settings, ...settings };
}

/** Returns plain array safe for JSON serialization */
function serializePlayers(room) {
  return Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    isAlive: p.isAlive,
    // Only expose role to the owner via individual emit, never here
  }));
}

function deleteRoom(code) {
  rooms.delete(code);
}

module.exports = {
  rooms,
  createRoom,
  getRoom,
  getRoomBySocketId,
  addPlayer,
  removePlayer,
  updateSettings,
  serializePlayers,
  deleteRoom,
};