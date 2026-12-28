// Prints the pilot map's dense path and pads in world px, the input of terrain.py.
import { MAPS } from '../../src/data/maps.js';
import { withPilotMap } from '../../src/data/pilotArt.js';
import { PathManager } from '../../src/systems/PathManager.js';

const map = withPilotMap(MAPS[0], true);
const pm = new PathManager(map.waypoints, map.towerSlots, 1280, 720);
const round = n => +n.toFixed(1);
console.log(JSON.stringify({ path: pm.path.map(p => [round(p.x), round(p.y)]), pads: pm.buildZones.map(z => [round(z.cx), round(z.cy)]) }));
