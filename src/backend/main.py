from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from src.backend.app.database.connection import lifespan
from src.backend.app.routers import fleet, telemetry, alerts, vehicles

app = FastAPI(title="SMARTFLEET API Gateway", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "healthy", "infrastructure": "SMARTFLEET_V2"}

# Registrar enrutadores modulares
app.include_router(fleet.router)
app.include_router(telemetry.router)
app.include_router(alerts.router)
app.include_router(vehicles.router)
