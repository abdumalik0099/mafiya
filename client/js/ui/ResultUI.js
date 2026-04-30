/**
 * ResultUI.js — State: RESULT
 * Shows winner announcement and full role reveal.
 */

import { SM } from "../StateManager.js";
import { emit } from "../SocketClient.js";

const WINNER_CONFIG = {
  VILLAGERS: {
    title: "Villagers Win!",
    icon: "🏠",
    subtitle: "Justice has been served. The Mafia has been eliminated.",
    class: "result-villagers",
  },
  MAFIA: {
    title: "Mafia Wins!",
    icon: "🔪",
    subtitle: "The Mafia has taken control of the city.",
    class: "result-mafia",
  },
};

export function renderResult(sm) {
  const { winner, players } = sm.result;
  const config = WINNER_CONFIG[winner] || WINNER_CONFIG.VILLAGERS;

  const el = document.createElement("div");
  el.className = `screen screen-result ${config.class}`;

  el.innerHTML = `
    <div class="result-container">
      <div class="result-winner">
        <div class="winner-icon">${config.icon}</div>
        <h1 class="winner-title">${config.title}</h1>
        <p class="winner-subtitle">${config.subtitle}</p>
      </div>

      <div class="result-reveal">
        <h2 class="reveal-title">Role Reveal</h2>
        <div class="reveal-grid">
          ${players
            .map(
              (p) => `
            <div class="reveal-card ${!p.isAlive ? "reveal-dead" : "reveal-alive"} role-${p.role?.toLowerCase()}">
              <span class="reveal-avatar">${p.name[0].toUpperCase()}</span>
              <span class="reveal-name">${p.name}</span>
              <span class="reveal-role">${p.role}</span>
              <span class="reveal-status">${p.isAlive ? "✓ Survived" : "✗ Eliminated"}</span>
            </div>
          `
            )
            .join("")}
        </div>
      </div>

      <button class="btn btn-primary" id="btn-play-again">
        Play Again
      </button>
    </div>
  `;

  el.querySelector("#btn-play-again").addEventListener("click", () => {
    // Reset state and go back to lobby
    SM.transition("LOBBY");
  });

  return el;
}