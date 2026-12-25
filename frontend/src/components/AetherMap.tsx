"use client";

import { useEffect, useRef } from "react";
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
  const markerRef = useRef<L.CircleMarker | null>(null);
  const ringRef = useRef<L.CircleMarker | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const onLocationChangeRef = useRef(onLocationChange);

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [lat, lng],
      zoom: 12,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: "topright" }).addTo(map);

    const ring = L.circleMarker([lat, lng], {
      radius: 14,
      color: "#0066cc",
      fillColor: "#0066cc",
      fillOpacity: 0.12,
      weight: 1.5,
    }).addTo(map);
    ringRef.current = ring;

    const marker = L.circleMarker([lat, lng], {
      radius: 6,
      color: "#ffffff",
      fillColor: "#0066cc",
      fillOpacity: 1,
      weight: 2,
    }).addTo(map);
    markerRef.current = marker;

    map.on("click", (e: L.LeafletMouseEvent) => {
      const { lat: clickLat, lng: clickLng } = e.latlng;
      marker.setLatLng([clickLat, clickLng]);
      ring.setLatLng([clickLat, clickLng]);
      onLocationChangeRef.current(
        parseFloat(clickLat.toFixed(4)),
        parseFloat(clickLng.toFixed(4))
      );
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !ringRef.current) return;
    markerRef.current.setLatLng([lat, lng]);
    ringRef.current.setLatLng([lat, lng]);
  }, [lat, lng]);

  useEffect(() => {
    if (!mapRef.current || !flyTrigger) return;
    mapRef.current.flyTo([lat, lng], 14, {
      duration: 1.5,
      easeLinearity: 0.25,
    });
  }, [flyTrigger, lat, lng]);

  useEffect(() => {
    if (!mapRef.current) return;

    if (overlayRef.current) {
      mapRef.current.removeLayer(overlayRef.current);
      overlayRef.current = null;
    }

    if (cloudFreeUrl) {
      const latOffset = 500 / 111320;
      const lngOffset = 500 / 105530;

      const bounds: L.LatLngBoundsExpression = [
        [lat - latOffset, lng - lngOffset],
        [lat + latOffset, lng + lngOffset],
      ];

      const overlay = L.imageOverlay(cloudFreeUrl, bounds, {
        opacity: 0.88,
        interactive: false,
        className: "aether-overlay-image",
      }).addTo(mapRef.current);

      overlayRef.current = overlay;

      mapRef.current.flyToBounds(bounds, {
        padding: [80, 80],
        duration: 1.2,
      });
    }
  }, [cloudFreeUrl, lat, lng]);

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden">
      <div ref={mapContainerRef} className="w-full h-full" />

      {isLoading && (
        <div className="absolute inset-0 bg-[#ffffff]/75 backdrop-blur-sm z-[1000] flex flex-col items-center justify-center">
          <div className="w-7 h-7 rounded-full border-2 border-[#111827]/15 border-t-[#0066cc] animate-spin" />
          <p className="text-[#111827] font-medium mt-3 text-[13px]">
            Fetching SAR and optical bands
          </p>
          <p className="text-[#4b5565] text-[12px] mt-0.5">
            Running FFT cross-attention inference
          </p>
        </div>
      )}

      <div className="absolute top-3 left-3 z-[1000] bg-[#ffffff]/95 backdrop-blur-sm border border-[var(--hairline-strong)] rounded-lg px-3 py-1.5 text-[12px] font-mono tabular-nums text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
        <span className="text-[#6b7487]">Lat</span> {lat.toFixed(4)}
        <span className="text-[#d1d5db] mx-2">|</span>
        <span className="text-[#6b7487]">Lng</span> {lng.toFixed(4)}
      </div>

      {!cloudFreeUrl && !isLoading && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[1000] bg-[#ffffff]/95 backdrop-blur-sm border border-[var(--hairline-strong)] rounded-lg px-3.5 py-1.5 text-[12px] text-[#4b5565] shadow-[0_1px_2px_rgba(0,0,0,0.06)] whitespace-nowrap">
          Click map to target coordinates
        </div>
      )}

      <style jsx global>{`
        .aether-overlay-image {
          border: 1.5px solid #0066cc;
          border-radius: 4px;
        }
        .leaflet-container {
          background: #f5f7fa !important;
          font-family: inherit;
        }
        .leaflet-control-zoom {
          border: 1px solid rgba(17, 24, 39, 0.14) !important;
          border-radius: 8px !important;
          overflow: hidden;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06) !important;
        }
        .leaflet-control-zoom a {
          background: #ffffff !important;
          color: #111827 !important;
          border-color: rgba(17, 24, 39, 0.08) !important;
        }
        .leaflet-control-zoom a:hover {
          background: #f5f7fa !important;
        }
        .leaflet-control-attribution {
          background: rgba(255, 255, 255, 0.85) !important;
          color: #6b7487 !important;
          font-size: 10px !important;
        }
        .leaflet-control-attribution a {
          color: #0066cc !important;
        }
      `}</style>
    </div>
  );
}
