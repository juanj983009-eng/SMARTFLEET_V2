import logging
from datetime import datetime

class AnalyticsEngine:
    def __init__(self):
        self.umbral_combustible = 15.0  # Combustible crítico en %

    def analyze_telemetry(self, current_telemetry, previous_telemetries: list, thresholds: dict) -> list:
        """
        Analiza las reglas de negocio en memoria comparando el payload actual
        con la serie temporal de Cassandra y los parámetros de PostgreSQL.

        :param current_telemetry: Fila/Objeto con los datos de telemetría actuales.
        :param previous_telemetries: Lista de registros históricos de Cassandra (descendientes por timestamp).
        :param thresholds: Diccionario o Row con los umbrales de PostgreSQL.
        :return: Lista de alertas generadas.
        """
        alertas = []

        # Extraer parámetros de umbral de PostgreSQL (con valores de fallback por defecto)
        velocidad_maxima = thresholds.get("velocidad_maxima", 80.0) if thresholds else 80.0
        ralenti_maximo_minutos = thresholds.get("ralentí_maximo_minutos", 5) if thresholds else 5
        temperatura_maxima_refrigerante = thresholds.get("temperatura_maxima_refrigerante", 95.0) if thresholds else 95.0

        # Obtener valores del registro actual
        current_vel = getattr(current_telemetry, "velocidad", 0.0)
        current_comb = getattr(current_telemetry, "combustible", 100.0)
        current_rpm = getattr(current_telemetry, "rpm", 0.0) or 0.0
        current_temp = getattr(current_telemetry, "temperatura", 0.0) or 0.0
        current_time = getattr(current_telemetry, "timestamp", None)

        # 1. Regla: Exceso de velocidad
        if current_vel > velocidad_maxima:
            alertas.append("Exceso de velocidad detectado")

        # 2. Regla: Combustible crítico
        if current_comb < self.umbral_combustible:
            alertas.append("Combustible crítico")

        # Obtener registro anterior de la serie temporal (índice 1 en la lista desc)
        prev_telemetry = None
        if len(previous_telemetries) > 1:
            prev_telemetry = previous_telemetries[1]

        # 3. Regla: Frenazo / Aceleración Brusca
        if prev_telemetry and current_time:
            prev_vel = getattr(prev_telemetry, "velocidad", 0.0)
            prev_time = getattr(prev_telemetry, "timestamp", None)
            if prev_time:
                delta_t = (current_time - prev_time).total_seconds()
                if delta_t > 0:
                    acceleration = (current_vel - prev_vel) / delta_t
                    # Variación de velocidad negativa superior a 15 km/h por segundo (desaceleración brusca)
                    if acceleration < -15.0:
                        alertas.append("Frenazo Brusco")

        # 4. Regla: Ralentí Crítico
        if current_vel == 0.0 and current_rpm > 0.0:
            idle_streak_records = []
            for r in previous_telemetries:
                r_vel = getattr(r, "velocidad", 0.0)
                r_rpm = getattr(r, "rpm", 0.0) or 0.0
                if r_vel == 0.0 and r_rpm > 0.0:
                    idle_streak_records.append(r)
                else:
                    break
            
            if len(idle_streak_records) > 1 and current_time:
                oldest_idle_time = idle_streak_records[-1].timestamp
                if oldest_idle_time:
                    idle_seconds = (current_time - oldest_idle_time).total_seconds()
                    idle_minutes = idle_seconds / 60.0
                    if idle_minutes > ralenti_maximo_minutos:
                        alertas.append("Ralentí Excesivo Detectado")

        # 5. Regla: Estrés Térmico
        if current_rpm > 2500.0 and current_temp > temperatura_maxima_refrigerante:
            alertas.append("Estrés Térmico Crítico")

        return alertas

analytics = AnalyticsEngine()
