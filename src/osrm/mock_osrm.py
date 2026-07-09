from http.server import HTTPServer, BaseHTTPRequestHandler
import json
import urllib.parse

ROUTES = {
    "market": [
        [-122.4350, 37.7628], [-122.4330, 37.7638], [-122.4310, 37.7649], [-122.4287, 37.7674],
        [-122.4267, 37.7691], [-122.4253, 37.7701], [-122.4223, 37.7725], [-122.4181, 37.7758],
        [-122.4143, 37.7788], [-122.4101, 37.7821], [-122.4058, 37.7854], [-122.4013, 37.7891],
        [-122.3982, 37.7915], [-122.3938, 37.7952]
    ],
    "van_ness": [
        [-122.4196, 37.7650], [-122.4193, 37.7750], [-122.4203, 37.7801], [-122.4215, 37.7860],
        [-122.4237, 37.7963], [-122.4246, 37.8010], [-122.4254, 37.8048]
    ],
    "lombard": [
        [-122.4485, 37.7966], [-122.4468, 37.7972], [-122.4428, 37.7978], [-122.4363, 37.7986],
        [-122.4300, 37.7994], [-122.4246, 37.8010], [-122.4195, 37.8020], [-122.4140, 37.8033],
        [-122.4111, 37.8037], [-122.4070, 37.8042]
    ],
    "california": [
        [-122.4014, 37.7938], [-122.4090, 37.7931], [-122.4150, 37.7923], [-122.4215, 37.7915],
        [-122.4310, 37.7903], [-122.4370, 37.7895], [-122.4430, 37.7887], [-122.4490, 37.7879],
        [-122.4550, 37.7871], [-122.4610, 37.7863], [-122.4678, 37.7854], [-122.4700, 37.7850],
        [-122.4716, 37.7847]
    ],
    "geary": [
        [-122.4930, 37.7788], [-122.4840, 37.7797], [-122.4760, 37.7806], [-122.4690, 37.7813],
        [-122.4590, 37.7825], [-122.4490, 37.7836], [-122.4410, 37.7845], [-122.4330, 37.7854],
        [-122.4250, 37.7863], [-122.4215, 37.7860], [-122.4101, 37.7867], [-122.4020, 37.7882]
    ],
    "embarcadero": [
        [-122.4120, 37.8085], [-122.4048, 37.8062], [-122.3978, 37.7997], [-122.3934, 37.7963],
        [-122.3892, 37.7909], [-122.3881, 37.7888], [-122.3879, 37.7821]
    ],
    "mission": [
        [-122.4221, 37.7423], [-122.4185, 37.7490], [-122.4189, 37.7554], [-122.4193, 37.7618],
        [-122.4201, 37.7682], [-122.4184, 37.7746], [-122.4093, 37.7809], [-122.3995, 37.7878],
        [-122.3930, 37.7938]
    ],
    "noe_valley": [
        [-122.4371, 37.7534], [-122.4357, 37.7532], [-122.4330, 37.7530], [-122.4305, 37.7528],
        [-122.4280, 37.7526], [-122.4255, 37.7523], [-122.4225, 37.7520], [-122.4200, 37.7517]
    ],
    "columbus": [
        [-122.4038, 37.7954], [-122.4069, 37.7979], [-122.4094, 37.7999], [-122.4101, 37.8005],
        [-122.4116, 37.8015], [-122.4140, 37.8033], [-122.4162, 37.8051], [-122.4188, 37.8071]
    ],
    "fell": [
        [-122.4190, 37.7758], [-122.4225, 37.7762], [-122.4260, 37.7765], [-122.4320, 37.7769],
        [-122.4380, 37.7774], [-122.4440, 37.7779], [-122.4540, 37.7784]
    ]
}

class OSRMHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        if path.startswith("/route/v1/driving/"):
            coords_str = path[len("/route/v1/driving/"):]
            
            selected_coords = ROUTES["california"]
            if "-122.435" in coords_str:
                selected_coords = ROUTES["market"]
            elif "-122.4196" in coords_str:
                selected_coords = ROUTES["van_ness"]
            elif "-122.4485" in coords_str:
                selected_coords = ROUTES["lombard"]
            elif "-122.493" in coords_str:
                selected_coords = ROUTES["geary"]
            elif "-122.412" in coords_str:
                selected_coords = ROUTES["embarcadero"]
            elif "-122.4221" in coords_str:
                selected_coords = ROUTES["mission"]
            elif "-122.4371" in coords_str:
                selected_coords = ROUTES["noe_valley"]
            elif "-122.4038" in coords_str:
                selected_coords = ROUTES["columbus"]
            elif "-122.419" in coords_str:
                selected_coords = ROUTES["fell"]
                
            response = {
                "code": "Ok",
                "routes": [
                    {
                        "geometry": {
                            "coordinates": selected_coords,
                            "type": "LineString"
                        },
                        "legs": [],
                        "weight_name": "routetime",
                        "weight": 600,
                        "duration": 600,
                        "distance": 5000
                    }
                ],
                "waypoints": []
            }
            
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(response).encode("utf-8"))
            return
            
        self.send_response(404)
        self.end_headers()

if __name__ == "__main__":
    server = HTTPServer(("0.0.0.0", 5000), OSRMHandler)
    print("Mock OSRM Engine listening on port 5000...")
    server.serve_forever()
