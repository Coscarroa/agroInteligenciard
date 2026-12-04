import React, { useEffect, useState } from "react";
import { WifiOff, RefreshCw } from "lucide-react";
import { solicitarBackgroundSync } from "../services/pwaSync";

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setIsSyncing(true);
      solicitarBackgroundSync().finally(() => {
        setTimeout(() => setIsSyncing(false), 2500);
      });
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (isOnline && !isSyncing) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-xl bg-slate-900/95 backdrop-blur-md border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 shadow-2xl animate-in fade-in slide-in-from-bottom-2">
      {!isOnline ? (
        <>
          <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            Modo Campo Offline · Mi Bitácora y Calculadoras guardando en
            localStorage
          </span>
        </>
      ) : (
        <>
          <RefreshCw className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />
          <span>
            En línea · Sincronizando registros de campo...
          </span>
        </>
      )}
    </div>
  );
};
