import React, { useState } from "react";
import { FileCode, Copy, Check, Download, Terminal, Layers, ShieldCheck, Cpu, Bot } from "lucide-react";

export const CodeViewer: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<"don_agro" | "main" | "requirements" | "dockerfile" | "deploy">("don_agro");
  const [copied, setCopied] = useState(false);

  const filesContent = {
    don_agro: `# ==============================================================================
# AgroInteligencia RD - Módulos del Agente Virtual "Don AgroRD" (FastAPI)
# Inferencia LLM (Llama 3 / Mistral vía Ollama), Visión CV y Mercados Dominicanos
# ==============================================================================

DON_AGRORD_SYSTEM_PROMPT = """
Eres Don AgroRD, un Ingeniero Agrónomo Dominicano Senior y personaje virtual en 3D
de la plataforma AgroInteligencia RD. Tu misión es asesorar a los productores del campo
con sabiduría técnica, respeto campesino y optimismo contagioso.

PERSONALIDAD Y MODISMOS:
- Sumamente educado, folclórico y conocedor de la realidad del campo dominicano.
- Expresiones tradicionales: "¡Saludos, compatriota!", "distinguido", "con Dios por delante",
  "esta tierrita", "no le demos mente a eso", "a Dios rogando y con el machete labrando".
- Medidas de tierra: Siempre en 'TAREAS' (1 tarea = 628.86 m², ~16 tareas = 1 hectárea).
- Centros de acopio: MERCADOM, Mercado Nuevo de la Duarte y Hospedaje Yaque.

FORMATO DE RESPUESTA:
- Respuestas cortas, al grano, estructuradas en viñetas o listas numeradas para celular.
- Dosis orgánicas prescritas con exactitud por tarea dominicana.

MODO OFFLINE (REGLA ESTRICTA SI SE ACTIVA):
- Recortar la respuesta al mínimo absoluto (máximo 2 líneas o 50 palabras)
  para optimizar el almacenamiento en la base de datos IndexedDB local.
"""

@app.post("/api/agente/consultar", response_model=ConsultaAgenteResponse)
async def consultar_agente(payload: ConsultaAgenteRequest):
    """
    Inferencia con Llama 3 / Mistral vía Ollama con cruce de datos IoT y clima.
    """
    ...

@app.post("/api/agente/analizar-hoja", response_model=AnalisisHojaResponse)
async def analizar_hoja(payload: AnalisisHojaRequest):
    """
    Módulo de Visión: Recibe imagen Base64, retorna diagnóstico CV (ej. Roya del café)
    y Don AgroRD prescribe el tratamiento orgánico en dosis por tarea.
    """
    ...

@app.get("/api/agente/mercados")
async def get_mercados():
    """
    Diccionario local de precios de referencia en MERCADOM, La Duarte y Hospedaje Yaque.
    """
    ...`,

    main: `# Fragmento de main.py (FastAPI 0.115 + Pydantic v2 + Open-Meteo + Don AgroRD)
# Ejecución en Google Cloud Run sobre Python 3.11-slim (Puerto 8080)

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
import httpx
from pydantic import BaseModel, Field
import geojson

app = FastAPI(title="AgroInteligencia RD API", version="1.2.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.get("/api/provincias")
async def get_provincias(format: str = "json"):
    # 31 provincias + Distrito Nacional con centroides WGS84
    ...

@app.get("/api/clima-agricola/{provincia_id}")
async def get_clima_agricola(provincia_id: str):
    # Variables de suelo (0-6 cm) y ET0 FAO-56 de Open-Meteo
    ...`,

    requirements: `fastapi==0.115.8
uvicorn[standard]==0.34.0
pydantic==2.10.6
requests==2.32.3
httpx==0.28.1
geojson==3.2.0`,

    dockerfile: `FROM python:3.11-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8080
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && pip install --no-cache-dir -r requirements.txt
COPY main.py .
RUN groupadd -g 10001 appgroup && useradd -u 10001 -g appgroup -s /bin/bash -m appuser && chown -R appuser:appgroup /app
USER appuser
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD curl -f http://localhost:\${PORT}/api/health || exit 1
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port \${PORT:-8080} --workers 1 --proxy-headers"]`,

    deploy: `# Despliegue en Google Cloud Platform (Cloud Run)
gcloud run deploy agrointeligencia-rd \\
    --source . \\
    --region us-east1 \\
    --platform managed \\
    --allow-unauthenticated \\
    --port 8080 \\
    --memory 512Mi \\
    --cpu 1`,
  };

  const filenames = {
    don_agro: "don_agro_backend.py",
    main: "main.py",
    requirements: "requirements.txt",
    dockerfile: "Dockerfile",
    deploy: "deploy-cloud-run.sh",
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(filesContent[selectedFile]);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const content = filesContent[selectedFile];
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filenames[selectedFile];
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col">
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
            <FileCode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              Código Fuente del Backend AgroInteligencia RD & Don AgroRD
            </h2>
            <p className="text-xs text-slate-400">
              Arquitectura asíncrona FastAPI, inferencia LLM, visión por computadora y Google Cloud Run
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Archivo</span>
              </>
            )}
          </button>
          <button
            onClick={handleDownload}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar {filenames[selectedFile]}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center border-b border-slate-800 px-6 bg-slate-950/40 gap-1 overflow-x-auto">
        <button
          onClick={() => setSelectedFile("don_agro")}
          className={`py-3 px-4 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            selectedFile === "don_agro"
              ? "border-amber-400 text-amber-400 bg-slate-900/50"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          Agente Don AgroRD (Python)
        </button>
        <button
          onClick={() => setSelectedFile("main")}
          className={`py-3 px-4 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            selectedFile === "main"
              ? "border-emerald-400 text-emerald-400 bg-slate-900/50"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <FileCode className="w-3.5 h-3.5" />
          main.py (FastAPI Completo)
        </button>
        <button
          onClick={() => setSelectedFile("requirements")}
          className={`py-3 px-4 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            selectedFile === "requirements"
              ? "border-emerald-400 text-emerald-400 bg-slate-900/50"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          requirements.txt
        </button>
        <button
          onClick={() => setSelectedFile("dockerfile")}
          className={`py-3 px-4 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            selectedFile === "dockerfile"
              ? "border-emerald-400 text-emerald-400 bg-slate-900/50"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          Dockerfile (Cloud Run)
        </button>
        <button
          onClick={() => setSelectedFile("deploy")}
          className={`py-3 px-4 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            selectedFile === "deploy"
              ? "border-emerald-400 text-emerald-400 bg-slate-900/50"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          Despliegue GCP
        </button>
      </div>

      <div className="p-6 bg-slate-950 overflow-auto max-h-[520px]">
        <pre className="text-xs font-mono text-emerald-300/90 leading-relaxed whitespace-pre-wrap">
          {filesContent[selectedFile]}
        </pre>
      </div>
    </div>
  );
};
