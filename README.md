# Sueño Ganador — sitio + panel de administración

Sitio del Gran Sorteo Sueño Ganador con un panel para editar rifas, imágenes,
premios, ganadores, precios y el porcentaje de boletos vendidos.

- Sitio público: `index.html`
- Términos: `terminos.html`
- Panel: `admin.html` → <http://localhost:8765/admin>
- Contenido editable: `content.json`
- Servidor con API (sin dependencias): `server.js`

## Ver en local (recomendado)

Requiere Node.js 18 o superior.

```bash
cd app
node server.js
# o: npm start
```

Abre:

- Sitio: <http://localhost:8765>
- Panel: <http://localhost:8765/admin>

La contraseña inicial del panel es **`sueno2026`**.

### Cambiar la contraseña

```bash
ADMIN_PASSWORD="miClaveSegura" PORT=8765 node server.js
```

Usa siempre una contraseña propia si el sitio va a estar en internet.

## Secciones del sitio

- **EN CURSO**: rifa activa, premios y compra por WhatsApp.
- **FINALIZADOS**: historial en tarjetas. Cada rifa abre su detalle con premios y
  ganadores; desde ahí se puede ver la boleta.
- Las pestañas muestran cuántas rifas hay en cada grupo.

## Qué se puede editar en el panel

### General
- Precio del boleto.
- Meta de boletos y **boletos vendidos** (de ahí sale el % de la barra).
- Fecha y hora del sorteo (activa el contador; vacío = “fecha por anunciar”).
- WhatsApp, número visible e Instagram.
- Boletos gratis por cada 5 y por cada 10 pagados.
- Frase bajo el título.

### Rifa activa
- Título y etiqueta.
- Galería de imágenes: subir, quitar y reordenar (la primera es la principal).
- Video (ruta o URL) y su título.
- Texto de ganadores.
- Lista de premios: añadir, editar, reordenar y eliminar.
- Resaltar o no el primer premio como “PREMIO MAYOR”.

### Rifas finalizadas
- Crear y eliminar rifas.
- Título, resumen/fecha y nota final.
- Flyer principal.
- Premios de cada rifa.
- Ganadores: nombre, etiqueta, puesto, premio, número de boleto, enlace de la
  boleta, lugar, fecha, nota y foto. Se muestran dentro del detalle de cada rifa
  en **FINALIZADOS**; si no hay foto se usa un avatar con iniciales o el emoji.

Los cambios se aplican con **Guardar cambios**. En el servidor se escribe
`content.json` (con copia de seguridad en `content.json.bak`) y el sitio público
lo lee al instante.

## Imágenes

- En modo servidor se suben a `assets/uploads/` y se guarda su ruta.
- El panel las reduce a un máximo de 1600 px antes de subirlas.
- En modo estático (sin servidor) se guardan dentro de `content.json` como
  datos incrustados; por eso el archivo puede pesar varios MB.

## Publicar el sitio

### Opción A — con servidor Node (panel completo)

Publica la carpeta `app/` en cualquier hosting que ejecute Node (Render, Railway,
Fly.io, VPS, etc.). Inicia con:

```bash
ADMIN_PASSWORD="tuClave" node server.js
```

El servidor escucha en `PORT` o en 8765 por defecto. Recuerda abrir/mapear el
puerto del hosting.

### Opción B — hosting estático (Netlify, Vercel, GitHub Pages…)

El sitio funciona sin servidor. Para editar:

1. Abre el panel con `admin.html?local=1` (o entra normal si no hay API: el panel
   pasa solo a modo estático).
2. Edita y pulsa **Guardar cambios**. Se descargará un `content.json` nuevo.
3. Reemplaza `content.json` en el hosting por el descargado.

En este modo el panel no pide contraseña (no hay backend que la valide): úsalo
solo en tu computadora y no publiques un panel editable sin protección. Para
tener login real y guardado directo en Netlify, usa la sección
**Netlify — Functions + Blobs** más abajo.

### Netlify — Functions + Blobs (recomendado)

El sitio está preparado para publicarse en Netlify con **panel administrable de
verdad**: no hay que descargar `content.json` ni hacer commit cada vez que
cambias una rifa. La API vive en `netlify/functions/api.js` y guarda todo en
**Netlify Blobs**.

