import logging
import asyncio
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI
from cassandra.cluster import Cluster
from motor.motor_asyncio import AsyncIOMotorClient
import asyncpg
from src.backend.app.core.config import settings

# ─────────────────────────────────────────────────────────────────────────────
# Helper: seed PostgreSQL master data (called after pool is ready)
# ─────────────────────────────────────────────────────────────────────────────
async def _seed_postgres(pg_pool):
    """Create DDL and insert seed data into PostgreSQL."""
    try:
        async with pg_pool.acquire() as conn:
            await conn.execute("""
                CREATE TABLE IF NOT EXISTS conductores (
                    id SERIAL PRIMARY KEY,
                    nombre VARCHAR(100) NOT NULL,
                    licencia VARCHAR(50) UNIQUE NOT NULL,
                    telefono VARCHAR(30)
                );
            """)
            await conn.execute("""
                CREATE TABLE IF NOT EXISTS vehiculos (
                    camion_id VARCHAR(50) PRIMARY KEY,
                    placa VARCHAR(20) UNIQUE NOT NULL,
                    conductor_id INT REFERENCES conductores(id) ON DELETE SET NULL,
                    ruta_asignada VARCHAR(100)
                );
            """)
            await conn.execute("""
                CREATE TABLE IF NOT EXISTS umbrales_operacionales (
                    vehiculo_id VARCHAR(50) PRIMARY KEY REFERENCES vehiculos(camion_id) ON DELETE CASCADE,
                    velocidad_maxima DOUBLE PRECISION NOT NULL,
                    ralenti_maximo_minutos INT,
                    temperatura_maxima_refrigerante DOUBLE PRECISION
                );
            """)
            logging.info("Tablas de datos maestros en PostgreSQL creadas y/o verificadas.")

            conductores_count = await conn.fetchval("SELECT COUNT(*) FROM conductores")
            if conductores_count < 10:
                logging.info("Insertando datos semilla de conductores...")
                await conn.execute("TRUNCATE conductores CASCADE;")
                await conn.execute("""
                    INSERT INTO conductores (nombre, licencia, telefono) VALUES
                    ('Diego Morales',   'LIC-000001', '+14155550001'),
                    ('Tom\u00e1s Okafor',    'LIC-000002', '+14155550002'),
                    ('Priya Nair',       'LIC-000003', '+14155550003'),
                    ('Sven Lindqvist',  'LIC-000004', '+14155550004'),
                    ('Marcus Chen',     'LIC-000005', '+14155550005'),
                    ('Amara Diallo',    'LIC-000006', '+14155550006'),
                    ('Yuki Tanaka',     'LIC-000007', '+14155550007'),
                    ('Felix Abebe',     'LIC-000008', '+14155550008'),
                    ('Nadia Volkov',    'LIC-000009', '+14155550009'),
                    ('Carlos Reyes',    'LIC-000010', '+14155550010');
                """)

            vehiculos_count = await conn.fetchval("SELECT COUNT(*) FROM vehiculos")
            if vehiculos_count < 10:
                logging.info("Insertando datos semilla de veh\u00edculos...")
                await conn.execute("TRUNCATE vehiculos CASCADE;")
                cond_rows = await conn.fetch("SELECT id FROM conductores ORDER BY id ASC")
                cond_ids = [r["id"] for r in cond_rows]
                await conn.execute(f"""
                    INSERT INTO vehiculos (camion_id, placa, conductor_id, ruta_asignada) VALUES
                    ('CAM-001', 'TRK-7701', {cond_ids[0]}, 'ROUTE-SF-A'),
                    ('CAM-002', 'TRK-7702', {cond_ids[1]}, 'ROUTE-SF-B'),
                    ('CAM-003', 'TRK-7703', {cond_ids[2]}, 'ROUTE-SF-C'),
                    ('CAM-004', 'TRK-7704', {cond_ids[3]}, 'ROUTE-SF-D'),
                    ('CAM-005', 'TRK-7705', {cond_ids[4]}, 'ROUTE-SF-E'),
                    ('CAM-006', 'TRK-7706', {cond_ids[5]}, 'ROUTE-SF-F'),
                    ('CAM-007', 'TRK-7707', {cond_ids[6]}, 'ROUTE-SF-G'),
                    ('CAM-008', 'TRK-7708', {cond_ids[7]}, 'ROUTE-SF-H'),
                    ('CAM-009', 'TRK-7709', {cond_ids[8]}, 'ROUTE-SF-I'),
                    ('CAM-010', 'TRK-7710', {cond_ids[9]}, 'ROUTE-SF-J');
                """)

            umbrales_count = await conn.fetchval("SELECT COUNT(*) FROM umbrales_operacionales")
            if umbrales_count < 10:
                logging.info("Insertando datos semilla de umbrales operacionales...")
                await conn.execute("TRUNCATE umbrales_operacionales CASCADE;")
                await conn.execute("""
                    INSERT INTO umbrales_operacionales
                        (vehiculo_id, velocidad_maxima, ralenti_maximo_minutos, temperatura_maxima_refrigerante)
                    VALUES
                        ('CAM-001', 80.0, 5, 95.0), ('CAM-002', 80.0, 5, 90.0),
                        ('CAM-003', 80.0, 5, 95.0), ('CAM-004', 80.0, 5, 95.0),
                        ('CAM-005', 80.0, 5, 90.0), ('CAM-006', 80.0, 5, 95.0),
                        ('CAM-007', 80.0, 5, 95.0), ('CAM-008', 80.0, 5, 90.0),
                        ('CAM-009', 80.0, 5, 95.0), ('CAM-010', 80.0, 5, 95.0);
                """)
            logging.info("Datos semilla de PostgreSQL insertados correctamente.")
    except Exception as e:
        logging.error(f"Error al inicializar esquema/semillas de PostgreSQL: {e}")


