# Plantillas de reels (HyperFrames)

Tres plantillas, una por página. El contenido (guion o mensajes, tiempos de cada palabra,
ruta del audio y textos grandes de cada escena) va en un **JSON**; el HTML de la plantilla
no trae ningún texto ni tiempo escrito. `hacer-reel` junta plantilla + JSON + voz, arma un
proyecto HyperFrames, lo revisa y lo renderiza a MP4.

| Carpeta | Página | Estilo |
| --- | --- | --- |
| `casa/` | @mi.casa.mi.caos | chat de WhatsApp con mamá; la palabra que se dice se ilumina en la burbuja |
| `fe/` | @fe.para.hoy.oficial | azul y oro: gancho, puntos I/II/III, tarjeta con versículo, cierre "AMÉN" |
| `dinero/` | @ser.adulto.cuesta | negro y verde: gancho, fecha + cifra, forma cara, forma gratis, ejemplo, cierre |

Cada carpeta tiene `plantilla.html` (no se toca), `assets/fonts/` y `ejemplo.json` (el reel ya publicado, para copiar).

En git solo están las plantillas, este LEEME y el script. Los audios (`hyperframes\audio\`), los
proyectos armados, los videos y las herramientas locales (`hyperframes\.tools\`: Node portátil,
Whisper) viven solo en la PC; los ejemplos de abajo suponen la carpeta `hyperframes\` de la PC.

Todo corre local: sin HeyGen, sin nube, sin cuenta Pro. El script pone `HYPERFRAMES_NO_TELEMETRY=1`.
Una vez por máquina conviene correr también `npx hyperframes telemetry disable`.

## Requisitos

- Node 22.19+ (o el portátil en `hyperframes\.tools\node-*`; `hacer-reel.ps1` lo encuentra solo).
- FFmpeg y FFprobe en el PATH.
- Internet solo la primera vez, para que `npx` baje `hyperframes@0.10.23` y Chrome del renderizador.

## Uso

```powershell
cd hyperframes\plantillas
.\hacer-reel.ps1 --json <contenido.json> --medio <voz.m4a | reel.mp4> --salida <final.mp4>
```

(o `node hacer-reel.mjs ...` con los mismos argumentos).

| Opción | Qué hace |
| --- | --- |
| `--json` | el contenido (obligatorio). Su campo `"plantilla"` elige casa, fe o dinero |
| `--medio` | la voz: un audio (m4a, wav, mp3) o un MP4, del que se saca el audio. Si falta, usa `"audio"` del JSON (ruta relativa al JSON) |
| `--salida` | el MP4 final (por defecto `<nombre-del-json>.mp4` en la carpeta actual) |
| `--proyecto` | dónde armar el proyecto HyperFrames (por defecto `plantillas\_trabajo\<plantilla>-<nombre>`) |
| `--crf` | calidad: 22 por defecto. Más alto = más ligero (24–26 si pasa de 25 MB) |
| `--solo-armar` | arma y revisa el proyecto, sin renderizar (para verlo con `npx hyperframes preview`) |

La duración del video es la del audio. Un reel de 30–35 s sale de unos 7–10 MB con CRF 22.

### Ejemplo: fe

```powershell
.\hacer-reel.ps1 --json fe\ejemplo.json --medio ..\audio\fe.m4a --salida ..\..\salida\hf-fe.mp4
```

### Ejemplo: dinero

```powershell
.\hacer-reel.ps1 --json dinero\ejemplo.json --medio ..\audio\dinero.m4a --salida ..\..\salida\hf-dinero.mp4
```

### Ejemplo: casa

```powershell
.\hacer-reel.ps1 --json casa\ejemplo.json --medio ..\audio\casa.m4a --salida ..\..\salida\hf-casa.mp4
```

Para un reel nuevo: copia el `ejemplo.json` de la página, cambia los textos, pon las palabras con
sus tiempos del audio nuevo y pásale ese audio con `--medio`.

## El JSON

### Común a las tres

- `"plantilla"`: `"casa"`, `"fe"` o `"dinero"`.
- `"audio"`: ruta a la voz, relativa al JSON (se ignora si das `--medio`).
- `"firma"`: el @ de la página.
- `"palabras"`: cada palabra dicha, en orden, con inicio y fin en segundos:
  `{"t": "Dices", "s": 0.0, "e": 0.46}`. Lo que va en `"t"` es lo que se ve en el subtítulo
  (puedes escribir `1%`, `$500`, `3:23`).
- `"duracion"` (opcional): fuerza la duración; si no, es la del audio.

### Anclas: "cuándo pasa algo"

Los momentos de cada escena (cuándo entra un número, una tarjeta, una escena) se dan como
**ancla**: una palabra de `"palabras"` (`"impuesto"`), una palabra con ajuste en segundos
(`"impuesto-0.2"`), o un número de segundos (`14.2`). La palabra se busca a partir del inicio
de su escena, así que `"Si"` en la escena "bueno" de dinero encuentra el segundo "Si" y no el
"si" de antes. Se compara primero tal cual (mayúsculas y acentos) y si no aparece, sin acentos
ni mayúsculas. Si una palabra no existe, el script se detiene y dice cuál.

### Subtítulos (fe y dinero)

- Un solo bloque en pantalla: el siguiente entra justo cuando el anterior se va (corte seco).
- Máximo 3 palabras por línea y 2 líneas, en una franja fija de y=1150 a y=1450.
- Se cortan en signos de puntuación, en pausas de más de 0,28 s y al cambiar de escena;
  una frase larga se reparte en bloques parejos.
- fe: Lora 700, crema con contorno oscuro, la palabra dicha en oro `#F3D58A`.
- dinero: Bebas Neue en mayúsculas, blanco con contorno negro, la palabra dicha en
  `subtitulos.color_activa` (`#FFE45C` amarillo o `#3DDC84` verde).
- `subtitulos.omitir`: lista de rangos `[desde, hasta]` en segundos sin subtítulos. En fe, por
  defecto, no hay subtítulos desde el versículo hasta el final (el texto ya está en pantalla).
- `subtitulos.palabras_por_linea` y `subtitulos.lineas` cambian el 3 × 2.

### fe

```json
"gancho":   { "arriba": "¿Qué significa…", "linea1": "“Dios es", "linea2_oro": "fiel”?", "golpe": "fiel" },
"puntos":   [ { "numeral": "I", "titulo": "No cambia", "desde": "Uno" },
              { "numeral": "II", "titulo": "No depende\nde ti", "tam": 112, "desde": "Dos" },
              { "numeral": "III", "titulo": "Empieza de nuevo", "titulo_oro": "cada mañana", "desde": "Tres" } ],
"versiculo":{ "texto": "Nuevas son cada mañana; grande es tu fidelidad.", "salto_tras": 4,
              "ref": "LAMENTACIONES 3:23", "version": "RVR1960", "desde": "nuevas", "ref_desde": "Lamentaciones" },
"cierre":   { "desde": "Si", "arriba": "Si hoy lo necesitabas, escribe", "grande": "AMÉN",
              "palabra_grande": "amén", "abajo": "y compártelo con alguien que lo necesite" }
```

- `puntos` puede tener 1, 2, 3 o más; cada uno es una escena que empieza en su `desde`.
  `\n` parte el título en dos líneas; `tam` fija el tamaño de letra (si no, se calcula).
- El versículo se ilumina palabra por palabra: sus palabras deben ser las mismas (y en el mismo
  orden) que las de `"palabras"` desde `desde`. `salto_tras` = después de cuántas palabras va el salto de línea.

### dinero

```json
"gancho":  { "lineas": ["¿MANDAS", "DINERO A"], "resaltado": "TU PAÍS?", "golpe": "país" },
"fecha":   { "desde": "Desde", "mes": "ENE", "dia": "1", "anio": "2026" },
"cifra":   { "etiqueta": "NUEVO IMPUESTO A REMESAS · EE.UU.", "valor": 1, "sufijo": "%", "entra": "impuesto", "golpe": "1%" },
"malo":    { "desde": "Pero", "etiqueta": "EFECTIVO = 1%", "en": "efectivo",
             "chips": [ { "texto": "GIRO", "en": "giro" }, { "texto": "CHEQUE DE CAJA", "en": "cheque" } ] },
"bueno":   { "desde": "Si", "banco": "MI BANCO", "tipo": "DÉBITO", "numero": "•••• 4821",
             "etiqueta": "BANCO O TARJETA = 0%", "en": "banco", "check_en": "no" },
"ejemplo": { "desde": "En", "arriba": "ENVÍO", "monto": 500, "prefijo": "$", "monto_en": "$500",
             "flecha": "1% ↓", "flecha_en": "son", "resultado": "$5", "resultado_en": "$5",
             "abajo": "QUE TE PUEDES AHORRAR", "abajo_en": "ahorrar" },
"cierre":  { "desde": "Guárdalo", "linea1": "GUÁRDALO", "linea2": "Y PÁSASELO", "linea2_en": "pásaselo",
             "linea3": "A QUIEN MANDA DINERO CADA MES", "linea3_en": "quien" }
```

Seis escenas fijas; cada `desde` es donde empieza la escena. `fecha.dia`/`anio` también son
anclas (se buscan como palabras; si tu texto dice otra cosa usa `dia_en` / `anio_en`).
`cifra.valor` cuenta de 0 al valor; `ejemplo.monto` cuenta de 0 al monto.

### casa

```json
"contacto": "Mamá 💛", "avatar": "M", "estado": "en línea", "escribiendo": "escribiendo…",
"gancho":   { "lineas": ["MI MAMÁ", "EN EL CHAT"], "sub": "nivel: experta 😂", "sale": 2.0 },
"lluvia":   "😂",
"reaccion": { "texto": "😂 1", "en": 22.72 },
"momentos": { "zoom": 14.2, "zoom_fin": 15.2, "temblor": 19.0, "final": 22.6 },
"mensajes": [ { "de": "a", "texto": "Mijo, ¿ya comiste?", "hora": "8:41" },
              { "de": "b", "texto": "Sí ma, ya comí", "emoji": "👍", "hora": "8:41 ✓✓" }, ... ]
```

- `de`: `"a"` = la otra persona (burbuja blanca, a la izquierda), `"b"` = tú (burbuja naranja).
- Cada palabra de `texto` toma, en orden, el tiempo de una palabra de `"palabras"`:
  **el total de palabras de los mensajes tiene que ser igual al de `"palabras"`** (el script lo revisa).
  `\n` parte la burbuja en líneas. El emoji y la hora no cuentan como palabras.
- La burbuja aparece cuando se dice su primera palabra; si la otra persona tarda, sale "escribiendo…".
- `momentos`: anclas para el acercamiento de cámara, el temblor y el zoom final; `reaccion.en`
  es cuando sale la reacción y la lluvia de emojis. `gancho.sale`: cuándo se va la etiqueta del inicio.
- casa no lleva subtítulos aparte: el texto ya está en las burbujas.

## Sacar los tiempos de las palabras

Con la voz nueva en `hyperframes\audio\<nombre>.wav` y el guion en `guiones\<nombre>.json`:

```powershell
cd hyperframes
.tools\venv\Scripts\python.exe .tools\transcribe.py <nombre>   # Whisper local -> audio\<nombre>.words.json
.tools\venv\Scripts\python.exe .tools\align.py <nombre>        # con la ortografía del guion -> audio\<nombre>.timed.json
```

Luego copia las palabras de `timed.json` (todas las escenas, en orden, con `t`, `s`, `e`)
al campo `"palabras"` del JSON. Revisa que los números se vean como quieres (`1%`, `$500`).

## Revisar antes de publicar

`--solo-armar` deja el proyecto listo; para verlo:

```powershell
cd _trabajo\fe-<nombre>
npx hyperframes@0.10.23 preview
npx hyperframes@0.10.23 snapshot --at 1,5,10
```
