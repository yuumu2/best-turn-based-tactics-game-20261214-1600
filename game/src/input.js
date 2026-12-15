import { BOARD_X, BOARD_Y, TILE_SIZE, GRID_COLS, GRID_ROWS } from "./config.js";

const keys = {
  Tab: "cycle", Enter: "confirm", " ": "wait", z: "undo",
  t: "danger", m: "mute", h: "help", r: "replay", Escape: "cancel",
};
const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/**
 * bindInput(canvas, controller) calls controller.dispatch(action).
 * Actions are {type} (including "replay"), {type:"skill",slot:1|2|3}, {type:"cycle",step:1|-1},
 * {type:"cursor", direction:[dx,dy]},
 * and {type:"click", point:{x,y}, tile:{x,y}|null}. point uses canvas pixels
 * and tile uses zero-based board coordinates. Returns a detach function.
 */
export function bindInput(canvas, controller) {
  function onClick(event) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const point = {
      x: (event.clientX - bounds.left) * canvas.width / bounds.width,
      y: (event.clientY - bounds.top) * canvas.height / bounds.height,
    };
    const x = Math.floor((point.x - BOARD_X) / TILE_SIZE);
    const y = Math.floor((point.y - BOARD_Y) / TILE_SIZE);
    const tile = x >= 0 && y >= 0 && x < GRID_COLS && y < GRID_ROWS ? { x, y } : null;
    controller.dispatch({ type: "click", point, tile });
  }

  function onKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (event.target?.matches?.("input, textarea, select, [contenteditable]")) return;
    const action = Object.hasOwn(arrows, event.key) ? { type: "cursor", direction: arrows[event.key] } :
      /^[1-3]$/.test(event.key) ? { type: "skill", slot: Number(event.key) } :
      { type: keys[event.key] ?? keys[event.key.toLowerCase()] };
    if (!action.type) return;
    if (action.type === "cycle") action.step = event.shiftKey ? -1 : 1;
    event.preventDefault();
    controller.dispatch(action);
  }

  canvas.addEventListener("click", onClick);
  window.addEventListener("keydown", onKey);
  return () => {
    canvas.removeEventListener("click", onClick);
    window.removeEventListener("keydown", onKey);
  };
}
