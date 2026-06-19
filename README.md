# SMARTFLEET PRO // Real-Time Telemetry & Port Logistics Control Suite

> Misión: Monitoreo situacional de baja latencia para el corredor logístico del Puerto del Callao y Lima, Perú, optimizando la toma de decisiones y garantizando la integridad operacional y eficiencia en la cadena de suministro en tiempo real.

---

## Core Features (Especificaciones del HUD)

1. **Interfaz táctica de alta densidad (True Black / Charcoal Industrial)**:
   Diseñada específicamente para entornos de control operacional continuo (24/7). Utiliza una paleta cromática de alto contraste atenuado en tonos grises industriales y negro profundo para mitigar la fatiga visual del operador durante turnos prolongados.

2. **Monitoreo georreferenciado en tiempo real (Leaflet.js)**:
   Integración interactiva con mapas cartográficos vectoriales mediante `react-leaflet`. Permite el posicionamiento geográfico de precisión y el trazado de rutas activas de las unidades móviles en el corredor del Callao y Lima.

3. **Gráficos de telemetría inercial y operacional (Recharts)**:
   Visualización bidireccional y reactiva de telemetría crítica en tiempo real, incluyendo métricas clave como Velocidad (km/h), RPM, Temperatura y Nivel de Combustible. Integra líneas de umbral crítico paramétricas (por ejemplo, límite de velocidad a 80.0 km/h) para alertar visualmente desviaciones operacionales.

4. **Selector de unidades reactivo (Custom Dropdown)**:
   Controlador de selección de unidades mediante dropdown customizado e integrado al estado global de la aplicación (`useState`), garantizando transiciones de datos fluidas y actualizaciones sincrónicas en los paneles informativos y cartográficos.

5. **Barra de estado técnica inferior (Footer Status Bar)**:
   Módulo de diagnóstico en tiempo real que reporta métricas de salud del sistema, incluyendo:
   - Latencia de la API (en milisegundos).
   - Intervalo de refresco o ciclo de datos configurado (fijo en 3s).
   - Indicador de integridad y conectividad de la señal.

---

## Arquitectura de Software y Stack Tecnológico

El ecosistema de SMARTFLEET PRO implementa un esquema de arquitectura desacoplada para garantizar la escalabilidad horizontal y la persistencia políglota de los datos.

### 1. Frontend
- **React (Vite)**: Framework de desarrollo ágil para renderizado eficiente del DOM mediante componentes declarativos.
- **Tailwind CSS**: Framework de diseño de bajo nivel (utility-first) para asegurar consistencia estética bajo el esquema de color táctico.
- **Recharts**: Librería de visualización de gráficos optimizada para React para representar streams de datos telemetriles.
- **React-Leaflet**: Abstracción de Leaflet.js para interactividad cartográfica fluida.

### 2. Backend y Procesamiento Analítico
- **FastAPI (Python)**: Framework asíncrono de alto rendimiento (ASGI) para la exposición de endpoints RESTful con documentación automática de Open API.
- **Apache Spark (PySpark)**: Motor analítico integrado para el procesamiento e inferencia analítica compleja de las telemetrías bajo demanda (con fallback local).
- **Persistencia Políglota**:
  - **Apache Cassandra 4.1**: Base de datos NoSQL columnar y distribuida, optimizada para la escritura de alto rendimiento de series temporales de telemetría (`PRIMARY KEY (camion_id, timestamp)` con ordenación descendente).
  - **MongoDB 6.0**: Base de datos de documentos para el registro estructurado de alertas generadas por el motor de reglas analítico.
  - **PostgreSQL 15**: Motor relacional robusto orientado a la persistencia del catálogo maestro de unidades y metadatos del sistema.

### 3. Infraestructura
- **Docker & Docker Compose**: Contenedores estandarizados para asegurar entornos aislados de desarrollo, pruebas e implantación en producción.

---

## Estructura del Proyecto (Clean Architecture)

El repositorio está organizado siguiendo patrones de arquitectura limpia, asegurando un desacoplamiento claro entre la capa de presentación, la lógica de negocio, el motor analítico y la persistencia de datos.

