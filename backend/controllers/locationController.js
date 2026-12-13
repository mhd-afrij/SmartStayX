import Hotel from "../models/Hotel.js";

/**
 * GET /api/locations/overview
 * Public endpoint returning approved hotel locations with valid GeoJSON coordinates.
 * Excludes private/owner fields.
 */
export const getLocationsOverview = async (req, res, next) => {
  try {
    const docs = await Hotel.collection
      .find(
        { approvalStatus: "approved" },
        {
          projection: {
            _id: 1,
            name: 1,
            country: 1,
            city: 1,
            destination: 1,
            image: 1,
            location: 1,
            approvalStatus: 1,
          },
        }
      )
      .toArray();

    const locations = [];
    for (const doc of docs) {
      const coords = doc.location?.coordinates;
      const longitude = Array.isArray(coords) ? Number(coords[0]) : NaN;
      const latitude = Array.isArray(coords) ? Number(coords[1]) : NaN;

      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
        continue;
      }

      locations.push({
        hotelId: String(doc._id),
        name: doc.name || "",
        country: doc.country || "",
        city: doc.city || "",
        destination:
          doc.destination ||
          [doc.city, doc.country].filter(Boolean).join(", "),
        image: doc.image || "",
        longitude,
        latitude,
        approvalStatus: doc.approvalStatus || "approved",
      });
    }

    res.json({ success: true, locations });
  } catch (err) {
    next(err);
  }
};

const EARTH_RADIUS_KM = 6371;
const toRadians = (deg) => (deg * Math.PI) / 180;

const haversineDistanceKm = (lat1, lon1, lat2, lon2) => {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/**
 * GET /api/locations/nearby
 * Public endpoint returning approved hotels within a radius (km), sorted by nearest distance.
 */
export const getNearbyLocations = async (req, res, next) => {
  try {
    const lat = Number(req.query.latitude);
    const lng = Number(req.query.longitude);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid latitude (-90 to 90) and longitude (-180 to 180) are required.",
      });
    }

    const rawRadius = Number(req.query.radius);
    const radiusKm = Number.isFinite(rawRadius)
      ? Math.min(Math.max(rawRadius, 1), 5000)
      : 100;

    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.floor(rawLimit), 1), 50)
      : 10;

    const docs = await Hotel.collection
      .find(
        { approvalStatus: "approved" },
        {
          projection: {
            _id: 1,
            name: 1,
            country: 1,
            city: 1,
            destination: 1,
            image: 1,
            location: 1,
            approvalStatus: 1,
          },
        }
      )
      .toArray();

    const nearby = [];
    for (const doc of docs) {
      const coords = doc.location?.coordinates;
      const longitude = Array.isArray(coords) ? Number(coords[0]) : NaN;
      const latitude = Array.isArray(coords) ? Number(coords[1]) : NaN;

      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
        continue;
      }

      const distanceKm = haversineDistanceKm(lat, lng, latitude, longitude);
      if (distanceKm <= radiusKm) {
        nearby.push({
          hotelId: String(doc._id),
          name: doc.name || "",
          country: doc.country || "",
          city: doc.city || "",
          destination:
            doc.destination ||
            [doc.city, doc.country].filter(Boolean).join(", "),
          image: doc.image || "",
          longitude,
          latitude,
          approvalStatus: doc.approvalStatus || "approved",
          distanceKm: Number(distanceKm.toFixed(1)),
        });
      }
    }

    nearby.sort((a, b) => a.distanceKm - b.distanceKm);
    const hotels = nearby.slice(0, limit);

    return res.json({
      success: true,
      count: hotels.length,
      radiusKm,
      hotels,
    });
  } catch (err) {
    next(err);
  }
};
