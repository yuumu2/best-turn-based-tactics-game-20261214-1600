import { ABILITIES, CLASSES } from "./data/classes.js";
import { BOSS, ENEMIES } from "./data/enemies.js";
import { MAPS } from "./data/maps.js";
import { RELICS } from "./data/relics.js";

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const GRID_COLS = 12;
export const GRID_ROWS = 8;
export const BEATS = 12;
export const TILE_SIZE = 66;
export const RAIL_HEIGHT = 96;
export const BOARD_X = 20;
export const BOARD_Y = RAIL_HEIGHT + 4;
export const BOARD_WIDTH = GRID_COLS * TILE_SIZE;
export const BOARD_HEIGHT = GRID_ROWS * TILE_SIZE;

export const STATUSES = {
  staggered: { name: "Staggered", effect: "Break the current intent and reduce the next strike's damage by 3." },
  guarded: { name: "Guarded", effect: "Reduce incoming damage by 3 for one turn." },
  pinned: { name: "Pinned", effect: "Set MV to 0 for one turn." },
  burn: { name: "Burn", effect: "Take 3 damage on the unit's Beat for two rounds." },
  exposed: { name: "Exposed", effect: "Set ARM to 0 and add 10 percentage points to incoming hit chance for one round." },
  jammed: { name: "Jammed", effect: "Reduce MV by 2 on the next Beat." },
};

export const TERRAIN = {
  flagstone: { name: "Flagstone", elevation: 1, moveCost: 1 },
  terrace: { name: "Rampart Terrace", elevation: 2, moveCost: 1, effect: "+10 percentage points to hit chance and +3 damage against lower ground." },
  canal: { name: "Sunken Canal", elevation: 0, moveCost: 2, effect: "-10 percentage points to hit chance when firing uphill." },
  pillar: { name: "Stone Pillar", passable: false, effect: "Grants adjacent Half Cover, reducing hit chance by 10 percentage points and damage by 2." },
  chasm: { name: "Gear Chasm", passable: false, effect: "Ranged attacks pass over it. A unit knocked in takes 8 fall damage and returns to the edge." },
  chimePad: { name: "Chime-Pad", effect: "Attacks from this tile gain +1 shunt." },
  brazier: { name: "Resonance Brazier", hp: 1, effect: "Explodes in a five-tile cross for 6 damage and SHUNT +1." },
};

export function censusFromData() {
  return {
    classes: CLASSES.length,
    abilities: ABILITIES.length,
    enemies: ENEMIES.length,
    bosses: Number(Boolean(BOSS)),
    maps: MAPS.length,
    relics: RELICS.length,
    statuses: Object.keys(STATUSES).length,
    terrain: Object.keys(TERRAIN).length,
  };
}
