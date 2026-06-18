import time
import os
import random
import logging
from datetime import datetime
from cassandra.cluster import Cluster
from cassandra.cluster import NoHostAvailable

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')

CASSANDRA_HOST = os.getenv("CASSANDRA_HOST", "cassandra_fleet")

while True:
    try:
        logging.info(f"Intentando conectar al clúster de Cassandra en: {CASSANDRA_HOST}")
        cluster = Cluster([CASSANDRA_HOST])
        session = cluster.connect()
        # Crear keyspace si no existe
        session.execute("""
            CREATE KEYSPACE IF NOT EXISTS smartfleet_keyspace 
            WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};
        """)
        session.set_keyspace('smartfleet_keyspace')
        # Crear tabla si no existe
        session.execute("""
            CREATE TABLE IF NOT EXISTS telemetry (
                camion_id text,
                timestamp timestamp,
                latitud float,
                longitud float,
                velocidad float,
                combustible float,
                PRIMARY KEY (camion_id, timestamp)
            ) WITH CLUSTERING ORDER BY (timestamp DESC);
        """)
        logging.info("Conexión exitosa y esquema verificado en Cassandra.")
        break
    except (NoHostAvailable, Exception) as e:
        logging.warning(f"Cassandra ausente o inicializándose. Reintentando en 5 segundos... Detalle: {e}")
        time.sleep(5)

if __name__ == "__main__":
    camiones = ["CAM-001", "CAM-002", "CAM-003"]
    lat_base = -12.0266
    lng_base = -76.9111
    logging.info("Iniciando streaming inercial de telemetría...")
    while True:
        for camion in camiones:
            current_time = datetime.now()
            lat_base += random.uniform(-0.0002, 0.0002)
            lng_base += random.uniform(-0.0002, 0.0002)
            velocidad = random.uniform(20.0, 65.0)
            combustible = random.uniform(40.0, 95.0)
            query = """
                INSERT INTO telemetry (camion_id, timestamp, latitud, longitud, velocidad, combustible)
                VALUES (%s, %s, %s, %s, %s, %s)
            """
            try:
                session.execute(query, (camion, current_time, lat_base, lng_base, velocidad, combustible))
                logging.info(f"[{camion}] Datos enviados: Lat {lat_base:.4f} | Lng {lng_base:.4f}")
            except Exception as e:
                logging.error(f"Falla en la inserción: {e}")
        time.sleep(1)
