from pydantic import BaseModel

class TelemetryAlert(BaseModel):
    camion_id: str
    latitud: float
    longitud: float
    velocidad: float
    combustible: float
    rpm: float
    temperatura: float
