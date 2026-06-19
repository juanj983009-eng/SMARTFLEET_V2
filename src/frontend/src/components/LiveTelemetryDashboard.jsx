import React, { useState, useEffect } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend,
  BarChart, Bar, ReferenceLine
} from 'recharts';
import { ShieldAlert, Compass, Gauge, Droplet, Clock, Truck, ChevronDown } from 'lucide-react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const truckMetadata = {
  'CAM-001': { name: 'TRK-7741', driver: 'C. Hernández', route: 'PUERTO -> ZONA-7', rpm: 2340, temp: 94 },
  'CAM-002': { name: 'TRK-7742', driver: 'J. Gómez', route: 'PUERTO -> ZONA-3', rpm: 1820, temp: 88 },
  'CAM-003': { name: 'TRK-7743', driver: 'A. Díaz', route: 'PUERTO -> ZONA-5', rpm: 2150, temp: 91 }
};

const camionIdToTruckName = {
  'CAM-001': 'TRK-7741',
  'CAM-002': 'TRK-7742',
  'CAM-003': 'TRK-7743'
};

const LiveTelemetryDashboard = () => {
  const [camionId, setCamionId] = useState('CAM-001');
  const [telemetry, setTelemetry] = useState(null);
  const [alerts, setAlerts] = useState({ status: 'normal', eventos: [] });
  const [history, setHistory] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [errorMsg, setErrorMsg] = useState(null);
  const [time, setTime] = useState(new Date());

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isDropdownOpen) return;
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.selector-container')) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, [isDropdownOpen]);

  const formatTime = (date) => {
    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'p. m.' : 'a. m.';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${hours}:${minutes}:${seconds} ${ampm}`;
  };

  const formatDate = (date) => {
    const day = date.getDate();
    const months = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SET', 'OCT', 'NOV', 'DIC'];
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    return `${day} DE ${month} DE ${year}`;
  };
  
  // Estados reactivos dinámicos para los widgets analíticos
  const [radarData, setRadarData] = useState([
    { subject: 'Velocidad', 'CAM-001': 0, 'CAM-002': 0, 'CAM-003': 0 },
    { subject: 'Combustible', 'CAM-001': 100, 'CAM-002': 100, 'CAM-003': 100 },
    { subject: 'Eficiencia', 'CAM-001': 100, 'CAM-002': 100, 'CAM-003': 100 },
    { subject: 'Disponibilidad', 'CAM-001': 100, 'CAM-002': 100, 'CAM-003': 100 },
    { subject: 'Consumo', 'CAM-001': 50, 'CAM-002': 50, 'CAM-003': 50 },
  ]);

  const [barData, setBarData] = useState([
    { bloque: '00:00 - 04:00', Velocidad: 2, Combustible: 1 },
    { bloque: '04:00 - 08:00', Velocidad: 0, Combustible: 3 },
    { bloque: '08:00 - 12:00', Velocidad: 4, Combustible: 2 },
    { bloque: '12:00 - 16:00', Velocidad: 7, Combustible: 5 },
    { bloque: '16:00 - 20:00', Velocidad: 3, Combustible: 2 },
    { bloque: '20:00 - 00:00', Velocidad: 0, Combustible: 0 },
  ]);

  const [pulse, setPulse] = useState(false);

  // 1. Fetch de telemetría y análisis para el camión seleccionado
  useEffect(() => {
    setHistory([]);
    setTelemetry(null);
    setAlerts({ status: 'normal', eventos: [] });
    setErrorMsg(null);

    const fetchData = async () => {
      try {
        const telRes = await fetch(`${API_BASE_URL}/api/v2/telemetry/${camionId}`);
        if (!telRes.ok) throw new Error(`Status ${telRes.status}`);
        const telData = await telRes.json();
        setTelemetry(telData);
        setErrorMsg(null);

        setHistory(prev => {
          const newPoint = {
            time: new Date(telData.timestamp || Date.now()).toLocaleTimeString(),
            velocidad: telData.velocidad,
            combustible: telData.combustible
          };
          const nextHistory = [...prev, newPoint];
          if (nextHistory.length > 20) {
            nextHistory.shift();
          }
          return nextHistory;
        });

        const alertRes = await fetch(`${API_BASE_URL}/api/v2/analyze/${camionId}`);
        if (alertRes.ok) {
          const alertData = await alertRes.json();
          setAlerts(alertData);
        }
      } catch (err) {
        setErrorMsg(`Falla de enlace con API Gateway: ${err.message}`);
      }
    };

    fetchData();
    const intervalId = setInterval(fetchData, 1000);
    return () => clearInterval(intervalId);
  }, [camionId]);

  // 2. Fetch periódico para el seguimiento geográfico y procesamiento de widgets analíticos
  useEffect(() => {
    let pulseTimeout;
    const fetchFleet = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v2/fleet`);
        if (res.ok) {
          const fleetData = await res.json();
          
          setFleet([...fleetData]);

          setPulse(true);
          pulseTimeout = setTimeout(() => setPulse(false), 800);

          const values = {
            'CAM-001': { velocidad: 0, combustible: 100, eficiencia: 100, disponibilidad: 100, consumo: 50 },
            'CAM-002': { velocidad: 0, combustible: 100, eficiencia: 100, disponibilidad: 100, consumo: 50 },
            'CAM-003': { velocidad: 0, combustible: 100, eficiencia: 100, disponibilidad: 100, consumo: 50 },
          };

          fleetData.forEach(truck => {
            if (values[truck.camion_id]) {
              values[truck.camion_id].velocidad = Math.min(100, (truck.velocidad / 90) * 100);
              values[truck.camion_id].combustible = truck.combustible;
              values[truck.camion_id].eficiencia = Math.max(0, 100 - Math.max(0, truck.velocidad - 50));
              values[truck.camion_id].disponibilidad = truck.timestamp ? 100 : 0;
              values[truck.camion_id].consumo = Math.min(100, (truck.velocidad * (100 - truck.combustible)) / 100 + 30);
            }
          });

          setRadarData([
            { subject: 'Velocidad', 'CAM-001': values['CAM-001'].velocidad, 'CAM-002': values['CAM-002'].velocidad, 'CAM-003': values['CAM-003'].velocidad },
            { subject: 'Combustible', 'CAM-001': values['CAM-001'].combustible, 'CAM-002': values['CAM-002'].combustible, 'CAM-003': values['CAM-003'].combustible },
            { subject: 'Disponibilidad', 'CAM-001': values['CAM-001'].disponibilidad, 'CAM-002': values['CAM-002'].disponibilidad, 'CAM-003': values['CAM-003'].disponibilidad },
            { subject: 'Eficiencia', 'CAM-001': values['CAM-001'].eficiencia, 'CAM-002': values['CAM-002'].eficiencia, 'CAM-003': values['CAM-003'].eficiencia },
            { subject: 'Consumo', 'CAM-001': values['CAM-001'].consumo, 'CAM-002': values['CAM-002'].consumo, 'CAM-003': values['CAM-003'].consumo },
          ]);

          const overspeedCount = fleetData.filter(t => t.velocidad > 80).length;
          const fuelCriticalCount = fleetData.filter(t => t.combustible < 15).length;

          setBarData(prev => {
            const nextBar = [...prev];
            const lastIdx = nextBar.length - 1;
            nextBar[lastIdx] = {
              ...nextBar[lastIdx],
              Velocidad: Math.max(nextBar[lastIdx].Velocidad, overspeedCount),
              Combustible: Math.max(nextBar[lastIdx].Combustible, fuelCriticalCount),
            };
            return nextBar;
          });
        }
      } catch (err) {
        console.error("Error al obtener la flota:", err);
      }
    };

    fetchFleet();
    const intervalId = setInterval(fetchFleet, 2000);
    
    return () => {
      clearInterval(intervalId);
      clearTimeout(pulseTimeout);
    };
  }, []);

  // Cálculos dinámicos de Uptime para la Flota
  const totalTrucks = 3;
  const activeTrucks = fleet.filter(truck => {
    if (!truck.timestamp) return false;
    const diff = Date.now() - new Date(truck.timestamp).getTime();
    return diff < 10000;
  }).length;
  const uptimePercentage = totalTrucks > 0 ? (activeTrucks / totalTrucks) * 100 : 0;

  // SVG Gauge math
  const strokeRadius = 38;
  const strokeWidth = 6;
  const circumference = 2 * Math.PI * strokeRadius;
  const strokeDashoffset = circumference - (uptimePercentage / 100) * circumference;

  // Tokens de diseño imperativos de Figma
  const cardStyle = {
    backgroundColor: '#09090b',
    border: '1px solid #27272a',
    borderRadius: '4px',
    padding: '12px'
  };

  const numberStyle = {
    fontFamily: 'monospace',
    color: '#06b6d4'
  };

  const sectionTitleStyle = {
    borderLeft: '3px solid #06b6d4',
    paddingLeft: '8px'
  };

  return (
    <div className="space-y-3 font-mono p-3" style={{ backgroundColor: '#000000', minHeight: '100vh', width: '100%', margin: 0, color: '#f1f5f9' }}>
      <style>{`
        .leaflet-control-attribution {
          background-color: #09090b !important;
          color: #475569 !important;
          border-left: 1px solid #27272a !important;
          border-top: 1px solid #27272a !important;
          font-family: 'JetBrains Mono', monospace !important;
          font-size: 9px !important;
        }
        .leaflet-control-attribution a {
          color: #64748b !important;
        }
        .leaflet-bar {
          border: 1px solid #27272a !important;
        }
        .leaflet-bar a {
          background-color: #09090b !important;
          color: #94a3b8 !important;
          border-bottom: 1px solid #27272a !important;
        }
        .leaflet-bar a:hover {
          background-color: #27272a !important;
          color: #f8fafc !important;
        }
        @keyframes subtlePulse {
          0% { box-shadow: 0 0 0 0 rgba(6, 182, 212, 0); }
          50% { box-shadow: 0 0 10px 1px rgba(6, 182, 212, 0.12); border-color: rgba(6, 182, 212, 0.25); }
          100% { box-shadow: 0 0 0 0 rgba(6, 182, 212, 0); }
        }
        .animate-pulse-subtle {
          animation: subtlePulse 0.8s ease-in-out;
        }
        .dropdown-item {
          color: #94a3b8;
          transition: background-color 0.15s, color 0.15s;
        }
        .dropdown-item:hover {
          background-color: #1e293b !important;
          color: #06b6d4 !important;
        }
        @keyframes dropdownSpring {
          0% {
            opacity: 0;
            transform: translateY(-10px) scale(0.95);
          }
          70% {
            transform: translateY(2px) scale(1.01);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .dropdown-menu-animate {
          animation: dropdownSpring 0.25s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
          transform-origin: top right;
        }
        @keyframes criticalPulse {
          0% {
            transform: scale(1);
            box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.1);
            border-color: #b91c1c;
          }
          50% {
            transform: scale(1.008);
            box-shadow: 0 0 10px 1px rgba(239, 68, 68, 0.25);
            border-color: #ef4444;
          }
          100% {
            transform: scale(1);
            box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.1);
            border-color: #b91c1c;
          }
        }
        .animate-critical-pulse {
          animation: criticalPulse 2s infinite ease-in-out;
        }
      `}</style>
      {/* Header y Sub-Header Unificados estilo Figma */}
      <div className="flex flex-col w-full" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
        {/* Cabecera Principal */}
        <header className="flex flex-row items-center justify-between border-b border-[#27272a] pb-2 px-1 gap-2">
          {/* Izquierda (Branding) */}
          <div className="flex flex-col select-none">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold tracking-wider text-white">SMARTFLEET</span>
              <span style={{ backgroundColor: '#06b6d4', color: '#0a0e17', fontSize: '9px', fontWeight: 'extrabold', padding: '0.5px 4px', borderRadius: '2px' }}>PRO</span>
            </div>
            <span style={{ fontSize: '7.5px', color: '#64748b', marginTop: '1px', letterSpacing: '0.03em' }}>
              ENTERPRISE FLEET MANAGEMENT SYSTEM | BUILD 4.2.1 · LOGÍSTICA PORTUARIA · CALLAO / LIMA
            </span>
          </div>

          {/* Centro (Status Pills) */}
          <div className="hidden md:flex items-center gap-2 select-none">
            <div style={{ border: '1px solid #27272a', borderRadius: '9999px', padding: '1px 8px', fontSize: '9px', color: '#06b6d4', backgroundColor: '#0e1726' }}>
              ACTIVAS: 4/5
            </div>
            <div style={{ border: '1px solid #27272a', borderRadius: '9999px', padding: '1px 8px', fontSize: '9px', color: '#f59e0b', backgroundColor: '#1b1510' }}>
              ALERTAS: 1
            </div>
            <div style={{ border: '1px solid #27272a', borderRadius: '9999px', padding: '1px 8px', fontSize: '9px', color: '#ef4444', backgroundColor: '#1c1012' }}>
              CRÍTICAS: 1
            </div>
          </div>

          {/* Derecha (System & Clock) */}
          <div className="flex items-center gap-3">
            {/* Selector de unidad personalizado */}
            <div className="selector-container" style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
              <button 
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                style={{ 
                  backgroundColor: '#09090b', 
                  border: '1px solid #27272a', 
                  borderRadius: '9999px', 
                  padding: '3px 10px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '5px', 
                  fontSize: '10px', 
                  color: '#f1f5f9',
                  cursor: 'pointer'
                }}
              >
                <Truck className="w-3.5 h-3.5 text-[#06b6d4]" />
                <span className="font-bold">{truckMetadata[camionId]?.name || camionId}</span>
                <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
              </button>
              
              {isDropdownOpen && (
                <div 
                  className="dropdown-menu-animate"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    right: 0,
                    backgroundColor: '#09090b',
                    border: '1px solid #27272a',
                    borderRadius: '4px',
                    width: '120px',
                    zIndex: 50,
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.5)',
                    padding: '4px 0',
                    fontFamily: 'monospace'
                  }}
                >
                  {Object.keys(truckMetadata).map((id) => (
                    <div
                      key={id}
                      onClick={() => {
                        setCamionId(id);
                        setIsDropdownOpen(false);
                      }}
                      className="dropdown-item"
                      style={{
                        padding: '6px 12px',
                        fontSize: '10px',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      {truckMetadata[id].name}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Indicador LIVE */}
            <div className="flex items-center gap-1 px-2 py-0.5 border border-[#27272a] rounded-full text-emerald-400 text-[9px] font-bold bg-emerald-950/20">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
              </span>
              <span>LIVE</span>
            </div>

            {/* Reloj & Fecha */}
            <div className="text-right leading-tight select-none">
              <div className="text-xs font-bold text-white tracking-wide">{formatTime(time)}</div>
              <div className="text-[8px] text-slate-500 tracking-wider uppercase mt-0.5">{formatDate(time)}</div>
            </div>
          </div>
        </header>

        {/* Sub-Header (Active Unit Bar) */}
        <div 
          style={{ 
            backgroundColor: '#09090b', 
            borderBottom: '1px solid #27272a', 
            padding: '4px 16px', 
            fontSize: '10px'
          }} 
          className="flex flex-wrap items-center justify-between text-slate-400 gap-3"
        >
          <div>
            UNIDAD ACTIVA: <span className="font-bold text-[#60a5fa]">{truckMetadata[camionId]?.name}</span>
          </div>
          <div>
            COND: <span className="text-slate-300 font-semibold">{truckMetadata[camionId]?.driver}</span>
          </div>
          <div>
            <span className="text-slate-300 font-semibold">{truckMetadata[camionId]?.route}</span>
          </div>
          <div className="flex items-center gap-2">
            <span>RPM: {truckMetadata[camionId]?.rpm}</span>
            <div style={{ width: '60px', height: '6px', backgroundColor: '#27272a', borderRadius: '2px', overflow: 'hidden', display: 'inline-flex' }}>
              <div style={{ width: `${(truckMetadata[camionId]?.rpm / 3000) * 100}%`, height: '100%', backgroundColor: '#06b6d4' }}></div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span>MOTOR: {truckMetadata[camionId]?.temp}°C</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
          </div>
        </div>
      </div>

      {/* Alertas Críticas */}
      {alerts.status === 'alerta_generada' && (
        <div className="bg-red-950/40 border border-red-900 text-red-200 px-4 py-3 rounded-[4px] flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 text-red-500 flex-shrink-0 animate-pulse" />
          <div className="text-sm font-mono">
            <span className="font-bold">NOTIFICACIÓN CRÍTICA DETECTADA: </span>
            {alerts.eventos.join(' | ').toUpperCase()}
          </div>
        </div>
      )}

      {/* Mensaje de Error de API */}
      {errorMsg && (
        <div className="bg-slate-900 border border-slate-800 text-slate-400 px-4 py-3 rounded-[4px] text-sm font-mono">
          {errorMsg}
        </div>
      )}

      {/* Tarjetas KPI (4 en línea con enriquecimiento de metadatos) */}
      <section className="grid grid-cols-1 md:grid-cols-4" style={{ gap: '12px' }}>
        <div style={cardStyle} className="flex flex-col justify-between h-24">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-mono">ID Camión</span>
              <span className="text-lg font-bold mt-0.5 block" style={numberStyle}>{telemetry?.camion_id || '---'}</span>
            </div>
            <Compass className="w-6 h-6 text-slate-700" />
          </div>
          <div className="flex items-center justify-between border-t border-[#27272a]/50 pt-1.5 mt-1.5">
            <span className="text-[9px] text-[#64748b] font-mono">DISPOSITIVO DE FLOTA</span>
            <span className="text-[9px] text-cyan-400 font-bold font-mono">CONECTADO</span>
          </div>
        </div>

        <div style={
          telemetry && telemetry.velocidad > 80 
            ? { ...cardStyle, backgroundColor: '#7f1d1d', borderColor: '#b91c1c', color: '#f8fafc' }
            : cardStyle
        } className={`flex flex-col justify-between h-24 transition-colors duration-500 ${
          telemetry && telemetry.velocidad > 80 ? 'animate-critical-pulse' : ''
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <span className={`text-[10px] uppercase tracking-wider block font-mono ${
                telemetry && telemetry.velocidad > 80 ? 'text-red-300' : 'text-slate-500'
              }`}>Velocidad</span>
              <span className="text-lg font-bold mt-0.5 block font-mono" style={
                telemetry && telemetry.velocidad > 80 
                  ? { color: '#ffffff' }
                  : numberStyle
              }>
                {telemetry ? `${telemetry.velocidad.toFixed(2)} km/h` : '---'}
              </span>
            </div>
            <Gauge className={`w-6 h-6 ${
              telemetry && telemetry.velocidad > 80 ? 'text-red-300' : 'text-cyan-800'
            }`} />
          </div>
          <div className="flex items-center justify-between border-t border-[#27272a]/30 pt-1.5 mt-1.5">
            <span className={`text-[9px] font-mono ${
              telemetry && telemetry.velocidad > 80 ? 'text-red-300' : 'text-[#64748b]'
            }`}>LÍMITE MÁX: 80 km/h</span>
            {telemetry && telemetry.velocidad > 80 ? (
              <span className="text-[9px] text-white font-bold font-mono animate-pulse">LÍMITE EXCEDIDO</span>
            ) : (
              <span className="text-[9px] text-emerald-400 font-bold font-mono">DENTRO DE LÍMITE</span>
            )}
          </div>
        </div>

        <div style={
          telemetry && telemetry.combustible < 15 
            ? { ...cardStyle, backgroundColor: '#7f1d1d', borderColor: '#b91c1c', color: '#f8fafc' }
            : cardStyle
        } className={`flex flex-col justify-between h-24 transition-colors duration-500 ${
          telemetry && telemetry.combustible < 15 ? 'animate-critical-pulse' : ''
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <span className={`text-[10px] uppercase tracking-wider block font-mono ${
                telemetry && telemetry.combustible < 15 ? 'text-red-300' : 'text-slate-500'
              }`}>Combustible</span>
              <span className="text-lg font-bold mt-0.5 block font-mono" style={
                telemetry && telemetry.combustible < 15 
                  ? { color: '#ffffff' }
                  : numberStyle
              }>
                {telemetry ? `${telemetry.combustible.toFixed(2)} %` : '---'}
              </span>
            </div>
            <Droplet className={`w-6 h-6 ${
              telemetry && telemetry.combustible < 15 ? 'text-red-300' : 'text-cyan-800'
            }`} />
          </div>
          <div className="flex items-center justify-between border-t border-[#27272a]/30 pt-1.5 mt-1.5">
            <span className={`text-[9px] font-mono ${
              telemetry && telemetry.combustible < 15 ? 'text-red-300' : 'text-[#64748b]'
            }`}>CAPACIDAD TOTAL: 350L</span>
            {telemetry && telemetry.combustible < 15 ? (
              <span className="text-[9px] text-white font-bold font-mono animate-pulse">NIVEL CRÍTICO</span>
            ) : (
              <span className="text-[9px] text-emerald-400 font-bold font-mono">DENTRO DE LÍMITE</span>
            )}
          </div>
        </div>

        <div style={cardStyle} className="flex flex-col justify-between h-24">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-mono">Última Conexión</span>
              <span className="text-[10px] mt-0.5 block truncate max-w-[180px]" style={numberStyle}>
                {telemetry?.timestamp ? new Date(telemetry.timestamp).toLocaleTimeString() : '---'}
              </span>
            </div>
            <Clock className="w-6 h-6 text-slate-700" />
          </div>
          <div className="flex items-center justify-between border-t border-[#27272a]/50 pt-1.5 mt-1.5">
            <span className="text-[9px] text-[#64748b] font-mono">SEÑAL GPRS COMPLETA</span>
            <span className="text-[9px] text-emerald-400 font-bold font-mono">EN LÍNEA</span>
          </div>
        </div>
      </section>

      {/* Main Grid: Mapa + LineChart */}
      <div className="grid grid-cols-1 lg:grid-cols-2" style={{ gap: '12px' }}>
        {/* Mapa de Seguimiento de Flota */}
        <section style={cardStyle} className="flex flex-col justify-between">
          <h2 className="text-xs font-bold text-slate-400 tracking-widest uppercase mb-3 font-mono" style={sectionTitleStyle}>PUERTO DEL CALLAO - SEGUIMIENTO DE FLOTA</h2>
          <div className="h-80 w-full rounded-[4px] overflow-hidden border border-slate-800">
            <MapContainer 
              center={[-12.0266, -76.9111]} 
              zoom={13} 
              style={{ height: '100%', width: '100%', background: '#09090b' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              />
              {fleet.map((truck) => {
                const lat = Number(truck.latitud);
                const lng = Number(truck.longitud);
                
                if (isNaN(lat) || isNaN(lng)) {
                  return null;
                }
                
                return (
                  <CircleMarker
                    key={truck.camion_id}
                    center={[lat, lng]}
                    radius={8}
                    pathOptions={{
                      color: truck.camion_id === camionId ? '#06b6d4' : '#475569',
                      fillColor: truck.camion_id === camionId ? '#22d3ee' : '#64748b',
                      fillOpacity: 0.8,
                      weight: 2
                    }}
                  >
                    <Popup>
                      <div className="text-xs font-mono text-slate-900">
                        <p className="font-bold border-b pb-1 mb-1">{truck.camion_id}</p>
                        <p>Velocidad: {truck.velocidad.toFixed(2)} km/h</p>
                        <p>Combustible: {truck.combustible.toFixed(2)}%</p>
                        <p className="text-[10px] text-slate-500 mt-1 font-mono">Coordenadas: {lat.toFixed(4)}, {lng.toFixed(4)}</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </section>

        {/* Gráfico Histórico en Tiempo Real */}
        <section style={cardStyle} className="flex flex-col justify-between">
          <h2 className="text-xs font-bold text-slate-400 tracking-widest uppercase mb-3 font-mono" style={sectionTitleStyle}>Métricas Inerciales en Tiempo Real</h2>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={9} />
                <YAxis yAxisId="left" stroke="#06b6d4" fontSize={9} />
                <YAxis yAxisId="right" orientation="right" stroke="#38bdf8" fontSize={9} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', color: '#f8fafc' }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <ReferenceLine 
                  yAxisId="left" 
                  y={70} 
                  stroke="#ef4444" 
                  strokeDasharray="3 3" 
                  label={{ value: 'VEL', fill: '#ef4444', position: 'insideRight' }} 
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="velocidad"
                  name="Velocidad (km/h)"
                  stroke="#06b6d4"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={true}
                  animationDuration={400}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="combustible"
                  name="Combustible (%)"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={true}
                  animationDuration={400}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Footer: Centro de Inteligencia Operativa (3 Widgets) */}
      <section className="border-t border-slate-800 pt-4 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-200 tracking-widest uppercase font-mono" style={sectionTitleStyle}>CENTRO DE INTELIGENCIA OPERATIVA</h2>
          <p className="text-[10px] text-slate-500 mt-0.5 font-mono">ANÁLISIS MULTIVARIABLE Y MÉTRICAS DE DISPONIBILIDAD GLOBAL</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3" style={{ gap: '12px' }}>
          {/* Widget 1: Gauge de Uptime */}
          <div style={cardStyle} className={`flex flex-col items-center justify-center h-72 transition-all duration-300 ${
            pulse ? 'animate-pulse-subtle' : ''
          }`}>
            <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-4 text-center font-mono">Uptime de la Flota</span>
            <div className="relative flex items-center justify-center w-28 h-28">
              <svg className="w-24 h-24 transform -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r={strokeRadius}
                  className="stroke-slate-800"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={strokeRadius}
                  className="stroke-cyan-500 transition-all duration-500 ease-out"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
                <span className="text-xl font-bold text-slate-100" style={numberStyle}>{uptimePercentage.toFixed(1)}%</span>
                <span className="text-[8px] text-slate-500 uppercase tracking-widest mt-0.5 font-mono">DISPONIBLE</span>
              </div>
            </div>
            <div className="mt-3 text-[9px] text-slate-500 uppercase text-center font-mono">
              SISTEMAS HABILITADOS: {activeTrucks} / {totalTrucks}
            </div>
          </div>

          {/* Widget 2: Radar de Eficiencia Flota */}
          <div style={cardStyle} className={`flex flex-col justify-between h-72 transition-all duration-300 ${
            pulse ? 'animate-pulse-subtle' : ''
          }`}>
            <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase text-center font-mono">Eficiencia Flota (Radar)</span>
            <div className="h-52 w-full flex justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="65%" data={radarData}>
                  <PolarGrid stroke="#334155" />
                  <PolarAngleAxis dataKey="subject" stroke="#64748b" fontSize={8} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#475569" fontSize={7} />
                  <Radar name="CAM-001" dataKey="CAM-001" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.15} isAnimationActive={true} animationDuration={500} />
                  <Radar name="CAM-002" dataKey="CAM-002" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.15} isAnimationActive={true} animationDuration={500} />
                  <Radar name="CAM-003" dataKey="CAM-003" stroke="#64748b" fill="#64748b" fillOpacity={0.15} isAnimationActive={true} animationDuration={500} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 8, paddingTop: 5 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Widget 3: Eventos y Alertas (Bar Chart) */}
          <div style={cardStyle} className={`flex flex-col justify-between h-72 transition-all duration-300 ${
            pulse ? 'animate-pulse-subtle' : ''
          }`}>
            <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase text-center font-mono">Distribución de Alertas Históricas</span>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 10, right: 5, left: -25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="bloque" stroke="#64748b" fontSize={7} />
                  <YAxis stroke="#64748b" fontSize={8} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', color: '#f8fafc' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 8 }} />
                  <Bar dataKey="Velocidad" fill="#b91c1c" radius={[2, 2, 0, 0]} isAnimationActive={true} animationDuration={500} />
                  <Bar dataKey="Combustible" fill="#7f1d1d" radius={[2, 2, 0, 0]} isAnimationActive={true} animationDuration={500} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* Footer Barra de Estado Técnica */}
      <footer 
        style={{ 
          backgroundColor: '#020202', 
          borderTop: '1px solid #27272a', 
          padding: '6px 16px', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          fontSize: '11px', 
          fontFamily: 'monospace', 
          color: '#64748b' 
        }}
        className="w-full flex-wrap gap-4 -mx-3"
      >
        {/* Bloque de Métricas Izquierdo */}
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span>COBERTURA SEÑAL:</span>{' '}
            <span style={{ color: '#06b6d4', fontWeight: 'bold' }}>98.2%</span>
          </div>
          <div>
            <span>CICLO DE DATOS:</span>{' '}
            <span style={{ color: '#06b6d4', fontWeight: 'bold' }}>3s</span>
          </div>
          <div>
            <span>LATENCIA API:</span>{' '}
            <span style={{ color: '#06b6d4', fontWeight: 'bold' }}>42ms</span>
          </div>
          <div>
            <span>UNIDADES ACTIVAS:</span>{' '}
            <span style={{ color: '#f59e0b', fontWeight: 'bold' }}>{activeTrucks}/{totalTrucks}</span>
          </div>
          <div>
            <span>ALERTAS ABIERTAS:</span>{' '}
            <span style={{ 
              color: alerts.status === 'alerta_generada' ? '#ef4444' : '#64748b', 
              fontWeight: 'bold' 
            }}>
              {alerts.status === 'alerta_generada' ? alerts.eventos.length : 0}
            </span>
          </div>
        </div>

        {/* Bloque de Metadatos Derecho */}
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span>SMARTFLEET ENTERPRISE · LOGÍSTICA PORTUARIA · CALLAO - PERÚ · © 2026</span>
        </div>
      </footer>
    </div>
  );
};

export default LiveTelemetryDashboard;
