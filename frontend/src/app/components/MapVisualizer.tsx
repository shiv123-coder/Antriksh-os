"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Polyline, useMap, Marker, Popup, ImageOverlay } from "react-leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet marker icons in Next.js
import L from "leaflet";
const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

interface MapVisualizerProps {
  routeData: any | null;
  satelliteImageUrl?: string;
}

function FlyToRoute({ routePath }: { routePath: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (routePath && routePath.length > 0) {
      // Calculate bounds of the route
      const bounds = L.latLngBounds(routePath);
      map.flyToBounds(bounds, { padding: [50, 50], duration: 2.5, easeLinearity: 0.25 });
    }
  }, [routePath, map]);
  return null;
}

export default function MapVisualizer({ routeData, satelliteImageUrl }: MapVisualizerProps) {
  // Pune Coordinates
  const center: [number, number] = [18.5204, 73.8567];

  const [routePath, setRoutePath] = useState<[number, number][]>([]);

  useEffect(() => {
    if (routeData && routeData.path) {
      // If path nodes are integers, map them to mock coordinates around Pune for the demo
      const simulatedPath: [number, number][] = routeData.path.map((node: any, idx: number) => {
        if (Array.isArray(node) && node.length === 2) return [node[0], node[1]];
        // Mock a cool zigzag route in Pune based on the node index
        return [
          18.5204 + (idx * 0.005) * (idx % 2 === 0 ? 1 : -1),
          73.8567 + (idx * 0.005)
        ];
      });
      setRoutePath(simulatedPath);
    } else {
        setRoutePath([]);
    }
  }, [routeData]);

  // The physical bounding box for the AI satellite image (Pune Region)
  const imageBounds: L.LatLngBoundsExpression = [
    [18.5000, 73.8300], // South-West
    [18.5400, 73.8800]  // North-East
  ];

  return (
    <MapContainer 
      center={center} 
      zoom={13} 
      style={{ height: "100%", width: "100%", borderRadius: "1rem", background: "#0f172a" }}
      zoomControl={false}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; OpenStreetMap contributors'
        className="map-tiles"
      />
      
      {routePath.length > 0 && <FlyToRoute routePath={routePath} />}

      {/* Real-Time AI Cloud-Removed Satellite Overlay */}
      {satelliteImageUrl && (
        <ImageOverlay
          url={satelliteImageUrl}
          bounds={imageBounds}
          opacity={0.85}
          zIndex={10}
        />
      )}

      {/* Draw the Route */}
      {routePath.length > 0 && (
        <>
          <Polyline 
            positions={routePath} 
            pathOptions={{ color: '#10b981', weight: 6, opacity: 0.8, lineCap: 'round', className: 'animate-pulse' }} 
          />
          <Marker position={routePath[0]} icon={icon}>
             <Popup>Evacuation Start</Popup>
          </Marker>
          <Marker position={routePath[routePath.length - 1]} icon={icon}>
             <Popup>Safe Zone Destination</Popup>
          </Marker>
        </>
      )}
    </MapContainer>
  );
}
