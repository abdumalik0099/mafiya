/**
 * SocketClient.js
 * ─────────────────────────────────────────────────────────
 * One place where ALL socket.on() listeners are registered.
 * Each listener delegates to StateManager — no DOM touching here.
 *
 * FIX LOG:
 * ─────────────────────────────────────────────────────────
 * 1. `game:playerEliminated` endi SM.eliminatePlayer() ga delegate
 *    qiladi — self.isAlive to'g'ri sinxronlanadi.
 * 2. Barcha listenerlar faqat bir marta ro'yxatdan o'tadi (initSocket
 *    faqat bir marta chaqirilishi kerak — main.js da kafolatlangan).
 */

import { SM } from "./StateManager.js";

let socket = null;

export function initSocket() {
  // Guard: agar socket allaqachon yaratilgan bo'lsa, duplicate
  // listener qo'shmaslik uchun eski socketni qaytaramiz.
  if (socket) {
    console.warn("[SOCKET] initSocket() ikki marta chaqirildi! Bekor qilindi.");
    return socket;
  }

  socket = io(); // connects to same origin

  // ── CONNECTION ─────────────────────────────────────────────────────────────

  socket.on("connect", () => {
    SM.self.id = socket.id;
    console.log("[SOCKET] Connected:", socket.id);
  });

  socket.on("disconnect", (reason) => {
    console.warn("[SOCKET] Disconnected:", reason);
  });

  // ── LOBBY / WAITING ────────────────────────────────────────────────────────

  socket.on("room:created", (data) => {
    SM.self.name = data.players.find((p) => p.id === socket.id)?.name || SM.self.name;
    SM.transition("WAITING", {
      room: {
        code: data.code,
        hostId: data.hostId,
        players: data.players,
        settings: data.settings,
      },
    });
  });

  socket.on("room:joined", (data) => {
    SM.self.name = data.players.find((p) => p.id === socket.id)?.name || SM.self.name;
    SM.transition("WAITING", {
      room: {
        code: data.code,
        hostId: data.hostId,
        players: data.players,
        settings: data.settings,
      },
    });
  });

  socket.on("room:error", ({ message }) => {
    showToast(message, "error");
  });

  socket.on("lobby:playersUpdated", ({ players }) => {
    SM.update("room", { players });
  });

  socket.on("room:settingsUpdated", ({ settings }) => {
    SM.update("room", { settings });
  });

  socket.on("host:changed", ({ newHostId }) => {
    SM.update("room", { hostId: newHostId });
  });

  // ── PLAYING ────────────────────────────────────────────────────────────────

  socket.on("game:roleAssigned", ({ role, teammates }) => {
    SM.update("self", { role, teammates: teammates || [] });
  });

  socket.on("game:started", ({ players, cycle }) => {
    // self.isAlive ni yangi o'yin boshida reset qilish
    SM.self.isAlive = true;
    SM.transition("PLAYING", {
      game: {
        phase: cycle.phase,
        round: cycle.round,
        alivePlayers: players.filter((p) => p.isAlive),
        log: [],
        votes: {},
        hasActed: false,
        sheriffLastResult: null,
      },
    });
  });

  // ── FIX (asosiy): game:phaseChanged
  // Bu event kelganda SM.update("game", ...) chaqiriladi.
  // StateManager.update() ichida phase o'zgargani aniqlanib,
  // hasActed avtomatik false ga o'tkaziladi.
  // Shunday qilib, yangi fazada action/vote paneli qayta ko'rinadi.
  socket.on("game:phaseChanged", ({ phase, round, alivePlayers }) => {
    console.log(`[SOCKET] game:phaseChanged -> phase=${phase}, round=${round}`);
    SM.update("game", {
      phase,
      round,
      alivePlayers: alivePlayers || SM.game.alivePlayers,
      votes: {},
    });
  });

  socket.on("game:actionConfirmed", ({ action }) => {
    // hasActed ni state orqali set qilamiz — bu render trigger qiladi
    SM.update("game", { hasActed: true });
    showToast(`Your ${action} action was recorded.`, "success");
  });

  socket.on("game:nightEvent", (event) => {
    SM.pushLog(event);
  });

  // ── FIX #2: eliminatePlayer() orqali self.isAlive sinxronlanadi
  socket.on("game:playerEliminated", ({ player, reason }) => {
    SM.pushLog({
      type: "ELIMINATE",
      message:
        reason === "NIGHT"
          ? `${player.name} bu kecha o'ldirildi. U ${player.role} edi.`
          : `${player.name} ovoz bilan chiqarildi. U ${player.role} edi.`,
    });
    SM.eliminatePlayer(player.id);
  });

  socket.on("game:noElimination", ({ message }) => {
    SM.pushLog({ type: "INFO", message: `${message}` });
  });

  socket.on("game:voteTally", ({ tally }) => {
    SM.updateVotes(tally);
  });

  socket.on("game:sheriffResult", ({ targetId, isMafia }) => {
    const target = SM.game.alivePlayers.find((p) => p.id === targetId);
    const name = target?.name || "that player";
    SM.update("game", { sheriffLastResult: { targetId, isMafia } });
    showToast(
      `Sheriff: ${name} is ${isMafia ? "MAFIA" : "innocent"}`,
      isMafia ? "danger" : "success",
      5000
    );
  });

  // ── RESULT ─────────────────────────────────────────────────────────────────

  socket.on("game:over", ({ winner, players }) => {
    SM.transition("RESULT", {
      result: { winner, players },
    });
  });

  return socket;
}

// ── Emit Helpers (imported by UI modules) ─────────────────────────────────────

export function emit(event, data) {
  if (!socket) return console.error("[SOCKET] Not initialized");
  socket.emit(event, data);
}

// ── Toast Notification ────────────────────────────────────────────────────────

export function showToast(message, type = "info", duration = 3000) {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("toast-visible"));
  setTimeout(() => {
    toast.classList.remove("toast-visible");
    setTimeout(() => toast.remove(), 400);
  }, duration);
}
