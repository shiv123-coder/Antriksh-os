"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface AetherMapProps {
  lat: number;
  lng: number;
  onLocationChange: (lat: number, lng: number) => void;
  cloudFreeUrl?: string | null;
  isLoading?: boolean;
  flyTrigger?: number;
}

export default function AetherMap({
  lat,
  lng,
  onLocationChange,
  cloudFreeUrl,
  isLoading,
  flyTrigger,
}: AetherMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const pulseMarkerRef = useRef<L.CircleMarker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [lat, lng],
      zoom: 12,
      zoomControl: false,
      attributionControl: true,
    });

    // Dark satellite tiles
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics",
        maxZoom: 19,
      }
    ).addTo(map);

    // Add a subtle labels layer on top
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png",
      {
        attribution: "© OpenStreetMap contributors © CARTO",
        maxZoom: 19,
        pane: "overlayPane",
      }
    ).addTo(map);

    // Zoom control on the right
    L.control.zoom({ position: "topright" }).addTo(map);

    // Custom pulsing marker
    const pulseMarker = L.circleMarker([lat, lng], {
      radius: 10,
      color: "#3b82f6",
      fillColor: "#3b82f6",
      fillOpacity: 0.4,
      weight: 2,
      className: "aether-pulse-marker",
    }).addTo(map);
    pulseMarkerRef.current = pulseMarker;

    // Main marker
    const markerIcon = L.divIcon({
      className: "aether-marker",
      html: `<div style="
        width: 20px; height: 20px; 
        background: radial-gradient(circle, #60a5fa 0%, #3b82f6 50%, #1d4ed8 100%);
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 0 20px rgba(59, 130, 246, 0.8), 0 0 40px rgba(59, 130, 246, 0.4);
      "></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });

    const marker = L.marker([lat, lng], { icon: markerIcon }).addTo(map);
    markerRef.current = marker;

    // Click handler — update coordinates on map click
    map.on("click", (e: L.LeafletMouseEvent) => {
      const { lat: clickLat, lng: clickLng } = e.latlng;
      marker.setLatLng([clickLat, clickLng]);
      pulseMarker.setLatLng([clickLat, clickLng]);
      onLocationChange(
        parseFloat(clickLat.toFixed(4)),
        parseFloat(clickLng.toFixed(4))
      );
    });

    // Move end handler — sync coordinates when map is dragged
    map.on("moveend", () => {
      const center = map.getCenter();
      // Only update if no marker interaction is happening
    });

    mapRef.current = map;
    setMapReady(true);

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update marker position when lat/lng changes externally
  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !pulseMarkerRef.current) return;
    markerRef.current.setLatLng([lat, lng]);
    pulseMarkerRef.current.setLatLng([lat, lng]);
  }, [lat, lng]);

  // Fly-to animation when fetch is triggered
  useEffect(() => {
    if (!mapRef.current || !flyTrigger) return;
    mapRef.current.flyTo([lat, lng], 14, {
      duration: 2.0,
      easeLinearity: 0.25,
    });
  }, [flyTrigger, lat, lng]);

  // Overlay the cloud-free result on the map
  useEffect(() => {
    if (!mapRef.current) return;

    // Remove previous overlay
    if (overlayRef.current) {
      mapRef.current.removeLayer(overlayRef.current);
      overlayRef.current = null;
    }

    if (cloudFreeUrl) {
      // Create bounds around the marker (approximately 500m radius → ~0.005 degrees)
      const bounds: L.LatLngBoundsExpression = [
        [lat - 0.005, lng - 0.005],
        [lat + 0.005, lng + 0.005],
      ];

      const overlay = L.imageOverlay(cloudFreeUrl, bounds, {
        opacity: 0.85,
        interactive: false,
        className: "aether-overlay-image",
      }).addTo(mapRef.current);

      overlayRef.current = overlay;

      // Fly to the overlay area
      mapRef.current.flyToBounds(bounds, {
        padding: [80, 80],
        duration: 1.5,
      });
    }
  }, [cloudFreeUrl, lat, lng]);

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-[#0B1120]/70 backdrop-blur-sm z-[1000] flex flex-col items-center justify-center">
          <div className="relative">
            <div className="w-20 h-20 rounded-full border-4 border-blue-500/30 border-t-blue-500 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-blue-500/20 animate-ping" />
            </div>
          </div>
          <p className="text-blue-400 font-medium mt-4 text-sm">
            Processing Satellite Data...
          </p>
          <p className="text-slate-500 text-xs mt-1">
            Fetching SAR radar & optical imagery
          </p>
        </div>
      )}

      {/* Coordinates HUD overlay */}
      <div className="absolute top-3 left-3 z-[1000] bg-[#0B1120]/80 backdrop-blur-md border border-slate-700/60 rounded-lg px-3 py-2 text-xs font-mono">
        <span className="text-slate-400">LAT:</span>{" "}
        <span className="text-blue-400">{lat.toFixed(4)}</span>
        <span className="text-slate-600 mx-2">|</span>
        <span className="text-slate-400">LNG:</span>{" "}
        <span className="text-blue-400">{lng.toFixed(4)}</span>
      </div>

      {/* Click instruction */}
      {!cloudFreeUrl && !isLoading && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[1000] bg-[#0B1120]/80 backdrop-blur-md border border-slate-700/60 rounded-full px-4 py-2 text-xs text-slate-300">
          <span className="text-blue-400 mr-1">💡</span> Click anywhere on the
          map to select coordinates
        </div>
      )}

      {/* Pulse animation styles */}
      <style jsx global>{`
        .aether-pulse-marker {
          animation: aether-pulse 2s ease-in-out infinite;
        }
        @keyframes aether-pulse {
          0%, 100% {
            opacity: 0.4;
            stroke-width: 2;
          }
          50% {
            opacity: 0.8;
            stroke-width: 4;
          }
        }
        .aether-overlay-image {
          border: 2px solid rgba(59, 130, 246, 0.5);
          border-radius: 4px;
          box-shadow: 0 0 30px rgba(59, 130, 246, 0.3);
          transition: opacity 0.5s ease-in-out;
        }
        .leaflet-container {
          background: #0B1120 !important;
          font-family: inherit;
        }
        .leaflet-control-zoom a {
          background: #0F172A !important;
          color: #94a3b8 !important;
          border-color: #1e293b !important;
        }
        .leaflet-control-zoom a:hover {
          background: #1e293b !important;
          color: white !important;
        }
        .leaflet-control-attribution {
          background: rgba(11, 17, 32, 0.7) !important;
          color: #475569 !important;
          font-size: 9px !important;
        }
        .leaflet-control-attribution a {
          color: #6366f1 !important;
        }
      `}</style>
    </div>
  );
}