async def _postgres_reconnect_loop(app: FastAPI):
    """
    Background task: keeps retrying PostgreSQL until it connects.
    Called when the initial connection attempt in lifespan fails entirely.
    Once connected, seeds tables and attaches the pool to app.state.
    """
    retry = 0
    while True:
        retry += 1
        try:
            logging.info(f"[BG] Reintentando conexi\u00f3n a PostgreSQL (intento {retry})...")
            pg_pool = await asyncpg.create_pool(
                user=settings.POSTGRES_USER,
                password=settings.POSTGRES_PASSWORD,
                database=settings.POSTGRES_DB,
                host=settings.POSTGRES_HOST,
                port=settings.POSTGRES_PORT,
                min_size=2,
                max_size=10,
            )
            async with pg_pool.acquire() as conn:
                await conn.execute("SELECT 1")
            app.state.pg_pool = pg_pool
            logging.info("[BG] Pool de PostgreSQL establecido en segundo plano exitosamente.")
            await _seed_postgres(pg_pool)
            return   # done — stop the loop
        except Exception as e:
            logging.warning(f"[BG] PostgreSQL a\u00fan no disponible: {e}. Reintentando en 5s...")
            await asyncio.sleep(5)


# ─────────────────────────────────────────────────────────────────────────────
# Helper: initialize Cassandra keyspace + schema (idempotent, sync via executor)
# ─────────────────────────────────────────────────────────────────────────────
def _cassandra_init_schema(session) -> None:
    """Create keyspace, table and hot-patch missing columns (blocking/sync)."""
    session.execute("""
        CREATE KEYSPACE IF NOT EXISTS fleet_telemetry
        WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};
    """)
    session.set_keyspace('fleet_telemetry')
    session.execute("""
        CREATE TABLE IF NOT EXISTS telemetry (
            camion_id  text,
            timestamp  timestamp,
            latitud    float,
            longitud   float,
            velocidad  float,
            combustible float,
            rpm        double,
            temperatura double,
            PRIMARY KEY (camion_id, timestamp)
        ) WITH CLUSTERING ORDER BY (timestamp DESC);
    """)
    # Hot-patch: ensure optional columns exist (idempotent)
    for col_name in ["rpm", "temperatura"]:
        for attempt in range(5):
            try:
                session.execute(f"ALTER TABLE telemetry ADD {col_name} double;")
                logging.info(f"Columna '{col_name}' parchada (double) con éxito en telemetry.")
                break
            except Exception as exc:
                err_msg = str(exc)
                if any(k in err_msg for k in ("conflicts", "already exists", "Duplicate column")):
                    logging.info(f"Columna '{col_name}' ya existe en el esquema de telemetry.")
                    break
                logging.warning(f"Falla al parchar columna '{col_name}' (intento {attempt+1}/5): {err_msg}")
                time.sleep(2)
        else:
            logging.error(f"No se pudo agregar la columna '{col_name}' después de 5 intentos.")


