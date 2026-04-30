/**
 * MAFIA NIGHTS — Server Entry Point
 * Boots Express + Socket.io, wires up event handlers.
 */

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const { handleLobbyEvents } = require("./managers/LobbyManager");
const { handleGameEvents } = require("./managers/GameManager");
const RoomStore = require("./utils/RoomStore");

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: "*" },
});

// ── Static files ────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, "../client")));

// ── Socket.io connection ─────────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`[CONNECT] ${socket.id}`);

  // Inject io + RoomStore so managers can emit to rooms
  const ctx = { io, socket, rooms: RoomStore };

  handleLobbyEvents(ctx);
  handleGameEvents(ctx);

  socket.on("disconnect", () => {
    console.log(`[DISCONNECT] ${socket.id}`);
    RoomStore.removePlayer(socket.id, io);
  });
});

// ── Boot ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () =>
  console.log(`🃏 Mafia Nights running → http://localhost:${PORT}`)
);