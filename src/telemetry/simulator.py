import time
import os
import random
import logging
import json
import urllib.request
import math
from datetime import datetime

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')

API_URL = os.getenv("API_URL", "http://fastapi_fleet_api:8000")
INGEST_ENDPOINT = f"{API_URL}/api/v2/telemetry"

def interpolate_path(nodes, steps_per_segment=40):
    path = []
    for i in range(len(nodes) - 1):
        lat1, lng1 = nodes[i]
        lat2, lng2 = nodes[i+1]
        for step in range(steps_per_segment):
            alpha = step / steps_per_segment
            lat = lat1 + (lat2 - lat1) * alpha
            lng = lng1 + (lng2 - lng1) * alpha
            path.append((lat, lng))
    path.append(nodes[-1])
    return path

def fetch_osrm_route(start_lat, start_lng, end_lat, end_lng):
    url = f"http://osrm_backend:5000/route/v1/driving/{start_lng},{start_lat};{end_lng},{end_lat}?overview=full&geometries=geojson"
    try:
        req = urllib.request.Request(url, method='GET')
        with urllib.request.urlopen(req, timeout=5) as response:
            data = json.loads(response.read().decode('utf-8'))
            if data.get("code") == "Ok":
                coords = data["routes"][0]["geometry"]["coordinates"]
                nodes = [(pt[1], pt[0]) for pt in coords]
                return interpolate_path(nodes, 20)
    except Exception as e:
        logging.error(f"Error fetching OSRM route for coords ({start_lat},{start_lng} -> {end_lat},{end_lng}): {e}")
    # Fallback to simple direct interpolation if OSRM is down
    return interpolate_path([(start_lat, start_lng), (end_lat, end_lng)], 50)

def create_sf_routes():
    vehicle_endpoints = {
        "CAM-001": {"start": (37.7628, -122.4350), "end": (37.7952, -122.3938)},
        "CAM-002": {"start": (37.7650, -122.4196), "end": (37.8048, -122.4254)},
        "CAM-003": {"start": (37.7966, -122.4485), "end": (37.8042, -122.4070)},
        "CAM-004": {"start": (37.7938, -122.4014), "end": (37.7847, -122.4716)},
        "CAM-005": {"start": (37.7788, -122.4930), "end": (37.7882, -122.4020)},
        "CAM-006": {"start": (37.8085, -122.4120), "end": (37.7821, -122.3879)},
        "CAM-007": {"start": (37.7423, -122.4221), "end": (37.7938, -122.3930)},
        "CAM-008": {"start": (37.7534, -122.4371), "end": (37.7517, -122.4200)},
        "CAM-009": {"start": (37.7954, -122.4038), "end": (37.8071, -122.4188)},
        "CAM-010": {"start": (37.7758, -122.4190), "end": (37.7784, -122.4540)}
    }
    
    routes = {}
    for camion, pts in vehicle_endpoints.items():
        routes[camion] = fetch_osrm_route(pts["start"][0], pts["start"][1], pts["end"][0], pts["end"][1])
    return routes

