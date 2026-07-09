from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from src.backend.app.repositories.telemetry import TelemetryRepository
from src.backend.app.dependencies import get_repository
from src.backend.app.models.schemas import TelemetryAlert

router = APIRouter(prefix="/api/v2", tags=["alerts"])

@router.post("/alerts")
async def register_alert(alert: TelemetryAlert, repo: TelemetryRepository = Depends(get_repository)):
    try:
        # Validar existencia del camión en PostgreSQL
        exists = await repo.vehicle_exists(alert.camion_id)
        if not exists:
            raise HTTPException(status_code=404, detail="Vehículo no registrado en el catálogo maestro de PostgreSQL")

        alert_dict = alert.model_dump()
        alert_dict["timestamp"] = datetime.utcnow()
        inserted_id = await repo.save_alert(alert_dict)
        return {"status": "alert_logged", "id": inserted_id}
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Falla en MongoDB datamart: {str(e)}")
