import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import {
  inicializarMonitoreoSentryRural,
  SentryErrorBoundary,
} from "./services/agroMonitoringSentryService";

inicializarMonitoreoSentryRural();

createRoot(document.getElementById("root")!).render(
  <SentryErrorBoundary
    fallback={({ resetError }) => (
      <div className="min-h-screen w-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-6 space-y-4 shadow-2xl">
          <div className="text-sm font-bold text-emerald-400">
            AgroInteligencia RD · Recuperación Automática
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Se detectó una interrupción inesperada en el dispositivo o en la red
            rural. El diagnóstico fue registrado en Sentry y tus datos de campo
            permanecen seguros en memoria local.
          </p>
          <button
            type="button"
            onClick={() => resetError()}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer"
          >
            Reanudar Mapa 3D y Herramientas
          </button>
        </div>
      </div>
    )}
  >
    <App />
  </SentryErrorBoundary>
);