if __name__ == "__main__":
    camiones = [f"CAM-{i:03d}" for i in range(1, 11)]
    sf_routes = create_sf_routes()

    # Inicializar estado físico inercial para cada camión
    camiones_states = {
        "CAM-001": {"speed": 50.0, "rpm": 1500.0, "fuel": 78.0, "temp": 88.0, "status": "ACTIVE", "route_index": 0},
        "CAM-002": {"speed": 0.0,  "rpm": 800.0,  "fuel": 51.0, "temp": 82.0, "status": "IDLE",   "route_index": 10},
        "CAM-003": {"speed": 50.0, "rpm": 1500.0, "fuel": 62.0, "temp": 85.0, "status": "ACTIVE", "route_index": 20},
        "CAM-004": {"speed": 0.0,  "rpm": 0.0,    "fuel": 90.0, "temp": 30.0, "status": "OFF",    "route_index": 0},
        "CAM-005": {"speed": 50.0, "rpm": 1500.0, "fuel": 34.0, "temp": 92.0, "status": "ACTIVE", "route_index": 15},
        "CAM-006": {"speed": 50.0, "rpm": 1500.0, "fuel": 55.0, "temp": 87.0, "status": "ACTIVE", "route_index": 5},
        "CAM-007": {"speed": 50.0, "rpm": 1500.0, "fuel": 88.0, "temp": 84.0, "status": "ACTIVE", "route_index": 35},
        "CAM-008": {"speed": 0.0,  "rpm": 800.0,  "fuel": 43.0, "temp": 80.0, "status": "IDLE",   "route_index": 25},
        "CAM-009": {"speed": 50.0, "rpm": 1500.0, "fuel": 71.0, "temp": 86.0, "status": "ACTIVE", "route_index": 12},
        "CAM-010": {"speed": 50.0, "rpm": 1500.0, "fuel": 29.0, "temp": 89.0, "status": "ACTIVE", "route_index": 8}
    }
    
    logging.info(f"Iniciando simulador de telemetría HTTP con GeoJSON Paths. Destino: {INGEST_ENDPOINT}")
    
    # Espera de cortesía para que el API Gateway esté listo
    logging.info("Esperando 10 segundos antes de comenzar transmisiones...")
    time.sleep(10)
 
    while True:
        for camion in camiones:
            state = camiones_states[camion]
            route_path = sf_routes[camion]
            
            # Avanzar índice si está activo
            if state["status"] == "ACTIVE":
                state["route_index"] = (state["route_index"] + 1) % len(route_path)
            
            # Obtener coordenadas de la ruta
            idx = state["route_index"]
            lat, lng = route_path[idx]
            
            # Calcular variables con inercia según su estado
            if state["status"] == "ACTIVE":
                state["speed"] = max(10.0, min(90.0, state["speed"] + random.uniform(-4.0, 5.0)))
                state["rpm"] = max(800.0, min(3000.0, state["speed"] * 30.0 + random.uniform(-100.0, 100.0)))
                state["temp"] = max(80.0, min(105.0, state["temp"] + random.uniform(-1.0, 1.2)))
                state["fuel"] = max(5.0, min(100.0, state["fuel"] - random.uniform(0.005, 0.02)))
            elif state["status"] == "IDLE":
                state["speed"] = 0.0
                state["rpm"] = max(750.0, min(850.0, state["rpm"] + random.uniform(-10.0, 10.0)))
                state["temp"] = max(75.0, min(85.0, state["temp"] + random.uniform(-0.5, 0.5)))
                state["fuel"] = max(5.0, min(100.0, state["fuel"] - random.uniform(0.001, 0.003)))
            else: # OFF / INACTIVE
                state["speed"] = 0.0
                state["rpm"] = 0.0
                state["temp"] = max(20.0, min(30.0, state["temp"] - random.uniform(0.5, 1.0) if state["temp"] > 25.0 else state["temp"] + random.uniform(-0.2, 0.2)))
            
            payload = {
                "camion_id": camion,
                "latitud": lat,
                "longitud": lng,
                "velocidad": state["speed"],
                "combustible": state["fuel"],
                "rpm": state["rpm"],
                "temperatura": state["temp"]
            }
            
            req = urllib.request.Request(
                INGEST_ENDPOINT,
                data=json.dumps(payload).encode('utf-8'),
                headers={'Content-Type': 'application/json'},
                method='POST'
            )
            
            try:
                with urllib.request.urlopen(req, timeout=3) as response:
                    res_body = json.loads(response.read().decode('utf-8'))
                    status = res_body.get("status", "unknown")
                    eventos = res_body.get("eventos", [])
                    
                    log_msg = f"[{camion}] Ingesta OK | Lat {lat:.4f} | Lng {lng:.4f} | Vel {state['speed']:.1f} | RPM {state['rpm']:.0f} | Temp {state['temp']:.1f} | Status: {status}"
                    if eventos:
                        log_msg += f" | ALERTAS: {eventos}"
                    logging.info(log_msg)
            except Exception as e:
                logging.error(f"[{camion}] Fallo al enviar telemetría a la API: {e}")
                
        time.sleep(1)
