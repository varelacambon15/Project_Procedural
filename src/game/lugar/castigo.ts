// Lo que hace una máquina del nivel (carga de la grúa, plancha, caldo) a quien pilla. A la tropa la mata o la quema; a un jefe no: lo deja
// aturdido y con la coraza abierta unos segundos. A los jefes se les mata a tiros; la máquina solo ayuda.
import type { Dummy } from "../dummies";

/** Al jefe: cuánto se queda parado, cuánto dura abierto, por cuánto se multiplica el daño y qué parte de su vida se lleva el golpe. */
export const CASTIGO = { aturde: 4, abierto: 8, dano: 2, parte: 0.03 };
export function castiga(q: Pick<Dummy, "kind" | "maxHp" | "center" | "damage" | "aturde" | "vulnT" | "vuln">, n: number) {
  if (!q.kind.boss) { q.damage(n, null, false, q.center); return; } if (q.vulnT > 0) return; // (mientras está abierto no se le vuelve a abrir: la ventana no se encadena)
  q.damage(q.maxHp * CASTIGO.parte, null, false, q.center); q.aturde(CASTIGO.aturde); q.vuln = CASTIGO.dano; q.vulnT = CASTIGO.abierto;
}
