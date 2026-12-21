import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Loader2, MapPin } from 'lucide-react';

export interface LocationCoordinatePickerMapProps {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  locationName?: string;
  onChangeCoordinates: (lat: string, lng: string) => void;
  onStatusMessage?: (msg: { ok: boolean; message: string }) => void;
  disabled?: boolean;
}

const DEFAULT_BALI_LAT = -8.118;
const DEFAULT_BALI_LNG = 115.174;

export const LocationCoordinatePickerMap: React.FC<LocationCoordinatePickerMapProps> = ({
  latitude,
  longitude,
  radiusMeters,
  locationName = 'Titik Tempat Praktik',
  onChangeCoordinates,
  onStatusMessage,
  disabled = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const onChangeRef = useRef(onChangeCoordinates);
  onChangeRef.current = onChangeCoordinates;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const [gpsBusy, setGpsBusy] = useState(false);

  const safeLat = Number.isFinite(latitude) ? latitude : DEFAULT_BALI_LAT;
  const safeLng = Number.isFinite(longitude) ? longitude : DEFAULT_BALI_LNG;
  const safeRadius = Math.min(250, Math.max(10, Math.round(Number(radiusMeters) || 150)));

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [safeLat, safeLng],
      zoom: 17,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 20,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'custom-picker-pin',
      html: `<div style="width:22px;height:22px;border-radius:9999px;background:#b45309;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;"><div style="width:6px;height:6px;border-radius:9999px;background:#fff;"></div></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    const circle = L.circle([safeLat, safeLng], {
      radius: safeRadius,
      color: '#dc2626',
      weight: 2,
      fillColor: '#ef4444',
      fillOpacity: 0.14,
    }).addTo(map);

    const marker = L.marker([safeLat, safeLng], {
      icon: pinIcon,
      draggable: !disabledRef.current,
    })
      .bindTooltip(`${locationName} (Geser pin atau klik peta)`, { direction: 'top' })
      .addTo(map);

    marker.on('dragend', () => {
      if (disabledRef.current) return;
      const pos = marker.getLatLng();
      onChangeRef.current(pos.lat.toFixed(6), pos.lng.toFixed(6));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (disabledRef.current) return;
      onChangeRef.current(e.latlng.lat.toFixed(6), e.latlng.lng.toFixed(6));
    });

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    // Ensure Leaflet renders tiles properly inside animated modals
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const circle = circleRef.current;
    if (!map || !marker || !circle) return;
    marker.setLatLng([safeLat, safeLng]);
    marker.setTooltipContent(`${locationName} (Radius ${safeRadius}m)`);
    circle.setLatLng([safeLat, safeLng]);
    circle.setRadius(safeRadius);
    if (disabled) {
      marker.dragging?.disable();
    } else {
      marker.dragging?.enable();
    }
    map.panTo([safeLat, safeLng], { animate: true, duration: 0.35 });
  }, [safeLat, safeLng, safeRadius, locationName, disabled]);

  const handleLocateCurrentGps = () => {
    if (!navigator.geolocation) {
      onStatusMessage?.({
        ok: false,
        message: 'Browser tidak mendukung pengambilan lokasi GPS langsung.',
      });
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latStr = pos.coords.latitude.toFixed(6);
        const lngStr = pos.coords.longitude.toFixed(6);
        onChangeCoordinates(latStr, lngStr);
        mapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], 18, {
          animate: true,
        });
        onStatusMessage?.({
          ok: true,
          message: `Koordinat GPS saat ini berhasil dikunci (${latStr}, ${lngStr}).`,
        });
        setGpsBusy(false);
      },
      (err) => {
        onStatusMessage?.({
          ok: false,
          message:
            err.code === err.PERMISSION_DENIED
              ? 'Izin akses lokasi ditolak oleh browser. Aktifkan izin lokasi atau klik titik langsung di peta.'
              : 'Gagal mengunci GPS perangkat. Anda tetap bisa klik titik langsung di peta atau isi manual.',
        });
        setGpsBusy(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          Pilih Titik Langsung di Peta / Ambil GPS
        </div>
        <button
          type="button"
          disabled={disabled || gpsBusy}
          onClick={handleLocateCurrentGps}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-50 cursor-pointer"
        >
          {gpsBusy ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
              Mengambil GPS...
            </>
          ) : (
            <>
              <Crosshair className="w-3 h-3 text-amber-400" aria-hidden="true" />
              Ambil GPS Langsung
            </>
          )}
        </button>
      </div>

      <div className="relative rounded-lg overflow-hidden border border-slate-300 bg-slate-200 z-0">
        <div
          ref={containerRef}
          className="h-52 w-full"
          aria-label="Peta interaktif pilih koordinat tempat praktik"
        />
      </div>

      <p className="text-[11px] text-slate-600">
        Klik titik mana saja di peta atau seret pin oranye untuk menentukan koordinat akurat. Lingkaran merah menunjukkan batas radius absen ({safeRadius} m).
      </p>
    </div>
  );
};
