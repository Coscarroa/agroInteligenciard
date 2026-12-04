import React, { useState } from "react";
import {
  Layers,
  Globe,
  CloudRain,
  Droplets,
  Radio,
  MapPin,
  Mountain,
  Compass,
  Eye,
  EyeOff,
  Sliders,
  ChevronRight,
  ChevronLeft,
  Sparkles,
} from "lucide-react";

export interface ActiveLayersState {
  satellite: boolean;
  precipitation: boolean;
  ndviSoil: boolean;
  iotSensors: boolean;
  provinces: boolean;
  regionalBorders: boolean;
  agInfrastructure?: boolean;
}

interface LayerControlPanelProps {
  activeLayers: ActiveLayersState;
  onToggleLayer: (layerKey: keyof ActiveLayersState) => void;
  onFlyToValley: (coords: { lat: number; lng: number; zoom: number; tilt: number; heading: number }) => void;
  currentTilt: number;
  onToggle3D: () => void;
}

export const LayerControlPanel: React.FC<LayerControlPanelProps> = ({
  activeLayers,
  onToggleLayer,
  onFlyToValley,
  currentTilt,
  onToggle3D,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  // Valles agrícolas insignia de la República Dominicana
  const VALLES_AGRICOLAS = [
    {
      id: "constanza",
      nombre: "Valle de Constanza",
      subtitulo: "1,250 msnm · Hortalizas y Papa",
      coords: { lat: 18.9084, lng: -70.7441, zoom: 14.5, tilt: 60, heading: 35 },
    },
    {
      id: "sanjuan",
      nombre: "Valle de San Juan",
      subtitulo: "Granero del Sur · Habichuelas",
      coords: { lat: 18.8059, lng: -71.2299, zoom: 13.5, tilt: 50, heading: 15 },
    },
    {
      id: "cibao-mao",
      nombre: "Valle del Yaque (Mao)",
      subtitulo: "Línea Noroeste · Banano Orgánico",
      coords: { lat: 19.5519, lng: -71.0781, zoom: 13.2, tilt: 48, heading: 340 },
    },
    {
      id: "bani",
      nombre: "Valle de Baní",
      subtitulo: "Peravia · Mango y Cebolla",
      coords: { lat: 18.2796, lng: -70.3318, zoom: 13.0, tilt: 45, heading: 10 },
    },
    {
      id: "nacional",
      nombre: "Vista Nacional Completa",
      subtitulo: "República Dominicana (WGS84)",
      coords: { lat: 18.7357, lng: -70.1627, zoom: 8.5, tilt: 0, heading: 0 },
    },
  ];

  return (
    <div className="absolute top-20 right-6 z-30 transition-all duration-300">
      <div className="flex items-start gap-2">
        {/* Botón retráctil */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2.5 bg-slate-950/90 backdrop-blur-md border border-slate-800 text-slate-300 hover:text-white rounded-xl shadow-xl transition cursor-pointer"
          title={isOpen ? "Ocultar panel de capas" : "Mostrar panel de capas"}
        >
          {isOpen ? <ChevronRight className="w-4 h-4" /> : <Layers className="w-4 h-4 text-emerald-400" />}
        </button>

        {isOpen && (
          <div className="w-80 bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-2xl shadow-2xl p-4 text-xs text-slate-200 space-y-4 animate-in slide-in-from-right-4 duration-200">
            {/* Cabecera */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-100 text-sm">Control de Capas</h3>
                  <p className="text-[10px] text-slate-400">Google Maps Platform · Tiempo Real</p>
                </div>
              </div>

              {/* Botón Tilt 3D Toggle */}
              <button
                onClick={onToggle3D}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer border ${
                  currentTilt > 0
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    : "bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200"
                }`}
                title="Alternar ángulo de inclinación 3D (Tilt)"
              >
                <Mountain className="w-3.5 h-3.5" />
                {currentTilt > 0 ? "3D Activo" : "2D Plano"}
              </button>
            </div>

            {/* Lista de Capas de Datos */}
            <div className="space-y-2">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Capas Temáticas Superpuestas
              </span>

              {/* Capa 1: Satélite Fotorrealista */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 hover:border-slate-700 transition">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-sky-400" />
                  <div>
                    <div className="font-semibold text-slate-200">Satélite Fotorrealista</div>
                    <div className="text-[10px] text-slate-400">Google Earth Hybrid Imagery</div>
                  </div>
                </div>
                <button
                  onClick={() => onToggleLayer("satellite")}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
                    activeLayers.satellite ? "bg-emerald-500" : "bg-slate-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                      activeLayers.satellite ? "translate-x-4" : ""
                    }`}
                  />
                </button>
              </div>

              {/* Capa 2: Precipitaciones en Vivo (Radar) */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 hover:border-slate-700 transition">
                <div className="flex items-center gap-2.5">
                  <CloudRain className="w-4 h-4 text-blue-400" />
                  <div>
                    <div className="font-semibold text-slate-200">Precipitaciones en Vivo</div>
                    <div className="text-[10px] text-slate-400">Radar Meteorológico INDOMET</div>
                  </div>
                </div>
                <button
                  onClick={() => onToggleLayer("precipitation")}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
                    activeLayers.precipitation ? "bg-emerald-500" : "bg-slate-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                      activeLayers.precipitation ? "translate-x-4" : ""
                    }`}
                  />
                </button>
              </div>

              {/* Capa 3: Índice de Vegetación / Humedad Suelo */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 hover:border-slate-700 transition">
                <div className="flex items-center gap-2.5">
                  <Droplets className="w-4 h-4 text-emerald-400" />
                  <div>
                    <div className="font-semibold text-slate-200">NDVI / Humedad del Suelo</div>
                    <div className="text-[10px] text-slate-400">Vigor Vegetativo & Capacidad Campo</div>
                  </div>
                </div>
                <button
                  onClick={() => onToggleLayer("ndviSoil")}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
                    activeLayers.ndviSoil ? "bg-emerald-500" : "bg-slate-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                      activeLayers.ndviSoil ? "translate-x-4" : ""
                    }`}
                  />
                </button>
              </div>

              {/* Capa 4: Sensores IoT en Parcelas */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 hover:border-slate-700 transition">
                <div className="flex items-center gap-2.5">
                  <Radio className="w-4 h-4 text-amber-400" />
                  <div>
                    <div className="font-semibold text-slate-200">Sensores IoT Parcelarios</div>
                    <div className="text-[10px] text-slate-400">Telemetría en tiempo real</div>
                  </div>
                </div>
                <button
                  onClick={() => onToggleLayer("iotSensors")}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
                    activeLayers.iotSensors ? "bg-emerald-500" : "bg-slate-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                      activeLayers.iotSensors ? "translate-x-4" : ""
                    }`}
                  />
                </button>
              </div>

              {/* Capa 5: Límites Provinciales GeoJSON */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 hover:border-slate-700 transition">
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-rose-400" />
                  <div>
                    <div className="font-semibold text-slate-200">Límites Provinciales</div>
                    <div className="text-[10px] text-slate-400">Polígonos 32 Demarcaciones</div>
                  </div>
                </div>
                <button
                  onClick={() => onToggleLayer("provinces")}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
                    activeLayers.provinces ? "bg-emerald-500" : "bg-slate-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                      activeLayers.provinces ? "translate-x-4" : ""
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Valles Agrícolas y Cámara 3D */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center justify-between">
                <span>Valles Agrícolas Clave (Tilt 3D)</span>
                <Compass className="w-3 h-3 text-emerald-400" />
              </span>

              <div className="space-y-1">
                {VALLES_AGRICOLAS.map((valle) => (
                  <button
                    key={valle.id}
                    onClick={() => onFlyToValley(valle.coords)}
                    className="w-full text-left p-2 rounded-lg bg-slate-900/60 hover:bg-slate-800/90 border border-transparent hover:border-slate-700 transition flex items-center justify-between cursor-pointer group"
                  >
                    <div>
                      <div className="font-medium text-slate-200 group-hover:text-emerald-300 transition text-[11px]">
                        {valle.nombre}
                      </div>
                      <div className="text-[9px] text-slate-400">{valle.subtitulo}</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 transition" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
