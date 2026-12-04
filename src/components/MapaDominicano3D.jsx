import React, { useState, useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { PROVINCIAS_DOMINICANAS } from "../data/provincias";
import {
  RotateCcw,
  ZoomIn,
  Compass,
  Layers,
  Sparkles,
  Info,
  Maximize2,
  Eye,
  MapPin,
  FileText,
  Download,
  ToggleLeft,
  Mountain,
} from "lucide-react";

/**
 * Paleta Heráldica Dominicana y Estilo Toon Shading (Cel-Shading)
 */
const COLORES_BANDERA = {
  azulUltramar: "#002060",   // Norte, Cibao Norte, Costas Atlánticas
  rojoBermellon: "#CC0000", // Sur, El Valle, Enriquillo, Frontera
  blancoAcento: "#F8FAFC",   // Cibao Central, Ozama, Divisiones
  oroEscudo: "#F59E0B",      // Hover / Acento interactivo (Oro del Escudo)
  oroSeleccion: "#FBBF24",   // Selección activa
  bordeNegro: "#090D16",     // Tinta cómic de contorno
};

/**
 * Textura de rampa discreta para Toon Shading
 */
function createToonGradientMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#444444";
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = "#888888";
    ctx.fillRect(1, 0, 2, 1);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(3, 0, 1, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

function getDominicanColor(region, id) {
  const r = region.toLowerCase();
  if (
    r.includes("enriquillo") ||
    r.includes("valle") ||
    r.includes("valdesia") ||
    id === "dajabon" ||
    id === "elias-pina" ||
    id === "pedernales" ||
    id === "independencia"
  ) {
    return COLORES_BANDERA.rojoBermellon;
  }

  if (
    r.includes("norte") ||
    r.includes("nordeste") ||
    r.includes("noroeste") ||
    r.includes("yuma") ||
    r.includes("higuamo") ||
    id === "puerto-plata" ||
    id === "samana" ||
    id === "monte-cristi"
  ) {
    return COLORES_BANDERA.azulUltramar;
  }

  return COLORES_BANDERA.blancoAcento;
}

function coordsToScene(lon, lat) {
  const centerLon = -70.4;
  const centerLat = 18.9;
  const scale = 5.2;
  const x = (lon - centerLon) * scale;
  const z = -(lat - centerLat) * scale;
  return { x, z };
}

function createLowPolyShape(id, baseRadius = 0.45) {
  const shape = new THREE.Shape();
  const hash = id.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const numVertices = 6 + (hash % 3);
  
  for (let i = 0; i < numVertices; i++) {
    const angle = (i / numVertices) * Math.PI * 2;
    const rVar = 0.82 + (((hash * (i + 1)) % 100) / 100) * 0.36;
    const r = baseRadius * rVar;
    const vx = Math.cos(angle) * r;
    const vy = Math.sin(angle) * r;

    if (i === 0) {
      shape.moveTo(vx, vy);
    } else {
      shape.lineTo(vx, vy);
    }
  }
  shape.closePath();
  return shape;
}

function ToonPinMarker({ isSelected }) {
  const pinRef = useRef();

  useFrame((state, delta) => {
    if (pinRef.current) {
      pinRef.current.rotation.y += delta * 2.2;
      pinRef.current.position.y = 0.22 + Math.sin(state.clock.elapsedTime * 4.0) * 0.03;
    }
  });

  return (
    <group ref={pinRef} scale={0.5}>
      <mesh position={[0, 0.1, 0]}>
        <octahedronGeometry args={[0.12, 0]} />
        <meshToonMaterial
          color={isSelected ? COLORES_BANDERA.oroSeleccion : COLORES_BANDERA.oroEscudo}
          roughness={0.15}
        />
      </mesh>
      <mesh position={[0, -0.04, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.04, 0.12, 4]} />
        <meshToonMaterial color="#090D16" />
      </mesh>
    </group>
  );
}

function Provincia3DBlock({
  provincia,
  isSelected,
  onSelectProvincia,
  hoveredId,
  setHoveredId,
  gradientMap,
  opacity = 1.0,
}) {
  const meshRef = useRef();
  const isHovered = hoveredId === provincia.id;
  const { x, z } = useMemo(
    () => coordsToScene(provincia.longitud, provincia.latitud),
    [provincia.longitud, provincia.latitud]
  );

  const extrudeDepth = useMemo(() => {
    const base = 0.28;
    const elevScale = Math.min(provincia.elevacion_media_msnm / 1200, 0.45);
    return base + elevScale;
  }, [provincia.elevacion_media_msnm]);

  const shape = useMemo(() => {
    const radius =
      provincia.id === "la-vega" ||
      provincia.id === "san-juan" ||
      provincia.id === "santiago" ||
      provincia.id === "azua"
        ? 0.58
        : 0.46;
    return createLowPolyShape(provincia.id, radius);
  }, [provincia.id]);

  const currentColor = useMemo(() => {
    if (isSelected) return COLORES_BANDERA.oroSeleccion;
    if (isHovered) return COLORES_BANDERA.oroEscudo;
    return getDominicanColor(provincia.region, provincia.id);
  }, [isSelected, isHovered, provincia.region, provincia.id]);

  useFrame((_, delta) => {
    if (meshRef.current) {
      const targetY = isSelected ? 0.35 : isHovered ? 0.22 : 0;
      meshRef.current.position.y = THREE.MathUtils.damp(
        meshRef.current.position.y,
        targetY,
        12,
        delta
      );
    }
  });

  return (
    <group position={[x, 0, z]}>
      <mesh
        ref={meshRef}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredId(provincia.id);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          if (hoveredId === provincia.id) setHoveredId(null);
          document.body.style.cursor = "auto";
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          onSelectProvincia(provincia.id);
        }}
      >
        <extrudeGeometry
          args={[
            shape,
            {
              depth: extrudeDepth,
              bevelEnabled: true,
              bevelSegments: 1,
              bevelThickness: 0.04,
              bevelSize: 0.03,
            },
          ]}
        />
        <meshToonMaterial
          color={currentColor}
          gradientMap={gradientMap}
          roughness={0.2}
          transparent={false}
          opacity={1.0}
        />

        <lineSegments>
          <edgesGeometry
            args={[
              new THREE.ExtrudeGeometry(shape, {
                depth: extrudeDepth,
                bevelEnabled: true,
                bevelSegments: 1,
                bevelThickness: 0.04,
                bevelSize: 0.03,
              }),
            ]}
          />
          <lineBasicMaterial
            color={COLORES_BANDERA.bordeNegro}
            linewidth={2}
          />
        </lineSegments>
      </mesh>

      {(isSelected || isHovered) && (
        <group position={[0, extrudeDepth + 0.1, 0]}>
          <ToonPinMarker isSelected={isSelected} />
        </group>
      )}
    </group>
  );
}

