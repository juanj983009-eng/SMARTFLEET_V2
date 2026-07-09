import logging
import asyncio

def _exec_select_one(session, query, params):
    return session.execute(query, params).one()

def _exec_select_all(session, query, params):
    return session.execute(query, params)

class TelemetryRepository:
    def __init__(self, cassandra_session, mongo_db, pg_pool):
        self.cassandra_session = cassandra_session
        self.mongo_db = mongo_db
        self.pg_pool = pg_pool

    async def vehicle_exists(self, camion_id: str) -> bool:
        try:
            async with self.pg_pool.acquire() as conn:
                val = await conn.fetchval("SELECT 1 FROM vehiculos WHERE camion_id = $1", camion_id)
                return val is not None
        except Exception as e:
            logging.error(f"Error verificando vehículo en Postgres: {e}")
            raise e

    async def get_active_vehicles(self) -> list:
        try:
            async with self.pg_pool.acquire() as conn:
                rows = await conn.fetch("SELECT camion_id FROM vehiculos")
                return [row["camion_id"] for row in rows]
        except Exception as e:
            logging.error(f"Error consultando vehículos activos en Postgres: {e}")
            raise e

    async def get_vehicle_thresholds(self, camion_id: str):
        try:
            async with self.pg_pool.acquire() as conn:
                row = await conn.fetchrow("""
                    SELECT velocidad_maxima, ralentí_maximo_minutos, temperatura_maxima_refrigerante 
                    FROM umbrales_operacionales 
                    WHERE vehiculo_id = $1
                """, camion_id)
                return row
        except Exception as e:
            logging.error(f"Error consultando umbrales en Postgres: {e}")
            raise e

    async def get_latest_telemetry(self, camion_id: str):
        try:
            loop = asyncio.get_running_loop()
            query = "SELECT * FROM telemetry WHERE camion_id = %s LIMIT 1"
            row = await loop.run_in_executor(None, _exec_select_one, self.cassandra_session, query, [camion_id])
            return row
        except Exception as e:
            logging.error(f"Error consultando Cassandra: {e}")
            raise e

    async def get_latest_telemetries(self, camion_id: str, limit: int = 100):
        try:
            loop = asyncio.get_running_loop()
            query = "SELECT * FROM telemetry WHERE camion_id = %s LIMIT %s"
            rows = await loop.run_in_executor(None, _exec_select_all, self.cassandra_session, query, [camion_id, limit])
            return list(rows)
        except Exception as e:
            logging.error(f"Error consultando historial en Cassandra: {e}")
            raise e

    async def get_fleet_telemetry(self, camion_ids: list):
        try:
            if not camion_ids:
                return []
            loop = asyncio.get_running_loop()
            placeholders = ", ".join(["%s"] * len(camion_ids))
            query = f"SELECT * FROM telemetry WHERE camion_id IN ({placeholders}) PER PARTITION LIMIT 1"
            rows = await loop.run_in_executor(None, _exec_select_all, self.cassandra_session, query, camion_ids)
            
            results = []
            for row in rows:
                results.append({
                    "camion_id": row.camion_id,
                    "timestamp": row.timestamp,
                    "latitud": row.latitud,
                    "longitud": row.longitud,
                    "velocidad": row.velocidad,
                    "combustible": row.combustible,
                    "rpm": getattr(row, "rpm", 0.0),
                    "temperatura": getattr(row, "temperatura", 0.0)
                })
            return results
        except Exception as e:
            logging.error(f"Error consultando flota en Cassandra: {e}")
            raise e

    async def save_alert(self, alert_doc: dict):
        try:
            result = await self.mongo_db.alerts_log.insert_one(alert_doc)
            return str(result.inserted_id)
        except Exception as e:
            logging.error(f"Error guardando alerta en MongoDB: {e}")
            raise e

    async def save_telemetry(self, telemetry_dict: dict):
        try:
            loop = asyncio.get_running_loop()
            query = """
                INSERT INTO telemetry (camion_id, timestamp, latitud, longitud, velocidad, combustible, rpm, temperatura)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """
            await loop.run_in_executor(
                None,
                self.cassandra_session.execute,
                query,
                (
                    telemetry_dict["camion_id"],
                    telemetry_dict["timestamp"],
                    telemetry_dict["latitud"],
                    telemetry_dict["longitud"],
                    telemetry_dict["velocidad"],
                    telemetry_dict["combustible"],
                    telemetry_dict["rpm"],
                    telemetry_dict["temperatura"]
                )
            )
        except Exception as e:
            logging.error(f"Error guardando telemetría en Cassandra: {e}")
            raise e
