import { useCallback, useState } from "react";
import { useAppContext } from "../context/useAppContext";

export const NEARBY_STATES = {
  IDLE: "idle",
  REQUESTING_PERMISSION: "requesting_permission",
  LOCATING: "locating",
  LOCATION_GRANTED: "location_granted",
  PERMISSION_DENIED: "permission_denied",
  LOCATION_UNAVAILABLE: "location_unavailable",
  TIMEOUT: "timeout",
  LOADING_NEARBY_HOTELS: "loading_nearby_hotels",
  RESULTS_FOUND: "results_found",
  NO_NEARBY_HOTELS: "no_nearby_hotels",
  API_ERROR: "api_error",
};

const GEOLOCATION_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 0,
};

export function useNearbyHotels(defaultRadius = 500) {
  const { axios } = useAppContext();
  const [status, setStatus] = useState(NEARBY_STATES.IDLE);
  const [userLocation, setUserLocation] = useState(null);
  const [nearbyHotels, setNearbyHotels] = useState([]);
  const [radiusKm, setRadiusKm] = useState(defaultRadius);
  const [errorMessage, setErrorMessage] = useState("");

  const fetchNearby = useCallback(
    async (latitude, longitude, radius = radiusKm) => {
      setStatus(NEARBY_STATES.LOADING_NEARBY_HOTELS);
      setErrorMessage("");
      try {
        const { data } = await axios.get("/api/locations/nearby", {
          params: { latitude, longitude, radius, limit: 12 },
        });
        if (!data?.success) {
          setStatus(NEARBY_STATES.API_ERROR);
          setErrorMessage(data?.message || "Failed to load nearby hotels.");
          return;
        }
        const list = Array.isArray(data.hotels) ? data.hotels : [];
        setNearbyHotels(list);
        setStatus(
          list.length > 0
            ? NEARBY_STATES.RESULTS_FOUND
            : NEARBY_STATES.NO_NEARBY_HOTELS
        );
      } catch (err) {
        setStatus(NEARBY_STATES.API_ERROR);
        setErrorMessage(
          err?.response?.data?.message || "Unable to fetch nearby hotels."
        );
      }
    },
    [axios, radiusKm]
  );

  const requestLocation = useCallback(
    (overrideRadius, onLocated) => {
      const targetRadius = overrideRadius ?? radiusKm;
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setStatus(NEARBY_STATES.LOCATION_UNAVAILABLE);
        setErrorMessage("Geolocation is not supported by your browser.");
        return;
      }

      setErrorMessage("");
      setStatus(NEARBY_STATES.REQUESTING_PERMISSION);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          setStatus(NEARBY_STATES.LOCATING);
          const coords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
          };
          setUserLocation(coords);
          setStatus(NEARBY_STATES.LOCATION_GRANTED);
          onLocated?.(coords);
          fetchNearby(coords.latitude, coords.longitude, targetRadius);
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) {
            setStatus(NEARBY_STATES.PERMISSION_DENIED);
            setErrorMessage(
              "Location access is blocked. Enable location permission in your browser settings or search for a destination manually."
            );
          } else if (error.code === error.TIMEOUT) {
            setStatus(NEARBY_STATES.TIMEOUT);
            setErrorMessage("Location request timed out. Please try again.");
          } else {
            setStatus(NEARBY_STATES.LOCATION_UNAVAILABLE);
            setErrorMessage(
              "Your location is currently unavailable. Please try again."
            );
          }
        },
        GEOLOCATION_OPTIONS
      );
    },
    [fetchNearby, radiusKm]
  );

  const changeRadius = useCallback(
    (newRadius) => {
      setRadiusKm(newRadius);
      if (userLocation) {
        fetchNearby(userLocation.latitude, userLocation.longitude, newRadius);
      }
    },
    [fetchNearby, userLocation]
  );

  return {
    status,
    userLocation,
    nearbyHotels,
    radiusKm,
    errorMessage,
    requestLocation,
    changeRadius,
  };
}
