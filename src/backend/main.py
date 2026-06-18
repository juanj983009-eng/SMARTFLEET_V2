import os
import logging
from datetime import datetime
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from cassandra.cluster import Cluster
from pymongo import MongoClient
from pyspark.sql import SparkSession

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')

app = FastAPI(title="SMARTFLEET API Gateway", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Inicialización diferida del motor Spark bajo demanda
spark = None
def get_spark_session():
    global spark
    if spark is None:
        try:
            spark = SparkSession.builder \
                .appName("SmartFleetAnalyticsEngine") \
                .master("local[*]") \
                .config("spark.driver.memory", "512m") \
                .getOrCreate()
            logging.info("Motor Apache Spark acoplado exitosamente.")
        except Exception as e:
            logging.error(f"Spark en modo pasivo para desarrollo local: {e}")
    return spark

CASSANDRA_HOST = os.getenv("CASSANDRA_HOST", "cassandra_fleet")
MONGO_URI = os.getenv("MONGO_URI", "mongodb://juan_admin:MongoFleetSecure2026!@mongo_fleet:27017/?authSource=admin")

class TelemetryAlert(BaseModel):
    camion_id: str
    latitud: float
    longitud: float
    velocidad: float
    combustible: float

class TelemetryRepository:
    def __init__(self, cassandra_host: str, mongo_uri: str):
        self.cassandra_host = cassandra_host
        self.mongo_uri = mongo_uri

    def get_latest_telemetry(self, camion_id: str):
        try:
            cluster = Cluster([self.cassandra_host])
            session = cluster.connect('smartfleet_keyspace')
            query = "SELECT * FROM telemetry WHERE camion_id = %s LIMIT 1"
            row = session.execute(query, [camion_id]).one()
            cluster.shutdown()
            return row
        except Exception as e:
            logging.error(f"Error consultando Cassandra: {e}")
            raise e

    def get_fleet_telemetry(self, camion_ids: list):
        try:
            cluster = Cluster([self.cassandra_host])
            session = cluster.connect('smartfleet_keyspace')
            
            # Utilizar PER PARTITION LIMIT 1 nativo de Cassandra 4.x para recuperar
            # el estado más reciente de cada camión en un único viaje a la base de datos.
            placeholders = ", ".join(["%s"] * len(camion_ids))
            query = f"SELECT * FROM telemetry WHERE camion_id IN ({placeholders}) PER PARTITION LIMIT 1"
            rows = session.execute(query, camion_ids)
            
            results = []
            for row in rows:
                results.append({
                    "camion_id": row.camion_id,
                    "timestamp": row.timestamp,
                    "latitud": row.latitud,
                    "longitud": row.longitud,
                    "velocidad": row.velocidad,
                    "combustible": row.combustible
                })
            cluster.shutdown()
            return results
        except Exception as e:
            logging.error(f"Error consultando flota en Cassandra: {e}")
            raise e

    def save_alert(self, alert_doc: dict):
        try:
            client = MongoClient(self.mongo_uri)
            db = client.smartfleet_db
            result = db.alerts_log.insert_one(alert_doc)
            client.close()
            return str(result.inserted_id)
        except Exception as e:
            logging.error(f"Error guardando alerta en MongoDB: {e}")
            raise e

class AnalyticsEngine:
    def __init__(self, spark_session_factory):
        self.spark_session_factory = spark_session_factory
        self.umbral_velocidad = 80.0
        self.umbral_combustible = 15.0

    def analyze_telemetry(self, camion_id: str, velocidad: float, combustible: float) -> list:
        alertas = []
        spark_session = self.spark_session_factory()
        
        if spark_session:
            try:
                schema = ["camion_id", "velocidad", "combustible"]
                data = [(camion_id, float(velocidad), float(combustible))]
                df = spark_session.createDataFrame(data, schema)
                
                # Análisis con Spark SQL/DataFrame
                overspeed_count = df.filter(df.velocidad > self.umbral_velocidad).count()
                low_fuel_count = df.filter(df.combustible < self.umbral_combustible).count()
                
                if overspeed_count > 0:
                    alertas.append("Exceso de velocidad detectado")
                if low_fuel_count > 0:
                    alertas.append("Combustible crítico")
            except Exception as e:
                logging.error(f"Error procesando DataFrame en Spark: {e}. Usando fallback local.")
                self._fallback_analysis(velocidad, combustible, alertas)
        else:
            self._fallback_analysis(velocidad, combustible, alertas)
            
        return alertas

    def _fallback_analysis(self, velocidad: float, combustible: float, alertas: list):
        if velocidad > self.umbral_velocidad:
            alertas.append("Exceso de velocidad detectado")
        if combustible < self.umbral_combustible:
            alertas.append("Combustible crítico")

repo = TelemetryRepository(CASSANDRA_HOST, MONGO_URI)
analytics = AnalyticsEngine(get_spark_session)

@app.get("/health")
def health_check():
    return {"status": "healthy", "infrastructure": "SMARTFLEET_V2"}

@app.get("/api/v2/fleet")
def get_fleet_status():
    try:
        camion_ids = ["CAM-001", "CAM-002", "CAM-003"]
        fleet_data = repo.get_fleet_telemetry(camion_ids)
        return fleet_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Falla al recuperar datos de flota: {str(e)}")

@app.get("/api/v2/telemetry/{camion_id}")
def get_live_telemetry(camion_id: str):
    try:
        row = repo.get_latest_telemetry(camion_id)
        if not row:
            raise HTTPException(status_code=404, detail="Métrica de camión no encontrada")
            
        return {
            "camion_id": row.camion_id,
            "timestamp": row.timestamp,
            "latitud": row.latitud,
            "longitud": row.longitud,
            "velocidad": row.velocidad,
            "combustible": row.combustible
        }
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Falla en Cassandra clúster: {str(e)}")

@app.post("/api/v2/alerts")
def register_alert(alert: TelemetryAlert):
    try:
        alert_dict = alert.model_dump()
        alert_dict["timestamp"] = datetime.utcnow()
        inserted_id = repo.save_alert(alert_dict)
        return {"status": "alert_logged", "id": inserted_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Falla en MongoDB datamart: {str(e)}")

@app.get("/api/v2/analyze/{camion_id}")
def analyze_telemetry_endpoint(camion_id: str):
    # 1. Obtener dato actual usando el repositorio
    try:
        row = repo.get_latest_telemetry(camion_id)
        if not row:
            raise HTTPException(status_code=404, detail="Métrica de camión no encontrada en Cassandra")
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Falla al conectar a Cassandra: {str(e)}")
        
    # 2. Ejecutar lógica de análisis Spark-Logic
    try:
        alertas = analytics.analyze_telemetry(row.camion_id, row.velocidad, row.combustible)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error en motor analítico Spark: {str(e)}")
        
    # 3. Persistencia en MongoDB si hay alertas
    if alertas:
        try:
            alert_doc = {
                "camion_id": row.camion_id,
                "timestamp": datetime.utcnow(),
                "alertas": alertas,
                "datos_crudos": {
                    "camion_id": row.camion_id,
                    "timestamp": row.timestamp,
                    "latitud": row.latitud,
                    "longitud": row.longitud,
                    "velocidad": row.velocidad,
                    "combustible": row.combustible
                }
            }
            repo.save_alert(alert_doc)
            return {"status": "alerta_generada", "eventos": alertas}
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Falla en persistencia de alertas: {str(e)}")
            
    return {"status": "normal", "eventos": []}
