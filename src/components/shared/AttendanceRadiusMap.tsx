import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface AttendanceRadiusMapProps {
  locationName: string;
  locationLat: number;
  locationLng: number;
  radiusMeters: number;
  studentLat: number | null;
  studentLng: number | null;
  distanceMeters: number | null;
  withinRadius: boolean;
  gpsLocked: boolean;
  countdownSeconds: number | null;
}

export const AttendanceRadiusMap: React.FC<AttendanceRadiusMapProps> = ({
  locationName,
  locationLat,
  locationLng,
  radiusMeters,
  studentLat,
  studentLng,
  distanceMeters,
  withinRadius,
  gpsLocked,
  countdownSeconds,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [locationLat, locationLng],
      zoom: 17,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 20,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Red boundary circle for Admin's configured radius
    const redZone = L.circle([locationLat, locationLng], {
      radius: Math.max(10, radiusMeters),
      color: '#dc2626',
      weight: 2.5,
      opacity: 0.95,
      fillColor: '#ef4444',
      fillOpacity: 0.16,
    }).addTo(group);

    // Admin practice location marker (custom SVG/HTML divIcon so zero broken PNG assets)
    const locIcon = L.divIcon({
      className: 'custom-loc-pin',
      html: `<div style="width:18px;height:18px;border-radius:9999px;background:#112238;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    L.marker([locationLat, locationLng], { icon: locIcon })
      .bindTooltip(`${locationName} (Batas ${radiusMeters}m)`, { direction: 'top' })
      .addTo(group);

    const bounds = redZone.getBounds();

    if (studentLat !== null && studentLng !== null) {
      const stuColor = withinRadius ? '#15803d' : '#b91c1c';
      L.polyline(
        [
          [locationLat, locationLng],
          [studentLat, studentLng],
        ],
        {
          color: stuColor,
          weight: 2,
          dashArray: '5, 5',
          opacity: 0.85,
        }
      ).addTo(group);

      const stuIcon = L.divIcon({
        className: 'custom-stu-pin',
        html: `<div style="width:16px;height:16px;border-radius:9999px;background:${stuColor};border:3px solid #ffffff;box-shadow:0 0 0 4px ${
          withinRadius ? 'rgba(21,128,61,0.28)' : 'rgba(185,28,28,0.28)'
        };"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });

      L.marker([studentLat, studentLng], { icon: stuIcon })
        .bindTooltip(
          `Posisi GPS Anda (${distanceMeters ?? 0}m)`,
          { direction: 'top', permanent: false }
        )
        .addTo(group);

      bounds.extend([studentLat, studentLng]);
    }

    map.fitBounds(bounds.pad(0.25), { maxZoom: 18, animate: true });
  }, [
    locationName,
    locationLat,
    locationLng,
    radiusMeters,
    studentLat,
    studentLng,
    distanceMeters,
    withinRadius,
  ]);

  return (
    <div className="space-y-2">
      <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-100 z-0">
        <div
          ref={containerRef}
          className="h-60 sm:h-64 w-full"
          aria-label={`Peta batas zona radius merah ${radiusMeters} meter di ${locationName}`}
        />

        {countdownSeconds !== null && countdownSeconds > 0 && (
          <div className="absolute inset-0 z-[500] bg-slate-900/55 backdrop-blur-[1px] flex flex-col items-center justify-center text-white p-4 text-center">
            <span className="text-xs uppercase tracking-wider font-semibold text-amber-300">
              Mengunci Koordinat GPS Terkini
            </span>
            <span className="text-5xl font-bold font-mono tabular-nums mt-1">
              {countdownSeconds}
            </span>
            <span className="text-xs text-slate-200 mt-1">
              Harap tetap berada di titik posisi absen...
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg border border-slate-200 bg-slate-50">
        <div className="flex flex-wrap items-center gap-3 text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-red-600 bg-red-200 inline-block" />
            Zona Merah Admin: <strong>{radiusMeters} m</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
            Pusat: {locationLat.toFixed(5)}, {locationLng.toFixed(5)}
          </span>
        </div>
        <div>
          {!gpsLocked || distanceMeters === null ? (
            <span className="font-semibold text-slate-600">
              GPS belum dikunci
            </span>
          ) : withinRadius ? (
            <span className="font-semibold text-emerald-700">
              Terkunci di dalam zona ({distanceMeters}m / {radiusMeters}m)
            </span>
          ) : (
            <span className="font-semibold text-red-700">
              Di luar zona merah ({distanceMeters}m &gt; {radiusMeters}m) — Tidak bisa absen
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
