"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { TelemetryAircraft, TelemetryQuake } from "@/app/api/telemetry/route";

interface AetherMapProps {
  lat: number;
  lng: number;
  radiusM?: number;
  onLocationChange: (lat: number, lng: number) => void;
  cloudFreeUrl?: string | null;
  overlayOpacity?: number;
  aircraft?: TelemetryAircraft[];
  earthquakes?: TelemetryQuake[];
  showTelemetry?: boolean;
  isLoading?: boolean;
  flyTrigger?: number;
}

const STREET_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const STREET_ATTR = "OpenStreetMap";
const ESRI_URL = "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ESRI_ATTR =
  "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, USDA, USGS, and the GIS User Community";

export default function AetherMap({
  lat,
  lng,
  radiusM = 5000,
  onLocationChange,
  cloudFreeUrl,
  overlayOpacity = 0.88,
  aircraft = [],
  earthquakes = [],
  showTelemetry = true,
  isLoading,
  flyTrigger,
}: AetherMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const streetLayerRef = useRef<L.TileLayer | null>(null);
  const aerialLayerRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const ringRef = useRef<L.CircleMarker | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const telemetryLayerRef = useRef<L.LayerGroup | null>(null);
  const onLocationChangeRef = useRef(onLocationChange);
  const [basemap, setBasemap] = useState<"street" | "aerial">("aerial");

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [lat, lng],
      zoom: radiusM <= 1500 ? 14 : 12,
      zoomControl: false,
      attributionControl: true,
    });

      const streetLayer = L.tileLayer(STREET_URL, {
        attribution: STREET_ATTR,
        maxZoom: 19,
    });
    const aerialLayer = L.tileLayer(ESRI_URL, {
      attribution: ESRI_ATTR,
      maxZoom: 19,
    });

    aerialLayer.addTo(map);
    streetLayerRef.current = streetLayer;
    aerialLayerRef.current = aerialLayer;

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

    telemetryLayerRef.current = L.layerGroup().addTo(map);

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
    const map = mapRef.current;
    const street = streetLayerRef.current;
    const aerial = aerialLayerRef.current;
    if (!map || !street || !aerial) return;

    if (basemap === "aerial") {
      if (map.hasLayer(street)) map.removeLayer(street);
      if (!map.hasLayer(aerial)) aerial.addTo(map);
      aerial.bringToBack();
    } else {
      if (map.hasLayer(aerial)) map.removeLayer(aerial);
      if (!map.hasLayer(street)) street.addTo(map);
      street.bringToBack();
    }
  }, [basemap]);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !ringRef.current) return;
    markerRef.current.setLatLng([lat, lng]);
    ringRef.current.setLatLng([lat, lng]);
  }, [lat, lng]);

  useEffect(() => {
    if (!mapRef.current || !flyTrigger) return;
      mapRef.current.flyTo([lat, lng], radiusM <= 1500 ? 15 : 13, {
        duration: 1.4,
        easeLinearity: 0.25,
      });
  }, [flyTrigger, lat, lng, radiusM]);

  useEffect(() => {
    if (!mapRef.current) return;

    if (overlayRef.current) {
      mapRef.current.removeLayer(overlayRef.current);
      overlayRef.current = null;
    }

    if (cloudFreeUrl) {
      const rMeters = Math.max(800, radiusM);
      const latOffset = rMeters / 111320;
      const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
      const lngOffset = rMeters / (111320 * cosLat);

      const bounds: L.LatLngBoundsExpression = [
        [lat - latOffset, lng - lngOffset],
        [lat + latOffset, lng + lngOffset],
      ];

      const overlay = L.imageOverlay(cloudFreeUrl, bounds, {
        opacity: overlayOpacity,
        interactive: false,
        className: "aether-overlay-image",
      }).addTo(mapRef.current);

      overlayRef.current = overlay;

      mapRef.current.flyToBounds(bounds, {
        padding: [40, 40],
        duration: 1.1,
      });
    }
}, [cloudFreeUrl, lat, lng, radiusM, overlayOpacity]);