```
SMARTFLEET_V2/
├── .env                          # Configuración de variables de entorno globales
├── .gitignore                    # Exclusiones de control de versiones
├── docker-compose.yml            # Orquestación de infraestructura de servicios
└── src/
    ├── backend/                  # Capa de Servicio API e Ingesta de Datos
    │   ├── Dockerfile            # Configuración de contenedor FastAPI
    │   ├── main.py               # API Gateway, repositorios de datos y motor analítico Spark
    │   └── requirements.txt      # Dependencias de Python backend
    ├── frontend/                 # Capa de Presentación (HUD Táctico)
    │   ├── package.json          # Gestión de dependencias npm
    │   ├── index.html            # Punto de entrada HTML5
    │   ├── src/
    │   │   ├── main.jsx          # Punto de entrada de React
    │   │   ├── App.jsx           # Componente base
    │   │   ├── index.css         # Directivas de diseño de Tailwind CSS
    │   │   └── components/       # Componentes reusables de interfaz de usuario
    │   │       └── LiveTelemetryDashboard.jsx # Panel principal del HUD
    │   └── tailwind.config.js    # Configuración del motor de estilos
    └── telemetry/                # Simulador de Telemetría e Ingesta Sintética
        ├── Dockerfile            # Configuración de contenedor del simulador
        └── simulator.py          # Script de streaming inercial hacia Cassandra
```

---

## Guía de Despliegue en Producción (Quick Start)

Siga las siguientes instrucciones para clonar, configurar e iniciar el ecosistema de SMARTFLEET PRO en su infraestructura local o servidores de producción.

### Prerrequisitos

Asegúrese de contar con las siguientes herramientas instaladas en su sistema:
- Git
- Docker (versión 20.10.0 o superior)
- Docker Compose (versión 2.0.0 o superior)

### Paso 1: Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd SMARTFLEET_V2
```

### Paso 2: Configurar variables de entorno

Cree un archivo `.env` en la raíz del proyecto basándose en los parámetros de base de datos definidos en el entorno:

```env
POSTGRES_USER=juan_admin
POSTGRES_PASSWORD=SmartFleetSecure2026!
POSTGRES_DB=smartfleet_db
MONGO_INITDB_ROOT_USERNAME=juan_admin
MONGO_INITDB_ROOT_PASSWORD=MongoFleetSecure2026!
PYTHONUNBUFFERED=1
```

### Paso 3: Inicializar la Suite Completa

Ejecute el comando de orquestación de Docker Compose. Este comando se encargará de construir las imágenes locales del Backend y el Simulador, descargar las imágenes de bases de datos desde Docker Hub, configurar las redes virtuales internas y arrancar los servicios en el orden correcto:

```bash
docker-compose up --build
```

### Paso 4: Verificación de Servicios

Una vez que los contenedores reporten un estado saludable:
- **API Gateway (FastAPI)** estará expuesta y disponible en: `http://localhost:8000`
- **Dashboard de Salud (Healthcheck)**: `http://localhost:8000/health`
- **Persistencia NoSQL (Cassandra)** estará escuchando en el puerto `9042`.
- **Persistencia NoSQL (MongoDB)** estará escuchando en el puerto `27017`.
- **Base de Datos Transaccional (PostgreSQL)** estará disponible en el puerto `5432`.
- **Simulador de Telemetría** iniciará automáticamente el flujo inercial hacia Cassandra para los dispositivos parametrizados (`CAM-001`, `CAM-002`, `CAM-003`).

---

## Filosofía de Desarrollo

El desarrollo de SMARTFLEET PRO se rige bajo estrictos estándares de ingeniería de software orientados a la robustez, mantenibilidad y optimización de recursos:

1. **Clean Code (Código Limpio)**:
   Estructuración legible y modular que facilita el entendimiento inmediato de las responsabilidades de cada módulo de código, reduciendo la fricción para futuros desarrolladores y simplificando el debugging.

2. **Principios SOLID**:
   - **Responsabilidad Única (SRP)**: El API Gateway delega la lógica de negocio al motor analítico y la persistencia a repositorios desacoplados.
   - **Abierto/Cerrado (OCP)**: El simulador y el motor de análisis admiten la incorporación de nuevos camiones o reglas sin modificar la estructura del core operacional.
   - **Inyección de Dependencias (DIP)**: El motor analítico recibe la factoría de la sesión de Spark dinámicamente, posibilitando pruebas unitarias ágiles.

3. **Mentalidad Lean Six Sigma aplicada a Datos**:
   - **Eliminación del Desperdicio (Muda)**: Reducción del tráfico en red y consumo de CPU mediante el uso de la cláusula nativa de Cassandra `PER PARTITION LIMIT 1` para la lectura consolidada de flotas, evitando subconsultas redundantes e iteraciones innecesarias en el servidor de aplicación.
   - **Variabilidad Controlada**: Normalización de la velocidad del ciclo de datos (3s) y estructura predictiva del payload inercial para reducir el ruido en el procesamiento analítico distribuido.
