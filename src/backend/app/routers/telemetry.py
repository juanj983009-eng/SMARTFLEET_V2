import logging
import json
import asyncio
import traceback
import random
from datetime import datetime
from types import SimpleNamespace
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from src.backend.app.repositories.telemetry import TelemetryRepository
from src.backend.app.dependencies import get_repository
from src.backend.app.services.analytics import analytics
from src.backend.app.models.schemas import TelemetryAlert

router = APIRouter(prefix="/api/v2", tags=["telemetry"])

async def check_and_create_incident(camion_id: str, alertas: list, timestamp, telemetry_data, repo) -> str:
    if not alertas:
        return None
        
    alert_mapping = {
        "Estrés Térmico Crítico": {
            "type": "Thermal Stress Event",
            "severity": "critical",
            "detail": "Thermal Stress: Engine RPM > 2500 and Coolant Temp exceeded threshold",
            "peak": getattr(telemetry_data, "temperatura", 0.0) or getattr(telemetry_data, "temp", 0.0),
            "unit": "°C"
        },
        "Combustible crítico": {
            "type": "Low Fuel Alert",
            "severity": "critical",
            "detail": "Fuel level fell below safety threshold",
            "peak": getattr(telemetry_data, "combustible", 0.0) or getattr(telemetry_data, "fuel", 0.0),
            "unit": "%"
        },
        "Exceso de velocidad detectado": {
            "type": "Overspeed Event",
            "severity": "warning",
            "detail": "Vehicle exceeded the speed limit registered in PostgreSQL",
            "peak": getattr(telemetry_data, "velocidad", 0.0) or getattr(telemetry_data, "speed", 0.0),
            "unit": "km/h"
        },
        "Frenazo Brusco": {
            "type": "Harsh Braking Event",
            "severity": "warning",
            "detail": "Deceleration spike detected — possible collision avoidance",
            "peak": getattr(telemetry_data, "velocidad", 0.0) or getattr(telemetry_data, "speed", 0.0),
            "unit": "g-force"
        },
        "Ralentí Excesivo Detectado": {
            "type": "Extended Idle Event",
            "severity": "warning",
            "detail": "Engine idled for consecutive minutes outside permitted zone",
            "peak": getattr(telemetry_data, "rpm", 0.0),
            "unit": "RPM"
        }
    }

    matched_alert = None
    for a in alertas:
        if a in alert_mapping:
            matched_alert = alert_mapping[a]
            if matched_alert["severity"] == "critical":
                break
                
    if not matched_alert:
        return None

    incident_id = f"INC-{random.randint(1000, 9999)}"
    driver_name = "Unknown Driver"
    try:
        async with repo.pg_pool.acquire() as conn:
            row = await conn.fetchrow("""
                SELECT c.nombre 
                FROM conductores c 
                JOIN vehiculos v ON v.conductor_id = c.id 
                WHERE v.camion_id = $1
            """, camion_id)
            if row:
                driver_name = row["nombre"]
    except Exception as pg_err:
        logging.error(f"Falla al consultar conductor: {pg_err}")
    
    lat = getattr(telemetry_data, "latitud", 0.0) or getattr(telemetry_data, "lat", 0.0)
    lng = getattr(telemetry_data, "longitud", 0.0) or getattr(telemetry_data, "lng", 0.0)

    incident_doc = {
        "id": incident_id,
        "vehicle": camion_id,
        "driver": driver_name,
        "type": matched_alert["type"],
        "severity": matched_alert["severity"],
        "timestamp": timestamp.strftime("%Y-%m-%d %H:%M:%S") if isinstance(timestamp, datetime) else str(timestamp),
        "lat": lat,
        "lng": lng,
        "address": "Lombard St & Fillmore St, SF",
        "detail": matched_alert["detail"],
        "peakValue": f"{matched_alert['peak']:.1f}" if isinstance(matched_alert['peak'], (int, float)) else str(matched_alert['peak']),
        "unit": matched_alert["unit"]
    }
    
    try:
        await repo.mongo_db.incidents.insert_one(incident_doc)
        return incident_id
    except Exception as mongo_err:
        logging.error(f"Falla al persistir ticket de incidente: {mongo_err}")
    return None

@router.get("/telemetry/{camion_id}")
async def get_live_telemetry(camion_id: str, repo: TelemetryRepository = Depends(get_repository)):
    try:
        # Validar existencia del camión en PostgreSQL
        exists = await repo.vehicle_exists(camion_id)
        if not exists:
            raise HTTPException(status_code=404, detail="Vehículo no registrado en el catálogo maestro de PostgreSQL")

        row = await repo.get_latest_telemetry(camion_id)
        if not row:
            raise HTTPException(status_code=404, detail="Métrica de camión no encontrada")
            
        return {
            "camion_id": row.camion_id,
            "timestamp": row.timestamp,
            "latitud": row.latitud,
            "longitud": row.longitud,
            "velocidad": row.velocidad,
            "combustible": row.combustible,
            "rpm": getattr(row, "rpm", 0.0),
            "temperatura": getattr(row, "temperatura", 0.0)
        }
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Falla en Cassandra clúster: {str(e)}")

