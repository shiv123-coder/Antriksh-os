"use client";

import { useEffect, useRef, useState } from "react";
import type {
  TelemetryAircraft,
  TelemetryQuake,
  TelemetrySatPos,
} from "@/app/api/telemetry/route";

export const CESIUM_TOKEN_STORAGE_KEY = "antariksh_cesium_ion_token";

interface GodsEye3DProps {
  lat: number;
  lng: number;
  radiusM?: number;
  cloudFreeUrl?: string | null;
  aircraft?: TelemetryAircraft[];
  satellites?: TelemetrySatPos[];
  earthquakes?: TelemetryQuake[];
}

type VisionMode = "standard" | "nvg" | "flir";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CesiumNS = any;

const CESIUM_VERSION = "1.148";
const CESIUM_BASE = `https://cesium.com/downloads/cesiumjs/releases/${CESIUM_VERSION}/Build/Cesium/`;
const ESRI_AERIAL_URL =
  "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

let cesiumLoadPromise: Promise<CesiumNS> | null = null;

function loadCesiumFromCdn(): Promise<CesiumNS> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Cesium requires a browser context"));
  }
  const win = window as unknown as { Cesium?: CesiumNS; CESIUM_BASE_URL?: string };
  if (win.Cesium) return Promise.resolve(win.Cesium);
  if (cesiumLoadPromise) return cesiumLoadPromise;

  cesiumLoadPromise = new Promise((resolve, reject) => {
    win.CESIUM_BASE_URL = CESIUM_BASE;

    const cssId = "cesium-widgets-css";
    if (!document.getElementById(cssId)) {
      const link = document.createElement("link");
      link.id = cssId;
      link.rel = "stylesheet";
      link.href = `${CESIUM_BASE}Widgets/widgets.css`;
      document.head.appendChild(link);
    }

    const scriptId = "cesium-cdn-script";
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(win.Cesium));
      existing.addEventListener("error", () => reject(new Error("Failed to load CesiumJS")));
      return;
    }

    const script = document.createElement("script");
    script.id = scriptId;
    script.src = `${CESIUM_BASE}Cesium.js`;
    script.async = true;
    script.onload = () => {
      if (win.Cesium) resolve(win.Cesium);
      else reject(new Error("Cesium global unavailable after script load"));
    };
    script.onerror = () => {
      cesiumLoadPromise = null;
      reject(new Error("Failed to load CesiumJS script"));
    };
    document.head.appendChild(script);
  });

  return cesiumLoadPromise;
}

