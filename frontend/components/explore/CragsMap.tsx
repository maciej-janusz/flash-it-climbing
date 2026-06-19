"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import type { Crag } from "@/types/api";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";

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

interface CragsMapProps {
  crags: Crag[];
}

export default function CragsMap({ crags }: CragsMapProps) {
  const t = useTranslations("Explore");
  const cragsWithLocation = crags.filter(c => c.location && c.location.coordinates.length === 2);

  // Default center: Europe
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
