import React from "react";
import { CloudRain, Droplets, Radio, MapPin, ChevronDown, ChevronUp, Layers } from "lucide-react";

interface DynamicMapLegendProps {
  activeLayers: {
    satellite: boolean;
    precipitation: boolean;
    ndviSoil: boolean;
    iotSensors: boolean;
    provinces: boolean;
  };
}

export const DynamicMapLegend: React.FC<DynamicMapLegendProps> = ({ activeLayers }) => {
  const [collapsed, setCollapsed] = React.useState(false);

  // Si solo el satélite está activo sin capas temáticas, mostramos leyenda simple
  const hasThematicLayers =
    activeLayers.precipitation ||
    activeLayers.ndviSoil ||
    activeLayers.iotSensors ||
    activeLayers.provinces;

  return (
    <div className="absolute bottom-6 right-6 z-30 transition-all duration-300 ease-in-out">
      <div className="bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-xl shadow-2xl p-3.5 w-72 text-xs text-slate-300 select-none">
        {/* Cabecera de la leyenda */}
        <div
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center justify-between cursor-pointer pb-2 border-b border-slate-800/80 mb-2.5"
        >
          <div className="flex items-center gap-2 font-semibold text-slate-100">
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            <span>Leyenda Geoespacial Activa</span>
          </div>
          <button className="text-slate-400 hover:text-slate-200 transition">
            {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {!collapsed && (
          <div className="space-y-3.5 animate-in fade-in duration-200">
            {/* ESCALA 1: PRECIPITACIONES EN VIVO (Radar) */}
            {activeLayers.precipitation && (
              <div className="space-y-1.5 p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                <div className="flex items-center justify-between text-[11px] font-semibold text-sky-400">
                  <span className="flex items-center gap-1.5">
                    <CloudRain className="w-3.5 h-3.5" />
                    Radar Precipitaciones (mm/h)
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">INDOMET</span>
                </div>
                {/* Barra de gradiente */}
                <div className="h-2 rounded-full w-full bg-gradient-to-r from-cyan-400 via-emerald-400 via-amber-400 via-orange-500 to-purple-600" />
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>0.5 mm</span>
                  <span>5 mm</span>
                  <span>15 mm</span>
                  <span>&gt;25 mm</span>
                </div>
                <div className="text-[10px] text-slate-400 flex justify-between">
                  <span>Llovizna</span>
                  <span>Moderada</span>
                  <span>Torrencial</span>
                </div>
              </div>
            )}

            {/* ESCALA 2: HUMEDAD DEL SUELO Y VIGOR VEGETATIVO (NDVI) */}
            {activeLayers.ndviSoil && (
              <div className="space-y-1.5 p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-400">
                  <span className="flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5" />
                    Humedad de Suelo & NDVI
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">0 - 100%</span>
                </div>
                {/* Barra de gradiente edáfica */}
                <div className="h-2 rounded-full w-full bg-gradient-to-r from-red-500 via-amber-500 via-yellow-400 via-emerald-400 to-emerald-600" />
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>0%</span>
                  <span>30%</span>
                  <span>65%</span>
                  <span>100%</span>
                </div>
                <div className="text-[10px] text-slate-400 flex justify-between">
                  <span className="text-rose-400">Déficit</span>
                  <span className="text-amber-400">Medio</span>
                  <span className="text-emerald-400">Óptimo campo</span>
                </div>
              </div>
            )}

            {/* ESCALA 3: SENSORES IOT PARCELARIOS */}
            {activeLayers.iotSensors && (
              <div className="space-y-1.5 p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-400">
                  <Radio className="w-3.5 h-3.5" />
                  <span>Estaciones Agro-IoT Parcelarias</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border border-emerald-300 animate-pulse" />
                    <span>Óptimo / En línea</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-amber-300" />
                    <span>Alerta de Riego</span>
                  </div>
                </div>
              </div>
            )}

            {/* ESCALA 4: LÍMITES PROVINCIALES */}
            {activeLayers.provinces && (
              <div className="space-y-1 p-2 bg-slate-900/80 rounded-lg border border-slate-800 text-[11px]">
                <div className="flex items-center gap-1.5 font-semibold text-slate-300">
                  <MapPin className="w-3.5 h-3.5 text-blue-400" />
                  <span>Límites Provinciales (32 Demarcaciones)</span>
                </div>
                <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-1.5 rounded-sm bg-[#002060] border border-blue-400" />
                    <span>Azul Bandera</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-1.5 rounded-sm bg-[#F59E0B] border border-amber-400" />
                    <span>Selección Activa</span>
                  </div>
                </div>
              </div>
            )}

            {/* Satélite solo */}
            {!hasThematicLayers && (
              <div className="text-[11px] text-slate-400 py-1 text-center">
                Mapa Satelital Fotorrealista Google Maps (Relieve 3D activable)
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
