'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { DragEndEvent, LeafletMouseEvent, Map as LeafletMap, Marker as LeafletMarker } from 'leaflet';
import {
  LocateFixed,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Edit3,
  Navigation,
  Compass,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { getApiBaseUrl } from '@/lib/apiBase';

export const JK_DISTRICTS = [
  'Anantnag',
  'Bandipora',
  'Baramulla',
  'Budgam',
  'Doda',
  'Ganderbal',
  'Jammu',
  'Kathua',
  'Kishtwar',
  'Kulgam',
  'Kupwara',
  'Poonch',
  'Pulwama',
  'Rajouri',
  'Ramban',
  'Reasi',
  'Samba',
  'Shopian',
  'Srinagar',
  'Udhampur',
];

export interface LocationData {
  district: string;
  area: string;
  houseNumber: string;
  streetAddress: string;
  landmark: string;
  fullAddress: string;
  city: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
}

export interface AreaValidationInfo {
  requestedArea: string;
  hasMatchingProvider: boolean;
  matchingCount: number;
}

interface CustomerLocationPickerProps {
  value: LocationData;
  onChange: (location: LocationData) => void;
  disabled?: boolean;
  onAutoDetected?: (location: LocationData) => void;
  autoDetectOnMount?: boolean;
  areaValidation?: AreaValidationInfo | null;
}

function matchDistrict(rawDistrict?: string, rawCity?: string, rawFull?: string): string {
  const candidates = [rawDistrict, rawCity, rawFull].filter(Boolean).map((s) => String(s).toLowerCase());
  for (const d of JK_DISTRICTS) {
    const dl = d.toLowerCase();
    if (candidates.some((c) => c.includes(dl))) return d;
  }
  if (candidates.some((c) => c.includes('handwara') || c.includes('langate') || c.includes('qalamabad'))) {
    return 'Kupwara';
  }
  if (candidates.some((c) => c.includes('sopore'))) {
    return 'Baramulla';
  }
  return '';
}

function buildComposedFullAddress(loc: Partial<LocationData>): string {
  return [loc.houseNumber, loc.streetAddress, loc.area, loc.city, loc.district]
    .map((s) => String(s || '').trim())
    .filter((v, idx, arr) => v && arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === idx)
    .join(', ');
}

export default function CustomerLocationPicker({
  value,
  onChange,
  disabled = false,
  onAutoDetected,
  autoDetectOnMount = false,
  areaValidation = null,
}: CustomerLocationPickerProps) {
  const API_URL = getApiBaseUrl();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);

  const [detecting, setDetecting] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [locationStatus, setLocationStatus] = useState<{
    type: 'idle' | 'success' | 'error' | 'denied';
    message: string;
  }>({ type: 'idle', message: '' });

  // Kashmir valley center only for initial map viewport before pin is chosen
  const defaultCoords = { lat: 34.0837, lng: 74.7973 };
  const currentLat = value.lat ?? defaultCoords.lat;
  const currentLng = value.lng ?? defaultCoords.lng;
  const hasCoords = value.lat !== null && value.lng !== null;

  const updateField = (patch: Partial<LocationData>) => {
    const next: LocationData = { ...value, ...patch };
    const composed = buildComposedFullAddress(next);
    if (composed) {
      next.fullAddress = composed;
    } else if (patch.streetAddress !== undefined) {
      next.fullAddress = patch.streetAddress;
    }
    onChange(next);
  };

  // Reverse geocode lat & lng
  const reverseGeocode = useCallback(async (lat: number, lng: number, autoCallback = false) => {
    try {
      setGeocoding(true);
      const res = await fetch(`${API_URL}/public/reverse-geocode?lat=${lat}&lng=${lng}`);
      const data = await res.json();
      const addr = data?.address || {};
      const hasResolved = Boolean(data.success && (addr.fullAddress || addr.city || addr.district));

      const matchedDistrict = hasResolved
        ? (matchDistrict(addr.district, addr.city, addr.fullAddress) || value.district)
        : value.district;

      const resolvedArea = hasResolved ? (addr.area || value.area || '') : value.area;
      const resolvedCity = hasResolved ? (addr.city || value.city || '') : value.city;
      const resolvedStreet = hasResolved ? (addr.streetAddress || addr.fullAddress || value.streetAddress || '') : value.streetAddress;
      const resolvedPincode = hasResolved ? (addr.pincode || value.pincode || '') : value.pincode;

      const newLoc: LocationData = hasResolved
        ? {
            ...value,
            district: matchedDistrict,
            area: resolvedArea,
            streetAddress: resolvedStreet,
            city: resolvedCity,
            pincode: resolvedPincode,
            fullAddress: addr.fullAddress || buildComposedFullAddress({
              houseNumber: value.houseNumber,
              streetAddress: resolvedStreet,
              area: resolvedArea,
              city: resolvedCity,
              district: matchedDistrict,
            }),
            lat,
            lng,
          }
        : { ...value, lat, lng };

      onChange(newLoc);
      setLocationStatus(
        hasResolved
          ? { type: 'success', message: 'Real GPS location detected and address auto-filled.' }
          : { type: 'error', message: 'GPS coordinates captured, but address lookup failed. Please complete the address fields below.' }
      );

      if (autoCallback && onAutoDetected) {
        onAutoDetected(newLoc);
      }
    } catch (err) {
      console.warn('Reverse geocode warning:', err);
      onChange({ ...value, lat, lng });
      setLocationStatus({
        type: 'error',
        message: 'GPS coordinates captured, but address lookup is unreachable right now. Please enter your address below.',
      });
    } finally {
      setGeocoding(false);
    }
  }, [API_URL, onChange, value, onAutoDetected]);

  const reverseGeocodeRef = useRef(reverseGeocode);
  const disabledRef = useRef(disabled);
  useEffect(() => {
    reverseGeocodeRef.current = reverseGeocode;
  }, [reverseGeocode]);
  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  // Request browser geolocation
  const handleDetectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationStatus({
        type: 'error',
        message: 'Geolocation is not supported by your browser. Please enter your address manually below.'
      });
      return;
    }

    setDetecting(true);
    setLocationStatus({ type: 'idle', message: '' });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setDetecting(false);
        void reverseGeocodeRef.current(lat, lng, true);

        if (mapInstanceRef.current) {
          mapInstanceRef.current.setView([lat, lng], 16);
          if (markerRef.current) {
            markerRef.current.setLatLng([lat, lng]);
          }
        }
      },
      (error) => {
        setDetecting(false);
        let errorMsg = 'Unable to retrieve your current location. Please enter your address manually.';
        if (error.code === error.PERMISSION_DENIED) {
          errorMsg = 'Location permission was denied. Please allow location access in your browser settings or enter your service address manually.';
          setLocationStatus({ type: 'denied', message: errorMsg });
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          errorMsg = 'Location information is unavailable. Please enter your address manually.';
          setLocationStatus({ type: 'error', message: errorMsg });
        } else if (error.code === error.TIMEOUT) {
          errorMsg = 'Location request timed out. Please enter your address manually.';
          setLocationStatus({ type: 'error', message: errorMsg });
        } else {
          setLocationStatus({ type: 'error', message: errorMsg });
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }, []);

  const autoTriggeredRef = useRef(false);
  useEffect(() => {
    if (autoDetectOnMount && !hasCoords && !autoTriggeredRef.current && !disabled) {
      autoTriggeredRef.current = true;
      const timer = window.setTimeout(() => handleDetectLocation(), 200);
      return () => window.clearTimeout(timer);
    }
  }, [autoDetectOnMount, hasCoords, disabled, handleDetectLocation]);

  // Initialize interactive Leaflet Map
  useEffect(() => {
    let isMounted = true;

    async function initLeaflet() {
      if (typeof window === 'undefined' || !mapContainerRef.current) return;

      const L = (await import('leaflet')).default;

      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      if (!isMounted || !mapContainerRef.current) return;

      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const customerPin = L.divIcon({
        className: 'custom-customer-pin',
        html: `
          <div style="
            background: #2563eb;
            color: #ffffff;
            width: 36px;
            height: 36px;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 14px rgba(37,99,235,0.45);
            border: 3px solid #ffffff;
          ">
            <span style="transform: rotate(45deg); font-size: 14px; font-weight: bold;">📍</span>
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 36],
        popupAnchor: [0, -36]
      });

      const map = L.map(mapContainerRef.current, {
        center: [currentLat, currentLng],
        zoom: hasCoords ? 15 : 11,
        zoomControl: true,
        scrollWheelZoom: false
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(map);

      const marker = L.marker([currentLat, currentLng], {
        icon: customerPin,
        draggable: !disabledRef.current
      }).addTo(map);

      marker.bindPopup('<b>Your Service Address</b><br/>Drag pin or click map to refine.');

      marker.on('dragend', (e: DragEndEvent) => {
        const newPos = e.target.getLatLng();
        const lat = Number(newPos.lat.toFixed(6));
        const lng = Number(newPos.lng.toFixed(6));
        void reverseGeocodeRef.current(lat, lng);
      });

      map.on('click', (e: LeafletMouseEvent) => {
        if (disabledRef.current) return;
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        marker.setLatLng([lat, lng]);
        marker.openPopup();
        void reverseGeocodeRef.current(lat, lng);
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;
    }

    void initLeaflet();

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync marker position if coords updated externally
  useEffect(() => {
    if (mapInstanceRef.current && markerRef.current && hasCoords) {
      markerRef.current.setLatLng([value.lat!, value.lng!]);
      mapInstanceRef.current.setView([value.lat!, value.lng!], Math.max(mapInstanceRef.current.getZoom(), 14));
    }
  }, [value.lat, value.lng, hasCoords]);

  useEffect(() => {
    const dragging = markerRef.current?.dragging;
    if (!dragging) return;
    if (disabled) dragging.disable();
    else dragging.enable();
  }, [disabled]);

  const inputClass =
    'w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none transition focus:border-blue-500 dark:focus:border-blue-400 shadow-sm disabled:opacity-60';

  return (
    <div className="space-y-4">
      {/* Location Detect Card */}
      <div className={`relative overflow-hidden rounded-2xl border-2 transition-all ${
        detecting || geocoding
          ? 'border-blue-400 bg-blue-50 dark:bg-blue-950/40'
          : hasCoords
          ? 'border-emerald-400 dark:border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30'
          : 'border-dashed border-blue-300 dark:border-blue-700 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20'
      }`}>
        <div className="p-4 flex flex-col sm:flex-row items-center gap-3.5">
          <div className={`shrink-0 h-12 w-12 rounded-2xl flex items-center justify-center shadow-lg ${hasCoords ? 'bg-emerald-500' : 'bg-blue-600'}`}>
            {detecting || geocoding
              ? <Loader2 className="h-6 w-6 text-white animate-spin" />
              : hasCoords
              ? <CheckCircle2 className="h-6 w-6 text-white" />
              : <LocateFixed className="h-6 w-6 text-white" />}
          </div>
          <div className="flex-1 min-w-0 text-center sm:text-left">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              {hasCoords ? 'Location Captured!' : 'Use My Current Location'}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
              {detecting
                ? 'Requesting GPS access...'
                : geocoding
                ? 'Resolving your district, locality & street...'
                : hasCoords
                ? `${value.area || value.city || value.district || 'GPS Pinned'} · ${value.lat?.toFixed(4)}, ${value.lng?.toFixed(4)}`
                : 'Auto-fill your district, area, street address & pincode'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDetectLocation}
            disabled={detecting || geocoding || disabled}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold shadow-md transition active:scale-95 disabled:opacity-60 whitespace-nowrap ${
              hasCoords
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {detecting || geocoding ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{detecting ? 'Detecting...' : 'Resolving...'}</span>
              </>
            ) : hasCoords ? (
              <>
                <Navigation className="h-3.5 w-3.5" />
                <span>Re-detect</span>
              </>
            ) : (
              <>
                <Compass className="h-3.5 w-3.5" />
                <span>Detect Location</span>
              </>
            )}
          </button>
        </div>
        {hasCoords && (
          <div className="bg-emerald-100/80 dark:bg-emerald-900/30 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-900 dark:text-emerald-300 border-t border-emerald-200 dark:border-emerald-800">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              Address auto-filled below. Review and add your house/flat number &amp; landmark.
            </span>
            <a
              href={`https://www.google.com/maps?q=${value.lat},${value.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold underline hover:opacity-80 whitespace-nowrap"
            >
              Google Maps <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}
      </div>

      {/* Error/Warning Status */}
      {locationStatus.type !== 'idle' && locationStatus.type !== 'success' && (
        <div className="flex items-start gap-2.5 rounded-2xl p-3 text-xs font-medium border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-300">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <p>{locationStatus.message}</p>
        </div>
      )}

      {/* Interactive Map Container (optimized compact height) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 shadow-inner bg-slate-100 dark:bg-slate-900">
        <div ref={mapContainerRef} className="h-44 sm:h-52 w-full z-0" style={{ minHeight: '176px' }} />
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400">
          <span>💡 Tap on map or drag marker to refine exact doorstep pin</span>
          <span className="hidden sm:inline shrink-0">OpenStreetMap</span>
        </div>
      </div>

      {/* Real Area Availability Validation */}
      {areaValidation && areaValidation.requestedArea && (
        <div className={`flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold border ${
          areaValidation.hasMatchingProvider
            ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
            : 'border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
        }`}>
          {areaValidation.hasMatchingProvider ? (
            <>
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Service available in <strong>{areaValidation.requestedArea}</strong> ({areaValidation.matchingCount} verified provider{areaValidation.matchingCount === 1 ? '' : 's'} covering this area).
              </span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                No verified provider lists <strong>{areaValidation.requestedArea}</strong> yet. You can still submit a request and our admin team will assign the nearest available specialist.
              </span>
            </>
          )}
        </div>
      )}

      {/* Structured Doorstep Address Fields */}
      <div className="space-y-3.5 pt-1">
        <div className="flex items-center gap-2">
          <Edit3 className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Review &amp; Complete Address
          </span>
        </div>

        {/* District & Area / Locality */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              District <span className="text-red-500">*</span>
            </label>
            <select
              required
              disabled={disabled}
              value={value.district}
              onChange={(e) => {
                const selected = e.target.value;
                updateField({
                  district: selected,
                  city: value.city || selected,
                });
              }}
              className={inputClass}
            >
              <option value="">Select district</option>
              {JK_DISTRICTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
              {value.district && !JK_DISTRICTS.includes(value.district) && (
                <option value={value.district}>{value.district}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Area / Locality <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={disabled}
              placeholder="e.g., Lal Chowk, Rajbagh, Sopore Town..."
              value={value.area}
              onChange={(e) => updateField({ area: e.target.value })}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Specific neighborhood, town, or locality
            </p>
          </div>
        </div>

        {/* House / Flat / Building Number */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            House / Flat / Building Number <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            disabled={disabled}
            placeholder="e.g., House 24, Flat 3B, Plot 15..."
            value={value.houseNumber}
            onChange={(e) => updateField({ houseNumber: e.target.value })}
            className={inputClass}
          />
        </div>

        {/* Full Street Address */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Full Street Address <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={2}
            required
            disabled={disabled}
            placeholder="Complete address: street name, lane, road"
            value={value.streetAddress}
            onChange={(e) => updateField({ streetAddress: e.target.value, fullAddress: e.target.value })}
            className={`${inputClass} resize-none`}
          />
        </div>

        {/* Nearest Landmark */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Nearest Landmark <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            disabled={disabled}
            placeholder="e.g., Near Iqbal Park, Behind Dal Gate, Opposite SMHS Hospital..."
            value={value.landmark}
            onChange={(e) => updateField({ landmark: e.target.value })}
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
            💡 Helps our provider find you faster
          </p>
        </div>

        {/* City / Town & Pincode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              City / Town <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={disabled}
              placeholder="e.g. Handwara, Srinagar"
              className={inputClass}
              value={value.city}
              onChange={(e) => updateField({ city: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Pincode <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={disabled}
              placeholder="e.g. 193221"
              maxLength={6}
              className={`${inputClass} font-mono`}
              value={value.pincode}
              onChange={(e) => onChange({ ...value, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
            />
          </div>
        </div>

        {hasCoords && (
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-mono text-slate-600 dark:text-slate-300">
            <Navigation className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>GPS: <span className="font-bold text-slate-900 dark:text-white">{value.lat?.toFixed(5)}, {value.lng?.toFixed(5)}</span></span>
          </div>
        )}
      </div>
    </div>
  );
}
