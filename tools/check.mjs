// Todos los chequeos sin pantalla, en orden (npm run check: primero arma dist/). Sale con 1 si alguno falla.
import { screens } from './screens.mjs';
import { perf } from './perf.mjs';
import { gaps } from './gaps.mjs';
import { structureCheck } from './structure-check.mjs';
import { groundCheck } from './ground-check.mjs';
import { cost } from './cost.mjs';
import { animCheck } from './anim-check.mjs';
import { moveCheck } from './move-check.mjs';
import { metalCheck } from './metal-check.mjs';
import { coinCheck } from './coin-check.mjs';
import { steelCheck } from './steel-check.mjs';
import { piecesCheck } from './pieces-check.mjs';
import { sensesCheck } from './senses-check.mjs';
import { jumpCheck } from './jump-check.mjs';
import { houseCheck } from './house-check.mjs';
import { feelCheck } from './feel-check.mjs';
import { agileCheck } from './agile-check.mjs';
import { roomsCheck } from './rooms-check.mjs';
import { cityCheck } from './city-check.mjs';
import { wallCheck } from './wall-check.mjs';
import { kredikCheck } from './kredik-check.mjs';
import { buildingsCheck } from './buildings-check.mjs';
import { netCheck } from './net-check.mjs';
import { skinCheck } from './skin-check.mjs';
import { routeCheck } from './route-check.mjs';
import { breachCheck } from './breach-check.mjs';
import { roofCheck } from './roof-check.mjs';

let ok = true;
for (const [name, run] of [['suelo', groundCheck], ['screens', screens], ['perf', perf], ['gaps', gaps], ['estructuras', structureCheck], ['costos', cost], ['animaciones', animCheck], ['movimiento', moveCheck], ['metales', metalCheck], ['monedas', coinCheck], ['empujar y tirar', steelCheck], ['piezas despiertas', piecesCheck], ['sentidos', sensesCheck], ['salto que perdona', jumpCheck], ['casas', houseCheck], ['ciudad', cityCheck], ['muralla', wallCheck], ['Kredik Shaw', kredikCheck], ['edificios', buildingsCheck], ['sensación', feelCheck], ['parkour y apuntado', agileCheck], ['salas de práctica', roomsCheck], ['red', netCheck], ['personaje', skinCheck], ['recorrido de referencia', routeCheck], ['techos y paredes', roofCheck], ['brecha del barrio', breachCheck]]) {
  const passed = await run();
  console.log(`${passed ? 'OK   ' : 'FALLA'} ${name}`);
  ok &&= passed;
}
process.exit(ok ? 0 : 1);
