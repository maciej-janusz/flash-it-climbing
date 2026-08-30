"use client";
import { routebaseApi } from "@/lib/api/routebaseApi";

import { useRef, useState } from "react";
import type { Crag, GeoPoint } from "@/types/api";
import { parseCoordinates, isMapsShortLink } from "@/lib/utils/geo";
import { useTranslations } from "next-intl";
import { MapPin, Loader2, Edit2, ExternalLink } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";
import { translateErrorCode } from "@/lib/api/errorCodes";

export function CragLocationBar({ crag }: { crag: Crag }) {
  const t = useTranslations('Crag');
  const tErrors = useTranslations('Errors');
  const { user } = useAuth();
  const toast = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [parsedLocation, setParsedLocation] = useState<GeoPoint | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const latestInputRef = useRef("");

  const handleInputChange = (val: string) => {
    setInputValue(val);
    latestInputRef.current = val;
    setError("");
    const parsed = parseCoordinates(val);
    if (parsed) {
      setParsedLocation({
        type: "Point",
        coordinates: [parsed.longitude, parsed.latitude]
      });
      return;
    }

    setParsedLocation(null);

    if (isMapsShortLink(val)) {
      routebaseApi.resolveMapsShortLink(val).then((location) => {
        // The input may have changed (or been cleared) while the request was in
        // flight -- only apply a result that still matches what's on screen.
        if (latestInputRef.current === val && location) {
          setParsedLocation(location);
        }
      });
    }
  };

  const handleSubmit = async () => {
    if (!parsedLocation) {
      setError(t('invalid_coordinates'));
      return;
    }
    
    setIsSubmitting(true);
    const res = await routebaseApi.updateCragLocation(crag.id, parsedLocation);
    setIsSubmitting(false);

    if (res.success) {
      setIsEditing(false);
      window.location.reload();
    } else {
      setError(translateErrorCode(res.error, tErrors, t('unexpected_error')));
    }
  };

  if (isEditing) {
    return (
      <div className="w-full max-w-2xl animate-fade-in">
        <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="flex items-center bg-black/30 border border-white/10 rounded-xl px-4 py-2 flex-1 shadow-inner min-w-0">
          <MapPin className="w-4 h-4 text-flash-text-muted mr-3" />
          <input
            type="text"
            className="flex-1 bg-transparent border-none text-sm text-white placeholder-white/30 focus:outline-none"
            placeholder={t('coordinates_placeholder') || "Wklej link z Google Maps lub np. 50.12, 19.45"}
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            disabled={isSubmitting}
            autoFocus
          />
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <button
            onClick={handleSubmit}
            disabled={!parsedLocation || isSubmitting}
            className="text-flash-primary font-bold text-sm hover:text-flash-primary-hover disabled:opacity-50 transition-colors flex items-center gap-1"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : t('save') || "Zapisz"}
          </button>
          <button
            onClick={() => setIsEditing(false)}
            disabled={isSubmitting}
            className="text-flash-text-muted hover:text-white font-bold text-sm transition-colors"
          >
            {t('cancel') || "Anuluj"}
          </button>
        </div>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-xs font-bold text-red-400 sm:ml-1">
            {error}
          </p>
        )}
      </div>
    );
  }

  if (crag.location) {
    const lat = crag.location.coordinates[1];
    const lng = crag.location.coordinates[0];
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-6 text-sm">
          <div className="flex items-center gap-2 text-flash-text-muted">
            <MapPin className="w-6 h-6" />
            <span className="font-medium tracking-wide">
              {Math.abs(lat).toFixed(4)}° {lat >= 0 ? 'N' : 'S'}, {Math.abs(lng).toFixed(4)}° {lng >= 0 ? 'E' : 'W'}
            </span>
          </div>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-flash-primary font-bold hover:underline flex items-center gap-1"
          >
            <ExternalLink className="w-6 h-6" /> {t('open_in_maps') || "Mapy"}
          </a>
          
          <button
            onClick={() => {
              if (!user) {
                toast.error(t('login_to_edit_location'));
                return;
              }
              setIsEditing(true);
            }}
            className="text-flash-text-muted hover:text-white font-bold flex items-center gap-1 transition-colors"
          >
            <Edit2 className="w-4 h-4" /> {t('edit') || "Edytuj"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <button
        onClick={() => {
          if (!user) {
            toast.error(t('login_to_edit_location'));
            return;
          }
          setIsEditing(true);
        }}
        className="flex items-center gap-2 text-sm font-bold text-flash-text-muted hover:text-flash-primary transition-colors"
      >
        <MapPin className="w-4 h-4" /> {t('add_exact_location')}
      </button>
    </div>
  );
}
