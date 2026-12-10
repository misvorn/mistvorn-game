// Lo que lleva puesto un NPC (L70), y si es de metal: lo que Garra y Arrebatar (hierro) pueden agarrar y lo que ven el
// Pulso y el Sondeo (bronce). El mismo campo `metal` que ya tienen los ítems del jugador (`VIAL_ITEMS`). Equipamiento
// completo (anillos, armas, ranuras) viene después; esto es la forma mínima.
//   npc.gear = gearOf('soldado')   ·   metalItems(npc)   ·   hasMetal(npc)
export const GEAR = {
  soldado: [{ slot: 'arma', name: 'Espada', metal: true }, { slot: 'cuerpo', name: 'Armadura', metal: true }],
  alomantico: [{ slot: 'bolsa', name: 'Monedero', metal: true }],
  koloss: [{ slot: 'arma', name: 'Espada enorme', metal: true }],
  npc: [{ slot: 'cintura', name: 'Hebilla', metal: true }],
  bestia: [], espiritu: [],   // (sin metal: no se pueden agarrar con hierro)
};
export const gearOf = (kind = 'npc') => (GEAR[kind] ?? GEAR.npc).map((i) => ({ ...i }));

/** Los ítems de metal que el NPC lleva ahora: sin el arma si se la sacaron (`isArmed() === false`). */
export function metalItems(npc) {
  return (npc.gear ?? []).filter((i) => i.metal && !(i.slot === 'arma' && npc.isArmed?.() === false));
}
export const hasMetal = (npc) => metalItems(npc).length > 0;
