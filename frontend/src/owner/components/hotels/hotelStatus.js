export const normalizeHotelStatus = (hotel = {}) => {
  const raw = String(hotel.status || hotel.approvalStatus || "active").toLowerCase().trim();
  if (raw === "rejected") return "suspended";
  if (raw === "pending" || raw === "under_review" || raw === "suspended") return raw;
  if (hotel.isActive === false) return "inactive";
  if (raw === "approved") return "active";
  return ["active", "pending", "inactive", "suspended", "under_review"].includes(raw) ? raw : "active";
};
