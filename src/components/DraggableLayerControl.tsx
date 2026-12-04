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
  GripVertical,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  X,
  Landmark,
} from "lucide-react";
import { ActiveLayersState } from "./LayerControlPanel";

export type LayerKey = keyof ActiveLayersState;

interface LayerMetadata {
  key: LayerKey;
  name: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
}

const LAYER_CONFIGS: Record<LayerKey, LayerMetadata> = {
  provinces: {
    key: "provinces",
    name: "Límites Provinciales (Glow 3D)",
    subtitle: "Demarcaciones provinciales interactivas",
    icon: MapPin,
    iconColor: "text-cyan-400",
  },
  agInfrastructure: {
    key: "agInfrastructure",
    name: "Infraestructura Agrícola (Banco Agrícola / Acopio)",
    subtitle: "BAGRICOLA, Agricultura, Factorías y Agroveterinarias",
    icon: Landmark,
    iconColor: "text-emerald-400",
  },
  regionalBorders: {
    key: "regionalBorders",
    name: "Regiones Agrícolas (Norte, Sur, Este)",
    subtitle: "Divisoria dorada entre macro-regiones",
    icon: Mountain,
    iconColor: "text-amber-400",
  },
  precipitation: {
    key: "precipitation",
    name: "Lluvias en Vivo (Radar 3D)",
    subtitle: "Radar meteorológico y partículas en tiempo real",
    icon: CloudRain,
    iconColor: "text-blue-400",
  },
  ndviSoil: {
    key: "ndviSoil",
    name: "Salud del Cultivo y Humedad",
    subtitle: "Vigor vegetativo NDVI y humedad edáfica",
    icon: Droplets,
    iconColor: "text-emerald-400",
  },
  iotSensors: {
    key: "iotSensors",
    name: "Sensores en Parcelas (IoT)",
    subtitle: "Estaciones de humedad y temperatura en campo",
    icon: Radio,
    iconColor: "text-amber-400",
  },
  satellite: {
    key: "satellite",
    name: "Mapa Satelital Base",
    subtitle: "Fotografía aérea de alta definición",
    icon: Globe,
    iconColor: "text-sky-400",
  },
};

const DEFAULT_LAYER_ORDER: LayerKey[] = [
  "provinces",
  "agInfrastructure",
  "regionalBorders",
  "precipitation",
  "ndviSoil",
  "iotSensors",
  "satellite",
];

