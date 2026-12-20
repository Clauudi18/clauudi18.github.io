# Web de Claudia Jiménez — guía de puesta en marcha

Todo vive en la cuenta de GitHub de Claudia (`Clauudi18`). Sin Netlify.
La web quedará en **https://clauudi18.github.io** y el panel en **https://clauudi18.github.io/admin/**

## Parte 1 — Publicar la web (10 minutos)

1. Claudia entra en github.com con su cuenta y pulsa **+ → New repository**.
2. Nombre del repositorio, exactamente: `clauudi18.github.io` (todo en minúsculas).
3. Márcalo como **Public**. No marques README ni .gitignore. Pulsa **Create repository**.
4. Descomprime el zip. Dentro hay una carpeta `claudia-portfolio`: **entra en ella** y arrastra *su contenido*
   (index.html, about.html…, y las carpetas admin, css, data, images, js) a la página del repo vacío
   ("uploading an existing file"). No subas la carpeta `claudia-portfolio` en sí: los archivos tienen que quedar en la raíz.
5. Pulsa **Commit changes**.
6. En el repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
   Rama `main`, carpeta `/ (root)` → **Save**.
7. Espera 1–2 minutos y abre `https://clauudi18.github.io`.

## Parte 2 — Entrar al panel con un token (la forma rápida)

1. Abre `https://clauudi18.github.io/admin/` y pulsa **Sign In with Token**.
2. El propio panel te da un enlace para crear el token en GitHub con los permisos ya marcados.
   Elige **Only select repositories → clauudi18.github.io**, la caducidad más larga posible, y genera el token.
3. Cópialo, pégalo en el panel. Se queda guardado en ese navegador.
4. Prueba: añade una pieza en *Portfolio (Work)*, pulsa guardar, espera 1–2 minutos y recarga la web. Luego bórrala.

Si el token caduca, hay que generar otro (mismo proceso). Para evitarlo y que Claudia entre con usuario y
contraseña, haz la parte 3.

## Parte 3 — Entrar con usuario y contraseña (recomendado para Claudia)

Usa Sveltia CMS Additions, un servicio gratuito que se despliega en Cloudflare Workers.

1. Crea una cuenta gratuita en cloudflare.com.
2. Abre este enlace (botón de despliegue oficial) y sigue los pasos. Te pedirá un `ADMIN_SECRET` de al menos 32 caracteres
   (cualquier contraseña larga y aleatoria; guárdala):
   https://deploy.workers.cloudflare.com/?url=https://github.com/sveltia/sveltia-cms-additions/tree/main/templates/cloudflare
3. En el panel de Cloudflare: **Workers & Pages →** tu Worker **→ Domains →** activa la URL **Production**. Copia esa URL.
4. En `admin/config.yml` (edítalo desde GitHub con el lápiz) quita el `#` de estas dos líneas y pon tu URL:
   ```
   auth_type: additions
   base_url: https://TU-WORKER.workers.dev
   ```
5. Abre `/admin/`, pulsa **Use Admin Secret**, escribe el secreto y sigue el asistente: crea la cuenta de administrador
   y, cuando pida instalar la app de GitHub, elige **Only select repositories** y solo `clauudi18.github.io`.
6. Entra con la cuenta nueva, abre **Administration** y añade a Claudia con su usuario y contraseña.

## Qué puede cambiar Claudia desde el panel

- **Portfolio (Work):** añadir, borrar y reordenar piezas. El filtro Styling/Design se crea solo.
- **Servicios**, **Inicio** (fotos y frase), **Sobre mí** (foto, textos, experiencia), **Contacto**, **Nombre y pie**.
- **Colores:** toda la paleta de la web.
- Lo que no se puede desde el panel: la estructura y el diseño de las páginas. Eso se cambia en el código.

## Pendiente de rellenar (Contacto)

El email y el Instagram están vacíos a propósito: lo que no se rellena, no se muestra. Mientras no haya email,
tampoco aparece el formulario. Con email, el formulario abre el correo del visitante con el mensaje preparado.
Para recibir los mensajes directamente, se puede usar un servicio de formularios (por ejemplo Formspree) y pegar su enlace en el campo avanzado de Contacto.

## Apagar lo antiguo (cuando todo funcione)

- Borrar el proyecto de Netlify (Project configuration → Danger zone).
- Borrar en GitHub la aplicación "Claudia Portfolio CMS" (Settings → Developer settings → OAuth Apps).
- Borrar o archivar el repositorio antiguo `Uve13Panti/claudia-portfolio`.
