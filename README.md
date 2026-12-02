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
tener login real y guardado directo, usa la Opción A.

### Netlify — subir y actualizar

Netlify solo sirve archivos estáticos: **no ejecuta `server.js`**. El sitio
funciona igual porque lee `content.json`.

#### 1. Primera publicación (rápida)

1. Entra a <https://app.netlify.com/drop>.
2. Arrastra la carpeta **`app`** completa (no el archivo `index.html` suelto).
3. Netlify te da una URL tipo `https://algo.netlify.app`.

Para actualizar sin Git: abre el sitio en Netlify → **Deploys** → arrastra de
nuevo la carpeta `app` o solo el archivo que cambió.

#### 2. Publicación con actualización automática (recomendada)

Sube el proyecto a GitHub y conecta el repositorio a Netlify:

```bash
cd ~/Escritorio/suenoganador/app
git init
git add .
git commit -m "Sitio Sueño Ganador"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
git push -u origin main
```

En Netlify:

1. **Add new site → Import an existing project → GitHub**.
2. Elige el repositorio.
3. **Build command:** déjalo vacío.
4. **Publish directory:** `.` (si el repositorio es la carpeta `app`).
   Si subiste la carpeta padre `suenoganador`, usa `app`.

Cada vez que cambies el código:

```bash
cd ~/Escritorio/suenoganador/app
git add .
git commit -m "Cambios en el sitio"
git push
```

Netlify detecta el push y publica la nueva versión en segundos.

#### 3. Actualizar rifas y ganadores en Netlify

Como Netlify no puede guardar en el servidor:

1. Abre `https://TU-SITIO.netlify.app/admin.html?local=1`.
2. Edita todo y pulsa **Guardar cambios**.
3. Se descargará un `content.json` nuevo.
4. Reemplaza `app/content.json` por ese archivo.
5. Haz `git add .`, `git commit` y `git push` (o arrastra la carpeta otra vez).

Las imágenes que subas en ese modo quedan incrustadas dentro de `content.json`,
así que no necesitas subir `assets/uploads/` por separado.

#### Netlify CLI (opcional)

```bash
npm install -g netlify-cli
netlify login
cd ~/Escritorio/suenoganador/app
netlify deploy --prod --dir .
```

Para volver a actualizar, repite `netlify deploy --prod --dir .`.

> Si quieres que el panel guarde directamente en Netlify (sin descargar y subir
> `content.json`), habría que convertir el backend a **Netlify Functions +
> Netlify Blobs** o alojar `server.js` en Render/Railway. La versión actual es
> estática y por eso el panel funciona en modo archivo.

## Archivos

| Archivo | Función |
| --- | --- |
| `index.html` | Página principal; pinta el contenido con `script.js`. |
| `terminos.html` | Términos; sincroniza precio/ofertas/contacto con `terminos.js`. |
| `styles.css` | Diseño del sitio (tema liquid glass, responsive). |
| `script.js` | Carga `api/content` o `content.json` y renderiza todo. |
| `admin.html` / `admin.css` / `admin.js` | Panel de administración. |
| `server.js` | Servidor estático + API + login + subida de imágenes. |
| `content.json` | Todo el contenido editable del sitio. |
| `assets/` | Logo, fotos y video. `assets/uploads/` recibe las imágenes del panel. |
| `package.json` | Script `npm start`. |

## Notas

- El sorteo sigue siendo con boletos físicos y pedidos por WhatsApp; el panel no
  procesa pagos ni vende boletos en línea.
- `terminos.html` sincroniza automáticamente precio, ofertas y números de premios,
  pero los textos legales generales se editan directamente en ese archivo.
- Si actualizas `content.json` desde el panel en modo estático, sube también las
  imágenes si usaste rutas a `assets/uploads/` (en modo estático van incrustadas).
- Antes de publicar, cambia la contraseña del panel y revisa los textos legales.
