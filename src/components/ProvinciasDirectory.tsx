import React, { useState } from "react";
import { Provincia, REGIONES_AGRICOLAS } from "../data/provincias";
import { Search, MapPin, Copy, Check, SlidersHorizontal, Mountain, CloudRain, ExternalLink } from "lucide-react";

interface ProvinciasDirectoryProps {
  provincias: Provincia[];
  selectedProvincia: Provincia | null;
  onSelectProvincia: (p: Provincia) => void;
  selectedRegion: string;
  setSelectedRegion: (r: string) => void;
}

export const ProvinciasDirectory: React.FC<ProvinciasDirectoryProps> = ({
  provincias,
  selectedProvincia,
  onSelectProvincia,
  selectedRegion,
  setSelectedRegion,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredProvincias = provincias.filter((p) => {
    const matchesSearch =
      p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.capital.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.cultivos_principales.some((c) => c.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesRegion = !selectedRegion || p.region === selectedRegion;

    return matchesSearch && matchesRegion;
  });

  const handleCopyCoords = (p: Provincia, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(`${p.latitud.toFixed(4)}, ${p.longitud.toFixed(4)}`);
    setCopiedId(p.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col">
      {/* Barra de Filtros y Búsqueda */}
      <div className="p-5 border-b border-slate-800 bg-slate-950/60 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por provincia, cultivo (ej. Arroz, Cacao), o ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="">Todas las Regiones ({provincias.length})</option>
              {REGIONES_AGRICOLAS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Resumen estadístico */}
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Mostrando <strong className="text-slate-200 font-mono">{filteredProvincias.length}</strong> de{" "}
            <strong className="text-slate-200 font-mono">32</strong> demarcaciones territoriales
          </span>
          <span className="text-[11px] font-mono text-emerald-400">
            WGS84 EPSG:4326 · Coordenadas Verificadas
          </span>
        </div>
      </div>

      {/* Grid / Tabla de Provincias */}
      <div className="overflow-x-auto max-h-[640px]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/80 text-slate-400 font-medium">
              <th className="py-3 px-4">Provincia / Cabecera</th>
              <th className="py-3 px-4">Código ISO & ID</th>
              <th className="py-3 px-4">Región Agrícola</th>
              <th className="py-3 px-4">Centroide Geodésico</th>
              <th className="py-3 px-4">Rubros / Cultivos Clave</th>
              <th className="py-3 px-4">Clima & Elevación</th>
              <th className="py-3 px-4 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-sans">
            {filteredProvincias.map((prov) => {
              const isSelected = selectedProvincia?.id === prov.id;
              return (
                <tr
                  key={prov.id}
                  onClick={() => onSelectProvincia(prov)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-emerald-950/40 border-l-2 border-emerald-400"
                      : "hover:bg-slate-800/50"
                  }`}
                >
                  {/* Nombre y Capital */}
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-slate-100 text-sm">{prov.nombre}</div>
                    <div className="text-[11px] text-slate-400">Cabecera: {prov.capital}</div>
                  </td>

                  {/* ID e ISO */}
                  <td className="py-3.5 px-4 font-mono">
                    <span className="text-slate-300 font-medium">{prov.codigo_iso}</span>
                    <span className="text-slate-500 block text-[11px]">{prov.id}</span>
                  </td>

                  {/* Región */}
                  <td className="py-3.5 px-4">
                    <span className="text-emerald-400 font-medium">{prov.region}</span>
                  </td>

                  {/* Centroide con botón para copiar */}
                  <td className="py-3.5 px-4 font-mono text-[11px]">
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{prov.latitud.toFixed(4)}°N, {Math.abs(prov.longitud).toFixed(4)}°O</span>
                      <button
                        onClick={(e) => handleCopyCoords(prov, e)}
                        className="text-slate-400 hover:text-slate-200 p-0.5 rounded cursor-pointer ml-1"
                        title="Copiar latitud y longitud"
                      >
                        {copiedId === prov.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </td>

                  {/* Cultivos */}
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {prov.cultivos_principales.map((c, i) => (
                        <span
                          key={i}
                          className="bg-slate-800 text-slate-300 border border-slate-700/60 px-1.5 py-0.5 rounded text-[10px]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </td>

                  {/* Clima y Elevación */}
                  <td className="py-3.5 px-4 text-[11px] text-slate-400">
                    <div className="flex items-center gap-1 text-slate-300">
                      <CloudRain className="w-3 h-3 text-sky-400 shrink-0" />
                      <span>{prov.clima}</span>
                    </div>
                    <div className="flex items-center gap-1 text-slate-400 mt-0.5">
                      <Mountain className="w-3 h-3 text-amber-400 shrink-0" />
                      <span className="font-mono tabular-nums">{prov.elevacion_media_msnm} msnm</span>
                    </div>
                  </td>

                  {/* Acción */}
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectProvincia(prov);
                      }}
                      className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                    >
                      Ver
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
