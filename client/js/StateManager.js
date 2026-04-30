/**
 * StateManager.js
 * ─────────────────────────────────────────────────────────
 * Single source of truth for all client-side state.
 * Drives which UI screen is rendered via UIController.
 *
 * States: LOBBY → WAITING → PLAYING → RESULT
 *
 * FIX LOG:
 * ─────────────────────────────────────────────────────────
 * 1. `update("game", ...)` ichida faza o'zgarganda `hasActed`
 *    avtomatik reset qilinadi — stale action state muammosi hal.
 * 2. `game:playerEliminated` da `self.isAlive` endi to'g'ri
 *    sinxronlashadi — `eliminatePlayer()` metodi qo'shildi.
 * 3. `transition()` da `hasActed` va `sheriffLastResult` tozalanadi.
 */

import { UIController } from "./UIController.js";

class StateManager {
  constructor() {
    this.state = "LOBBY"; // current game state

    // Persisted across states
    this.room = {
      code: null,
      hostId: null,
      players: [],
      settings: {},
    };

    this.self = {
      id: null, // assigned from socket
      name: null,
      role: null,
      isAlive: true,
      teammates: [], // mafia only
    };

    this.game = {
      phase: null,        // "NIGHT" | "DAY"
      round: 0,
      alivePlayers: [],
      votes: {},
      sheriffLastResult: null,
      log: [],
      // FIX #1: hasActed holati game ob'ektida saqlanadi,
      // tashqi sm._hasActed emas. Bu UIController.render(sm)
      // chaqirilganda har doim eng yangi qiymatni ko'radi.
      hasActed: false,
    };

    this.result = {
      winner: null,
      players: [],
    };
  }

  // ── State Transitions ──────────────────────────────────────────────────────

  transition(newState, payload = {}) {
    console.log(`[STATE] ${this.state} -> ${newState}`, payload);
    this.state = newState;

    if (payload.room)   Object.assign(this.room,   payload.room);
    if (payload.self)   Object.assign(this.self,   payload.self);
    if (payload.result) Object.assign(this.result, payload.result);
    if (payload.game)   Object.assign(this.game,   payload.game);

    // FIX #1: Har yangi o'yinda/state o'tishida
    // hasActed va sheriffLastResult tozalansin.
    this.game.hasActed = false;
    this.game.sheriffLastResult = null;

    UIController.render(this);
  }

  // ── Partial Updates (within same state) ───────────────────────────────────

  update(slice, data) {
    if (!this[slice]) return;

    // FIX #1 (asosiy muammo): Agar game.phase o'zgarsa — yangi faza
    // boshlanmoqda. hasActed ni reset qilmasak, o'yinchi oldingi fazada
    // action qilgan bo'lsa, yangi fazada tugmalar ko'rsatilmaydi.
    // Bu "UI qotib qolgan" muammoning to'g'ridan-to'g'ri sababi.
    if (slice === "game" && data.phase && data.phase !== this.game.phase) {
      data = { ...data, hasActed: false };
    }

    Object.assign(this[slice], data);
    UIController.render(this);
  }

  // ── FIX #2: O'yinchi yo'q qilinganda self.isAlive sinxronlash ──────────

  eliminatePlayer(playerId) {
    // Tirik o'yinchilar ro'yxatidan olib tashlash
    this.game.alivePlayers = this.game.alivePlayers.filter(
      (p) => p.id !== playerId
    );

    // FIX #2: Agar yo'q qilingan o'yinchi biz o'zimiz bo'lsak,
    // self.isAlive ni ham false ga o'tkazish kerak.
    // Avvalgi kodda bu amalga oshirilmagan edi — natijada o'lgan
    // o'yinchi ham vote/action tugmalarini ko'rib qolardi.
    if (playerId === this.self.id) {
      this.self.isAlive = false;
    }

    UIController.render(this);
  }

  pushLog(entry) {
    this.game.log.unshift(entry); // newest first
    UIController.updateLog(this.game.log);
  }

  updateVotes(tally) {
    this.game.votes = tally;
    UIController.updateVoteTally(tally, this.game.alivePlayers);
  }
}

// Export singleton
export const SM = new StateManager();