@router.get("/analyze/{camion_id}")
async def analyze_telemetry_endpoint(camion_id: str, repo: TelemetryRepository = Depends(get_repository)):
    # 1. Validar existencia del camión en PostgreSQL
    exists = await repo.vehicle_exists(camion_id)
    if not exists:
        raise HTTPException(status_code=404, detail="Vehículo no registrado en el catálogo maestro de PostgreSQL")

    # 2. Obtener historial reciente de telemetrías (Cassandra) para análisis temporal y diferencial
    try:
        history = await repo.get_latest_telemetries(camion_id, limit=100)
        if not history:
            raise HTTPException(status_code=404, detail="No se encontraron métricas de telemetría en Cassandra")
        current_telemetry = history[0]
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Falla al recuperar historial de Cassandra: {str(e)}")
        
    # 3. Obtener umbrales específicos del vehículo desde PostgreSQL
    try:
        thresholds = await repo.get_vehicle_thresholds(camion_id)
        thresholds_dict = dict(thresholds) if thresholds else None
    except Exception as e:
        logging.warning(f"Error consultando umbrales en PostgreSQL: {e}")
        thresholds_dict = None

    # 4. Ejecutar lógica de análisis de negocio en memoria (desacoplada de Spark)
    try:
        alertas = analytics.analyze_telemetry(
            current_telemetry=current_telemetry,
            previous_telemetries=history,
            thresholds=thresholds_dict
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error en motor analítico en memoria: {str(e)}")
        
    # 5. Persistencia automática en MongoDB si hay alertas identificadas
    if alertas:
        try:
            alert_doc = {
                "camion_id": current_telemetry.camion_id,
                "timestamp": datetime.utcnow(),
                "alertas": alertas,
                "datos_crudos": {
                    "camion_id": current_telemetry.camion_id,
                    "timestamp": current_telemetry.timestamp,
                    "latitud": current_telemetry.latitud,
                    "longitud": current_telemetry.longitud,
                    "velocidad": current_telemetry.velocidad,
                    "combustible": current_telemetry.combustible,
                    "rpm": getattr(current_telemetry, "rpm", 0.0),
                    "temperatura": getattr(current_telemetry, "temperatura", 0.0)
                }
            }
            incident_id = await check_and_create_incident(
                camion_id=current_telemetry.camion_id,
                alertas=alertas,
                timestamp=alert_doc["timestamp"],
                telemetry_data=current_telemetry,
                repo=repo
            )
            if incident_id:
                alert_doc["incident_id"] = incident_id
            await repo.save_alert(alert_doc)
            return {"status": "alerta_generada", "eventos": alertas, "incident_id": incident_id}
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Falla en persistencia de alertas: {str(e)}")
            
    return {"status": "normal", "eventos": []}

def sanitize_mongo_doc(doc):
    if isinstance(doc, dict):
        return {k: sanitize_mongo_doc(v) for k, v in doc.items()}
    elif isinstance(doc, list):
        return [sanitize_mongo_doc(v) for v in doc]
    elif isinstance(doc, datetime):
        return doc.isoformat()
    elif doc.__class__.__name__ == "ObjectId":
        return str(doc)
    return doc

@router.get("/telemetry/stream/{camion_id}")
async def stream_telemetry(camion_id: str, repo: TelemetryRepository = Depends(get_repository)):
    try:
        # 1. Validar existencia del camión en PostgreSQL
        exists = await repo.vehicle_exists(camion_id)
        if not exists:
            logging.warning(f"Intento de conexión a stream SSE para vehículo no registrado: {camion_id}")
            raise HTTPException(status_code=404, detail="Vehículo no registrado en el catálogo maestro de PostgreSQL")
    except HTTPException as he:
        raise he
    except Exception as e:
        logging.error(">>> CRITICAL_SSE_ERROR_TRACEBACK <<<")
        logging.error(f"Error crítico en la inicialización de stream_telemetry para {camion_id}: {str(e)}")
        logging.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Falla de inicialización de stream SSE: {str(e)}")

    async def event_generator():
        while True:
            try:
                # Obtener última telemetría de Cassandra
                telemetry_data = {}
                try:
                    row = await repo.get_latest_telemetry(camion_id)
                    if row:
                        telemetry_data = {
                            "camion_id": row.camion_id,
                            "timestamp": row.timestamp.isoformat() if isinstance(row.timestamp, datetime) else str(row.timestamp),
                            "latitud": row.latitud,
                            "longitud": row.longitud,
                            "velocidad": row.velocidad,
                            "combustible": row.combustible,
                            "rpm": getattr(row, "rpm", 0.0),
                            "temperatura": getattr(row, "temperatura", 0.0)
                        }
                except Exception as e:
                    logging.error(f"Falla al recuperar telemetría de Cassandra en stream: {e}")

                # Obtener últimas alertas de MongoDB para este vehículo
                formatted_alerts = []
                try:
                    cursor = repo.mongo_db.alerts_log.find({"camion_id": camion_id}).sort("timestamp", -1).limit(10)
                    alerts_list = await cursor.to_list(length=10)
                    for alert in alerts_list:
                        formatted_alerts.append(sanitize_mongo_doc(alert))
                except Exception as e:
                    logging.error(f"Falla al recuperar alertas de MongoDB en stream: {e}")

                data = {
                    "telemetry": telemetry_data,
                    "alerts": formatted_alerts
                }
                
                yield f"data: {json.dumps(data)}\n\n"
            except Exception as e:
                logging.error(f"Error crítico en stream de telemetría: {e}")
                yield f"data: {json.dumps({'error': str(e)})}\n\n"
            
            await asyncio.sleep(2)  # Emitir cada 2 segundos

    return StreamingResponse(
        event_generator(), 
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )

@router.post("/telemetry")
async def ingest_telemetry(telemetry_data: TelemetryAlert, repo: TelemetryRepository = Depends(get_repository)):
    # 1. Validar existencia del camión en PostgreSQL
    camion_id = telemetry_data.camion_id
    exists = await repo.vehicle_exists(camion_id)
    if not exists:
        raise HTTPException(status_code=404, detail="Vehículo no registrado en el catálogo maestro de PostgreSQL")

    # 2. Guardar telemetría en Cassandra
    timestamp = datetime.utcnow()
    telemetry_dict = telemetry_data.model_dump()
    telemetry_dict["timestamp"] = timestamp
    
    try:
        await repo.save_telemetry(telemetry_dict)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Falla al guardar telemetría en Cassandra: {str(e)}")

    # 3. Obtener historial reciente para análisis temporal
    try:
        history = await repo.get_latest_telemetries(camion_id, limit=100)
    except Exception as e:
        logging.error(f"Falla al recuperar historial de Cassandra: {e}")
        history = []

    # 4. Obtener umbrales de PostgreSQL
    try:
        thresholds = await repo.get_vehicle_thresholds(camion_id)
        thresholds_dict = dict(thresholds) if thresholds else None
    except Exception as e:
        logging.warning(f"Error consultando umbrales en PostgreSQL: {e}")
        thresholds_dict = None

    # 5. Ejecutar análisis en memoria garantizando que el punto actual encabece el historial
    current_obj = SimpleNamespace(**telemetry_dict)
    if not history or getattr(history[0], "timestamp", None) != timestamp:
        history.insert(0, current_obj)

    alertas = []
    try:
        alertas = analytics.analyze_telemetry(
            current_telemetry=current_obj,
            previous_telemetries=history,
            thresholds=thresholds_dict
        )
    except Exception as e:
        logging.error(f"Error en motor analítico en memoria: {e}")

    # 6. Persistencia automática en MongoDB si hay alertas identificadas
    incident_id = None
    if alertas:
        try:
            alert_doc = {
                "camion_id": camion_id,
                "timestamp": timestamp,
                "alertas": alertas,
                "datos_crudos": {
                    "camion_id": camion_id,
                    "timestamp": timestamp,
                    "latitud": telemetry_data.latitud,
                    "longitud": telemetry_data.longitud,
                    "velocidad": telemetry_data.velocidad,
                    "combustible": telemetry_data.combustible,
                    "rpm": telemetry_data.rpm,
                    "temperatura": telemetry_data.temperatura
                }
            }
            incident_id = await check_and_create_incident(
                camion_id=camion_id,
                alertas=alertas,
                timestamp=timestamp,
                telemetry_data=telemetry_data,
                repo=repo
            )
            if incident_id:
                alert_doc["incident_id"] = incident_id
            await repo.save_alert(alert_doc)
        except Exception as e:
            logging.error(f"Falla al persistir alerta en MongoDB: {e}")

    return {
        "status": "success" if not alertas else "alerta_generada",
        "telemetry_logged": True,
        "eventos": alertas,
        "incident_id": incident_id
    }

@router.get("/incidents")
async def get_incidents(repo: TelemetryRepository = Depends(get_repository)):
    try:
        cursor = repo.mongo_db.incidents.find({}).sort("timestamp", -1)
        docs = await cursor.to_list(length=100)
        return [sanitize_mongo_doc(d) for d in docs]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