Cómo funciona:

- `content.json` del repositorio es el contenido inicial de respaldo.
- Al guardar desde el panel, el contenido se escribe en Blobs y se sirve al
  instante en `GET /api/content` (sin redeploy).
- Las imágenes subidas se guardan en Blobs y se sirven en `/api/media/...`.
- `netlify.toml` redirige `/api/*` a la función y `/admin` a `/admin.html`.

#### 1. Conectar el repositorio

Ya está en GitHub (`1reyDEV/suenoganador`). En Netlify:

1. **Add new site → Import an existing project → GitHub**.
2. Elige el repositorio.
3. **Build command:** vacío.
4. **Publish directory:** `.`
5. **Functions directory:** la toma de `netlify.toml` (`netlify/functions`).
6. Pulsa **Deploy site**.

Cada `git push` a `main` publica el código nuevo automáticamente.

#### 2. Variables de entorno (obligatorio)

En Netlify: **Site configuration → Environment variables → Add a variable**.

| Variable | Valor |
| --- | --- |
| `ADMIN_PASSWORD` | La contraseña del panel. Cámbiala antes de publicar. |
| `AUTH_SECRET` | Clave larga y aleatoria para firmar la sesión. |
| `NODE_VERSION` | `22` (la necesita `@netlify/blobs` v11). |
| `BLOBS_STORE` | Opcional. Nombre del almacén; por defecto `sueno-ganador`. |

Puedes generar `AUTH_SECRET` con:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Después de agregar las variables, pulsa **Deploys → Trigger deploy → Clear
cache and deploy site** para que la función las tome.

#### 3. Usar el panel

1. Abre `https://TU-SITIO.netlify.app/admin`.
2. Inicia sesión con `ADMIN_PASSWORD`.
3. Edita rifas, premios, ganadores, imágenes, precios y ofertas.
4. Pulsa **Guardar cambios**. Se guarda en Blobs y el sitio público cambia al
   instante, sin volver a desplegar.

Los cambios **permanecen** aunque hagas un redeploy: no viven en el código sino
en Netlify Blobs.

#### 4. Actualizar el código

```bash
cd ~/Escritorio/suenoganador/app
git add .
git commit -m "Cambios en el sitio"
git push
```

Netlify detecta el push y publica la nueva versión en segundos. El contenido
guardado en Blobs no se toca.

#### Respaldos

Cada guardado conserva hasta 10 versiones anteriores en `backups/` dentro de
Blobs. Ante un error, revisa **Netlify → Blobs → sueno-ganador**.

## Archivos

| Archivo | Función |
| --- | --- |
| `index.html` | Página principal; pinta el contenido con `script.js`. |
| `terminos.html` | Términos; sincroniza precio/ofertas/contacto con `terminos.js`. |
| `styles.css` | Diseño del sitio (tema liquid glass, responsive). |
| `script.js` | Carga `api/content` o `content.json` y renderiza todo. |
| `admin.html` / `admin.css` / `admin.js` | Panel de administración. |
| `server.js` | Servidor estático + API + login + subida de imágenes (desarrollo local). |
| `netlify.toml` | Configuración de Netlify: publish, funciones y redirecciones `/api`. |
| `netlify/functions/api.js` | API serverless: login, sesión, contenido y medios en Blobs. |
| `content.json` | Todo el contenido editable del sitio; respaldo inicial de Blobs. |
| `assets/` | Logo, fotos y video. `assets/uploads/` recibe las imágenes del panel local. |
| `package.json` | Script `npm start` y dependencia `@netlify/blobs`. |

## Notas

- El sorteo sigue siendo con boletos físicos y pedidos por WhatsApp; el panel no
  procesa pagos ni vende boletos en línea.
- `terminos.html` sincroniza automáticamente precio, ofertas y números de premios,
  pero los textos legales generales se editan directamente en ese archivo.
- Si actualizas `content.json` desde el panel en modo estático, sube también las
  imágenes si usaste rutas a `assets/uploads/` (en modo estático van incrustadas).
- Antes de publicar, cambia la contraseña del panel y revisa los textos legales.
