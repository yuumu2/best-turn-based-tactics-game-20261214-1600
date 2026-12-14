import { GRID_COLS, GRID_ROWS, TERRAIN } from "../config.js";

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const tileKey = ({ x, y }) => y * GRID_COLS + x;
export const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = ({ x, y }) => Number.isInteger(x) && Number.isInteger(y) &&
  x >= 0 && y >= 0 && x < GRID_COLS && y < GRID_ROWS;
export const neighbors = ({ x, y }) => directions.map(([dx, dy]) => ({ x: x + dx, y: y + dy })).filter(inBounds);
export const tileAt = (grid, point) => inBounds(point) ? grid[tileKey(point)] : undefined;

export function createGrid(overrides = []) {
  const grid = Array.from({ length: GRID_COLS * GRID_ROWS }, (_, index) => ({
    x: index % GRID_COLS, y: Math.floor(index / GRID_COLS), type: "flagstone", elevation: 1,
  }));
  for (const { x, y, type, elevation = TERRAIN[type]?.elevation ?? 1 } of overrides) {
    if (!inBounds({ x, y }) || !Object.hasOwn(TERRAIN, type)) throw new RangeError("Invalid terrain tile");
    grid[tileKey({ x, y })] = { x, y, type, elevation };
  }
  return grid;
}

export const heightAt = (grid, point) => tileAt(grid, point)?.elevation ?? 1;
export const hasCover = (grid, point) => neighbors(point).some(cell => tileAt(grid, cell)?.type === "pillar");
export const isPassable = tile => Boolean(tile && TERRAIN[tile.type]?.passable !== false && tile.type !== "brazier");
export const movementCost = (tile, unit) => !isPassable(tile) ? Infinity :
  tile.type === "canal" && ((unit.mimicPassive ?? unit.passive)?.id === "canalwise" ||
    ["drowned-ringer", "canal-stalker"].includes(unit.archetype)) ? 1 : TERRAIN[tile.type].moveCost ?? 1;

export function movementBudget(unit) {
  if (unit.statuses?.Pinned) return 0;
  return Math.max(0, unit.mv + (unit.roundMovementBonus ?? 0) - (unit.statuses?.Jammed ? 2 : 0));
}

// Keep routes that spent the Canal Compass discount separate from routes that still have it.
// On a cost tie, prefer the route that leaves the discount available.
export function reachable(grid, unit, units = [], budget = movementBudget(unit)) {
  const occupied = new Set(units.filter(other => other.hp > 0 && other.id !== unit.id).map(tileKey));
  const costs = new Map([[tileKey(unit), 0]]);
  const canalEntries = new Set();
  const routeKey = (point, used) => tileKey(point) * 2 + Number(used);
  const visited = new Map([[routeKey(unit, false), 0]]);
  const queues = Array.from({ length: budget + 1 }, () => []);
  queues[0].push({ point: unit, used: false });
  for (let cost = 0; cost <= budget; cost++) {
    for (const { point, used } of queues[cost]) {
      if (visited.get(routeKey(point, used)) !== cost) continue;
      for (const next of neighbors(point)) {
        const key = tileKey(next);
        const terrain = tileAt(grid, next);
        const discount = unit.canalCompassReady && !used && terrain.type === "canal";
        const nextUsed = used || Boolean(discount);
        const total = cost + (discount ? 1 : movementCost(terrain, unit));
        const route = routeKey(next, nextUsed);
        if (!occupied.has(key) && total <= budget && total < (visited.get(route) ?? Infinity)) {
          visited.set(route, total);
          queues[total].push({ point: next, used: nextUsed });
          const best = costs.get(key) ?? Infinity;
          if (total < best || (total === best && !nextUsed)) {
            costs.set(key, total);
            if (nextUsed) canalEntries.add(key);
            else canalEntries.delete(key);
          }
        }
      }
    }
  }
  costs.canalEntries = canalEntries;
  return costs;
}

export function knockback(grid, source, target, steps, units = []) {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  let { x, y } = target;
  for (let step = 0; step < steps; step++) {
    const next = { x: x + (horizontal ? Math.sign(dx) : 0), y: y + (horizontal ? 0 : Math.sign(dy)) };
    const tile = tileAt(grid, next);
    if (tile?.type === "chasm") return { x, y, fallDamage: 8 };
    if (!isPassable(tile) || units.some(unit => unit.hp > 0 && unit.id !== target.id && distance(unit, next) === 0)) break;
    ({ x, y } = next);
  }
  return { x, y, fallDamage: 0 };
}

export function crossTiles(grid, center) {
  return [center, ...neighbors(center)].map(point => tileAt(grid, point)).filter(Boolean);
}
