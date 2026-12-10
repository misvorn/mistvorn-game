// El grupo (L74, plan v2): el jugador, sus compañeros (otros jugadores, a futuro por red), los aliados NPC (los domados) y lo
// que esté a su cargo. Las habilidades de apoyo (Arenga, Alivio, Paso de humo, Latido compartido, siluetas de cobre) piden
// `party.near(pos, r)`; en solo, el grupo es el jugador. Los efectos de área hacen daño solo a enemigos: `party.foes(lista)`
// saca de una lista a los del grupo. No hay red todavía: `add`/`remove` son el hueco para los compañeros que lleguen.
//   const party = createParty({ player, npcs: () => people });
//   party.members()            [{ id, kind: 'player'|'mate'|'ally', ref, position }], el jugador primero
//   party.near(pos, r)         los miembros a r m de pos (con el jugador si está)
//   party.isMember(ref)        si ese objeto (jugador, compañero o NPC) es del grupo
//   party.foes(lista)          la lista sin los del grupo (para daño en área)
//   party.add({ id, ref, position, alive }) / party.remove(id)   compañeros (jugadores remotos)
export function createParty({ player, npcs = () => [] }) {
  const mates = new Map();
  const self = { id: 'player', kind: 'player', ref: player, get position() { return player.ctl.position; } };
  const members = () => {
    const out = [self];
    for (const m of mates.values()) if (m.alive?.() ?? true) out.push({ id: m.id, kind: 'mate', ref: m.ref ?? m, position: m.position });
    for (const n of npcs()) if (n.tamed && !n.down) out.push({ id: n.id ?? n.kind, kind: 'ally', ref: n, position: n.position });
    return out;
  };
  const party = {
    members,
    near: (pos, r) => members().filter((m) => m.position.distanceTo(pos) <= r),
    isMember: (ref) => members().some((m) => m.ref === ref),
    foes: (list) => { const mine = new Set(members().map((m) => m.ref)); return list.filter((x) => !mine.has(x)); },
    add: (mate) => { mates.set(mate.id, mate); return party; },
    remove: (id) => mates.delete(id),
  };
  return party;
}
