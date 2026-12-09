import { readFileSync } from 'node:fs';

const ids = ['warden-sword', 'orc-war-mace', 'elven-guard-breastplate', 'orc-warlady-cuirass'];
export const starters = ids.map(id => JSON.parse(readFixture(`art/source/${id}/definition.json`)));

export function readFixture(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
}
