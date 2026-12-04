import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Share2,
  Smartphone,
  Monitor,
  Wifi,
  WifiOff,
  Download,
  X,
  Database,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(ua);
    setIsIOS(isIOSDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [activePlatformTab, setActivePlatformTab] = useState<
    "android" | "ios" | "desktop"
  >(() => (isIOS ? "ios" : "android"));
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuideModal(true);
      }
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <div className="flex items-center gap-1.5">
        {/* Indicador visible de Estado de Conexión ("En línea / Modo Campo Offline") */}
        <button
          type="button"
          onClick={() => setShowGuideModal(true)}
          className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
            isOnline
              ? "bg-slate-900/90 text-emerald-300 border-slate-800 hover:border-emerald-500/40"
              : "bg-amber-950/80 text-amber-300 border-amber-700/60"
          }`}
          title="Estado de conexión: Mi Bitácora y las Calculadoras NPK/Riego/Merca SD/Crédito funcionan sin señal mediante localStorage"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isOnline ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
            }`}
          />
          {isOnline ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span>En línea · LocalStorage Activo</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-amber-400" />
              <span>Modo Campo Offline</span>
            </>
          )}
        </button>

        {/* Botón "Descargar App" (PWA) */}
        {isInstalled ? (
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-950/60 border border-emerald-800/40 rounded-lg">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>App Instalada</span>
          </span>
        ) : (
          <button
            onClick={handleClick}
            className="px-3 py-1.5 text-xs font-semibold text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-emerald-500/50 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
            title="Instalar AgroInteligencia RD (PWA) en Android, iOS o Escritorio"
          >
            <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
            <span>Descargar App</span>
          </button>
        )}
      </div>

      {/* Modal de Instalación Directa en Android, iOS y Escritorio */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4 text-left text-xs text-slate-200 animate-in fade-in duration-150">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-100">
                    Instalar AgroInteligencia RD (App de Campo PWA)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Agrega la aplicación a tu pantalla de inicio para usarla en
                    la finca con o sin internet
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowGuideModal(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Selector de Plataforma: Android, iOS, Escritorio */}
            <div className="grid grid-cols-3 gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setActivePlatformTab("android")}
                className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  activePlatformTab === "android"
                    ? "bg-emerald-500 text-slate-950 font-bold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Android</span>
              </button>

              <button
                onClick={() => setActivePlatformTab("ios")}
                className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  activePlatformTab === "ios"
                    ? "bg-emerald-500 text-slate-950 font-bold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>iPhone / iPad</span>
              </button>

              <button
                onClick={() => setActivePlatformTab("desktop")}
                className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  activePlatformTab === "desktop"
                    ? "bg-emerald-500 text-slate-950 font-bold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Escritorio PC</span>
              </button>
            </div>

            {/* Instrucciones paso a paso según plataforma */}
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2.5 leading-relaxed">
              {activePlatformTab === "android" && (
                <>
                  <div className="font-bold text-emerald-400 text-xs">
                    Instalación directa en teléfonos y tabletas Android:
                  </div>
                  <p>
                    1. Abre el menú de Google Chrome (los{" "}
                    <strong>tres puntos ⋮</strong> en la esquina superior
                    derecha).
                  </p>
                  <p>
                    2. Pulsa en <strong>&ldquo;Instalar aplicación&rdquo;</strong>{" "}
                    o <strong>&ldquo;Agregar a la pantalla principal&rdquo;</strong>.
                  </p>
                  <p>
                    3. Confirma pulsando <strong>Instalar</strong>. El ícono de{" "}
                    <strong>AgroRD</strong> aparecerá junto a tus demás
                    aplicaciones.
                  </p>
                </>
              )}

              {activePlatformTab === "ios" && (
                <>
                  <div className="font-bold text-emerald-400 text-xs">
                    Instalación en iPhone o iPad (Safari):
                  </div>
                  <p>
                    1. Toca el botón <strong>Compartir</strong> (ícono de
                    cuadro con flecha hacia arriba{" "}
                    <Share2 className="w-3.5 h-3.5 inline text-sky-400" />) en
                    la barra inferior de Safari.
                  </p>
                  <p>
                    2. Desliza hacia abajo y selecciona{" "}
                    <strong>&ldquo;Agregar a Inicio&rdquo;</strong> (Add to Home
                    Screen).
                  </p>
                  <p>
                    3. Toca <strong>Agregar</strong> en la esquina superior
                    derecha para abrirla a pantalla completa.
                  </p>
                </>
              )}

              {activePlatformTab === "desktop" && (
                <>
                  <div className="font-bold text-emerald-400 text-xs">
                    Instalación en Computadora (Windows, Mac o Linux):
                  </div>
                  <p>
                    1. En la barra de direcciones de Chrome o Microsoft Edge,
                    haz clic en el ícono de{" "}
                    <strong>Instalar AgroInteligencia RD</strong> (monitor con
                    flecha a la derecha de la URL).
                  </p>
                  <p>
                    2. Haz clic en <strong>Instalar</strong> para ejecutar la
                    plataforma en su propia ventana independiente.
                  </p>
                </>
              )}
            </div>

            {/* Garantía de Modo Campo Offline */}
            <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-xl p-3.5 flex items-start gap-3">
              <Database className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-[11px]">
                <div className="font-bold text-emerald-300">
                  Garantía de Modo Campo Offline Activa (
                  {isOnline ? "Conectado actualmente" : "Trabajando sin red"}):
                </div>
                <p className="text-slate-300">
                  Todas tus instantáneas de <strong>Mi Bitácora</strong> y las
                  calculadoras de{" "}
                  <strong>
                    Fertilización NPK, Riego, Costos Merca SD y Riesgo de
                    Crédito
                  </strong>{" "}
                  guardan tus datos en <code>localStorage</code> e{" "}
                  <code>IndexedDB</code> para funcionar en zonas rurales sin
                  cobertura celular.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {isInstallable && (
                <button
                  onClick={async () => {
                    await install();
                    setShowGuideModal(false);
                  }}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition cursor-pointer"
                >
                  Instalar Ahora Automáticamente
                </button>
              )}
              <button
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold rounded-xl transition cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
