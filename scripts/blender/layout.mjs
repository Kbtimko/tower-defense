// Prints one map's dense path and pads in world px, the input of terrain.py: layout.mjs <map id>
import { MAPS } from '../../src/data/maps.js';
import { PathManager } from '../../src/systems/PathManager.js';

const map = MAPS[Number(process.argv[2] ?? 0)];
const pm = new PathManager(map.waypoints, map.towerSlots, 1280, 720);
const round = n => +n.toFixed(1);
console.log(JSON.stringify({ id: map.id, path: pm.path.map(p => [round(p.x), round(p.y)]), pads: pm.buildZones.map(z => [round(z.cx), round(z.cy)]) }));
