export const VEHICLES = [
  { id: 'CAM-001', driver: 'Diego Morales',    speed: 72,  rpm: 2140, fuel: 78, lat: 37.7749, lng: -122.4194, status: 'active',   heading: 42,  odometer: 82341 },
  { id: 'CAM-002', driver: 'Tomás Okafor',      speed: 0,   rpm: 820,  fuel: 51, lat: 37.7680, lng: -122.4080, status: 'idling',   heading: 0,   odometer: 67890 },
  { id: 'CAM-003', driver: 'Priya Nair',         speed: 58,  rpm: 1820, fuel: 62, lat: 37.7831, lng: -122.4459, status: 'active',   heading: 128, odometer: 103220 },
  { id: 'CAM-004', driver: 'Sven Lindqvist',     speed: 0,   rpm: 0,    fuel: 90, lat: 37.7612, lng: -122.4090, status: 'inactive', heading: 270, odometer: 44110 },
  { id: 'CAM-005', driver: 'Marcus Chen',        speed: 89,  rpm: 2980, fuel: 34, lat: 37.7905, lng: -122.4220, status: 'alert',    heading: 315, odometer: 221009 },
  { id: 'CAM-006', driver: 'Amara Diallo',       speed: 63,  rpm: 1970, fuel: 55, lat: 37.7793, lng: -122.4373, status: 'active',   heading: 200, odometer: 59234 },
  { id: 'CAM-007', driver: 'Yuki Tanaka',        speed: 41,  rpm: 1410, fuel: 88, lat: 37.7714, lng: -122.4540, status: 'active',   heading: 85,  odometer: 31007 },
  { id: 'CAM-008', driver: 'Felix Abebe',        speed: 0,   rpm: 760,  fuel: 43, lat: 37.7625, lng: -122.4280, status: 'idling',   heading: 0,   odometer: 178345 },
  { id: 'CAM-009', driver: 'Nadia Volkov',       speed: 49,  rpm: 1660, fuel: 71, lat: 37.7861, lng: -122.4301, status: 'active',   heading: 160, odometer: 88002 },
  { id: 'CAM-010', driver: 'Carlos Reyes',       speed: 77,  rpm: 2310, fuel: 29, lat: 37.7698, lng: -122.4510, status: 'active',   heading: 50,  odometer: 141823 },
]

export const STATUS_COLOR = {
  active:   'var(--green)',
  idling:   'var(--amber)',
  inactive: 'var(--text-muted)',
  alert:    'var(--red)',
}

export const STATUS_LABEL = {
  active:   'ACTIVE',
  idling:   'IDLE',
  inactive: 'OFF',
  alert:    'ALERT',
}

export const LIVE_ALERTS = [
  { id: 1, vehicle: 'CAM-005', type: 'Overspeed Detected',      detail: '89 km/h in 70 km/h zone — Lombard Corridor',  time: '09:14:22', age: '2 min ago',  severity: 'critical' },
  { id: 2, vehicle: 'CAM-002', type: 'Excessive Braking',       detail: '−0.42g deceleration spike at Market & 4th',   time: '09:07:05', age: '9 min ago',  severity: 'critical' },
  { id: 3, vehicle: 'CAM-008', type: 'Extended Idle',           detail: 'Engine running — 38 min idle, Zone C',         time: '08:36:10', age: '40 min ago', severity: 'warning'  },
  { id: 4, vehicle: 'CAM-010', type: 'Low Fuel Warning',        detail: 'Tank at 29% — nearest depot 4.2 km',           time: '08:22:44', age: '53 min ago', severity: 'warning'  },
  { id: 5, vehicle: 'CAM-001', type: 'Geofence Exit',           detail: 'Departed Zone B perimeter — NW boundary',      time: '08:14:33', age: '1h 1m ago',  severity: 'info'     },
  { id: 6, vehicle: 'CAM-003', type: 'Harsh Acceleration',      detail: '+0.38g spike after signal at Geary & Masonic', time: '07:52:18', age: '1h 23m ago', severity: 'warning'  },
  { id: 7, vehicle: 'CAM-009', type: 'DTC Fault Logged',        detail: 'P0301 — Cylinder 1 Misfire, engine degraded',  time: '07:31:00', age: '1h 44m ago', severity: 'warning'  },
]
