# Fábrica de vídeos de Pokéhuevo

    bash kit/preparar.sh                               # una vez por entorno
    python3 kit/hacer.py prueba kit/guiones/X.json     # deja kit/hoja.jpg: mirarla siempre
    python3 kit/hacer.py final  kit/guiones/X.json     # deja videos/X.mp4

Un guion es una lista de escenas. Todas llevan `voz` (lo que se dice), `texto` (rótulo) y `pausa` (segundos de silencio después). Además, una de estas dos cosas:

- `clip` y `desde`: `biomas huevo nace evo shiny bayas rocas parejas` (juego real) o `fuera pide isla pelota` (recreación en Android). Rótulo `y`: biomas 500, bayas y rocas 118, parejas 545, huevo/nace/evo/shiny 250, fuera 408, pide/isla/pelota 322.
- `tipo`, `bioma` e `ids` (números de Pokédex): `grande` 1, `silueta` 1, `revela` 1, `evoluciona` 2, `grupo` 1 a 8, `shiny` 1 a 4, `desfile` 4 a 8. El bioma es el tipo en inglés: `fire`, `water`, `dragon`...

## Reglas
- 8 a 18 segundos, gancho en la primera frase y pregunta al final. Cada vídeo, un tema distinto de los de `videos/`.
- Solo cosas ciertas del juego: comprobarlas en `sitio/jugar/data.json` y `logic.js`. Solo hay líneas de 2 o 3 etapas; los únicos legendarios son los de Cosmog, Kubfu y Código Cero, y Meltan como singular. Shiny: 1 de cada 50. Evoluciones: 24 h y 48 h. No se muere nunca.
- Amigos, intercambios y combates online aún NO existen para los jugadores: solo «en camino».
- La voz pronuncia mal los nombres de Pokémon: ponerlos en el rótulo, no en la voz. Reescribir toda frase marcada POCO CLARO.
- Tono profesional, sin insultos ni marcas ajenas. No quitar la nota de créditos.

## Publicar (Metricool)
- blogId `9237910`, red `tiktok`, zona `Atlantic/Canary`, `autoPublish` true, `isAigc` true, privacidad `PUBLIC_TO_EVERYONE`.
- Vídeo: `https://raw.githubusercontent.com/pokehuevoapp-source/Pokehuevo/main/videos/X.mp4`, después de subirlo a `main`.
- Texto: una o dos frases que acaben en pregunta, línea en blanco, `Juego de fans. Sprites: PMD SpriteCollab (CC BY-NC 4.0)` y cinco etiquetas.
- Máximo un vídeo al día. Buenas horas: 12:00 y 18:00.
- Nunca: borrar publicaciones, cambiar ajustes de la cuenta, enviar mensajes, comentar ni seguir cuentas.

## Web
Cloudflare publica `sitio/` con cada cambio en `main` si el proyecto `descargar` está conectado a este repositorio.
