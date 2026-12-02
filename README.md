# Amigo Invisible 🎁

Sala compartida para organizar un amigo invisible entre 3 y 20 personas. El organizador crea la sala con todos los nombres y comparte **un único enlace**; cada invitado entra desde su móvil, confirma con los 4 últimos dígitos de su teléfono y saca su tarjeta rascable. El sorteo se guarda en servidor: no hay repetidos ni asignaciones que se pierdan al cerrar el navegador.

## Cómo funciona

1. **Creas la sala** con los participantes (nombre, móvil, emoji y foto opcional). Tú también entras en el sorteo.
2. La app te da **un enlace para compartir** y un **enlace privado de administración**.
3. Envías el enlace de la sala por WhatsApp. Desde el panel tienes un botón por persona con el mensaje ya escrito.
4. Cada invitado elige su nombre y escribe **los 4 últimos dígitos del móvil** con el que le apuntaste.
5. Tú ves en tiempo real quién ha entrado y pulsas **Iniciar sorteo**.
6. El servidor reparte en un círculo único entre los presentes: nadie se tiene a sí mismo y no hay parejas recíprocas.
7. Cada persona pulsa **Sacar mi tarjeta** y rasca con el dedo. Tu panel marca quién la ha abierto.

Si alguien no llega a tiempo, el sorteo se hace solo con los que están dentro (mínimo 3). El que llega tarde verá que el sorteo se hizo sin él. Puedes **reiniciar el sorteo** para incluirlo: se mantiene a quienes ya habían entrado.

## Stack

- React 19 + TypeScript + Vite.
- Supabase (Postgres + funciones RPC + RLS).
- Vercel para el frontend estático.
- Sin cuentas de usuario, sin cookies de terceros y sin analítica.

## Configurar Supabase (5 minutos)

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com). No pide tarjeta.
2. Abre **SQL Editor**, pega el contenido completo de [`supabase/schema.sql`](supabase/schema.sql) y pulsa **Run**. Crea las tablas, la seguridad y las funciones del sorteo.
3. Ve a **Project Settings → API** y copia:
   - `Project URL`
   - `anon public` key
4. Copia `.env.example` a `.env.local` y rellena los valores:

   ```bash
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-clave-anon-public
   ```

5. Reinicia el servidor de desarrollo. En la portada verás **“Servidor conectado”** si todo está bien.

## Desarrollo

```bash
npm install
npm run dev
```

```bash
npm run build
npm run lint
npm run preview
```

### Previsualizar las pantallas del participante

Con el servidor de desarrollo en marcha puedes abrir estos atajos, que usan datos falsos y **no llaman a Supabase**:

- `#/preview/union` · elegir nombre y entrar
- `#/preview/espera` · sala de espera
- `#/preview/lista` · tarjeta lista (el botón abre la rascable)
- `#/preview/rascable` · tarjeta rascable
- `#/preview/fuera` · llegaste después del sorteo

Solo existen en desarrollo (`import.meta.env.DEV`); en producción esas rutas no se muestran.

### Probar sin crear un proyecto de Supabase (opcional)

Con Docker puedes levantar Supabase en local con `npx supabase start`, ejecutar `supabase/schema.sql` en esa base de datos y apuntar `.env.local` a su API local. La app acepta `http://localhost` y `http://127.0.0.1` para desarrollo; en producción solo se considera configurada una URL `https://`.

## Publicar en Vercel

La app es 100 % estática y usa rutas por hash, así que no necesita rewrites ni backend propio.

1. Sube el repositorio a GitHub e impórtalo en Vercel con el preset **Vite**.
2. Build command: `npm run build`. Output directory: `dist`.
3. En **Settings → Environment Variables** añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
4. Despliega. También puedes hacerlo desde la terminal:

   ```bash
   npx vercel --prod
   ```

> Crea la sala **desde la URL publicada**, no desde `localhost`. El enlace que se comparte se construye con el dominio actual y con `localhost` no abrirá en los móviles de los invitados.

## Uso diario

- **Organizador**: crea la sala, guarda el enlace de administración y comparte el enlace de sala.
- **Invitados**: abren el enlace, eligen su nombre, ponen sus 4 dígitos y esperan.
- **Sorteo**: el organizador pulsa *Iniciar sorteo* cuando estén los que vayan a jugar.
- **Tarjetas**: cada uno pulsa *Sacar mi tarjeta* en su propio móvil y rasca.
- **Seguimiento**: el panel muestra *Sin entrar*, *Dentro* y *Tarjeta abierta*, además de las asignaciones ocultas tras *Ver asignaciones*.
- **Recordatorios**: el botón de WhatsApp reabre el chat con el mensaje y el enlace ya escritos.

