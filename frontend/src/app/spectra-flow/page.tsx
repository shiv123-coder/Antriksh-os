"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Droplets,
  MapPin,
  Satellite,
  Upload,
  Video,
  Navigation,
} from "lucide-react";
import Link from "next/link";

const API = process.env.NEXT_PUBLIC_SPECTRA_API_URL || "http://localhost:8002";

type Alert = {
  alert_level: string;
  mean_ndwi: number;
  dry_fraction: number;
  healthy_fraction: number;
  flooded_fraction: number;
  message: string;
  horizon_days: number;
  sampled_frames?: number;
};

type FrameResult = {
  index: number;
  alert: Alert;
  source_png: string;
  ndwi_heatmap_png: string;
  flood_mask_png: string;
};

type Result = {
  alert: Alert;
  source?: string;
  source_png?: string;
  ndwi_heatmap_png?: string;
  flood_mask_png?: string;
  frames?: FrameResult[];
};

type Mode = "satellite" | "image" | "video";
type Ingest = "live" | "upload";

function pngSrc(b64?: string) {
  return b64 ? `data:image/png;base64,${b64}` : "";
}

function levelColor(level?: string) {
  if (level === "FLOOD") return "text-blue-400";
  if (level === "HIGH") return "text-red-400";
  if (level === "MODERATE") return "text-amber-400";
  return "text-emerald-400";
}

