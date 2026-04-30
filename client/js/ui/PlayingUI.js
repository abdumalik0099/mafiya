/**
 * PlayingUI.js — State: PLAYING
 * Renders Night / Day phases with role-specific action panels.
 * Emits: game:nightAction, game:vote, game:endDiscussion
 *
 * FIX LOG:
 * ─────────────────────────────────────────────────────────
 * 1. hasActed endi sm._hasActed (tashqi, stale flag) dan emas,
 *    sm.game.hasActed (StateManager tomonidan boshqariladigan,
 *    har faza o'tishida reset qilinadigan) dan o'qiladi.
 *
 * 2. Night action tugmalari bosilganda sm._hasActed = true deb
 *    to'g'ridan-to'g'ri sm ga yozish o'rniga, server tomonidan
 *    game:actionConfirmed kelganda SM.update("game", {hasActed: true})
 *    qilinadi. Lekin optimistik UI uchun lokal tugmalarni dim
 *    qilishni saqlab qolamiz — faqat state'ni SM orqali o'zgartirish.
 *
 * 3. Emit qilingandan keyin emit("game:nightAction") ning o'zi
 *    hasActed ni set qilmaydi — bu server confirmatsiyasiga qoldirildi.
 *    Lekin foydalanuvchi tajribasi uchun tugmalarni darhol disable
 *    qilish kerak. Buning uchun SM.update("game", {hasActed: true})
 *    darhol chaqiriladi — server ham keyinroq tasdiqlaydi.
 */

import { emit, showToast } from "../SocketClient.js";
import { SM } from "../StateManager.js";

const ROLE_INFO = {
  MAFIA:    { label: "Mafia",    icon: "🔪", color: "var(--red)",    desc: "Kill a player each night." },
  VILLAGER: { label: "Villager", icon: "🏠", color: "var(--white)",  desc: "Find the Mafia during the day." },
  DOCTOR:   { label: "Doctor",   icon: "💉", color: "var(--green)",  desc: "Save someone from the Mafia each night." },
  SHERIFF:  { label: "Sheriff",  icon: "⭐", color: "var(--yellow)", desc: "Check one player's alignment each night." },
  HOOKER:   { label: "Hooker",   icon: "💋", color: "var(--pink)",   desc: "Block a player from acting each night." },
};

const ACTION_MAP = {
  MAFIA:   "KILL",
  DOCTOR:  "SAVE",
  SHERIFF: "INVESTIGATE",
  HOOKER:  "DISTRACT",
};

export function renderPlaying(sm) {
  const { game, self, room } = sm;
  const phase    = game.phase;
  const isHost   = room.hostId === self.id;
  const roleInfo = ROLE_INFO[self.role] || ROLE_INFO.VILLAGER;

  // FIX #1: hasActed endi sm.game.hasActed dan o'qiladi.
  // StateManager.update() phase o'zgarganda bu qiymatni false ga
  // reset qiladi, shuning uchun yangi fazada panel to'g'ri ko'rinadi.
  const hasActed = game.hasActed;

  const el = document.createElement("div");
  el.className = `screen screen-playing phase-${phase?.toLowerCase()}`;

  el.innerHTML = `
    <div class="playing-container">
      <!-- Top Bar -->
      <header class="playing-header">
        <div class="phase-indicator">
          <span class="phase-icon">${phase === "NIGHT" ? "🌙" : "☀️"}</span>
          <span class="phase-label">${phase}</span>
          <span class="round-label">Round ${game.round}</span>
        </div>
        <div class="self-role-badge" style="--role-color: ${roleInfo.color}">
          <span class="role-icon">${roleInfo.icon}</span>
          <span class="role-name">${roleInfo.label}</span>
        </div>
      </header>

      <div class="playing-layout">
        <!-- Left: Players + Action Panel -->
        <main class="playing-main">
          ${phase === "NIGHT"
            ? renderNightPanel(sm, roleInfo, hasActed)
            : renderDayPanel(sm, isHost)
          }
        </main>

        <!-- Right: Event Log -->
        <aside class="playing-sidebar">
          <h3 class="sidebar-title">📜 Game Log</h3>
          <ul class="game-log" id="game-log">
            ${game.log.map(
              (e) => `<li class="log-entry log-${e.type?.toLowerCase()}">${e.message}</li>`
            ).join("")}
          </ul>
          ${self.teammates?.length > 0 ? renderTeammates(self.teammates) : ""}
        </aside>
      </div>
    </div>
  `;

  // ── Night Action Buttons ───────────────────────────────────────────────────
  el.querySelectorAll(".action-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.targetId;
      const action   = btn.dataset.action;

      emit("game:nightAction", { code: room.code, action, targetId });

      // FIX #2: sm._hasActed = true deb to'g'ridan-to'g'ri yozish o'rniga
      // SM.update() orqali o'tkazamiz. Bu render ni qayta trigger qiladi
      // va hasActed = true bilan yangi panelni ko'rsatadi.
      // Keyinroq server game:actionConfirmed yuborsa, bu yana bir bor
      // tasdiqlaydi — state mos bo'lib qoladi.
      SM.update("game", { hasActed: true });
    });
  });

  // ── Vote Buttons ───────────────────────────────────────────────────────────
  el.querySelectorAll(".vote-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.closest("[data-vote-target]").dataset.voteTarget;
      emit("game:vote", { code: room.code, targetId });
      // Vizual feedback: tanlangan tugmani belgilaymiz
      el.querySelectorAll(".vote-btn").forEach((b) => b.classList.remove("btn-selected"));
      btn.classList.add("btn-selected");
    });
  });

  // ── End Discussion (host) ──────────────────────────────────────────────────
  el.querySelector("#btn-end-discussion")?.addEventListener("click", () => {
    emit("game:endDiscussion", { code: room.code });
  });

  return el;
}

