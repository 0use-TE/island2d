import { World } from '../../js/world.js';
import { campForWorld, nearCamp, COST, takeKey, missing, canSleep, clean as cleanCamp } from '../../js/features/camp/logic.js';
import { clean as cleanVitals, sleep as restVitals } from '../../js/features/vitals/logic.js';

export function campAction(island, name, action, now, clock) {
  const { st } = island;
  const sleeping = action === 'sleep';
  if (typeof action !== 'string' || (!sleeping && !Object.hasOwn(COST, action))) return { ok: false, reason: 'action' };
  const kind = sleeping ? 'tent' : action;
  if (island.camp?.seed !== st.seed) island.camp = { seed: st.seed, site: campForWorld(new World(st.seed)) };
  const player = st.players[name];
  if (!nearCamp(island.camp.site, kind, player.player)) return { ok: false, reason: 'far' };
  const key = takeKey(kind);
  const taken = st.world.taken ||= {};
  if (sleeping) {
    if (!taken[key]) return { ok: false, reason: 'broken' };
    if (!canSleep(clock)) return { ok: false, reason: 'day' };

    const mods = player.mods ||= {};
    mods.camp = { v: 1, data: { ...cleanCamp(mods.camp?.data), night1: true } };
    mods.vitals = { v: 1, data: restVitals(cleanVitals(mods.vitals?.data)) };
    st.clock = { at: now, min: 360 };
    return { ok: true, op: { type: 'clock', min: 360 } };
  }

  if (taken[key]) return { ok: false, reason: 'fixed', by: taken[key] };
  const cost = COST[kind];
  if (missing(player.inv || {}, cost)) return { ok: false, reason: 'materials' };
  for (const [item, count] of Object.entries(cost)) player.inv[item] -= count;
  taken[key] = name;
  return { ok: true, op: { type: 'take', key } };
}
