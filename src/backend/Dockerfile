FROM python:3.10-slim

WORKDIR /app

# Instalar dependencias esenciales del sistema sin dependencias de compilación complejas
RUN apt-get update && apt-get install -y --no-install-recommends procps && rm -rf /var/lib/apt/lists/*

# Copiar requerimientos usando el contexto correcto de la raíz
COPY src/backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "src.backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