/**
 * Relieve 3D del Mapa Oficial IGN 2023 convertido desde 'Mapa-RD.pdf'
 */
function MapaOficialRelieve3D({ officialMapTexture, relieveHeight = 0.28 }) {
  const meshRef = useRef();

  return (
    <group position={[0, -0.02, 0]}>
      {/* Tablero extruido con la textura del mapa oficial del IGN */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[23.5, 16.5, relieveHeight]} />
        <meshStandardMaterial
          map={officialMapTexture}
          roughness={0.4}
          metalness={0.05}
        />
      </mesh>

      {/* Marco perimetral tipo relieve arquitectónico */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
        <boxGeometry args={[24.2, 17.2, 0.16]} />
        <meshToonMaterial color="#0b1b36" roughness={0.7} />
      </mesh>
    </group>
  );
}

/**
 * Escena Principal 3D
 */
function Escena3D({
  provincias,
  selectedProvinciaId,
  onSelectProvincia,
  hoveredId,
  setHoveredId,
  visualMode, // 'toon' | 'mapa_oficial' | 'hibrido'
  officialMapTexture,
}) {
  const gradientMap = useMemo(() => createToonGradientMap(), []);

  return (
    <>
      <ambientLight intensity={0.9} color="#f8fafc" />

      <directionalLight
        position={[14, 24, 14]}
        intensity={1.7}
        color="#ffffff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0005}
      />

      <directionalLight
        position={[-16, 12, -12]}
        intensity={0.7}
        color="#93c5fd"
      />

      <directionalLight
        position={[0, 18, -20]}
        intensity={1.2}
        color="#fef08a"
      />

      {/* Mar Caribe Base (Océano Atlántico y Mar Caribe) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.16, 0]}
        receiveShadow
      >
        <planeGeometry args={[42, 32, 8, 8]} />
        <meshToonMaterial
          color="#081426"
          gradientMap={gradientMap}
          roughness={0.9}
        />
      </mesh>

      {/* Capa 1: Relieve 3D con Mapa Oficial IGN convertido desde Mapa-RD.pdf */}
      {(visualMode === "mapa_oficial" || visualMode === "hibrido") && (
        <MapaOficialRelieve3D
          officialMapTexture={officialMapTexture}
          relieveHeight={visualMode === "mapa_oficial" ? 0.45 : 0.22}
        />
      )}

      {/* Capa 2: Bloques provinciales 3D interactivos con Toon Shading (Totalmente Opacos) */}
      {(visualMode === "toon" || visualMode === "hibrido") && (
        <group position={[0, visualMode === "hibrido" ? 0.24 : 0, 0]}>
          {provincias.map((prov) => (
            <Provincia3DBlock
              key={prov.id}
              provincia={prov}
              isSelected={selectedProvinciaId === prov.id}
              onSelectProvincia={onSelectProvincia}
              hoveredId={hoveredId}
              setHoveredId={setHoveredId}
              gradientMap={gradientMap}
              opacity={1.0}
            />
          ))}
        </group>
      )}

      <OrbitControls
        enableDamping
        dampingFactor={0.06}
        maxPolarAngle={Math.PI / 2.1}
        minPolarAngle={Math.PI / 6}
        minDistance={6}
        maxDistance={24}
      />
    </>
  );
}

/**
 * Componente Exportado: MapaDominicano3D
 */
export default function MapaDominicano3D({
  provincias = PROVINCIAS_DOMINICANAS,
  selectedProvinciaId,
  onSelectProvincia,
}) {
  const [hoveredId, setHoveredId] = useState(null);
  const [visualMode, setVisualMode] = useState("hibrido"); // 'hibrido' | 'toon' | 'mapa_oficial'

  const activeProvincia = useMemo(
    () => provincias.find((p) => p.id === (hoveredId || selectedProvinciaId)),
    [provincias, hoveredId, selectedProvinciaId]
  );

  // Carga asíncrona de la textura del mapa oficial convertido de Mapa-RD.pdf
  const officialMapTexture = useMemo(() => {
    const tex = new THREE.TextureLoader().load("/assets/aistudio/mapa_rd_oficial.jpg");
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }, []);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col relative w-full h-[640px]">
      {/* Cabecera del Visor 3D con selector de capas de visualización */}
      <div className="px-6 py-3.5 border-b border-slate-800 bg-slate-950/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 z-20">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              Mapa Extruido 3D · Toon Shading & Mapa Oficial IGN
            </h2>
            <p className="text-xs text-slate-400">
              Integración 3D del mapa político-administrativo oficial (Mapa-RD.pdf) con Toon Cel-Shading
            </p>
          </div>
        </div>

        {/* Selector de Modos de Visualización 3D */}
        <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => setVisualMode("hibrido")}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              visualMode === "hibrido"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Vista Híbrida 3D
          </button>
          <button
            onClick={() => setVisualMode("mapa_oficial")}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              visualMode === "mapa_oficial"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Mapa Oficial IGN 3D
          </button>
          <button
            onClick={() => setVisualMode("toon")}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              visualMode === "toon"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Heráldico Toon
          </button>
        </div>
      </div>

      {/* Contenedor Canvas WebGL */}
      <div className="w-full flex-1 relative bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
        <Canvas
          shadows
          camera={{ position: [0, 12, 15], fov: 40 }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.15,
          }}
          className="w-full h-full cursor-grab active:cursor-grabbing"
        >
          <Escena3D
            provincias={provincias}
            selectedProvinciaId={selectedProvinciaId}
            onSelectProvincia={onSelectProvincia}
            hoveredId={hoveredId}
            setHoveredId={setHoveredId}
            visualMode={visualMode}
            officialMapTexture={officialMapTexture}
          />
        </Canvas>

        {/* Insignia Flotante Superior de la Provincia en Foco */}
        {activeProvincia && (
          <div className="absolute top-4 left-4 z-20 bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-lg px-3 py-1.5 shadow-lg flex items-center gap-2 pointer-events-none">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-bold text-slate-100">{activeProvincia.nombre}</span>
            <span className="text-[10px] font-mono bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded">
              {activeProvincia.codigo_iso}
            </span>
            <span className="text-xs text-emerald-400 font-medium">· {activeProvincia.region}</span>
          </div>
        )}

        {/* Ficha Flotante de Inspección de la Provincia Activa */}
        {activeProvincia && (
          <div className="absolute bottom-4 left-4 z-20 bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-xl p-4 shadow-2xl max-w-sm pointer-events-none transition-all">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-sm font-bold text-slate-100">
                {activeProvincia.nombre}
              </span>
              <span className="text-[10px] font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded">
                {activeProvincia.codigo_iso}
              </span>
            </div>
            <p className="text-xs text-emerald-400 font-medium mb-2">
              {activeProvincia.region} · Cabecera: {activeProvincia.capital}
            </p>
            <div className="text-[11px] text-slate-400 font-mono grid grid-cols-2 gap-1 mb-2">
              <div>Lat: {activeProvincia.latitud.toFixed(4)}°N</div>
              <div>Lon: {activeProvincia.longitud.toFixed(4)}°O</div>
              <div>Elevación: {activeProvincia.elevacion_media_msnm} msnm</div>
              <div>Clima: {activeProvincia.clima.split("(")[0]}</div>
            </div>
            <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-1">
              {activeProvincia.cultivos_principales.map((c, i) => (
                <span
                  key={i}
                  className="text-[10px] bg-slate-900 text-slate-300 border border-slate-800 px-1.5 py-0.5 rounded"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Acceso directo al PDF Oficial del Mapa (Esquina Superior Derecha) */}
        <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2">
          <a
            href="/assets/aistudio/Mapa-RD_52e85e6a.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors shadow-lg cursor-pointer"
            title="Abrir el mapa oficial vectorial en PDF"
          >
            <FileText className="w-3.5 h-3.5 text-red-400" />
            <span>Ver Mapa-RD.pdf</span>
            <Download className="w-3 h-3 text-slate-400" />
          </a>

          <div className="bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-lg p-2.5 text-xs text-slate-400 space-y-1 text-right pointer-events-none">
            <div className="font-semibold text-slate-200">Interacción 3D</div>
            <div className="text-[11px]">Rotar: Clic izquierdo + arrastrar</div>
            <div className="text-[11px]">Zoom: Rueda del ratón</div>
            <div className="text-[11px]">Seleccionar: Clic sobre provincia</div>
          </div>
        </div>
      </div>

      {/* Barra de Estado Inferior */}
      <div className="px-6 py-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <Info className="w-3.5 h-3.5 text-emerald-400" />
          <span>
            {visualMode === "hibrido" && "Modo Híbrido: Relieve 3D oficial del IGN + Bloques interactivos Toon Shading."}
            {visualMode === "mapa_oficial" && "Modo Mapa Oficial IGN: División Político-Administrativa 2023 extruida en 3D."}
            {visualMode === "toon" && "Modo Toon: Paleta tricolor patria (Azul, Rojo y Blanco) con bordes cel-shading."}
          </span>
        </div>
        <span className="font-mono text-emerald-400 text-[11px]">
          IGN Ley 354-22 · React Three Fiber 3D
        </span>
      </div>
    </div>
  );
}
