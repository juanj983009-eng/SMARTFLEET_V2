import os

class Settings:
    CASSANDRA_HOST: str = os.getenv("CASSANDRA_HOST", "cassandra_fleet")
    MONGO_URI: str = os.getenv("MONGO_URI", "mongodb://juan_admin:MongoFleetSecure2026!@mongo_fleet:27017/?authSource=admin")
    
    POSTGRES_USER: str = os.getenv("POSTGRES_USER", "juan_admin")
    POSTGRES_PASSWORD: str = os.getenv("POSTGRES_PASSWORD", "SmartFleetSecure2026!")
    POSTGRES_DB: str = os.getenv("POSTGRES_DB", "smartfleet_db")
    POSTGRES_HOST: str = os.getenv("POSTGRES_HOST", "postgres_fleet")
    POSTGRES_PORT: int = int(os.getenv("POSTGRES_PORT", "5432"))

settings = Settings()
