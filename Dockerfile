# ==============================================================================
# AgroInteligencia RD - Backend FastAPI para Google Cloud Run
# Base: Python 3.11-slim (imagen optimizada y ligera)
# ==============================================================================

FROM python:3.11-slim AS base

# Variables de entorno para optimización de ejecución en Python y Cloud Run
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    PORT=8080

# Directorio de trabajo
WORKDIR /app

# Instalar dependencias esenciales del sistema y limpiar caché
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        curl \
        ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Optimización de caché de capas: copiar e instalar dependencias primero
COPY requirements.txt .

RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copiar el código fuente del backend
COPY main.py .

# Seguridad: Ejecución con usuario sin privilegios (Recomendación CIS & Google Cloud)
RUN groupadd -g 10001 appgroup && \
    useradd -u 10001 -g appgroup -s /bin/bash -m appuser && \
    chown -R appuser:appgroup /app

USER appuser

# Exponer el puerto estándar de Cloud Run
EXPOSE 8080

# Verificación de salud interna del contenedor
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:${PORT}/api/health || exit 1

# Comando de ejecución con soporte para la variable PORT de Cloud Run
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080} --workers 1 --proxy-headers"]