// ── Night Panel ───────────────────────────────────────────────────────────────

export function renderNightPanel(sm, roleInfo, hasActed) {
  const { game, self } = sm;

  // O'zidan boshqa tirik o'yinchilarni tanlash
  const targets = game.alivePlayers.filter((p) => p.id !== self.id);

  // Faqat rolga ega bo'lganlar harakat qila oladi
  const canAct = self.isAlive && Object.keys(ACTION_MAP).includes(self.role);

  const actionLabel = {
    MAFIA:   "Choose your target to kill",
    DOCTOR:  "Choose who to save tonight",
    SHERIFF: "Choose who to investigate",
    HOOKER:  "Choose who to distract",
  }[self.role] || "Observe the night...";

  return `
    <div class="night-panel">
      <div class="night-backdrop">
        <div class="stars"></div>
      </div>
      <h2 class="phase-title">The city sleeps…</h2>

      ${
        canAct && !hasActed
          ? `
            <p class="action-prompt">${actionLabel}</p>
            <div class="target-grid">
              ${targets.map((p) => `
                <button class="action-btn player-target"
                        data-target-id="${p.id}"
                        data-action="${ACTION_MAP[self.role]}">
                  <span class="target-avatar">${p.name[0].toUpperCase()}</span>
                  <span class="target-name">${p.name}</span>
                </button>
              `).join("")}
            </div>
            <button class="action-btn btn-pass" data-target-id="null" data-action="PASS">
              Skip Action (Pass)
            </button>
          `
          : canAct && hasActed
          ? `<p class="action-done">✓ Action submitted. Waiting for others…</p>`
          : `<p class="action-prompt night-waiting">Your role is to observe. The morning will reveal all…</p>`
      }

      <div class="alive-summary">
        ${game.alivePlayers.map((p) => `<span class="alive-dot" title="${p.name}">●</span>`).join("")}
      </div>
    </div>
  `;
}

// ── Day Panel ─────────────────────────────────────────────────────────────────

function renderDayPanel(sm, isHost) {
  const { game, self } = sm;
  const targets = game.alivePlayers.filter((p) => p.id !== self.id);

  return `
    <div class="day-panel">
      <h2 class="phase-title">Town Meeting</h2>
      <p class="action-prompt">Discuss and vote to eliminate a suspect.</p>

      <div class="vote-grid">
        ${targets.map((p) => `
          <div class="vote-card" data-vote-target="${p.id}">
            <span class="target-avatar">${p.name[0].toUpperCase()}</span>
            <span class="target-name">${p.name}</span>
            <span class="vote-count">${game.votes[p.id] || 0}</span>
            ${self.isAlive ? `<button class="vote-btn btn btn-secondary">Vote</button>` : ""}
          </div>
        `).join("")}
      </div>

      ${
        isHost
          ? `<button class="btn btn-danger" id="btn-end-discussion">
              End Discussion &amp; Eliminate
            </button>`
          : `<p class="waiting-for-host">Waiting for host to end the discussion…</p>`
      }
    </div>
  `;
}

// ── Mafia Teammates ───────────────────────────────────────────────────────────

function renderTeammates(teammates) {
  return `
    <div class="teammates-panel">
      <h4 class="teammates-title">🔪 Your Mafia</h4>
      ${teammates.map((t) => `<span class="teammate-name">${t.name}</span>`).join("")}
    </div>
  `;
}