export default function SpectraFlowPage() {
  const [mode, setMode] = useState<Mode>("satellite");
  const [ingest, setIngest] = useState<Ingest>("live");
  const [lat, setLat] = useState("18.6298");
  const [lng, setLng] = useState("74.0013");
  const [dateStart, setDateStart] = useState("2026-08-14");
  const [dateEnd, setDateEnd] = useState("2026-08-21");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [liveOn, setLiveOn] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef = useRef<number | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const stopCamera = () => {
    if (loopRef.current) window.clearInterval(loopRef.current);
    loopRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLiveOn(false);
  };

  const postFile = async (path: string, file: Blob, name: string) => {
    const fd = new FormData();
    fd.append("file", file, name);
    const res = await fetch(`${API}${path}`, { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Analyze failed");
    return data as Result;
  };

  const run = async (fn: () => Promise<Result>) => {
    setIsLoading(true);
    setError("");
    try {
      const data = await fn();
      setResult(data);
      setFrameIdx(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSatellite = (overrideLat?: string, overrideLng?: string) =>
    run(async () => {
      const reqLat = overrideLat ? parseFloat(overrideLat) : parseFloat(lat);
      const reqLng = overrideLng ? parseFloat(overrideLng) : parseFloat(lng);
      
      const res = await fetch(`${API}/api/analyze/satellite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat: reqLat,
          lng: reqLng,
          date_start: dateStart,
          date_end: dateEnd,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Satellite fetch failed");
      return data;
    });

  const onUpload = (file?: File) => {
    if (!file) return;
    const path = mode === "video" ? "/api/analyze/video" : "/api/analyze/image";
    run(() => postFile(path, file, file.name));
  };

  const grabFrameBlob = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) throw new Error("Camera not ready");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No canvas");
    ctx.drawImage(video, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Capture failed"))), "image/jpeg", 0.85);
    });
  };

  const startCamera = async (continuous: boolean) => {
    stopCamera();
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setLiveOn(true);
      if (continuous) {
        loopRef.current = window.setInterval(async () => {
          try {
            const blob = await grabFrameBlob();
            const data = await postFile("/api/analyze/image", blob, "live.jpg");
            setResult(data);
          } catch {
            /* keep stream alive */
          }
        }, 1500);
      }
    } catch {
      setError("Camera permission denied or not available.");
    }
  };

  const snapPhoto = () =>
    run(async () => {
      const blob = await grabFrameBlob();
      return postFile("/api/analyze/image", blob, "capture.jpg");
    });

  const getLiveLocation = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newLat = position.coords.latitude.toFixed(4);
          const newLng = position.coords.longitude.toFixed(4);
          setLat(newLat);
          setLng(newLng);
          fetchSatellite(newLat, newLng);
        },
        (err) => {
          setError("Failed to get live location: " + err.message);
        }
      );
    } else {
      setError("Geolocation is not supported by this browser.");
    }
  };

  const recordClip = async () => {
    if (!streamRef.current) return;
    setError("");
    const rec = new MediaRecorder(streamRef.current);
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: rec.mimeType || "video/webm" });
      run(() => postFile("/api/analyze/video", blob, "capture.webm"));
    };
    rec.start();
    setIsLoading(true);
    window.setTimeout(() => rec.stop(), 4000);
  };

  const shown = result?.frames?.[frameIdx] || result;
  const alert = result?.alert;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 font-sans selection:bg-emerald-500/30">
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
                <Droplets className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="font-bold tracking-wide">SPECTRA-FLOW</h1>
                <p className="text-xs text-slate-400">Crop Stress · NDWI · 64-band HS</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="space-y-6">
            <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50">
              <div className="grid grid-cols-3 gap-1 bg-slate-800/50 p-1 rounded-xl mb-6">
                {(
                  [
                    ["satellite", Satellite, "Satellite"],
                    ["image", Camera, "Image"],
                    ["video", Video, "Video"],
                  ] as const
                ).map(([id, Icon, label]) => (
                  <button
                    key={id}
                    onClick={() => {
                      stopCamera();
                      setMode(id);
                      setResult(null);
                    }}
                    className={`py-2 text-xs font-medium rounded-lg transition-all ${
                      mode === id ? "bg-emerald-500 text-white shadow-lg" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 inline-block mr-1" />
                    {label}
                  </button>
                ))}
              </div>

              {mode === "satellite" ? (
                <div className="space-y-4">
                  <p className="text-xs text-slate-400">
                    Cloud-free crop RGB from AETHER-SAR when available, otherwise live World Imagery of the field.
                  </p>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Field coordinates</label>
                    <button onClick={getLiveLocation} className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors">
                      <Navigation className="w-3 h-3" /> Use Live Location
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Latitude" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500" />
                    <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="Longitude" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input type="date" value={dateStart} onChange={(e) => setDateStart(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm [color-scheme:dark] focus:outline-none focus:border-emerald-500" />
                    <input type="date" value={dateEnd} onChange={(e) => setDateEnd(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm [color-scheme:dark] focus:outline-none focus:border-emerald-500" />
                  </div>
                  <button onClick={() => fetchSatellite()} disabled={isLoading} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium py-3 rounded-xl">
                    <MapPin className="w-4 h-4 inline mr-2" />
                    {isLoading ? "Fetching satellite crop…" : "Analyze satellite crop"}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex bg-slate-800/50 p-1 rounded-xl">
                    <button onClick={() => setIngest("live")} className={`flex-1 py-2 text-sm rounded-lg ${ingest === "live" ? "bg-emerald-500 text-white" : "text-slate-400"}`}>
                      Live capture
                    </button>
                    <button
                      onClick={() => {
                        stopCamera();
                        setIngest("upload");
                      }}
                      className={`flex-1 py-2 text-sm rounded-lg ${ingest === "upload" ? "bg-emerald-500 text-white" : "text-slate-400"}`}
                    >
                      Upload
                    </button>
                  </div>

                  {ingest === "live" ? (
                    <div className="space-y-3">
                      <video ref={videoRef} className="w-full rounded-xl bg-black aspect-video object-cover" playsInline muted />
                      <div className="grid grid-cols-2 gap-2">
                        {!liveOn ? (
                          <button onClick={() => startCamera(mode === "video")} className="col-span-2 bg-emerald-600 py-3 rounded-xl font-medium">
                            Open camera
                          </button>
                        ) : mode === "image" ? (
                          <>
                            <button onClick={snapPhoto} disabled={isLoading} className="bg-emerald-600 py-3 rounded-xl font-medium disabled:opacity-50">
                              Capture photo
                            </button>
                            <button onClick={stopCamera} className="bg-slate-800 py-3 rounded-xl">
                              Stop
                            </button>
                          </>
                        ) : (
                          <>
                            <button onClick={recordClip} disabled={isLoading} className="bg-emerald-600 py-3 rounded-xl font-medium disabled:opacity-50">
                              Record 4s clip
                            </button>
                            <button onClick={stopCamera} className="bg-slate-800 py-3 rounded-xl">
                              Stop
                            </button>
                          </>
                        )}
                      </div>
                      {mode === "video" && liveOn && (
                        <p className="text-xs text-slate-500">Live video is sampled every 1.5s. Record a clip to run multi-frame NDWI.</p>
                      )}
                    </div>
                  ) : (
                    <div>
                      <button
                        onClick={() => (mode === "video" ? videoInput : imageInput).current?.click()}
                        className="w-full border-2 border-dashed border-slate-700 rounded-xl p-8 text-center hover:border-emerald-500"
                      >
                        <Upload className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                        <p className="text-sm font-medium">{mode === "video" ? "Upload crop video" : "Upload crop image"}</p>
                        <p className="text-xs text-slate-500 mt-1">Satellite PNG/JPG, phone photo, or MP4/WebM</p>
                      </button>
                      <input ref={imageInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onUpload(e.target.files?.[0])} />
                      <input ref={videoInput} type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => onUpload(e.target.files?.[0])} />
                    </div>
                  )}
                </div>
              )}
              {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 min-h-[560px] p-6">
              {isLoading && !shown ? (
                <div className="h-full min-h-[500px] flex items-center justify-center text-slate-400">Running 64-band NDWI…</div>
              ) : shown?.source_png ? (
                <div className="space-y-4">
                  {alert && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <p className={`text-2xl font-bold ${levelColor(alert.alert_level)}`}>{alert.alert_level} · 7-day stress</p>
                          <p className="text-sm text-slate-400 mt-1">{alert.message}</p>
                        </div>
                        {result?.source && (
                          <span className="text-xs uppercase tracking-wider text-emerald-400 border border-emerald-500/30 rounded-full px-3 py-1">
                            {result.source}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-4 gap-3 mt-4 text-xs text-slate-400">
                        <div>NDWI {alert.mean_ndwi}</div>
                        <div>Dry {(alert.dry_fraction * 100).toFixed(0)}%</div>
                        <div>Healthy {(alert.healthy_fraction * 100).toFixed(0)}%</div>
                        <div>Flood {(alert.flooded_fraction * 100).toFixed(0)}%</div>
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <figure>
                      <div className="text-xs text-slate-500 uppercase mb-2">Input RGB</div>
                      <img src={pngSrc(shown.source_png)} alt="RGB" className="w-full rounded-xl border border-slate-800 object-cover aspect-square" />
                    </figure>
                    <figure>
                      <div className="text-xs text-slate-500 uppercase mb-2">NDWI heatmap</div>
                      <img src={pngSrc(shown.ndwi_heatmap_png)} alt="NDWI" className="w-full rounded-xl border border-slate-800 object-cover aspect-square" />
                    </figure>
                    <figure>
                      <div className="text-xs text-slate-500 uppercase mb-2">Flood mask → GEO-GRAPH</div>
                      <img src={pngSrc(shown.flood_mask_png)} alt="Flood" className="w-full rounded-xl border border-slate-800 object-cover aspect-square" />
                    </figure>
                  </div>
                  <p className="text-xs text-slate-500">Red = dry · Green = healthy · Blue = flooded</p>
                  {result?.frames && result.frames.length > 1 && (
                    <input
                      type="range"
                      min={0}
                      max={result.frames.length - 1}
                      value={frameIdx}
                      onChange={(e) => setFrameIdx(parseInt(e.target.value, 10))}
                      className="w-full"
                    />
                  )}
                </div>
              ) : (
                <div className="h-full min-h-[500px] flex flex-col items-center justify-center text-slate-500">
                  <Droplets className="w-10 h-10 mb-3" />
                  <p>Fetch a satellite crop scene, capture live, or upload image/video.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
