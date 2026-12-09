
/* =========================================
   GLAZE STUDIO 9.0
   SERVICE WORKER
========================================= */

'use strict';

const CACHE_PREFIX = 'glaze-studio-';
const CACHE_NAME = CACHE_PREFIX + 'v9.0';

const SCOPE = self.registration.scope;

const OFFLINE_URL =
  new URL('offline.html', SCOPE).href;

const STATIC_FILES = [

  'offline.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'icon-180.png'

].map(path => new URL(path, SCOPE).href);

const STATIC_SET = new Set(STATIC_FILES);


/* =========================================
   INSTALLATION
========================================= */

self.addEventListener('install', event => {

  event.waitUntil(

    (async () => {

      const cache = await caches.open(CACHE_NAME);

      await cache.addAll(

        STATIC_FILES.map(url =>

          new Request(url, {
            cache: 'reload'
          })

        )

      );

      await self.skipWaiting();

    })()

  );

});


/* =========================================
   AKTIVIERUNG
========================================= */

self.addEventListener('activate', event => {

  event.waitUntil(

    (async () => {

      const names = await caches.keys();

      await Promise.all(

        names

          .filter(name =>
            name.startsWith(CACHE_PREFIX) &&
            name !== CACHE_NAME
          )

          .map(name => caches.delete(name))

      );

      await self.clients.claim();

    })()

  );

});


/* =========================================
   NETZWERK UND OFFLINE
========================================= */

self.addEventListener('fetch', event => {

  const request = event.request;

  // Keine POST-, PUT-, DELETE-
  // oder sonstigen Schreibanfragen speichern.

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Externe Dienste wie Supabase und CDN
  // niemals durch diesen Worker cachen.

  if (url.origin !== self.location.origin) return;

  // Nur Dateien aus Glaze Studio behandeln.

  if (!url.href.startsWith(SCOPE)) return;


  /* WEBSITE IMMER AKTUELL LADEN */

  if (request.mode === 'navigate') {

    event.respondWith(

      (async () => {

        try {

          // Neue Website-Version bevorzugen.

          return await fetch(request, {
            cache: 'no-cache'
          });

        } catch {

          // Ohne Internet: Offline-Seite anzeigen.

          const cache =
            await caches.open(CACHE_NAME);

          const offline =
            await cache.match(OFFLINE_URL);

          return offline || new Response(
            'Glaze Studio ist momentan offline.',
            {
              status: 503,
              headers: {
                'Content-Type':
                  'text/plain; charset=utf-8'
              }
            }
          );

        }

      })()

    );

    return;

  }


  /* NUR DEFINIERTE STATISCHE DATEIEN */

  if (STATIC_SET.has(url.href)) {

    event.respondWith(

      (async () => {

        const cache =
          await caches.open(CACHE_NAME);

        try {

          const response = await fetch(request, {
            cache: 'no-cache'
          });

          if (response.ok) {

            try {

              await cache.put(
                request,
                response.clone()
              );

            } catch (error) {

              console.warn(
                'Cache nicht verfügbar:',
                error
              );

            }

          }

          return response;

        } catch {

          const cached =
            await cache.match(request);

          return cached || Response.error();

        }

      })()

    );

  }

});
