/** Selecciona la misma primera semilla que Array.from(...).find(...),
 * sin generar las armas que siguen a la seleccionada. */
export function primeraArma<T>(limite: number, crea: (semilla: number) => T, cumple: (arma: T) => unknown): T {
  for (let semilla = 0; semilla < limite; semilla++) {
    const arma = crea(semilla);
    if (cumple(arma)) return arma;
  }
  throw new Error(`No hay ninguna arma de prueba entre las ${limite} semillas`);
}
