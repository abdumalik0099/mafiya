/**
 * UIController.js
 * ─────────────────────────────────────────────────────────
 * Maps game states -> screen renderers.
 * ONLY the active screen is inserted into #app.
 * All other screens are destroyed, keeping the DOM clean.
 */

import { renderLobby }   from "./ui/LobbyUI.js";
import { renderWaiting } from "./ui/WaitingUI.js";
import { renderPlaying } from "./ui/PlayingUI.js";
import { renderResult }  from "./ui/ResultUI.js";

const RENDERERS = {
  LOBBY:   renderLobby,
  WAITING: renderWaiting,
  PLAYING: renderPlaying,
  RESULT:  renderResult,
};

export const UIController = {
  app: null,

  init() {
    this.app = document.getElementById("app");
  },

  /** Full re-render for the current state */
  render(sm) {
    const renderer = RENDERERS[sm.state];
    if (!renderer) {
      console.error(`[UI] No renderer for state: ${sm.state}`);
      return;
    }
    this.app.innerHTML = "";
    const el = renderer(sm);
    this.app.appendChild(el);

    // Log render uchun debug
    console.log(`[UI] Rendered state=${sm.state} phase=${sm.game?.phase} round=${sm.game?.round} hasActed=${sm.game?.hasActed}`);
  },

  /** Partial update — appends to game log without full re-render */
  updateLog(logEntries) {
    const logEl = document.getElementById("game-log");
    if (!logEl) return;
    logEl.innerHTML = logEntries
      .map((e) => `<li class="log-entry log-${e.type?.toLowerCase()}">${e.message}</li>`)
      .join("");
  },

  /** Partial update — refreshes vote tally badges */
  updateVoteTally(tally, alivePlayers) {
    alivePlayers.forEach((p) => {
      const badge = document.querySelector(`[data-vote-target="${p.id}"] .vote-count`);
      if (badge) badge.textContent = tally[p.id] || 0;
    });
  },
};
