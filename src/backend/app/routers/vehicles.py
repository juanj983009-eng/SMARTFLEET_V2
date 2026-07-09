import logging
from fastapi import APIRouter, Depends, HTTPException
from src.backend.app.repositories.telemetry import TelemetryRepository
from src.backend.app.dependencies import get_repository

router = APIRouter(prefix="/api/v2", tags=["vehicles"])

def sanitize_mongo_doc(doc):
    if isinstance(doc, dict):
        return {k: sanitize_mongo_doc(v) for k, v in doc.items() if k != "_id"}
    elif isinstance(doc, list):
        return [sanitize_mongo_doc(item) for item in doc]
    return doc

@router.get("/vehicles/{vehicle_id}/dashboard")
async def get_vehicle_dashboard(vehicle_id: str, repo: TelemetryRepository = Depends(get_repository)):
    try:
        # 1. Query PostgreSQL to get vehicle master data + assigned driver + thresholds
        async with repo.pg_pool.acquire() as conn:
            row = await conn.fetchrow("""
                SELECT v.camion_id, v.placa, v.ruta_asignada, 
                       c.nombre AS conductor_nombre, c.licencia AS conductor_licencia, c.telefono AS conductor_telefono,
                       u.velocidad_maxima, u.ralentí_maximo_minutos, u.temperatura_maxima_refrigerante
                FROM vehiculos v
                LEFT JOIN conductores c ON c.id = v.conductor_id
                LEFT JOIN umbrales_operacionales u ON u.vehiculo_id = v.camion_id
                WHERE v.camion_id = $1
            """, vehicle_id)
            
            if not row:
                raise HTTPException(status_code=404, detail=f"Vehiculo {vehicle_id} no encontrado en base de datos.")

        # 2. Query MongoDB for the last 5 critical/warning incidents
        cursor = repo.mongo_db.incidents.find({"vehicle": vehicle_id}).sort("timestamp", -1).limit(5)
        incidents_list = await cursor.to_list(length=5)
        sanitized_incidents = [sanitize_mongo_doc(inc) for inc in incidents_list]

        # 3. Dynamic driver safety score: starts at 95, subtract 6 for each critical incident (min 50)
        critical_count = sum(1 for inc in sanitized_incidents if inc.get("severity") == "critical")
        safety_score = max(50, 95 - (critical_count * 6))

        # 4. Consolidate payload response
        dashboard_data = {
            "vehicle_id": row["camion_id"],
            "placa": row["placa"],
            "ruta_asignada": row["ruta_asignada"],
            "driver": {
                "nombre": row["conductor_nombre"] or "No asignado",
                "licencia": row["conductor_licencia"] or "N/A",
                "telefono": row["conductor_telefono"] or "N/A",
                "safety_score": safety_score
            },
            "thresholds": {
                "velocidad_maxima": row["velocidad_maxima"] or 80.0,
                "ralenti_maximo_minutos": row["ralentí_maximo_minutos"] or 5,
                "temperatura_maxima_refrigerante": row["temperatura_maxima_refrigerante"] or 95.0
            },
            "recent_incidents": sanitized_incidents
        }
        return dashboard_data
        
    except HTTPException as he:
        raise he
    except Exception as e:
        logging.error(f"Falla al recuperar dashboard del vehiculo {vehicle_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Falla al recuperar datos del vehiculo: {str(e)}")
