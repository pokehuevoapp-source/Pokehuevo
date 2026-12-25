# Fábrica de vídeos de Pokéhuevo

    bash kit/preparar.sh                               # una vez por entorno
    python3 kit/hacer.py prueba kit/guiones/X.json     # deja kit/hoja.jpg: mirarla siempre
    python3 kit/hacer.py final  kit/guiones/X.json     # deja videos/X.mp4

Un guion es una lista de escenas. Todas llevan `voz` (lo que se dice), `texto` (rótulo) y `pausa` (segundos de silencio después). Además, una de estas dos cosas:

- `clip` y `desde`: `biomas huevo nace evo shiny bayas rocas parejas` (juego real) o `fuera pide isla pelota` (recreación en Android). Rótulo `y`: biomas 500, bayas y rocas 118, parejas 545, huevo/nace/evo/shiny 250, fuera 408, pide/isla/pelota 322.
- `tipo`, `bioma` e `ids` (números de Pokédex): `grande` 1, `silueta` 1, `revela` 1, `evoluciona` 2, `grupo` 1 a 8, `shiny` 1 a 4, `desfile` 4 a 8. `ruleta` 6 a 30 (cambia sin parar, para juegos de «haz captura»). El bioma es el tipo en inglés: `fire`, `water`, `dragon`...

## Reglas
- Desde el 25-12-2026, vídeos nuevos SIN Pokémon dibujados ni animados por el kit: no usar los `tipo` con `ids` ni los `clip` donde salen. Fondos, objetos, huevo y rótulos en pixel art, o montar grabaciones de pantalla del usuario. Los ya programados no se tocan. Si no hay material, no publicar y pedir una grabación. Acordado con el usuario el 25-12-2026: él manda las grabaciones de pantalla y Claude pone cortes, zoom, voz, rótulos y música. Enseñárselo antes de publicarlo. Sin quiz.
- 8 a 18 segundos, gancho en la primera frase y pregunta al final. Cada vídeo, un tema distinto de los de `videos/`.
- Solo cosas ciertas del juego: comprobarlas en `sitio/jugar/data.json` y `logic.js`. Solo hay líneas de 2 o 3 etapas; los únicos legendarios son los de Cosmog, Kubfu y Código Cero, y Meltan como singular. Shiny: 1 de cada 50. Evoluciones: 24 h y 48 h. No se muere nunca.
- Amigos, intercambios y combates online aún NO existen para los jugadores: solo «en camino».
- La voz pronuncia mal los nombres de Pokémon: ponerlos en el rótulo, no en la voz. Reescribir toda frase marcada POCO CLARO.
- Tono profesional, sin insultos ni marcas ajenas. No quitar la nota de créditos.

## Publicar (Metricool)
- blogId `9237910`, red `tiktok`, zona `Atlantic/Canary`, `autoPublish` true, `isAigc` true, privacidad `PUBLIC_TO_EVERYONE`.
- Vídeo: `https://raw.githubusercontent.com/pokehuevoapp-source/Pokehuevo/main/videos/X.mp4`, después de subirlo a `main`.
- Texto: una o dos frases que acaben en pregunta, línea en blanco, `Juego de fans gratis. Sprites: PMD SpriteCollab (CC BY-NC 4.0)` y cinco etiquetas (ver Marketing).
- Máximo un vídeo al día. Buenas horas: 12:00 y 18:00.
- Nunca: borrar publicaciones, cambiar ajustes de la cuenta, enviar mensajes, comentar ni seguir cuentas.

## Marketing (investigado el 25-12-2026)
- Quien ve el vídeo no conoce el juego: la primera escena dice o enseña qué es (criar un Pokémon en el móvil).
- Lo que más cuenta es que lo vean entero: gancho en el primer segundo, 8 a 15 s, escena final de 1 s de pausa como mucho y, si se puede, un final que enlace con el principio.
- Primera línea del texto: lo que alguien escribiría en el buscador («evoluciones de Eevee», «Pokémon shiny»). La misma idea en el rótulo del principio.
- Cinco etiquetas como máximo: `#pokemon #pokemonespañol #pokemonfangame`, más una de nicho (`#tamagotchi` o `#mascotavirtual`) y una del tema. Nada de `#fyp`, `#juegosandroid` ni etiquetas que no describan el vídeo.
- Formatos que repetir, porque dan motivo para volver: serie «Adivina el Pokémon» (un episodio por semana, numerado: `adivina-2`, `adivina-3`…), «antes y después» (como `magikarp`) y elegir entre varios (como `eevee`).
- Datos en Metricool (`getAnalyticsDataByMetrics`): TKPO05 texto, TKPO07 visualizaciones, TKPO09 comentarios, TKPO13 % que lo ve entero, TKPO15 tiempo medio, TKPO16 % de Para ti, TKPO21 % de búsqueda. Comparar sobre todo TKPO13 y TKPO07.
- Tendencias en juegos (24-12-2026): enseñar el mejor momento en el primer segundo y volver al principio; cuenta atrás con una frase por puesto y el número 1 al final; guardar el nombre del juego para el final. Antes de escribir guiones, buscar en la web qué formatos funcionan esa semana y usar uno si encaja con el juego. No usar canciones ajenas ni imitar vídeos concretos.
- La cuenta es personal: Metricool solo da visualizaciones, «me gusta», comentarios y compartidos. TKPO13, 15, 16 y 21 vienen vacíos hasta que pase a cuenta de empresa; mientras, comparar TKPO07 y TKPO10 a los 3 días de publicar.
- Interacciones (25-12-2026): una sola petición por vídeo, que se conteste con una palabra o un número; pedir comentarios, nunca «me gusta»; 4 etiquetas como máximo. Prueba en marcha: los vídeos del 26, 28 y 29 de diciembre llevan este texto; comparar sus comentarios con los demás a los 3 días.
- De 3 a 5 vídeos por semana. No pedir «me gusta» ni prometer premios.
- Antes de escribir guiones nuevos, mirar en Metricool qué vídeos tienen más visualizaciones y hacer más de ese tipo. Con menos de 5 vídeos publicados, no sacar conclusiones.

## Web
Cloudflare publica `sitio/` con cada cambio en `main` si el proyecto `descargar` está conectado a este repositorio.
