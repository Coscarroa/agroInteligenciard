import React, { useState, useMemo } from "react";
import { Provincia } from "../data/provincias";
import {
  PROVINCIAS_OFICIALES_RD_GEOJSON,
  FRONTERAS_MACROREGIONALES,
  ProvinciaGeoJSONFeature,
} from "../data/provinciasGeoJSONOficial";
import {
  Compass,
  Layers,
  Info,
  Maximize2,
  FileText,
  Download,
  X,
  Sparkles,
  Sliders,
  CheckCircle2,
} from "lucide-react";

interface MapViewerProps {
  provincias: Provincia[];
  selectedProvincia: Provincia | null;
  onSelectProvincia: (p: Provincia) => void;
  selectedRegion: string;
}

export const MapViewer: React.FC<MapViewerProps> = ({
  provincias,
  selectedProvincia,
  onSelectProvincia,
  selectedRegion,
}) => {
  const [hoveredProvincia, setHoveredProvincia] = useState<Provincia | null>(null);
  const [cartoMode, setCartoMode] = useState<"vectorial" | "hibrido" | "oficial">("vectorial");
  const [mapOpacity, setMapOpacity] = useState<number>(0.45);
  const [showMacroBorders, setShowMacroBorders] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showModalInspector, setShowModalInspector] = useState(false);

  // Proyección equirectangular calibrada al bounding box oficial ADM1 de la República Dominicana
  // Longitud WGS84: -72.05°O (Frontera Haití) a -68.30°O (Cabo Engaño / Isla Saona)
  // Latitud WGS84:  17.45°N (Isla Alto Velo / Beata) a 20.00°N (Cabo Isabela)
  const minLon = -72.05;
  const maxLon = -68.30;
  const minLat = 17.45;
  const maxLat = 20.00;

  const svgWidth = 960;
  const svgHeight = 580;
  const paddingX = 36;
  const paddingY = 32;

  const projectCoords = (lon: number, lat: number) => {
    const x = paddingX + ((lon - minLon) / (maxLon - minLon)) * (svgWidth - paddingX * 2);
    const y = svgHeight - paddingY - ((lat - minLat) / (maxLat - minLat)) * (svgHeight - paddingY * 2);
    return { x, y };
  };

  // Convierte geometrías GeoJSON (Polygon o MultiPolygon) de alta resolución a path SVG
  const featurePaths = useMemo(() => {
    const ringToSvgPath = (ring: number[][]): string => {
      if (!ring || ring.length === 0) return "";
      const parts: string[] = [];
      for (let i = 0; i < ring.length; i++) {
        const { x, y } = projectCoords(ring[i][0], ring[i][1]);
        parts.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`);
      }
      parts.push("Z");
      return parts.join(" ");
    };

    return PROVINCIAS_OFICIALES_RD_GEOJSON.features.map((feature: ProvinciaGeoJSONFeature) => {
      const geom = feature.geometry;
      let d = "";
      if (geom.type === "Polygon") {
        d = geom.coordinates.map((ring: number[][]) => ringToSvgPath(ring)).join(" ");
      } else if (geom.type === "MultiPolygon") {
        d = geom.coordinates
          .map((poly: number[][][]) => poly.map((ring: number[][]) => ringToSvgPath(ring)).join(" "))
          .join(" ");
      }
      const matchedProv = provincias.find((p) => p.id === feature.id) || null;
      return {
        id: feature.id,
        feature,
        provincia: matchedProv,
        d,
      };
    });
  }, [provincias]);

  // Convierte las fronteras macro-regionales topológicas a paths SVG
  const macroBorderPaths = useMemo(() => {
    return FRONTERAS_MACROREGIONALES.map((frontera) => {
      const d = frontera.coordenadas
        .map(([lon, lat], idx) => {
          const { x, y } = projectCoords(lon, lat);
          return `${idx === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
        })
        .join(" ");
      return {
        ...frontera,
        d,
      };
    });
  }, []);

  const getMacroRegionFill = (macroRegion: string, isSelected: boolean, isHovered: boolean, isRegionMatch: boolean) => {
    if (isSelected) return "#F59E0B";
    if (isHovered) return "#00F0FF";
    if (isRegionMatch) return "#10B981";
    if (macroRegion === "Norte (Cibao)") return "#0f294a";
    if (macroRegion === "Sur") return "#2d1625";
    return "#16302b"; // Este
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col">
      {/* Barra de cabecera del visor cartográfico con selector de capas */}
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              Cartografía Vectorial ADM1 · 31 Provincias, D.N. e Islas Adyacentes
              <span className="text-[10px] font-mono bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded-full">
                Alta Resolución (ONE / GADM 4.1)
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Polígonos oficiales detallados (incluye Isla Saona, Isla Beata, Isla Catalina y Cayos Siete Hermanos) · EPSG:4326
            </p>
          </div>
        </div>

        {/* Controles de Capas y Modos de Visualización */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => setCartoMode("vectorial")}
              className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                cartoMode === "vectorial"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Vectorial ADM1 HD
            </button>
            <button
              onClick={() => setCartoMode("hibrido")}
              className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                cartoMode === "hibrido"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Híbrido (IGN + Polígonos)
            </button>
            <button
              onClick={() => setCartoMode("oficial")}
              className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                cartoMode === "oficial"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Lámina Oficial IGN
            </button>
          </div>

          <button
            onClick={() => setShowMacroBorders(!showMacroBorders)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 ${
              showMacroBorders
                ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                : "bg-slate-900 text-slate-400 border-slate-800"
            }`}
          >
            <span>Fronteras Regionales</span>
          </button>

          <button
            onClick={() => setShowLabels(!showLabels)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              showLabels
                ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/40"
                : "bg-slate-900 text-slate-400 border-slate-800"
            }`}
          >
            Etiquetas
          </button>

          <button
            onClick={() => setShowModalInspector(true)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Abrir inspector de alta resolución del mapa oficial"
          >
            <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
            Lámina IGN
          </button>
        </div>
      </div>

      {/* Contenedor del Mapa SVG Interactivo con Polígonos Reales ADM1 */}
      <div className="relative w-full bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center p-4">
        {/* Leyenda flotante de precisión geométrica */}
        <div className="absolute top-4 left-4 z-10 bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-xl p-3.5 text-xs text-slate-400 space-y-2 shadow-xl pointer-events-auto max-w-xs">
          <div className="font-semibold text-slate-100 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Geometría ADM1 Oficial
            </span>
            <span className="text-[10px] font-mono text-cyan-400">~7,550 vértices</span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            Polígonos individuales de alta definición con costas reales, penínsulas e islas (Saona, Beata, Catalina).
          </p>

          <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px]">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0f294a] border border-slate-400" />
              <span className="text-slate-300">Norte (Cibao)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#2d1625] border border-slate-400" />
              <span className="text-slate-300">Sur</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#16302b] border border-slate-400" />
              <span className="text-slate-300">Este</span>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1 text-[10px] border-t border-slate-800/80">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-slate-200" />
              <span>Límite Provincial (1.2px)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1 bg-[#FFB800]" />
              <span>Macro-región</span>
            </div>
          </div>

          {(cartoMode === "hibrido" || cartoMode === "oficial") && (
            <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Sliders className="w-3 h-3 text-emerald-400" />
                Opacidad Base:
              </span>
              <input
                type="range"
                min="0.15"
                max="1.0"
                step="0.05"
                value={mapOpacity}
                onChange={(e) => setMapOpacity(parseFloat(e.target.value))}
                className="w-20 accent-emerald-500 cursor-pointer"
              />
              <span className="text-[10px] font-mono text-emerald-400">
                {(mapOpacity * 100).toFixed(0)}%
              </span>
            </div>
          )}
        </div>

        {/* Ficha de inspección flotante cuando se pasa el cursor por el polígono real */}
        {hoveredProvincia && (
          <div className="absolute bottom-4 right-4 z-20 bg-slate-950/95 backdrop-blur-md border border-cyan-500/40 rounded-xl p-4 shadow-2xl max-w-xs transition-all pointer-events-none">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-sm font-bold text-slate-100">{hoveredProvincia.nombre}</span>
              <span className="text-[10px] font-mono bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded">
                {hoveredProvincia.codigo_iso}
              </span>
            </div>
            <p className="text-xs text-emerald-400 font-medium mb-1.5">
              {hoveredProvincia.region} · Cabecera: {hoveredProvincia.capital}
            </p>
            <div className="text-[11px] text-slate-400 font-mono space-y-0.5">
              <div>Centroide: {hoveredProvincia.latitud.toFixed(4)}°N, {hoveredProvincia.longitud.toFixed(4)}°O</div>
              <div>Elevación Media: {hoveredProvincia.elevacion_media_msnm} msnm</div>
            </div>
            <div className="mt-2 pt-2 border-t border-slate-800">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
                Cultivos Clave de la Demarcación
              </span>
              <div className="flex flex-wrap gap-1">
                {hoveredProvincia.cultivos_principales.slice(0, 3).map((c, i) => (
                  <span
                    key={i}
                    className="text-[10px] bg-slate-900 text-emerald-300 border border-emerald-800/40 px-1.5 py-0.5 rounded"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto max-h-[600px] select-none rounded-lg"
        >
          <defs>
            <clipPath id="mapBoundsClip">
              <rect x="0" y="0" width={svgWidth} height={svgHeight} rx="12" />
            </clipPath>
            <radialGradient id="oceanGlow" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#091526" />
              <stop offset="100%" stopColor="#020617" />
            </radialGradient>
            <filter id="cyanGlowFilter" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#00F0FF" floodOpacity="0.85" />
            </filter>
            <filter id="goldGlowFilter" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#FFB800" floodOpacity="0.85" />
            </filter>
          </defs>

          {/* Mar Caribe y Océano Atlántico Base */}
          <rect width={svgWidth} height={svgHeight} fill="url(#oceanGlow)" />

          {/* CAPA OFICIAL IGN (Opcional en modo Híbrido u Oficial) */}
          {(cartoMode === "hibrido" || cartoMode === "oficial") && (
            <g clipPath="url(#mapBoundsClip)">
              <image
                href="/assets/aistudio/mapa_rd_oficial.jpg"
                x="8"
                y="8"
                width={svgWidth - 16}
                height={svgHeight - 16}
                preserveAspectRatio="xMidYMid meet"
                opacity={cartoMode === "oficial" ? 0.95 : mapOpacity}
                className="transition-opacity duration-200"
              />
            </g>
          )}

          {/* CAPA DE POLÍGONOS PROVINCIALES REALES ADM1 (31 Provincias + D.N. + Islas) */}
          {(cartoMode === "vectorial" || cartoMode === "hibrido") && (
            <g>
              {featurePaths.map(({ id, feature, provincia, d }) => {
                const isSelected = selectedProvincia?.id === id;
                const isHovered = hoveredProvincia?.id === id;
                const isHighlightedRegion =
                  Boolean(selectedRegion) &&
                  (provincia?.region.includes(selectedRegion) ||
                    feature.properties.macro_region.includes(selectedRegion));

                const fillColor = getMacroRegionFill(
                  feature.properties.macro_region,
                  isSelected,
                  isHovered,
                  isHighlightedRegion
                );

                return (
                  <path
                    key={id}
                    d={d}
                    fill={fillColor}
                    fillOpacity={
                      cartoMode === "hibrido"
                        ? isSelected || isHovered
                          ? 0.55
                          : 0.25
                        : isSelected
                        ? 0.78
                        : isHovered
                        ? 0.55
                        : 0.88
                    }
                    stroke={
                      isSelected
                        ? "#FBBF24"
                        : isHovered
                        ? "#00F0FF"
                        : "rgba(226, 232, 240, 0.75)"
                    }
                    strokeWidth={isSelected ? 2.2 : isHovered ? 2.0 : 1.15}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    filter={isHovered ? "url(#cyanGlowFilter)" : isSelected ? "url(#goldGlowFilter)" : undefined}
                    className="cursor-pointer transition-colors duration-150"
                    onClick={() => {
                      if (provincia) onSelectProvincia(provincia);
                    }}
                    onMouseEnter={() => {
                      if (provincia) setHoveredProvincia(provincia);
                    }}
                    onMouseLeave={() => setHoveredProvincia(null)}
                  />
                );
              })}
            </g>
          )}

          {/* CAPA DE FRONTERAS MACRO-REGIONALES TOPOLÓGICAS (Norte, Sur, Este) */}
          {showMacroBorders && (cartoMode === "vectorial" || cartoMode === "hibrido") && (
            <g className="pointer-events-none">
              {macroBorderPaths.map((frontera) => (
                <g key={frontera.id}>
                  {/* Halo exterior dorado */}
                  <path
                    d={frontera.d}
                    fill="none"
                    stroke="#FFA500"
                    strokeWidth="5"
                    strokeOpacity="0.35"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {/* Trazo dorado principal */}
                  <path
                    d={frontera.d}
                    fill="none"
                    stroke="#FFB800"
                    strokeWidth="2.4"
                    strokeOpacity="0.95"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </g>
              ))}
            </g>
          )}

          {/* ETIQUETAS Y CENTROIDES GEODÉSICOS */}
          {showLabels &&
            (cartoMode === "vectorial" || cartoMode === "hibrido") &&
            provincias.map((prov) => {
              const { x, y } = projectCoords(prov.longitud, prov.latitud);
              const isSelected = selectedProvincia?.id === prov.id;
              const isHovered = hoveredProvincia?.id === prov.id;

              return (
                <g
                  key={prov.id}
                  className="pointer-events-none"
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? "4.5" : isHovered ? "4" : "2.5"}
                    fill={isSelected ? "#FBBF24" : isHovered ? "#00F0FF" : "#10B981"}
                    stroke="#020617"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={y - 6}
                    textAnchor="middle"
                    fontSize={isSelected || isHovered ? "10" : "8.2"}
                    fontWeight={isSelected || isHovered ? "700" : "600"}
                    fill={isSelected ? "#FEF08A" : isHovered ? "#67E8F9" : "#F1F5F9"}
                    stroke="#020617"
                    strokeWidth="2.4"
                    paintOrder="stroke"
                    strokeLinejoin="round"
                  >
                    {prov.nombre}
                  </text>
                </g>
              );
            })}
        </svg>
      </div>

      {/* Barra de estado inferior con descarga de GeoJSON y TopoJSON de alta resolución */}
      <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-400 gap-4">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            Pasa el cursor o haz clic sobre cualquier polígono provincial para inspeccionar su telemetría real.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <a
            href="/data/rd-adm1-oficial.geojson"
            download="rd-adm1-oficial.geojson"
            className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            GeoJSON ADM1 (164 KB)
          </a>
          <a
            href="/data/rd-adm1-oficial.topojson"
            download="rd-adm1-oficial.topojson"
            className="text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            TopoJSON Optimizado (96 KB)
          </a>
          {selectedProvincia && (
            <span className="font-mono text-amber-400 font-medium">
              Activa: {selectedProvincia.nombre} ({selectedProvincia.codigo_iso})
            </span>
          )}
        </div>
      </div>

      {/* Modal Inspector de Alta Resolución del Mapa Oficial IGN */}
      {showModalInspector && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="relative w-full max-w-5xl h-[85vh] bg-slate-950 border border-slate-700 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-red-400" />
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    Visor de Alta Definición · Mapa Oficial de la República Dominicana
                  </h3>
                  <p className="text-xs text-slate-400">
                    Instituto Geográfico Nacional (IGN-JJHM) · Vectorial digitalizado de Mapa-RD.pdf
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href="/assets/aistudio/Mapa-RD_52e85e6a.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Abrir PDF Original
                </a>
                <button
                  onClick={() => setShowModalInspector(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-950 p-4 flex items-center justify-center">
              <img
                src="/assets/aistudio/mapa_rd_oficial.jpg"
                alt="Mapa Oficial de la República Dominicana IGN"
                className="max-w-none w-[160%] md:w-full h-auto object-contain rounded shadow-2xl border border-slate-800"
              />
            </div>

            <div className="px-6 py-3 bg-slate-900 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
              <span>Resolución de imagen: 7,920 × 5,940 px · Calidad de imprenta 110 DPI</span>
              <button
                onClick={() => setShowModalInspector(false)}
                className="text-emerald-400 hover:underline font-semibold"
              >
                Cerrar Visor
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