useEffect(() => {
  if (!overlayRef.current) return;
  overlayRef.current.setOpacity(overlayOpacity);
}, [overlayOpacity]);

useEffect(() => {
  const group = telemetryLayerRef.current;
  if (!group) return;
  group.clearLayers();
  if (!showTelemetry) return;

  aircraft.forEach((ac) => {
    const icon = L.divIcon({
      className: "aether-ac-marker",
      html: `<div style="transform:rotate(${Math.round(ac.heading)}deg);font-size:14px;line-height:14px;color:#0284c7;text-shadow:0 0 3px #fff,0 0 3px #fff;">▲</div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });
    L.marker([ac.lat, ac.lng], { icon })
      .bindTooltip(
        `${ac.callsign} (${ac.type}) · ${ac.altFt.toLocaleString()} ft · ${ac.speedKt} kt`,
        { direction: "top" }
      )
      .addTo(group);
  });

  earthquakes.forEach((eq) => {
    L.circleMarker([eq.lat, eq.lng], {
      radius: Math.max(4, eq.mag * 1.8),
      color: "#dc2626",
      fillColor: "#ef4444",
      fillOpacity: 0.35,
      weight: 1.2,
    })
      .bindTooltip(`M${eq.mag.toFixed(1)} · ${eq.place}`, { direction: "top" })
      .addTo(group);
  });
}, [aircraft, earthquakes, showTelemetry]);

return (
  <div className="relative w-full h-full rounded-xl overflow-hidden">
    <div ref={mapContainerRef} className="w-full h-full" />

    {isLoading && (
      <div className="absolute inset-0 bg-[#ffffff]/75 backdrop-blur-sm z-[1000] flex flex-col items-center justify-center">
        <div className="w-7 h-7 rounded-full border-2 border-[#111827]/15 border-t-[#0066cc] animate-spin" />
        <p className="text-[#111827] font-medium mt-3 text-[13px]">
          Fetching SAR, optical, and AlphaEarth layers
        </p>
        <p className="text-[#4b5565] text-[12px] mt-0.5">
          Running FFT cross-attention inference ({(radiusM / 1000).toFixed(1)} km radius)
        </p>
      </div>
    )}

    <div className="absolute top-3 left-3 z-[1000] bg-[#ffffff]/95 backdrop-blur-sm border border-[var(--hairline-strong)] rounded-lg px-3 py-1.5 text-[12px] font-mono tabular-nums text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
      <span className="text-[#6b7487]">Lat</span> {lat.toFixed(4)}
      <span className="text-[#d1d5db] mx-2">|</span>
      <span className="text-[#6b7487]">Lng</span> {lng.toFixed(4)}
    </div>

    {/* Street vs Esri Aerial Basemap Switcher */}
    <div className="absolute bottom-3 left-3 z-[1000] inline-flex items-center gap-0.5 bg-[#ffffff]/95 backdrop-blur-sm border border-[var(--hairline-strong)] rounded-lg p-0.5 shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
      <button
        type="button"
        onClick={() => setBasemap("aerial")}
        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${basemap === "aerial" ? "bg-[#0066cc] text-white" : "text-[#4b5565] hover:text-[#111827]"
          }`}
      >
        Aerial (0.5m)
      </button>
      <button
        type="button"
        onClick={() => setBasemap("street")}
        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${basemap === "street" ? "bg-[#0066cc] text-white" : "text-[#4b5565] hover:text-[#111827]"
          }`}
      >
        Street (OSM)
      </button>
    </div>

    {!cloudFreeUrl && !isLoading && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[1000] hidden sm:block bg-[#ffffff]/95 backdrop-blur-sm border border-[var(--hairline-strong)] rounded-lg px-3.5 py-1.5 text-[12px] text-[#4b5565] shadow-[0_1px_2px_rgba(0,0,0,0.06)] whitespace-nowrap">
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
