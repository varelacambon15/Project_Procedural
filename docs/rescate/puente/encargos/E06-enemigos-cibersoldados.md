# E06 — Cibersoldados con armas de balas (rama `sonnet/e06`)
Nota: «El gunner dispara líneas amarillas; tendríamos que tener distintos tipos de cibersoldados, con armas que disparen balas normales: rifles, pistolas, escopetas».
1. Localiza cómo disparan los enemigos (`src/game/dummies.ts`, `waves.ts`, `enemyai`, `squadai`): qué es el rayo amarillo del gunner.
2. Añade 3 variantes de cibersoldado (rifle, pistola, escopeta) que disparen proyectiles/trazadoras de bala (trazadora corta y rápida, fogonazo,
   sonido de disparo del tipo de arma) en vez de rayo, con patrones distintos: rifle ráfagas medias, pistola rápida y poco daño, escopeta corta distancia.
   Reutiliza el modelo modular de soldado existente (`raw/pack18_soldados_seg` si ya está en assets) o el actual del gunner con un arma visible.
3. Intégralos en el reparto de oleadas de campaña/ProcNet con pesos moderados. Tests de datos (tipos registrados, daño en rango, aparición).