export default function GodsEye3D({
  lat,
  lng,
  radiusM = 5000,
  cloudFreeUrl,
  aircraft = [],
  satellites = [],
  earthquakes = [],
}: GodsEye3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const viewerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cesiumRef = useRef<CesiumNS>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sarLayerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sarLayerHostRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const googleTilesetRef = useRef<any>(null);

  const [ionToken, setIonToken] = useState<string>(() => {
    if (typeof window === "undefined") return process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN || "";
    return (
      localStorage.getItem(CESIUM_TOKEN_STORAGE_KEY) ||
      process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN ||
      ""
    );
  });
  const [tokenInput, setTokenInput] = useState(ionToken);
  const [showTokenBox, setShowTokenBox] = useState(false);
  const [vision, setVision] = useState<VisionMode>("standard");
  const [meshStatus, setMeshStatus] = useState<"loading" | "google3d" | "esri" | "error">("loading");
  const [statusNote, setStatusNote] = useState("Loading Cesium 3D globe...");

  // Initialize / rebuild Cesium Viewer when Cesium ion token changes
  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    const init = async () => {
      setMeshStatus("loading");
      setStatusNote(ionToken ? "Loading Google Photorealistic 3D Tiles..." : "Booting Esri 3D aerial globe...");
      try {
        const Cesium = await loadCesiumFromCdn();
        if (cancelled || !containerRef.current) return;
        cesiumRef.current = Cesium;

        if (viewerRef.current && !viewerRef.current.isDestroyed()) {
          viewerRef.current.destroy();
          viewerRef.current = null;
        }
        googleTilesetRef.current = null;
        sarLayerRef.current = null;
        sarLayerHostRef.current = null;

        const trimmedToken = ionToken.trim();
        Cesium.Ion.defaultAccessToken = trimmedToken;

        const viewer = new Cesium.Viewer(containerRef.current, {
          baseLayer: false,
          baseLayerPicker: false,
          geocoder: trimmedToken ? Cesium.IonGeocodeProviderType.GOOGLE : false,
          timeline: false,
          animation: false,
          homeButton: false,
          sceneModePicker: false,
          navigationHelpButton: false,
          fullscreenButton: false,
          infoBox: true,
          selectionIndicator: true,
        });

        viewerRef.current = viewer;

        // Remove default Cesium credit noise softly while keeping imagery credit compliant
        viewer.scene.globe.enableLighting = true;
        if (viewer.scene.skyAtmosphere) {
          viewer.scene.skyAtmosphere.show = true;
        }

        // Always attach Esri World Imagery base layer first as fast zero-key 0.5m aerial layer
        const esriProvider = new Cesium.UrlTemplateImageryProvider({
          url: ESRI_AERIAL_URL,
          maximumLevel: 19,
          credit: "Tiles © Esri, Maxar, Earthstar Geographics",
        });
        viewer.imageryLayers.addImageryProvider(esriProvider);

        let usingGoogle3d = false;
        if (trimmedToken) {
          try {
            const tileset = await Cesium.createGooglePhotorealistic3DTileset({
              onlyUsingWithGoogleGeocoder: true,
            });
            if (!cancelled && !viewer.isDestroyed()) {
              viewer.scene.primitives.add(tileset);
              viewer.scene.globe.show = false;
              googleTilesetRef.current = tileset;
              usingGoogle3d = true;
              setMeshStatus("google3d");
              setStatusNote("Google Photorealistic 3D Tiles active");
            }
          } catch {
            if (!cancelled) {
              setMeshStatus("esri");
              setStatusNote("Token fallback: Esri Aerial 3D Globe");
            }
          }
        }

        if (!usingGoogle3d && !cancelled) {
          setMeshStatus("esri");
          setStatusNote("Esri Aerial 3D Globe (keyless)");
        }

        if (!cancelled && !viewer.isDestroyed()) {
          viewer.camera.flyTo({
            destination: Cesium.Cartesian3.fromDegrees(
              lng,
              lat - 0.012,
              radiusM <= 1500 ? 1200 : 2800
            ),
            orientation: {
              heading: Cesium.Math.toRadians(12),
              pitch: Cesium.Math.toRadians(-38),
              roll: 0,
            },
            duration: 1.5,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setMeshStatus("error");
          setStatusNote(err instanceof Error ? err.message : "Failed to initialize 3D globe");
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      googleTilesetRef.current = null;
      sarLayerRef.current = null;
      sarLayerHostRef.current = null;
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ionToken]);

  // Smooth camera retarget when coordinates or radius change
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium || viewer.isDestroyed()) return;

    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        lng,
        lat - 0.01,
        radiusM <= 1500 ? 1100 : 2800
      ),
      orientation: {
        heading: Cesium.Math.toRadians(12),
        pitch: Cesium.Math.toRadians(-38),
        roll: 0,
      },
      duration: 1.2,
    });
  }, [lat, lng, radiusM]);

  // Drape live AETHER-SAR cloud-free footprint on globe + target boundary box
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium || viewer.isDestroyed()) return;

    if (sarLayerRef.current && sarLayerHostRef.current) {
      try {
        if (!sarLayerHostRef.current.isDestroyed?.()) {
          sarLayerHostRef.current.remove(sarLayerRef.current, true);
        }
      } catch {
        // ignore if already destroyed
      }
      sarLayerRef.current = null;
      sarLayerHostRef.current = null;
    }

    const rMeters = Math.max(800, radiusM);
    const latOffset = rMeters / 111320;
    const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    const lngOffset = rMeters / (111320 * cosLat);

    const tilesetLayers =
      meshStatus === "google3d" ? googleTilesetRef.current?.imageryLayers : null;
    const hostLayers = tilesetLayers ?? (viewer.scene.globe.show ? viewer.imageryLayers : null);

    if (cloudFreeUrl && hostLayers) {
      try {
        const provider = new Cesium.SingleTileImageryProvider({
          url: cloudFreeUrl,
          rectangle: Cesium.Rectangle.fromDegrees(
            lng - lngOffset,
            lat - latOffset,
            lng + lngOffset,
            lat + latOffset
          ),
        });
        const layer = new Cesium.ImageryLayer(provider);
        layer.alpha = 0.85;
        hostLayers.add(layer);
        sarLayerRef.current = layer;
        sarLayerHostRef.current = hostLayers;
      } catch {
        // CORS or invalid preview URL is safely ignored on 3D overlay
      }
    }
  }, [cloudFreeUrl, lat, lng, radiusM, meshStatus]);

  // Render & update live aircraft, Sentinel satellites, and USGS earthquakes
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium || viewer.isDestroyed()) return;

    const renderEntities = () => {
      if (viewer.isDestroyed()) return;
      viewer.entities.removeAll();

      const rMeters = Math.max(800, radiusM);
      const latOffset = rMeters / 111320;
      const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
      const lngOffset = rMeters / (111320 * cosLat);

      // Target AOI perimeter outline
      viewer.entities.add({
        name: "AETHER-SAR Scan Footprint",
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArray([
            lng - lngOffset,
            lat - latOffset,
            lng + lngOffset,
            lat - latOffset,
            lng + lngOffset,
            lat + latOffset,
            lng - lngOffset,
            lat + latOffset,
            lng - lngOffset,
            lat - latOffset,
          ]),
          width: 2,
          material: Cesium.Color.fromCssColorString("#38bdf8"),
          clampToGround: true,
        },
        description: `Target: ${lat.toFixed(4)}, ${lng.toFixed(4)} (${(rMeters / 1000).toFixed(1)} km radius)`,
      });

      // Live ADS-B aircraft in 3D altitude
      aircraft.forEach((ac) => {
        const altMeters = Math.max(150, ac.altFt * 0.3048);
        viewer.entities.add({
          name: `${ac.callsign} (${ac.type})`,
          position: Cesium.Cartesian3.fromDegrees(ac.lng, ac.lat, altMeters),
          point: {
            pixelSize: 7,
            color: Cesium.Color.fromCssColorString("#38bdf8"),
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 1.5,
          },
          label: {
            text: ac.callsign,
            font: "11px ui-monospace, monospace",
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new Cesium.Cartesian2(0, -12),
            distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 450_000),
          },
          description: `<b>${ac.callsign}</b> · Type: ${ac.type}<br/>Altitude: ${ac.altFt.toLocaleString()} ft<br/>Speed: ${ac.speedKt} kt · Heading: ${Math.round(ac.heading)}°`,
        });
      });

      // Live satellites propagated server-side via SGP4
      satellites.forEach((sat, idx) => {
        const satAltM = Math.max(200_000, sat.altKm * 1000);
        const color =
          sat.group === "station"
            ? Cesium.Color.fromCssColorString("#facc15")
            : Cesium.Color.fromCssColorString("#34d399");

        viewer.entities.add({
          name: sat.name,
          position: Cesium.Cartesian3.fromDegrees(sat.lng, sat.lat, satAltM),
          point: {
            pixelSize: 9,
            color,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 1.5,
          },
          label: {
            text: sat.name,
            font: "11px ui-monospace, monospace",
            fillColor: color,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new Cesium.Cartesian2(0, -14),
          },
          description: `<b>${sat.name}</b><br/>Lat: ${sat.lat.toFixed(2)}° · Lng: ${sat.lng.toFixed(2)}°<br/>Altitude: ${Math.round(sat.altKm)} km`,
        });

        // Show orbit arc for first 2 Sentinel sats + ISS to keep visual clutter clean
        if (sat.trail.length >= 2 && idx < 3) {
          viewer.entities.add({
            polyline: {
              positions: sat.trail.map((p) =>
                Cesium.Cartesian3.fromDegrees(p.lng, p.lat, p.altM)
              ),
              width: 1.5,
              material: color.withAlpha(0.55),
            },
          });
        }
      });

      // USGS Earthquakes
      earthquakes.forEach((eq) => {
        viewer.entities.add({
          name: `M${eq.mag.toFixed(1)} Earthquake`,
          position: Cesium.Cartesian3.fromDegrees(eq.lng, eq.lat, 500),
          point: {
            pixelSize: Math.max(6, eq.mag * 2.1),
            color: Cesium.Color.fromCssColorString("#ef4444").withAlpha(0.85),
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 1,
          },
          description: `<b>Magnitude ${eq.mag.toFixed(1)}</b><br/>${eq.place}`,
        });
      });
    };

    renderEntities();
  }, [aircraft, satellites, earthquakes, lat, lng, radiusM, meshStatus]);

  const handleSaveToken = () => {
    const clean = tokenInput.trim();
    if (clean) {
      localStorage.setItem(CESIUM_TOKEN_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(CESIUM_TOKEN_STORAGE_KEY);
    }
    setIonToken(clean);
    setShowTokenBox(false);
  };

  const flyView = (preset: "city" | "orbit") => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium || viewer.isDestroyed()) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        lng,
        preset === "city" ? lat - 0.008 : lat,
        preset === "city" ? 850 : 2_800_000
      ),
      orientation: {
        heading: Cesium.Math.toRadians(preset === "city" ? 15 : 0),
        pitch: Cesium.Math.toRadians(preset === "city" ? -35 : -88),
        roll: 0,
      },
      duration: 1.4,
    });
  };

  const canvasFilter =
    vision === "nvg"
      ? "brightness(1.15) contrast(1.35) sepia(1) hue-rotate(68deg) saturate(2.2)"
      : vision === "flir"
      ? "grayscale(1) contrast(1.55) invert(1) brightness(1.05)"
      : "none";

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden bg-[#0b1120]">
      <div
        ref={containerRef}
        style={{ filter: canvasFilter }}
        className="w-full h-full transition-[filter] duration-200"
      />

      {/* Top HUD status strip */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-2 bg-[#0b1120]/85 text-white backdrop-blur-md border border-white/15 rounded-lg px-3 py-1.5 text-[11px] font-mono">
          <span
            className={`w-2 h-2 rounded-full ${
              meshStatus === "google3d"
                ? "bg-[#34d399]"
                : meshStatus === "esri"
                ? "bg-[#38bdf8]"
                : meshStatus === "error"
                ? "bg-[#ef4444]"
                : "bg-[#facc15] animate-pulse"
            }`}
          />
          <span>{statusNote}</span>
          <span className="text-white/40">|</span>
          <span>{aircraft.length} flights</span>
          <span className="text-white/40">|</span>
          <span>{satellites.length} sats</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="inline-flex items-center bg-[#0b1120]/85 backdrop-blur-md border border-white/15 rounded-lg p-0.5 text-[11px] font-medium">
            {(["standard", "nvg", "flir"] as VisionMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setVision(mode)}
                className={`px-2 py-1 rounded-md uppercase transition-colors ${
                  vision === mode ? "bg-[#0066cc] text-white" : "text-white/75 hover:text-white"
                }`}
              >
                {mode === "standard" ? "EO" : mode.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => flyView("city")}
            className="px-2.5 py-1.5 rounded-lg bg-[#0b1120]/85 hover:bg-[#1e293b] text-white border border-white/15 text-[11px] font-medium backdrop-blur-md"
          >
            Street 3D
          </button>
          <button
            type="button"
            onClick={() => flyView("orbit")}
            className="px-2.5 py-1.5 rounded-lg bg-[#0b1120]/85 hover:bg-[#1e293b] text-white border border-white/15 text-[11px] font-medium backdrop-blur-md"
          >
            Orbit
          </button>
          <button
            type="button"
            onClick={() => setShowTokenBox((prev) => !prev)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0b1120]/85 hover:bg-[#1e293b] text-[#38bdf8] border border-[#38bdf8]/40 text-[11px] font-medium backdrop-blur-md"
          >
            {ionToken ? "3D Token ✓" : "Unlock Google 3D"}
          </button>
        </div>
      </div>

      {/* Optional zero-card Cesium ion token popover */}
      {showTokenBox && (
        <div className="absolute top-14 right-3 z-30 w-80 p-3.5 rounded-xl bg-[#0f172a]/95 text-white border border-white/20 shadow-xl backdrop-blur-md space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-medium">Google Photorealistic 3D Tiles</p>
            <button
              type="button"
              onClick={() => setShowTokenBox(false)}
              className="text-[11px] text-white/60 hover:text-white"
            >
              Close
            </button>
          </div>
          <p className="text-[11px] text-white/70 leading-relaxed">
            Paste a free Cesium ion Community token (no credit card required, 1,000 sessions/mo at{" "}
            <a
              href="https://ion.cesium.com/tokens"
              target="_blank"
              rel="noreferrer"
              className="text-[#38bdf8] underline"
            >
              ion.cesium.com
            </a>
            ) to load real 3D Google Earth buildings over your coordinates.
          </p>
          <input
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
            className="w-full h-8 px-2.5 rounded-lg bg-black/50 border border-white/20 text-[12px] font-mono text-white focus:outline-none focus:border-[#38bdf8]"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setTokenInput("");
                localStorage.removeItem(CESIUM_TOKEN_STORAGE_KEY);
                setIonToken("");
                setShowTokenBox(false);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] text-white/70 hover:text-white"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={handleSaveToken}
              className="px-3 py-1 rounded-md bg-[#0066cc] hover:bg-[#0052a3] text-white text-[11px] font-medium"
            >
              Save &amp; Reload
            </button>
          </div>
        </div>
      )}
    </div>
  );
}