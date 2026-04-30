/**
 * main.js — Client Entry Point
 * Initializes UIController, SocketClient, and triggers first render.
 */

import { UIController } from "./UIController.js";
import { initSocket } from "./SocketClient.js";
import { SM } from "./StateManager.js";

document.addEventListener("DOMContentLoaded", () => {
  // 1. Initialize UI system
  UIController.init();

  // 2. Connect socket and register all event handlers
  initSocket();

  // 3. Render initial LOBBY state
  UIController.render(SM);

  console.log("🃏 Mafia Nights client initialized");
});