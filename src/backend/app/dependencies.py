from fastapi import Request
from src.backend.app.repositories.telemetry import TelemetryRepository

def get_repository(request: Request) -> TelemetryRepository:
    return TelemetryRepository(
        cassandra_session=request.app.state.cassandra_session,
        mongo_db=request.app.state.mongo_db,
        pg_pool=request.app.state.pg_pool
    )
