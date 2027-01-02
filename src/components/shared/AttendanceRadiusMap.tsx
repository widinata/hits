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
  studentAccuracyMeters?: number | null;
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
  studentAccuracyMeters = null,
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

    // Admin practice location marker (navy dot with gold core + clear label)
    const locIcon = L.divIcon({
      className: 'custom-loc-pin',
      html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:20px;height:20px;">
        <div style="width:18px;height:18px;border-radius:9999px;background:#112238;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;">
          <div style="width:6px;height:6px;border-radius:9999px;background:#f5dc93;"></div>
        </div>
        <span style="position:absolute;bottom:22px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#112238;color:#f5dc93;font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;box-shadow:0 1px 4px rgba(0,0,0,0.35);line-height:1.3;">Lokasi</span>
      </div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
    L.marker([locationLat, locationLng], { icon: locIcon })
      .bindTooltip(`Lokasi Praktik: ${locationName} (Batas ${radiusMeters}m)`, { direction: 'top' })
      .addTo(group);

    const bounds = redZone.getBounds();

    if (studentLat !== null && studentLng !== null) {
      const stuColor = withinRadius ? '#15803d' : '#b91c1c';
      const stuBgLabel = withinRadius ? '#14532d' : '#991b1b';

      // Optional GPS uncertainty ring if accuracy is meaningfully wide
      if (studentAccuracyMeters !== null && studentAccuracyMeters > 20) {
        L.circle([studentLat, studentLng], {
          radius: Math.min(studentAccuracyMeters, 2500),
          color: '#2563eb',
          weight: 1.25,
          dashArray: '4, 4',
          opacity: 0.6,
          fillColor: '#3b82f6',
          fillOpacity: 0.08,
        }).addTo(group);
      }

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
        html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:18px;height:18px;">
          <div style="width:16px;height:16px;border-radius:9999px;background:${stuColor};border:3px solid #ffffff;box-shadow:0 0 0 4px ${
            withinRadius ? 'rgba(21,128,61,0.28)' : 'rgba(185,28,28,0.28)'
          };"></div>
          <span style="position:absolute;top:20px;left:50%;transform:translateX(-50%);white-space:nowrap;background:${stuBgLabel};color:#ffffff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;box-shadow:0 1px 4px rgba(0,0,0,0.35);line-height:1.3;">HP Anda</span>
        </div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      L.marker([studentLat, studentLng], { icon: stuIcon })
        .bindTooltip(
          `Posisi GPS HP Anda (${distanceMeters ?? 0}m${
            studentAccuracyMeters !== null ? `, akurasi ±${studentAccuracyMeters}m` : ''
          })`,
          { direction: 'top', permanent: false }
        )
        .addTo(group);

      bounds.extend([studentLat, studentLng]);
    }

    map.fitBounds(bounds.pad(0.28), { maxZoom: 18, animate: true });
  }, [
    locationName,
    locationLat,
    locationLng,
    radiusMeters,
    studentLat,
    studentLng,
    studentAccuracyMeters,
    distanceMeters,
    withinRadius,
  ]);

  const accuracyIsCoarse =
    studentAccuracyMeters !== null && studentAccuracyMeters > 100;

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
              Menyempurnakan &amp; Mengunci GPS
            </span>
            <span className="text-5xl font-bold font-mono tabular-nums mt-1">
              {countdownSeconds}
            </span>
            <span className="text-xs text-slate-200 mt-1">
              {studentAccuracyMeters !== null
                ? `Mencari titik paling akurat (saat ini ±${studentAccuracyMeters}m)...`
                : 'Harap tetap berada di titik posisi absen...'}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-1.5 text-xs px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-slate-700">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#112238] ring-2 ring-amber-300 inline-block shrink-0" />
            <span className="font-semibold text-slate-900">Lokasi:</span>
            <span className="font-mono tabular-nums">
              {locationLat.toFixed(5)}, {locationLng.toFixed(5)}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-red-600 bg-red-200 inline-block shrink-0" />
            Batas Radius Admin: <strong>{radiusMeters} m</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 border-t border-slate-200/80">
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700">
            <span
              className={`w-2.5 h-2.5 rounded-full inline-block shrink-0 ${
                studentLat === null
                  ? 'bg-slate-400'
                  : withinRadius
                  ? 'bg-emerald-700'
                  : 'bg-red-700'
              }`}
            />
            <span className="font-semibold text-slate-900">HP Anda:</span>
            {studentLat !== null && studentLng !== null ? (
              <>
                <span className="font-mono tabular-nums">
                  {studentLat.toFixed(5)}, {studentLng.toFixed(5)}
                </span>
                {studentAccuracyMeters !== null && (
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      accuracyIsCoarse ? 'text-amber-800' : 'text-slate-600'
                    }`}
                  >
                    (Akurasi ±{studentAccuracyMeters}m)
                  </span>
                )}
              </>
            ) : (
              <span className="text-slate-500">Belum dikunci</span>
            )}
          </span>

          <div>
            {!gpsLocked || distanceMeters === null ? (
              <span className="font-semibold text-slate-600">
                GPS belum dikunci
              </span>
            ) : withinRadius ? (
              <span className="font-semibold text-emerald-700">
                Di dalam zona ({distanceMeters}m / {radiusMeters}m)
              </span>
            ) : (
              <span className="font-semibold text-red-700">
                Di luar zona merah ({distanceMeters}m &gt; {radiusMeters}m)
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
