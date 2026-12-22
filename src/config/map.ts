import { GridCoord, MapConfig, MapId, Point } from '../types/game';

export const GRID_COLS = 20;
export const GRID_ROWS = 12;
export const TILE_SIZE = 48;

export const CANVAS_WIDTH = GRID_COLS * TILE_SIZE; // 960
export const CANVAS_HEIGHT = GRID_ROWS * TILE_SIZE; // 576

export function tileToCenter(coord: GridCoord): Point {
  return {
    x: coord.col * TILE_SIZE + TILE_SIZE / 2,
    y: coord.row * TILE_SIZE + TILE_SIZE / 2,
  };
}

function computePathTileSet(waypoints: GridCoord[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < waypoints.length - 1; i++) {
    const start = waypoints[i];
    const end = waypoints[i + 1];
    const dc = Math.sign(end.col - start.col);
    const dr = Math.sign(end.row - start.row);
    let col = start.col;
    let row = start.row;
    set.add(`${col},${row}`);
    while (col !== end.col || row !== end.row) {
      col += dc;
      row += dr;
      set.add(`${col},${row}`);
    }
  }
  return set;
}

function createMapConfig(
  id: MapId,
  name: string,
  subtitle: string,
  theme: 'neon' | 'desert',
  waypoints: GridCoord[]
): MapConfig {
  return {
    id,
    name,
    subtitle,
    theme,
    waypoints,
    points: waypoints.map(tileToCenter),
    pathTileSet: computePathTileSet(waypoints),
    spawnTile: waypoints[0],
    coreTile: waypoints[waypoints.length - 1],
  };
}

export const MAP_CONFIGS: Record<MapId, MapConfig> = {
  circuit: createMapConfig('circuit', 'Circuit S-Bend', 'Classic winding grid', 'neon', [
    { col: 0, row: 2 },
    { col: 5, row: 2 },
    { col: 5, row: 9 },
    { col: 10, row: 9 },
    { col: 10, row: 2 },
    { col: 15, row: 2 },
    { col: 15, row: 7 },
    { col: 19, row: 7 },
  ]),
  switchback: createMapConfig('switchback', 'Twin Switchback', 'Tight vertical zig-zags', 'neon', [
    { col: 0, row: 1 },
    { col: 3, row: 1 },
    { col: 3, row: 10 },
    { col: 7, row: 10 },
    { col: 7, row: 1 },
    { col: 11, row: 1 },
    { col: 11, row: 10 },
    { col: 15, row: 10 },
    { col: 15, row: 2 },
    { col: 19, row: 2 },
  ]),
  spiral: createMapConfig('spiral', 'Spiral Core', 'Perimeter inward to center', 'neon', [
    { col: 0, row: 1 },
    { col: 18, row: 1 },
    { col: 18, row: 10 },
    { col: 2, row: 10 },
    { col: 2, row: 3 },
    { col: 15, row: 3 },
    { col: 15, row: 8 },
    { col: 5, row: 8 },
    { col: 5, row: 5 },
    { col: 10, row: 5 },
  ]),
  canyon: createMapConfig('canyon', 'Crossfire Canyon', 'Wide loops around central island', 'neon', [
    { col: 0, row: 5 },
    { col: 3, row: 5 },
    { col: 3, row: 1 },
    { col: 16, row: 1 },
    { col: 16, row: 4 },
    { col: 6, row: 4 },
    { col: 6, row: 8 },
    { col: 16, row: 8 },
    { col: 16, row: 10 },
    { col: 19, row: 10 },
  ]),
  gauntlet: createMapConfig('gauntlet', 'Gauntlet Corridor', 'Long sightlines & hairpin turns', 'neon', [
    { col: 0, row: 9 },
    { col: 17, row: 9 },
    { col: 17, row: 6 },
    { col: 2, row: 6 },
    { col: 2, row: 2 },
    { col: 19, row: 2 },
  ]),
  desert: createMapConfig('desert', 'Scorched Dunes', 'Desert frontier + roaming warrior', 'desert', [
    { col: 0, row: 2 },
    { col: 12, row: 2 },
    { col: 12, row: 5 },
    { col: 4, row: 5 },
    { col: 4, row: 9 },
    { col: 15, row: 9 },
    { col: 15, row: 6 },
    { col: 19, row: 6 },
  ]),
};

export const MAPS: MapConfig[] = [
  MAP_CONFIGS.circuit,
  MAP_CONFIGS.switchback,
  MAP_CONFIGS.spiral,
  MAP_CONFIGS.canyon,
  MAP_CONFIGS.gauntlet,
  MAP_CONFIGS.desert,
];

export function getMapConfig(id: MapId): MapConfig {
  return MAP_CONFIGS[id];
}

export function isPathTileOnMap(map: MapConfig, col: number, row: number): boolean {
  return map.pathTileSet.has(`${col},${row}`);
}

// Backward-compatible default exports (Circuit S-Bend)
export const PATH_WAYPOINTS: GridCoord[] = MAP_CONFIGS.circuit.waypoints;
export const SPAWN_TILE: GridCoord = MAP_CONFIGS.circuit.spawnTile;
export const CORE_TILE: GridCoord = MAP_CONFIGS.circuit.coreTile;
export const PATH_POINTS: Point[] = MAP_CONFIGS.circuit.points;
export const PATH_TILE_SET: Set<string> = MAP_CONFIGS.circuit.pathTileSet;

export function isPathTile(col: number, row: number): boolean {
  return isPathTileOnMap(MAP_CONFIGS.circuit, col, row);
}

export function isInsideGrid(col: number, row: number): boolean {
  return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
}
