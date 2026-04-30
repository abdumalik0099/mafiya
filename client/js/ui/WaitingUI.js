/**
 * WaitingUI.js — State: WAITING
 * Shows player list, settings (host only), and start button.
 * Emits: game:start, room:updateSettings
 */

import { emit } from "../SocketClient.js";

export function renderWaiting(sm) {
  const { room, self } = sm;
  const isHost = room.hostId === self.id;

  const el = document.createElement("div");
  el.className = "screen screen-waiting";

  el.innerHTML = `
    <div class="waiting-container">
      <header class="waiting-header">
        <div class="room-code-badge">
          <span class="room-code-label">Room Code</span>
          <span class="room-code-value">${room.code}</span>
          <button class="btn-copy" id="btn-copy-code" title="Copy code">⎘</button>
        </div>
        <p class="waiting-subtitle">Share the code with your friends</p>
      </header>

      <div class="waiting-layout">
        <!-- Player List -->
        <section class="players-section">
          <h2 class="section-title">Players <span class="player-count">${room.players.length}/12</span></h2>
          <ul class="players-list" id="players-list">
            ${renderPlayerList(room.players, room.hostId)}
          </ul>
          <p class="waiting-hint">Minimum 4 players to start</p>
        </section>

        <!-- Settings (host only) -->
        ${isHost ? renderSettings(room.settings) : renderSettingsReadonly(room.settings)}
      </div>

      ${
        isHost
          ? `<button
              class="btn btn-start ${room.players.length < 4 ? "btn-disabled" : ""}"
              id="btn-start"
              ${room.players.length < 4 ? "disabled" : ""}
            >
              Start Game →
            </button>`
          : `<p class="waiting-for-host">Waiting for host to start the game…</p>`
      }
    </div>
  `;

  // ── Copy code ──────────────────────────────────────────────────────────────
  el.querySelector("#btn-copy-code")?.addEventListener("click", () => {
    navigator.clipboard.writeText(room.code);
    const btn = el.querySelector("#btn-copy-code");
    btn.textContent = "✓";
    setTimeout(() => (btn.textContent = "⎘"), 1500);
  });

  // ── Settings toggles ───────────────────────────────────────────────────────
  if (isHost) {
    el.querySelectorAll(".setting-toggle").forEach((toggle) => {
      toggle.addEventListener("change", () => {
        const settings = gatherSettings(el);
        emit("room:updateSettings", { code: room.code, settings });
      });
    });

    el.querySelector("#mafia-count")?.addEventListener("change", (e) => {
      const settings = gatherSettings(el);
      emit("room:updateSettings", { code: room.code, settings });
    });
  }

  // ── Start Game ─────────────────────────────────────────────────────────────
  el.querySelector("#btn-start")?.addEventListener("click", () => {
    emit("game:start", { code: room.code });
  });

  return el;
}

// ── Sub-renderers ─────────────────────────────────────────────────────────────

function renderPlayerList(players, hostId) {
  return players
    .map(
      (p) => `
      <li class="player-item ${!p.isAlive ? "player-dead" : ""}">
        <span class="player-avatar">${p.name[0].toUpperCase()}</span>
        <span class="player-name">${p.name}</span>
        ${p.id === hostId ? '<span class="host-badge">HOST</span>' : ""}
      </li>
    `
    )
    .join("");
}

function renderSettings(settings) {
  return `
    <section class="settings-section">
      <h2 class="section-title">Game Settings</h2>

      <div class="setting-row">
        <label class="setting-label">Mafia Count</label>
        <select class="setting-select" id="mafia-count">
          ${[1, 2, 3].map((n) => `<option value="${n}" ${settings.mafiaCount === n ? "selected" : ""}>${n}</option>`).join("")}
        </select>
      </div>

      <div class="setting-row">
        <label class="setting-label">Doctor</label>
        <input type="checkbox" class="setting-toggle" id="has-doctor" ${settings.hasDoctor ? "checked" : ""}/>
      </div>

      <div class="setting-row">
        <label class="setting-label">Sheriff</label>
        <input type="checkbox" class="setting-toggle" id="has-sheriff" ${settings.hasSheriff ? "checked" : ""}/>
      </div>

      <div class="setting-row">
        <label class="setting-label">Hooker (Krasotka)</label>
        <input type="checkbox" class="setting-toggle" id="has-hooker" ${settings.hasHooker ? "checked" : ""}/>
      </div>
    </section>
  `;
}

function renderSettingsReadonly(settings) {
  const roles = [];
  if (settings.hasDoctor) roles.push("Doctor");
  if (settings.hasSheriff) roles.push("Sheriff");
  if (settings.hasHooker) roles.push("Hooker");

  return `
    <section class="settings-section settings-readonly">
      <h2 class="section-title">Game Settings</h2>
      <p class="setting-info">Mafia: <strong>${settings.mafiaCount}</strong></p>
      <p class="setting-info">Special Roles: <strong>${roles.join(", ") || "None"}</strong></p>
    </section>
  `;
}

function gatherSettings(el) {
  return {
    mafiaCount: parseInt(el.querySelector("#mafia-count")?.value || 1),
    hasDoctor: el.querySelector("#has-doctor")?.checked ?? true,
    hasSheriff: el.querySelector("#has-sheriff")?.checked ?? true,
    hasHooker: el.querySelector("#has-hooker")?.checked ?? true,
  };
}