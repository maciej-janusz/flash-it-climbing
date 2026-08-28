"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import type { Crag } from "@/types/api";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { routebaseApi } from "@/lib/api/routebaseApi";

// Fix for default Leaflet icons missing in Next.js
const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// A small blue dot, distinct from the crag pins, marking where the browser thinks the
// user is — not a real Leaflet marker icon since it needs no shadow/anchor fuss.
const userLocationIcon = L.divIcon({
  className: "",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 0 0 2px rgba(59,130,246,0.5)"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

// The zoom level a fresh MapContainer mounts with can't be changed via its `center`/
// `zoom` props after the fact (react-leaflet only reads those once, on mount) — moving
// the view once geolocation resolves needs the imperative map instance from useMap().
function LocateUser() {
  const map = useMap();

  useEffect(() => {
    if (!("geolocation" in navigator)) return;

    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return;
        const coords: [number, number] = [position.coords.latitude, position.coords.longitude];
        map.flyTo(coords, 10);
        L.marker(coords, { icon: userLocationIcon, interactive: false, keyboard: false }).addTo(map);
      },
      () => {
        // Denied, unavailable, or timed out — the map just stays on its existing
        // default view. This is a routine, expected outcome (not every visitor wants
        // to share their location), so it's not worth an error toast.
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 }
    );

    return () => {
      cancelled = true;
    };
  }, [map]);

  return null;
}

// Refetches crags for whatever the map is actually showing — on mount, and again
// whenever a pan/zoom settles — instead of trusting the server-rendered list (fetched
// by country or by an arbitrary alphabetical page, not by viewport) to match the view.
// Debounced so a drag across the map doesn't fire a request per frame.
function ViewportCragLoader({ onCragsLoaded }: { onCragsLoaded: (crags: Crag[]) => void }) {
  const map = useMap();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bumped on every fetch so an in-flight request for a viewport the user has since
  // panned away from can tell it's stale and skip applying its (possibly late) result.
  const requestIdRef = useRef(0);

  const fetchForCurrentBounds = () => {
    const requestId = ++requestIdRef.current;
    const bounds = map.getBounds();
    const sw = bounds.getSouthWest();
    const ne = bounds.getNorthEast();
    routebaseApi
      .getCragsInBounds({ swLat: sw.lat, swLng: sw.lng, neLat: ne.lat, neLng: ne.lng })
      .then((loadedCrags) => {
        if (requestId === requestIdRef.current) onCragsLoaded(loadedCrags);
      });
  };

  useEffect(() => {
    fetchForCurrentBounds();
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useMapEvents({
    moveend: () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(fetchForCurrentBounds, 400);
    },
  });

  return null;
}

interface CragsMapProps {
  crags: Crag[];
}

export default function CragsMap({ crags: initialCrags }: CragsMapProps) {
  const t = useTranslations("Explore");
  const [crags, setCrags] = useState(initialCrags);
  const cragsWithLocation = crags.filter(c => c.location && c.location.coordinates.length === 2);

  // Default center: Europe. Overridden by LocateUser once the browser reports where the
  // visitor actually is — this is just what renders before/without that.
  const defaultCenter: [number, number] = [50.0, 15.0];
  const center: [number, number] = cragsWithLocation.length > 0
    ? [cragsWithLocation[0].location!.coordinates[1], cragsWithLocation[0].location!.coordinates[0]]
    : defaultCenter;

  return (
    <div className="w-full h-full min-h-[500px] rounded-3xl overflow-hidden shadow-lg border border-white/10 relative z-0">
      <MapContainer
        center={center}
        zoom={5}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <LocateUser />
        <ViewportCragLoader onCragsLoaded={setCrags} />
        {cragsWithLocation.map((crag) => {
          const lat = crag.location!.coordinates[1];
          const lng = crag.location!.coordinates[0];
          return (
            <Marker key={crag.id} position={[lat, lng]} icon={icon}>
              <Popup>
                <div className="font-sans">
                  <h3 className="text-lg font-bold text-gray-900 m-0 mb-1">{crag.name}</h3>
                  <p className="text-sm text-gray-600 m-0 mb-3">{crag.area}, {crag.country_name}</p>
                  <Link 
                    href={`/crag/${crag.id}`}
                    className="inline-block px-4 py-2 bg-flash-primary text-white text-sm font-bold rounded-lg hover:bg-flash-primary/90 transition-colors no-underline text-center w-full"
                  >
                    {t('view_crag')}
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
