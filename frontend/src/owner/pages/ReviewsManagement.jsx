// ReviewsManagement — Owner panel for moderating guest reviews and visibility
import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Star, Eye, EyeOff } from "lucide-react";
import { useAppContext } from "../../context/useAppContext";
import toast from "react-hot-toast";
import { ReviewSkeleton } from "../../components/ui/Skeletons";

// ReviewsManagement — Owner panel for moderating guest reviews and toggling visibility
const ReviewsManagement = () => {
  const { axios, getToken, user, selectedHotelId, setSelectedHotelId } = useAppContext();
  const [reviews, setReviews] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);

  // loadOwnerReviews — Fetches owner's reviews grouped by hotel
  const loadOwnerReviews = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axios.get("/api/reviews/owner", {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        setReviews(data.reviews || []);
        setHotels(data.hotels || []);
      } else {
        toast.error(data.message || "Failed to load reviews");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load reviews");
    } finally {
      setLoading(false);
    }
  }, [axios, getToken]);

  // toggleVisibility — Toggles a review's visible/hidden status
  const toggleVisibility = async (reviewId, currentVisibility) => {
    try {
      const { data } = await axios.patch(
        `/api/reviews/${reviewId}/visibility`,
        { isVisible: !currentVisibility },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      );
      if (data.success) {
        setReviews((prev) =>
          prev.map((r) =>
            r._id === reviewId ? { ...r, isVisible: !currentVisibility } : r
          )
        );
        toast.success(`Review ${currentVisibility ? "hidden" : "shown"} successfully`);
      } else {
        toast.error(data.message || "Failed to update review");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update review");
    }
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadOwnerReviews();
    });
    return () => { cancelled = true; };
  }, [user, loadOwnerReviews]);

  const filteredReviews = selectedHotelId === "all"
    ? reviews
    : reviews.filter((r) => r.hotel?._id === selectedHotelId || r.hotel === selectedHotelId);

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      className="space-y-6 pb-10"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-adaptive tracking-tight">Guest Reviews</h1>
          <p className="text-sm text-adaptive/40 mt-1">
            View and manage all guest reviews across your properties.
          </p>
        </div>
        {hotels.length > 1 && (
          <select
            value={selectedHotelId}
            onChange={(e) => setSelectedHotelId(e.target.value)}
            className="px-3 py-2 text-sm rounded-xl border border-adaptive/[0.06] bg-adaptive/[0.04] text-adaptive/70 outline-none focus:border-gold/30 transition-colors"
          >
            <option value="all" className="bg-ink">All Properties</option>
            {hotels.map((h) => (
              <option key={h._id} value={h._id} className="bg-ink">{h.name}</option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="grid gap-4">
          <ReviewSkeleton />
          <ReviewSkeleton />
          <ReviewSkeleton />
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="rounded-2xl border border-adaptive/[0.06] bg-adaptive/[0.04] backdrop-blur-xl p-12 text-center">
          <Star className="w-10 h-10 mx-auto mb-3 text-adaptive/20" />
          <p className="text-adaptive/50">No reviews yet</p>
          <p className="text-xs text-adaptive/30 mt-1">Guest reviews will appear here once guests leave feedback.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredReviews.map((review) => (
            <motion.div
              key={review._id}
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-adaptive/[0.06] bg-adaptive/[0.04] backdrop-blur-xl p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gold/20 to-gold/5 border border-adaptive/[0.06] flex items-center justify-center">
                      <span className="text-xs font-medium text-adaptive/60">
                        {(review.user?.name || review.user?.username || "G").charAt(0)}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-adaptive">{review.user?.name || review.user?.username || "Guest"}</p>
                      <p className="text-[10px] text-adaptive/30">
                        {review.hotel?.name || "Unknown Hotel"} — {review.room?.roomType || "Room"}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 ml-auto">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < review.rating ? "text-ivory fill-[var(--palette-ivory)]" : "text-adaptive/20"}`}
                        />
                      ))}
                    </div>
                  </div>
                  {review.comment && (
                    <p className="text-sm text-adaptive/60 leading-relaxed">{review.comment}</p>
                  )}
                  <p className="text-[10px] text-adaptive/30 mt-2 font-space">
                    {new Date(review.createdAt).toLocaleDateString("en-US", {
                      month: "short", day: "numeric", year: "numeric",
                    })}
                  </p>
                </div>
                <button
                  onClick={() => toggleVisibility(review._id, review.isVisible)}
                  className={`shrink-0 p-2 rounded-lg border transition-all ${
                    review.isVisible
                      ? "border-adaptive/[0.06] text-adaptive/30 hover:text-warn hover:border-warn/20"
                      : "border-alert/20 text-alert/60 hover:text-alert"
                  }`}
                  title={review.isVisible ? "Hide review" : "Show review"}
                >
                  {review.isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default ReviewsManagement;
