import streamlit as st
import requests
import time
import os

# Configuración de página con estética industrial oscura
st.set_page_config(
    page_title="SMARTFLEET Pro Enterprise HUD",
    layout="wide",
    initial_sidebar_state="collapsed"
)

# Estilos CSS personalizados para la estética industrial (Gris Carbón y Azul Acero)
st.markdown("""
    <style>
    .main {
        background-color: #0f1115;
        color: #e2e8f0;
        font-family: 'Courier New', Courier, monospace;
    }
    .kpi-card {
        background-color: #1a1d24;
        border: 1px solid #2d3748;
        border-top: 4px solid #4a5568;
        border-radius: 6px;
        padding: 20px;
        text-align: center;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
    }
    .kpi-value {
        font-size: 2.2rem;
        font-weight: bold;
        color: #63b3ed; /* Azul Acero */
        margin-top: 5px;
    }
    .kpi-label {
        font-size: 0.9rem;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        color: #a0aec0;
    }
    .alert-banner {
        background-color: #2c0e12;
        border: 1px solid #742a2a;
        color: #feb2b2;
        padding: 15px;
        border-radius: 6px;
        margin-bottom: 25px;
        text-align: center;
        font-weight: bold;
        font-size: 1.1rem;
        letter-spacing: 1px;
    }
    </style>
""", unsafe_allow_html=True)

# Dirección base del API Gateway
API_URL = os.getenv("API_GATEWAY_URL", "http://localhost:8000")

st.title("SMARTFLEET PRO ENTERPRISE // HUD")
st.markdown("---")

# Barra superior de control para seleccionar el camión
col_ctrl1, col_ctrl2 = st.columns([1, 3])
with col_ctrl1:
    camion_id = st.text_input("ID DE DISPOSITIVO", value="CAM-001")
with col_ctrl2:
    st.markdown("<br>", unsafe_allow_html=True)
    st.caption(f"Conectado a la API en: {API_URL}")

# Contenedor dinámico principal
dashboard_placeholder = st.empty()

# Bucle dinámico de refresco
while True:
    try:
        # 1. Consultar el motor de alertas (analyze)
        alert_response = requests.get(f"{API_URL}/api/v2/analyze/{camion_id}", timeout=2)
        alert_data = alert_response.json() if alert_response.status_code == 200 else {"status": "normal", "eventos": []}
        
        # 2. Consultar la telemetría en vivo
        telemetry_response = requests.get(f"{API_URL}/api/v2/telemetry/{camion_id}", timeout=2)
        
        with dashboard_placeholder.container():
            if telemetry_response.status_code == 200:
                data = telemetry_response.json()
                
                # Renderizar Alerta Crítica en la parte superior si aplica
                if alert_data.get("status") == "alerta_generada":
                    eventos_str = " | ".join(alert_data.get("eventos", []))
                    st.markdown(f"""
                        <div class="alert-banner">
                            [!] NOTIFICACIÓN CRÍTICA DETECTADA: {eventos_str.upper()} [!]
                        </div>
                    """, unsafe_allow_html=True)
                
                # Renderizar KPIs de Telemetría
                col1, col2, col3, col4 = st.columns(4)
                
                with col1:
                    st.markdown(f"""
                        <div class="kpi-card">
                            <div class="kpi-label">Identificador</div>
                            <div class="kpi-value">{data['camion_id']}</div>
                        </div>
                    """, unsafe_allow_html=True)
                with col2:
                    st.markdown(f"""
                        <div class="kpi-card">
                            <div class="kpi-label">Velocidad (km/h)</div>
                            <div class="kpi-value">{data['velocidad']:.2f}</div>
                        </div>
                    """, unsafe_allow_html=True)
                with col3:
                    st.markdown(f"""
                        <div class="kpi-card">
                            <div class="kpi-label">Nivel Combustible</div>
                            <div class="kpi-value">{data['combustible']:.2f}%</div>
                        </div>
                    """, unsafe_allow_html=True)
                with col4:
                    st.markdown(f"""
                        <div class="kpi-card">
                            <div class="kpi-label">Coordenadas</div>
                            <div class="kpi-value" style="font-size: 1.4rem; padding-top: 10px;">
                                {data['latitud']:.4f}, {data['longitud']:.4f}
                            </div>
                        </div>
                    """, unsafe_allow_html=True)
                
                st.caption(f"Última actualización de telemetría: {data.get('timestamp')}")
            else:
                st.warning(f"No se pudo recuperar telemetría para el dispositivo {camion_id}. Estado API: {telemetry_response.status_code}")
    except requests.exceptions.RequestException as e:
        st.error(f"Falla de comunicación con la API Gateway. Verifique el servidor. Error: {e}")
        
    time.sleep(1)
