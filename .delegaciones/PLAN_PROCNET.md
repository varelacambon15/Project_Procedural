# Into the ProcNet — 5 etapas × 5 niveles (PROPUESTA 29/11/2026, pendiente de OK)

Pedido del usuario: 5 etapas con 5 niveles cada una; objetivos variados; escenarios variados y detallados;
generación aleatoria; jefe al final del nivel 5 de cada etapa.

## Estructura
- Cada etapa = un escenario con identidad propia (tema de `raidgen.ts` + set de props de Blender propio + paleta).
- Niveles 1–4: cadena de 2–4 objetivos SORTEADA cada vez que entras (semilla nueva por intento), con dificultad
  creciente dentro de la etapa y entre etapas. Nivel 5: 1–2 objetivos cortos + jefe de la etapa.
- Desbloqueo lineal: nivel n+1 al acabar n; etapa siguiente al vencer al jefe.
- Estrellas por nivel (3 opcionales sorteadas del pool: cofre, tiempo, sin daño, + nuevos).

| Etapa | Escenario | Jefe | Recompensa del jefe |
|---|---|---|---|
| 1 | Datacore (servidores) | Warden (existe) | épica garantizada |
| 2 | Foundry (fundición) | Mech titán (existe como mech, versión jefe) | épica garantizada |
| 3 | Biolab (laboratorio) | NUEVO: Abominación de laboratorio | épica garantizada |
| 4 | Labyrinth (laberinto) | NUEVO: Cazador de sombras (glitch gigante) | épica garantizada |
| 5 | Núcleo de la ProcNet (arena) | Núcleo (existe) | LEGENDARIA garantizada |

## Objetivos (pool)
Existen: limpiar, eliminar objetivo, hackear terminal, destruir generadores, recuperar núcleo, sobrevivir, extraer.
Nuevos: escoltar dron de datos, sabotaje silencioso (sin alarma), defender un punto, contrarreloj de
desactivación, cazar al comandante que huye. Regla del sorteo: sin repetir tipo seguido, siempre termina en
extraer (o jefe).

## Escenarios detallados
Cada etapa necesita un set de props de Blender (≤3.000 tris cada uno): ~8–12 piezas por tema (estanterías de
servidores, cubas, tuberías, maquinaria, consolas, cables…). Se hace con artist-3d, de uno en uno, revisando
capturas. Es lo más largo del plan.

## Guardado (decisión difícil de deshacer)
`campaign` pasa a { etapa, nivel desbloqueado, estrellas por "e{n}-l{m}", mejores tiempos }. Migración: el progreso
viejo h1–h5 cuenta como etapa 1 (niveles completados equivalentes); nada se pierde. Test de migración obligatorio.

## Fases de encargo
1. Datos + generador de cadenas + guardado/migración + menú de etapas (coder, glm-5.4 por el guardado).
2. Objetivos nuevos (coder flash, de dos en dos).
3. Props de Blender por etapa (artist-3d flash, una etapa por encargo).
4. Jefes nuevos (modelo Blender ≤6.000 tris + IA), uno por encargo.
Se intercala con `PLAN_IA_ENEMIGOS.md` (fase 1 primero).
