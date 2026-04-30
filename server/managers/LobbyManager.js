/**
 * LobbyManager
 * Handles: room:create, room:join
 * Emits:   room:created, room:joined, room:error, lobby:playersUpdated
 */

const RoomStore = require("../utils/RoomStore");

function handleLobbyEvents({ io, socket, rooms }) {
  // ── Create Room ────────────────────────────────────────────────────────────
  socket.on("room:create", ({ playerName }) => {
    if (!playerName?.trim()) {
      return socket.emit("room:error", { message: "Name is required" });
    }

    const room = RoomStore.createRoom(socket, playerName.trim());
    socket.join(room.code);

    socket.emit("room:created", {
      code: room.code,
      hostId: room.hostId,
      players: RoomStore.serializePlayers(room),
      settings: room.settings,
    });

    console.log(`[ROOM CREATED] ${room.code} by ${playerName}`);
  });

  // ── Join Room ──────────────────────────────────────────────────────────────
  socket.on("room:join", ({ code, playerName }) => {
    const trimmedCode = code?.trim();
    const trimmedName = playerName?.trim();

    if (!trimmedCode || !trimmedName) {
      return socket.emit("room:error", { message: "Code and name are required" });
    }

    const result = RoomStore.addPlayer(trimmedCode, socket, trimmedName);

    if (result.error) {
      return socket.emit("room:error", { message: result.error });
    }

    socket.join(trimmedCode);

    // Confirm to joiner
    socket.emit("room:joined", {
      code: trimmedCode,
      hostId: result.room.hostId,
      players: RoomStore.serializePlayers(result.room),
      settings: result.room.settings,
    });

    // Broadcast updated list to everyone else in room
    socket.to(trimmedCode).emit("lobby:playersUpdated", {
      players: RoomStore.serializePlayers(result.room),
    });

    console.log(`[ROOM JOIN] ${trimmedName} → ${trimmedCode}`);
  });

  // ── Update Settings (host only) ────────────────────────────────────────────
  socket.on("room:updateSettings", ({ code, settings }) => {
    const room = RoomStore.getRoom(code);
    if (!room || room.hostId !== socket.id) return;

    RoomStore.updateSettings(code, settings);
    io.to(code).emit("room:settingsUpdated", { settings: room.settings });
  });
}

module.exports = { handleLobbyEvents };