# E08 — HUD: barra de vida, icono de arma duplicado, heartbeat (rama `sonnet/e08`)
Notas: «la barra de vida hay que seguir puliéndola»; «el icono del arma sale dos veces en el HUD»; heartbeat sensor: «que no se vea ahí a la izquierda
ese icono, ya lo tienes montado en el arma»; «quitar de momento el minimapa de arriba a la derecha y sustituirlo por un minimapa de la zona en la que estás».
1. Quita el icono duplicado del arma en el HUD (localiza ambos y deja el principal).
2. Heartbeat: si el sensor está montado en el arma, no mostrar su icono en el HUD de la izquierda.
3. Minimapa: sustituir el radar de arriba a la derecha por un mapa simple de la sala/zona actual (planta en 2D desde la geometría o los datos de la sala,
   jugador y salidas), con un flag para volver al radar. Si es demasiado grande, haz una primera versión y documenta lo que falta.
4. Barra de vida: pulido visual pequeño y coherente con la de escudo (ver E02, que añade el número de escudo; no lo dupliques).
Coordina: E02 toca la barra de escudo; no edites esa parte.
