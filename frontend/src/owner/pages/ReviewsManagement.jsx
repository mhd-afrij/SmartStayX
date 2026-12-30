// ReviewsManagement — Owner panel for moderating guest reviews and visibility
import { useCallback, useEffect, useState } from "react";
import { Star, Eye, EyeOff } from "lucide-react";
import { useAppContext } from "../../context/useAppContext";
import toast from "react-hot-toast";
import { ReviewSkeleton } from "../../components/ui/Skeletons";
import PageHeader from "../../components/dashboard/shared/PageHeader";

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
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Guest Reviews"
        description="View and manage all guest reviews across your properties."
        actions={
          hotels.length > 1 && (
            <select
              aria-label="Filter reviews by property"
              value={selectedHotelId}
              onChange={(e) => setSelectedHotelId(e.target.value)}
              className="rounded-lg border border-line bg-panel px-3 py-2 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)]"
            >
              <option value="all">All Properties</option>
              {hotels.map((h) => (
                <option key={h._id} value={h._id}>{h.name}</option>
              ))}
            </select>
          )
        }
      />

      {loading ? (
        <div className="grid gap-4">
          <ReviewSkeleton />
          <ReviewSkeleton />
          <ReviewSkeleton />
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="rounded-xl border border-line bg-panel p-12 text-center">
          <Star className="mx-auto mb-3 h-9 w-9 text-muted" aria-hidden="true" />
          <p className="text-sm font-medium text-adaptive">No reviews yet</p>
          <p className="mt-1 text-xs text-muted">Guest reviews will appear here once guests leave feedback.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredReviews.map((review) => (
            <article
              key={review._id}
              className="rounded-xl border border-line bg-panel p-5 transition-colors hover:border-[var(--border-strong)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[color:var(--accent)]/30 bg-[var(--accent-soft)]">
                      <span className="text-xs font-semibold text-gold">
                        {(review.user?.name || review.user?.username || "G").charAt(0)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-adaptive">{review.user?.name || review.user?.username || "Guest"}</p>
                      <p className="truncate text-xs text-muted">
                        {review.hotel?.name || "Unknown Hotel"} — {review.room?.roomType || "Room"}
                      </p>
                    </div>
                    <div className="ml-auto flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${i < review.rating ? "fill-current text-gold" : "text-line"}`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </div>
                  {review.comment && (
                    <p className="text-sm leading-relaxed text-muted">{review.comment}</p>
                  )}
                  <p className="mt-2 text-xs text-subtle tabular-nums">
                    {new Date(review.createdAt).toLocaleDateString("en-US", {
                      month: "short", day: "numeric", year: "numeric",
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleVisibility(review._id, review.isVisible)}
                  aria-label={review.isVisible ? "Hide review" : "Show review"}
                  className={`press-scale shrink-0 rounded-lg border p-2 transition-colors ${
                    review.isVisible
                      ? "border-line bg-sunken text-muted hover:border-[color:var(--warning)]/40 hover:text-[color:var(--warning)]"
                      : "border-alert/30 bg-[var(--danger-bg)] text-alert"
                  }`}
                  title={review.isVisible ? "Hide review" : "Show review"}
                >
                  {review.isVisible ? <Eye className="h-4 w-4" aria-hidden="true" /> : <EyeOff className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default ReviewsManagement;
