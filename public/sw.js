/**
 * Service Worker - AgroInteligencia RD (PWA Offline-First)
 * 
 * Implementa:
 * 1. Estrategia Cache-First para librerías pesadas (Three.js, React, R3F, texturas y fuentes).
 * 2. Stale-While-Revalidate para catálogos y APIs agroespaciales.
 * 3. Background Sync API ('sync-datos-campo') para sincronizar automáticamente el Cuaderno
 *    de Campo cuando el agricultor recupera cobertura celular en el campo.
 * 4. Gestión directa de IndexedDB nativo (AgroInteligenciaDB).
 */

const STATIC_CACHE_NAME = "agro-static-v2.0";
const RUNTIME_CACHE_NAME = "agro-runtime-v2.0";
const DB_NAME = "AgroInteligenciaDB";
const STORE_NAME = "cuaderno_campo";

// Lista de assets críticos pre-cacheados en la instalación
const PRECACHE_ASSETS = [
  "/",
  "/index.html",
  "/mapa-3d.html",
  "/manifest.json",
  "/icon.svg",
  "/data/rd-adm1-oficial.geojson",
  "/assets/aistudio/mapa_rd_oficial.jpg",
  "/assets/aistudio/Mapa-RD_52e85e6a.pdf",
];

// ==============================================================================
// 1. Ciclo de Vida del Service Worker: Install & Activate
// ==============================================================================
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn("[SW AgroRD] Algunos assets fallaron al pre-cachear:", err);
      });
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.keys().then((keys) => {
        return Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE_NAME && key !== RUNTIME_CACHE_NAME)
            .map((key) => caches.delete(key))
        );
      }),
    ])
  );
});

// ==============================================================================
// 2. Estrategia de Enrutamiento y Caché (Segura para Google Maps, Vite y Mapas 3D)
// ==============================================================================
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Solo interceptar peticiones GET del mismo origen (dejar que Google Maps, CDNs de Three.js, etc. vayan directo a la red)
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // 2. Nunca interceptar módulos de desarrollo de Vite (/src/, /node_modules/, /@vite/, /@fs/, etc.)
  if (
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/node_modules/") ||
    url.pathname.startsWith("/@") ||
    url.search.includes("v=") ||
    url.search.includes("t=")
  ) {
    return;
  }

  // 3. Navegación HTML (/index.html o /mapa-3d.html): Network-First respetando la ruta exacta
  if (request.mode === "navigate" || url.pathname.endsWith(".html")) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(STATIC_CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          if (url.pathname.includes("mapa-3d.html")) {
            return caches.match("/mapa-3d.html");
          }
          return caches.match(request) || caches.match("/index.html") || caches.match("/");
        })
    );
    return;
  }

  // 4. Datos cartográficos (/data/*.geojson, /data/*.topojson) y APIs: Network-First con fallback a caché
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/data/")) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(RUNTIME_CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // 5. Por defecto: Network-First con respaldo en caché
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(STATIC_CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => caches.match(request))
  );
});

// ==============================================================================
// 3. Sincronización en Segundo Plano (Background Sync API)
// ==============================================================================
self.addEventListener("sync", (event) => {
  if (event.tag === "sync-datos-campo") {
    console.log("[SW AgroRD] Evento de Background Sync detectado: 'sync-datos-campo'");
    event.waitUntil(sincronizarCuadernoDeCampo());
  }
});

/**
 * Abre la base de datos IndexedDB en JavaScript puro dentro del Service Worker
 */
function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("sincronizado", "sincronizado", { unique: false });
        store.createIndex("fecha", "fecha", { unique: false });
      }
    };
  });
}

/**
 * Lee los registros pendientes y los envía masivamente (bulk) al backend Cloud Run
 */
async function sincronizarCuadernoDeCampo() {
  try {
    const db = await openIndexedDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);

    // Obtener todos los registros no sincronizados
    const pendientes = await new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => {
        const todos = request.result || [];
        const noSincronizados = todos.filter((r) => r.sincronizado === false);
        resolve(noSincronizados);
      };
      request.onerror = () => reject(request.error);
    });

    if (pendientes.length === 0) {
      console.log("[SW AgroRD] No hay registros pendientes de sincronización.");
      return;
    }

    console.log(`[SW AgroRD] Sincronizando ${pendientes.length} registros del cuaderno de campo...`);

    // Petición masiva (bulk) al backend en Google Cloud
    const response = await fetch("/api/cuaderno-campo/sync-bulk", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        registros: pendientes,
        timestamp_sincronizacion: new Date().toISOString(),
        origen: "service-worker-background-sync",
      }),
    });

    if (!response.ok) {
      throw new Error(`Servidor retornó código HTTP ${response.status}`);
    }

    const resultado = await response.json();
    console.log("[SW AgroRD] Sincronización exitosa con el servidor:", resultado);

    // Marcar registros como sincronizados en IndexedDB
    const writeTx = db.transaction(STORE_NAME, "readwrite");
    const writeStore = writeTx.objectStore(STORE_NAME);

    for (const reg of pendientes) {
      reg.sincronizado = true;
      reg.sincronizado_en = new Date().toISOString();
      writeStore.put(reg);
    }

    await new Promise((resolve) => {
      writeTx.oncomplete = () => resolve(true);
    });

    // Notificar a todos los clientes web activos
    const clients = await self.clients.matchAll();
    for (const client of clients) {
      client.postMessage({
        type: "SYNC_DATOS_CAMPO_COMPLETADO",
        total: pendientes.length,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (err) {
    console.error("[SW AgroRD] Error durante Background Sync:", err);
    throw err; // Permite al navegador reintentar más tarde según política de backoff
  }
}
