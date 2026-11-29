import { readFileSync } from 'node:fs';

// Every JSON input to the art CLIs is hand-edited (jobs, picks, reroll lists, facing.json), so a
// typo must name the file instead of surfacing as a bare SyntaxError from <anonymous_script>.
export function readJson(path) {
  let text;
  try { text = readFileSync(path, 'utf8'); } catch (err) { throw new Error(`cannot read ${path}: ${err.message}`); }
  try { return JSON.parse(text); } catch (err) { throw new Error(`${path} is not valid JSON: ${err.message}`); }
}
