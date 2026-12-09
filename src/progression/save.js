// Guardado del personaje en el navegador (L59), además de la progresión (L11, progression.js): dónde estás y hacia dónde
// mirás, vida, resistencia, reservas de metal, monedas, frascos, la mochila y la capa. Se guarda solo cada AUTOSAVE s y
// al cerrar o esconder la pestaña; Escape → Personaje tiene Guardar, Cargar y Borrar partida. Muerto no se guarda (volvés
// con la última partida buena). Donde la progresión no se guarda (pruebas, salas), tampoco esto: main.js no lo crea.
//   const save = createSave({ player, vitals, metals, coins, vials, inventory, progress });
//   save.load() al arrancar · save.save() · save.clear() (borra todo y empieza de cero)
export const SAVE_KEY = 'mistvorn.partida', AUTOSAVE = 30;
const VERSION = 1;

export function createSave({ storage = globalThis.localStorage ?? null, player, vitals, metals, coins, vials, inventory, progress }) {
  let off = false;   // (después de Borrar partida: que el cierre de la pestaña no vuelva a guardar)
  const read = () => { try { const d = JSON.parse(storage?.getItem(SAVE_KEY) ?? 'null'); return d?.v === VERSION ? d : null; } catch { return null; } };

  const api = {
    has: () => !!read(),
    /** Guarda ya; false si no se puede (muerto, sin almacenamiento o después de borrar). */
    save() {
      if (off || !storage || vitals?.dead) return false;
      const p = player.ctl.position;
      const data = {
        v: VERSION, at: [p.x, p.y, p.z], yaw: player.look.y,
        health: vitals?.health, stamina: vitals?.stamina,
        reserve: metals ? { ...metals.reserve } : null,
        coins: coins?.held, vials: vials && { kind: vials.kind, charges: vials.charges },
        bag: inventory ? [...inventory.bag] : [], cloak: !!player.skin?.cloak,
      };
      try { storage.setItem(SAVE_KEY, JSON.stringify(data)); return true; } catch { return false; }
    },
    /** Pone el personaje como estaba guardado; false si no hay partida. `place` = false deja dónde estás (?en). */
    load({ place = true } = {}) {
      const d = read();
      if (!d) return false;
      if (place && d.at) { player.ctl.position.set(...d.at); player.ctl.velocity.set(0, 0, 0); player.look.y = d.yaw ?? player.look.y; }
      if (vitals) {
        if (d.health > 0) vitals.health = Math.min(d.health, 100);
        if (d.stamina >= 0) vitals.stamina = Math.min(d.stamina, vitals.max);
      }
      if (metals && d.reserve) for (const m in d.reserve) if (m in metals.reserve) metals.reserve[m] = Math.min(Math.max(+d.reserve[m] || 0, 0), metals.maxReserve(m));
      if (coins && Number.isFinite(d.coins)) coins.held = Math.max(Math.floor(d.coins), 0);
      if (vials && d.vials) { vials.equip(d.vials.kind ?? ''); vials.charges = Math.min(Math.max(d.vials.charges | 0, 0), vials.max); vials.onChange?.(); }
      if (inventory && Array.isArray(d.bag)) inventory.bag.splice(0, inventory.bag.length, ...d.bag.filter((k) => typeof k === 'string'));
      if (player.skin && player.skin.cloak !== !!d.cloak) player.skin.wearCloak(!!d.cloak);
      inventory?.refresh();
      return true;
    },
    /** Borra la partida y la progresión: se recarga y empezás de cero. */
    clear() {
      off = true;
      storage?.removeItem(SAVE_KEY);
      storage?.removeItem('capa');
      progress?.reset();
    },
  };
  setInterval(api.save, AUTOSAVE * 1000);
  addEventListener('pagehide', api.save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') api.save(); });
  return api;
}