async def _cassandra_reconnect_loop(app: FastAPI) -> None:
    """
    Background task: keeps retrying Cassandra every 5 s until it connects.
    Called when the initial connection attempt in lifespan fails entirely.
    Once connected, initialises keyspace + schema and attaches the session
    to app.state so that endpoints can start using it transparently.
    """
    retry = 0
    while True:
        retry += 1
        cassandra_cluster = None
        try:
            logging.info(
                f"[BG-Cassandra] Reintentando conexión a {settings.CASSANDRA_HOST} "
                f"(intento {retry})..."
            )
            loop = asyncio.get_event_loop()
            # Cluster.connect() is blocking — run it in the default thread-pool
            # so we don't block the event loop.
            cassandra_cluster = Cluster([settings.CASSANDRA_HOST])
            cassandra_session = await loop.run_in_executor(
                None, cassandra_cluster.connect
            )
            # Initialise schema (also blocking)
            await loop.run_in_executor(None, _cassandra_init_schema, cassandra_session)

            app.state.cassandra_cluster = cassandra_cluster
            app.state.cassandra_session = cassandra_session
            logging.info(
                "[BG-Cassandra] Conexión y esquema de Cassandra establecidos en segundo plano."
            )
            return  # success — exit the loop
        except Exception as exc:
            logging.warning(
                f"[BG-Cassandra] Cassandra aún no disponible: {exc}. Reintentando en 5s..."
            )
            if cassandra_cluster:
                try:
                    cassandra_cluster.shutdown()
                except Exception:
                    pass
            await asyncio.sleep(5)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 1. Conexión a Cassandra — NO-FATAL con reconexión en background
    #    Si Cassandra tarda en levantar, la API arranca limpia y el loop
    #    de background conecta en cuanto el servicio esté disponible.
    cassandra_connected = False
    cassandra_cluster = None
    loop = asyncio.get_event_loop()
    for i in range(5):
        try:
            logging.info(
                f"Conectando al clúster de Cassandra en: {settings.CASSANDRA_HOST} "
                f"(Intento {i+1}/5)"
            )
            cassandra_cluster = Cluster([settings.CASSANDRA_HOST])
            # connect() es bloqueante — ejecutar en thread-pool para no bloquear el event loop
            cassandra_session = await loop.run_in_executor(
                None, cassandra_cluster.connect
            )
            await loop.run_in_executor(None, _cassandra_init_schema, cassandra_session)
            app.state.cassandra_cluster = cassandra_cluster
            app.state.cassandra_session = cassandra_session
            logging.info("Conexión y esquema de Cassandra asegurados exitosamente.")
            cassandra_connected = True
            break
        except Exception as e:
            logging.warning(f"Cassandra no disponible (intento {i+1}/5). Reintentando en 3s... Detalle: {e}")
            if cassandra_cluster:
                try:
                    cassandra_cluster.shutdown()
                except Exception:
                    pass
            await asyncio.sleep(3)

    if not cassandra_connected:
        # API arranca sin Cassandra — el loop de background reconectará
        logging.error(
            "Cassandra no pudo conectarse tras 5 intentos. "
            "La API continuará arrancando. Lanzando tarea de reconexión en background..."
        )
        app.state.cassandra_cluster = None
        app.state.cassandra_session = None
        asyncio.create_task(_cassandra_reconnect_loop(app))

    # 2. Conexión persistente a MongoDB con driver asíncrono Motor y verificación de salud
    mongo_client = None
    for i in range(10):
        try:
            logging.info("Conectando al clúster de MongoDB...")
            mongo_client = AsyncIOMotorClient(settings.MONGO_URI)
            # Validar conexión mediante ping
            await mongo_client.admin.command('ping')
            app.state.mongo_client = mongo_client
            app.state.mongo_db = mongo_client.smartfleet_db
            logging.info("Conexión asíncrona a MongoDB establecida de forma persistente.")
            break
        except Exception as e:
            logging.warning(f"MongoDB no disponible. Reintentando en 3 segundos... Detalle: {e}")
            await asyncio.sleep(3)
    else:
        logging.error("Falla crítica de infraestructura: No se pudo conectar a MongoDB.")
        raise RuntimeError("MongoDB no disponible.")

    # 3. Conexión persistente a PostgreSQL — NO-FATAL con reconexión en background
    pg_pool = None
    pg_connected = False
    for i in range(15):
        try:
            logging.info(f"Conectando al clúster de PostgreSQL en: {settings.POSTGRES_HOST} (Intento {i+1}/15)")
            pg_pool = await asyncpg.create_pool(
                user=settings.POSTGRES_USER,
                password=settings.POSTGRES_PASSWORD,
                database=settings.POSTGRES_DB,
                host=settings.POSTGRES_HOST,
                port=settings.POSTGRES_PORT,
                min_size=2,
                max_size=10,
            )
            async with pg_pool.acquire() as conn:
                await conn.execute("SELECT 1")
            app.state.pg_pool = pg_pool
            logging.info("Pool de conexiones a PostgreSQL (asyncpg) establecido de forma persistente.")
            await _seed_postgres(pg_pool)
            pg_connected = True
            break
        except Exception as e:
            logging.warning(f"PostgreSQL no disponible (intento {i+1}/15). Reintentando en 3s... Detalle: {e}")
            if pg_pool:
                try:
                    await pg_pool.close()
                except Exception:
                    pass
                pg_pool = None
            await asyncio.sleep(3)

    if not pg_connected:
        # API arranca sin PostgreSQL — el loop de background reconectará en cuanto el servicio esté listo
        logging.error(
            "PostgreSQL no pudo conectarse tras 15 intentos. "
            "La API continuará arrancando. Lanzando tarea de reconexion en background..."
        )
        app.state.pg_pool = None
        asyncio.create_task(_postgres_reconnect_loop(app))

    yield

    # 4. Shutdown ordenado de los pools de conexión
    logging.info("Liberando sockets y cerrando conexiones persistentes de bases de datos...")
    if hasattr(app.state, 'cassandra_cluster') and app.state.cassandra_cluster:
        try:
            app.state.cassandra_cluster.shutdown()
            logging.info("Pool de conexiones a Cassandra cerrado correctamente.")
        except Exception as e:
            logging.error(f"Error cerrando pool de Cassandra: {e}")

    if hasattr(app.state, 'mongo_client') and app.state.mongo_client:
        try:
            app.state.mongo_client.close()
            logging.info("Cliente asíncrono MongoDB (Motor) desconectado correctamente.")
        except Exception as e:
            logging.error(f"Error cerrando cliente MongoDB: {e}")

    if hasattr(app.state, 'pg_pool') and app.state.pg_pool:
        try:
            await app.state.pg_pool.close()
            logging.info("Pool de conexiones a PostgreSQL (asyncpg) cerrado correctamente.")
        except Exception as e:
            logging.error(f"Error cerrando pool de PostgreSQL: {e}")
