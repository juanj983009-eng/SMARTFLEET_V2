from fastapi import APIRouter, Depends, HTTPException
from src.backend.app.repositories.telemetry import TelemetryRepository
from src.backend.app.dependencies import get_repository

router = APIRouter(prefix="/api/v2", tags=["fleet"])

@router.get("/fleet")
async def get_fleet_status(repo: TelemetryRepository = Depends(get_repository)):
    try:
        # Consulta dinámica de camiones activos registrados en PostgreSQL
        camion_ids = await repo.get_active_vehicles()
        fleet_data = await repo.get_fleet_telemetry(camion_ids)
        return fleet_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Falla al recuperar datos de flota: {str(e)}")
