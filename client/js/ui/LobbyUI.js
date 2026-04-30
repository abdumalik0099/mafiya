/**
 * LobbyUI.js — State: LOBBY
 * Renders room creation and join forms.
 * Emits: room:create, room:join
 */

import { emit } from "../SocketClient.js";

export function renderLobby(_sm) {
  const el = document.createElement("div");
  el.className = "screen screen-lobby";

  el.innerHTML = `
    <div class="lobby-container">
      <header class="lobby-header">
        <div class="logo-mark">🃏</div>
        <h1 class="logo-title">MAFIA<br><span class="logo-sub">NIGHTS</span></h1>
        <p class="logo-tagline">Trust no one. Survive the night.</p>
      </header>

      <div class="lobby-panels">
        <!-- CREATE -->
        <div class="panel panel-create">
          <h2 class="panel-title">Host a Game</h2>
          <div class="input-group">
            <label class="input-label" for="create-name">Your Name</label>
            <input
              id="create-name"
              class="input-field"
              type="text"
              placeholder="Enter your name"
              maxlength="20"
              autocomplete="off"
            />
          </div>
          <button class="btn btn-primary" id="btn-create">
            Create Room
          </button>
        </div>

        <div class="divider">
          <span>or</span>
        </div>

        <!-- JOIN -->
        <div class="panel panel-join">
          <h2 class="panel-title">Join a Game</h2>
          <div class="input-group">
            <label class="input-label" for="join-name">Your Name</label>
            <input
              id="join-name"
              class="input-field"
              type="text"
              placeholder="Enter your name"
              maxlength="20"
              autocomplete="off"
            />
          </div>
          <div class="input-group">
            <label class="input-label" for="join-code">Room Code</label>
            <input
              id="join-code"
              class="input-field input-code"
              type="text"
              placeholder="_ _ _"
              maxlength="3"
              autocomplete="off"
            />
          </div>
          <button class="btn btn-secondary" id="btn-join">
            Join Room
          </button>
        </div>
      </div>
    </div>
  `;

  // ── Event Handlers ─────────────────────────────────────────────────────────

  el.querySelector("#btn-create").addEventListener("click", () => {
    const name = el.querySelector("#create-name").value.trim();
    if (!name) return shakeInput(el.querySelector("#create-name"));
    emit("room:create", { playerName: name });
  });

  el.querySelector("#btn-join").addEventListener("click", () => {
    const name = el.querySelector("#join-name").value.trim();
    const code = el.querySelector("#join-code").value.trim();
    if (!name) return shakeInput(el.querySelector("#join-name"));
    if (!code || code.length !== 3) return shakeInput(el.querySelector("#join-code"));
    emit("room:join", { playerName: name, code });
  });

  // Allow Enter key
  el.querySelectorAll(".input-field").forEach((input) => {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const panel = input.closest(".panel");
        panel.querySelector(".btn")?.click();
      }
    });
  });

  // Auto-format room code to uppercase
  const codeInput = el.querySelector("#join-code");
  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.replace(/\D/g, "");
  });

  return el;
}

function shakeInput(inputEl) {
  inputEl.classList.add("shake");
  inputEl.addEventListener("animationend", () => inputEl.classList.remove("shake"), {
    once: true,
  });
  inputEl.focus();
}