interface DraggableLayerControlProps {
  activeLayers: ActiveLayersState;
  onToggleLayer: (layerKey: LayerKey) => void;
  onFlyToValley: (coords: {
    lat: number;
    lng: number;
    zoom: number;
    tilt: number;
    heading: number;
  }) => void;
  currentTilt: number;
  onToggle3D: () => void;
  mapContainerRef: React.RefObject<HTMLDivElement | null>;
  layerOrder: LayerKey[];
  onReorderLayers: (newOrder: LayerKey[]) => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export const DraggableLayerControl: React.FC<DraggableLayerControlProps> = ({
  activeLayers,
  onToggleLayer,
  onFlyToValley,
  currentTilt,
  onToggle3D,
  layerOrder = DEFAULT_LAYER_ORDER,
  onReorderLayers,
  isOpen = false,
  onClose,
}) => {
  const [isLegendExpanded, setIsLegendExpanded] = useState(false);
  const [isValleysExpanded, setIsValleysExpanded] = useState(false);
  const [draggedLayerKey, setDraggedLayerKey] = useState<LayerKey | null>(null);
  const [dragOverLayerKey, setDragOverLayerKey] = useState<LayerKey | null>(
    null
  );

  if (!isOpen) return null;

  const VALLES_AGRICOLAS = [
    {
      id: "constanza",
      nombre: "Valle de Constanza",
      subtitulo: "1,250 msnm · Hortalizas y Papa",
      coords: {
        lat: 18.9084,
        lng: -70.7441,
        zoom: 14.5,
        tilt: 45,
        heading: 35,
      },
    },
    {
      id: "sanjuan",
      nombre: "Valle de San Juan",
      subtitulo: "Granero del Sur · Habichuelas",
      coords: {
        lat: 18.8059,
        lng: -71.2299,
        zoom: 13.5,
        tilt: 45,
        heading: 15,
      },
    },
    {
      id: "cibao-mao",
      nombre: "Valle del Yaque (Mao)",
      subtitulo: "Línea Noroeste · Banano Orgánico",
      coords: {
        lat: 19.5519,
        lng: -71.0781,
        zoom: 13.2,
        tilt: 45,
        heading: 340,
      },
    },
    {
      id: "bani",
      nombre: "Valle de Baní",
      subtitulo: "Peravia · Mango y Cebolla",
      coords: {
        lat: 18.2796,
        lng: -70.3318,
        zoom: 13.0,
        tilt: 45,
        heading: 10,
      },
    },
    {
      id: "nacional",
      nombre: "Vista Nacional Completa",
      subtitulo: "Toda la República Dominicana",
      coords: { lat: 18.7357, lng: -70.1627, zoom: 8.5, tilt: 0, heading: 0 },
    },
  ];

  const handleLayerDragStart = (e: React.DragEvent, key: LayerKey) => {
    setDraggedLayerKey(key);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", key);
  };

  const handleLayerDragOver = (e: React.DragEvent, key: LayerKey) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverLayerKey !== key) {
      setDragOverLayerKey(key);
    }
  };

  const handleLayerDrop = (e: React.DragEvent, targetKey: LayerKey) => {
    e.preventDefault();
    if (!draggedLayerKey || draggedLayerKey === targetKey) {
      setDraggedLayerKey(null);
      setDragOverLayerKey(null);
      return;
    }

    const currentOrder = [...layerOrder];
    const sourceIndex = currentOrder.indexOf(draggedLayerKey);
    const targetIndex = currentOrder.indexOf(targetKey);

    if (sourceIndex !== -1 && targetIndex !== -1) {
      currentOrder.splice(sourceIndex, 1);
      currentOrder.splice(targetIndex, 0, draggedLayerKey);
      onReorderLayers(currentOrder);
    }

    setDraggedLayerKey(null);
    setDragOverLayerKey(null);
  };

  const handleLayerDragEnd = () => {
    setDraggedLayerKey(null);
    setDragOverLayerKey(null);
  };

  const moveLayer = (key: LayerKey, direction: "up" | "down") => {
    const currentIndex = layerOrder.indexOf(key);
    if (currentIndex === -1) return;
    const targetIndex =
      direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= layerOrder.length) return;

    const newOrder = [...layerOrder];
    const [moved] = newOrder.splice(currentIndex, 1);
    newOrder.splice(targetIndex, 0, moved);
    onReorderLayers(newOrder);
  };

  const handleResetOrder = () => {
    onReorderLayers([...DEFAULT_LAYER_ORDER]);
  };

  return (
    <div className="fixed bottom-22 left-1/2 -translate-x-1/2 z-40 w-84 sm:w-92 max-w-[calc(100vw-1.5rem)] agtech-glass-elevated rounded-2xl shadow-2xl overflow-hidden text-xs text-slate-200 pointer-events-auto animate-spatial-in">
      {/* Cabecera del Popover de Capas del Mapa */}
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <h3 className="font-bold text-slate-100 text-xs">
            Capas del Mapa y Relieve 3D
          </h3>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggle3D}
            className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold border transition cursor-pointer flex items-center gap-1 ${
              currentTilt > 0
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                : "bg-white/5 text-slate-300 border-white/10 hover:text-white"
            }`}
            title="Alternar inclinación de relieve 3D (45°)"
          >
            <Mountain className="w-3 h-3 text-amber-400" />
            <span>{currentTilt > 0 ? "3D 45°" : "2D"}</span>
          </button>

          <button
            type="button"
            onClick={handleResetOrder}
            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/5 transition cursor-pointer"
            title="Restablecer orden original"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition cursor-pointer"
              title="Cerrar popover de capas"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Lista de Capas Activas */}
      <div className="p-3 space-y-2.5 max-h-[60vh] overflow-y-auto no-scrollbar">
        <div className="space-y-1.5">
          {layerOrder.map((key, index) => {
            const config = LAYER_CONFIGS[key];
            if (!config) return null;
            const Icon = config.icon;
            const isChecked = activeLayers[key];
            const isDragged = draggedLayerKey === key;
            const isOver = dragOverLayerKey === key && !isDragged;

            return (
              <div
                key={key}
                draggable={true}
                onDragStart={(e) => handleLayerDragStart(e, key)}
                onDragOver={(e) => handleLayerDragOver(e, key)}
                onDrop={(e) => handleLayerDrop(e, key)}
                onDragEnd={handleLayerDragEnd}
                className={`relative flex items-center justify-between p-2 rounded-xl transition-all select-none border ${
                  isDragged
                    ? "opacity-40 border-emerald-500/80 bg-slate-900"
                    : isOver
                    ? "border-emerald-400 bg-emerald-950/40"
                    : isChecked
                    ? "bg-slate-950/70 border-white/10 hover:border-white/20"
                    : "bg-slate-950/35 border-white/5 opacity-60 hover:opacity-90"
                }`}
              >
                <div
                  onClick={() => onToggleLayer(key)}
                  className="flex items-center gap-2.5 flex-1 min-w-0 pr-1.5 cursor-pointer"
                >
                  <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0 cursor-grab" />

                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    className="w-4 h-4 rounded border-slate-700 text-emerald-500 bg-slate-950 focus:ring-0 cursor-pointer accent-emerald-500 shrink-0"
                  />

                  <Icon className={`w-4 h-4 ${config.iconColor} shrink-0`} />

                  <div className="min-w-0 flex-1">
                    <div
                      className={`font-semibold text-[11px] truncate ${
                        isChecked
                          ? "text-slate-100"
                          : "text-slate-400 line-through"
                      }`}
                    >
                      {config.name}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {config.subtitle}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveLayer(key, "up")}
                    disabled={index === 0}
                    className="p-1 text-slate-400 hover:text-slate-100 disabled:opacity-20 transition cursor-pointer"
                    title="Subir prioridad"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLayer(key, "down")}
                    disabled={index === layerOrder.length - 1}
                    className="p-1 text-slate-400 hover:text-slate-100 disabled:opacity-20 transition cursor-pointer"
                    title="Bajar prioridad"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Leyenda de colores colapsable */}
        <div className="pt-2 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            onClick={() => setIsLegendExpanded(!isLegendExpanded)}
            className="w-full flex items-center justify-between cursor-pointer px-1 py-1 text-slate-300 hover:text-white transition"
          >
            <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              <span>Guía de Colores en el Mapa</span>
            </span>
            {isLegendExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {isLegendExpanded && (
            <div className="space-y-2.5 p-2.5 bg-slate-950/70 rounded-xl border border-white/10 text-[11px]">
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-sky-300 font-semibold">
                  <span>Intensidad de Lluvias</span>
                  <span className="text-slate-400">INDOMET</span>
                </div>
                <div className="h-2 rounded-full w-full bg-gradient-to-r from-cyan-400 via-emerald-400 via-amber-400 to-purple-600" />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-emerald-300 font-semibold">
                  <span>Salud del Cultivo y Humedad</span>
                  <span className="text-slate-400">0 - 100%</span>
                </div>
                <div className="h-2 rounded-full w-full bg-gradient-to-r from-red-500 via-amber-500 via-yellow-400 to-emerald-500" />
              </div>
            </div>
          )}
        </div>

        {/* Vuelos Rápidos a Valles Productivos */}
        <div className="pt-1.5 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            onClick={() => setIsValleysExpanded(!isValleysExpanded)}
            className="w-full flex items-center justify-between cursor-pointer px-1 py-1 text-slate-300 hover:text-white transition"
          >
            <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
              <span>Explorar Valles Productivos en 3D</span>
            </span>
            {isValleysExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {isValleysExpanded && (
            <div className="space-y-1 pt-1">
              {VALLES_AGRICOLAS.map((valle) => (
                <button
                  type="button"
                  key={valle.id}
                  onClick={() => {
                    onFlyToValley(valle.coords);
                    if (onClose) onClose();
                  }}
                  className="w-full text-left p-2 rounded-xl bg-slate-950/65 hover:bg-white/10 border border-white/10 transition flex items-center justify-between cursor-pointer group"
                >
                  <div>
                    <div className="font-semibold text-slate-200 group-hover:text-emerald-300 transition text-[11px]">
                      {valle.nombre}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {valle.subtitulo}
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 transition" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