## Música de ambiente

La experiencia del participante (entrar, espera, tarjeta lista y rascable) lleva música suave en bucle. El panel del organizador y la portada no la reproducen.

- El archivo está en `public/music/ambiente-navideno.mp3`.
- Para cambiarlo, sustituye ese archivo manteniendo el nombre o edita `MUSIC_SRC` en `src/constants.ts`.
- El volumen final se ajusta con `MUSIC_VOLUME` (0 a 1) en el mismo archivo.
- Los navegadores no permiten audio con sonido antes de una interacción: la música arranca con el primer toque, clic o tecla en la pantalla del participante.
- El botón del altavoz en la barra superior silencia o reactiva la música y recuerda la preferencia en `localStorage` (`amigo-invisible:music`). Si el archivo no carga, el botón se oculta.
- Usa una pista de la que tengas derechos. La canción incluida la aporta el responsable del proyecto y no está cubierta por la licencia del código.

## Seguridad y privacidad

- Las tablas tienen **RLS activado y ningún permiso directo** para el cliente. Solo se puede llamar a funciones RPC concretas.
- Las funciones del servidor son `security definer` y validan el token de administrador o la sesión del participante.
- El token de administrador y los tokens de sesión son aleatorios de 32 bytes y se guardan **hasheados**.
- Los últimos 4 dígitos del móvil se guardan hasheados con una sal distinta por sala. Tras 8 fallos, esa persona queda bloqueada 10 minutos.
- Los móviles solo los devuelve la función de administrador. La foto del objetivo solo se entrega a quien tiene una sesión válida y ya puede abrir su tarjeta.
- El enlace de sala permite ver los nombres de los participantes a quien lo tenga. No lo publiques en un grupo abierto.
- La `anon key` es pública por diseño; la protección real está en las RPC y en RLS.
- Esto no es cifrado de extremo a extremo: los datos viven en tu proyecto de Supabase. Es adecuado para un juego entre amigos, no para secretos sensibles.

## Límites conocidos

- WhatsApp no permite enviar mensajes automáticos sin su API oficial. Por eso el envío es manual con `wa.me`: el mensaje y el enlace van prerrellenados.
- El plan gratuito de Supabase pausa proyectos inactivos tras unos días. Se reactiva desde el panel de Supabase y los datos se conservan.
- Las fotos se recortan a 512 px y se comprimen en el navegador antes de subirlas (unos 30-80 KB). Los **GIF** se guardan tal cual para conservar la animación, con un máximo de 600 KB.
- Entre 3 y 20 participantes por sala.

## Estructura

```
supabase/schema.sql          Tablas, RLS y funciones RPC
src/lib/roomApi.ts           Llamadas tipadas a Supabase
src/lib/supabase.ts          Cliente y detección de configuración
src/lib/local.ts             Sesión del participante y token de admin
src/pages/HomePage.tsx       Crear sala / entrar con código
src/pages/RoomPage.tsx       Entrada, espera, tarjeta y errores
src/pages/PreviewPage.tsx    Vistas de diseño con datos falsos (solo desarrollo)
src/pages/AdminPage.tsx      Panel del organizador
src/components/ScratchCard.tsx
src/components/BackgroundMusic.tsx  Música de ambiente y botón de silencio
src/components/aurora/       Fondo Aurora de React Bits (MIT + Commons Clause)
public/music/                Pista de música de ambiente
```

## Créditos

El fondo animado usa el componente **Aurora** de [React Bits](https://reactbits.dev/backgrounds/aurora), de David Haz, bajo licencia MIT + Commons Clause. El aviso completo está en `src/components/aurora/LICENSE-react-bits.md`.

## Problemas frecuentes

- **“Falta conectar Supabase”**: revisa `.env.local`, que las variables empiecen por `VITE_` y que hayas reiniciado `npm run dev`.
- **“No encontramos esta sala”**: revisa el código de 8 caracteres o el enlace completo.
- **“El enlace de administración no es válido”**: abre el enlace privado que guardaste, no el enlace de la sala.
- **“function ... does not exist”**: el esquema no se ha ejecutado. Vuelve a pegar `supabase/schema.sql` en el SQL Editor.
- **Los enlaces no abren en otros móviles**: los creaste en `localhost`. Crea la sala desde la URL de Vercel.
- **Supabase no responde**: el proyecto gratuito puede estar pausado; reactívalo desde su panel.
