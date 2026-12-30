import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Upload, X } from "lucide-react";
import { cities } from "../../../assets/assets";

const STEPS = [
  { id: 1, label: "Basic Info" },
  { id: 2, label: "Location & Contact" },
  { id: 3, label: "Property Details" },
  { id: 4, label: "Amenities" },
  { id: 5, label: "Images & Docs" },
  { id: 6, label: "Review & Publish" },
];

const FACILITY_OPTIONS = [
  "Free WiFi",
  "Swimming Pool",
  "Spa & Wellness",
  "Airport Shuttle",
  "Fitness Center",
  "24/7 Concierge",
  "Fine Dining",
  "Ocean View",
];

const CATEGORY_OPTIONS = ["Boutique Hotel", "Luxury Resort", "City Hotel", "Villa Sanctuary", "Business Stay"];

const AddHotelWizardModal = ({ open, initialHotel = null, saving = false, onClose, onSubmit }) => {
  const isEdit = Boolean(initialHotel?._id);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(() => ({
    name: initialHotel?.name || "",
    category: initialHotel?.hotelTypes?.[0] || "Boutique Hotel",
    starRating: String(initialHotel?.starRating || 4),
    description: initialHotel?.description || "",
    city: initialHotel?.city || "",
    country: initialHotel?.country || "Sri Lanka",
    address: initialHotel?.address || "",
    contact: initialHotel?.contact || "",
    currency: initialHotel?.currency || "USD",
    checkInTime: initialHotel?.operationalSettings?.checkInTime || "15:00",
    checkOutTime: initialHotel?.operationalSettings?.checkOutTime || "11:00",
    amenities: Array.isArray(initialHotel?.amenities) ? initialHotel.amenities : ["Free WiFi", "24/7 Concierge"],
    image: null,
    previewUrl: initialHotel?.image || "",
  }));

  if (!open) return null;

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const toggleAmenity = (item) => {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(item)
        ? prev.amenities.filter((a) => a !== item)
        : [...prev.amenities, item],
    }));
  };

  const canProceed = () => {
    if (step === 1) return Boolean(form.name.trim());
    if (step === 2) return Boolean(form.city.trim() && form.address.trim() && form.contact.trim());
    return true;
  };

  const handlePublish = (e) => {
    e.preventDefault();
    onSubmit(form, initialHotel);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? "Edit Hotel" : "Add New Hotel"}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-lg)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-panel)] px-6 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Step {step} of {STEPS.length}
            </p>
            <h2 className="font-playfair text-xl font-semibold text-[var(--text)]">
              {isEdit ? `Edit ${initialHotel.name}` : "Add New Hotel"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wizard"
            className="press-scale grid h-8 w-8 place-items-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-[var(--border)] bg-[var(--surface-panel)] px-6 py-3 sm:grid-cols-6">
          {STEPS.map((s) => {
            const active = s.id === step;
            const done = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => (done || active ? setStep(s.id) : null)}
                className={`rounded-md px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-[var(--action)] text-[var(--action-text)]"
                    : done
                    ? "bg-[var(--success-bg)] text-[var(--success)]"
                    : "bg-[var(--surface-sunken)] text-[var(--text-muted)]"
                }`}
              >
                <span className="tabular-nums font-semibold">{s.id}. </span>
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <form onSubmit={handlePublish} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-6">
            {step === 1 && (
              <>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Hotel Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => update("name", e.target.value)}
                    placeholder="e.g. Galle Heritage Sanctuary"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Category
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) => update("category", e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Star Rating
                    </label>
                    <select
                      value={form.starRating}
                      onChange={(e) => update("starRating", e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      {[5, 4, 3, 2, 1].map((s) => (
                        <option key={s} value={String(s)}>{s} Stars</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Property Description
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => update("description", e.target.value)}
                    placeholder="Describe the architecture, setting, and guest experience..."
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      City *
                    </label>
                    <input
                      type="text"
                      list="hotel-cities-list"
                      required
                      value={form.city}
                      onChange={(e) => update("city", e.target.value)}
                      placeholder="e.g. Colombo"
                      className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <datalist id="hotel-cities-list">
                      {cities.map((c) => <option key={c} value={c} />)}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Country
                    </label>
                    <input
                      type="text"
                      value={form.country}
                      onChange={(e) => update("country", e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Street Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.address}
                    onChange={(e) => update("address", e.target.value)}
                    placeholder="e.g. 2 Galle Face Center Rd"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Contact Phone / Email *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.contact}
                    onChange={(e) => update("contact", e.target.value)}
                    placeholder="+94 11 254 1010"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </>
            )}

            {step === 3 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Currency
                  </label>
                  <select
                    value={form.currency}
                    onChange={(e) => update("currency", e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="USD">USD</option>
                    <option value="LKR">LKR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Check-in Time
                  </label>
                  <input
                    type="time"
                    value={form.checkInTime}
                    onChange={(e) => update("checkInTime", e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Check-out Time
                  </label>
                  <input
                    type="time"
                    value={form.checkOutTime}
                    onChange={(e) => update("checkOutTime", e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div>
                <p className="mb-3 text-xs text-[var(--text-muted)]">
                  Select amenities and facilities available at this property:
                </p>
                <div className="flex flex-wrap gap-2">
                  {FACILITY_OPTIONS.map((item) => {
                    const selected = form.amenities.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleAmenity(item)}
                        className={`press-scale inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
                          selected
                            ? "border-[var(--action)] bg-[var(--action)] text-[var(--action-text)]"
                            : "border-[var(--border)] bg-[var(--surface-panel)] text-[var(--text-muted)] hover:text-[var(--text)]"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-panel)] p-6 text-center hover:border-[var(--accent)]">
                  <Upload className="h-6 w-6 text-[var(--accent)]" aria-hidden="true" />
                  <span className="mt-2 text-sm font-medium text-[var(--text)]">
                    Upload property cover image
                  </span>
                  <span className="mt-0.5 text-xs text-[var(--text-muted)]">
                    PNG, JPG, or WebP
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      update("image", file);
                      update("previewUrl", URL.createObjectURL(file));
                    }}
                  />
                </label>
                {form.previewUrl && (
                  <img
                    src={form.previewUrl}
                    alt="Property preview"
                    className="img-hairline h-44 w-full rounded-xl object-cover"
                  />
                )}
              </div>
            )}

            {step === 6 && (
              <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-panel)] p-4 text-sm">
                <h3 className="font-playfair text-lg font-semibold text-[var(--text)]">
                  Review Property Details
                </h3>
                <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-[var(--text-muted)]">Name</dt>
                    <dd className="font-medium text-[var(--text)]">{form.name || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Category</dt>
                    <dd className="font-medium text-[var(--text)]">{form.category}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Location</dt>
                    <dd className="font-medium text-[var(--text)]">
                      {[form.address, form.city, form.country].filter(Boolean).join(", ")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Contact</dt>
                    <dd className="font-medium text-[var(--text)]">{form.contact || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Check-in / Check-out</dt>
                    <dd className="tabular-nums font-medium text-[var(--text)]">
                      {form.checkInTime} / {form.checkOutTime} ({form.currency})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Amenities</dt>
                    <dd className="font-medium text-[var(--text)]">
                      {form.amenities.length} selected
                    </dd>
                  </div>
                </dl>
                {!isEdit && (
                  <p className="rounded-lg border border-[var(--warning)]/30 bg-[var(--warning-bg)] p-2.5 text-xs text-[var(--warning)]">
                    New self-service hotel submissions are created in Pending status until reviewed by a platform administrator.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--surface-panel)] px-6 py-4">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep((s) => s - 1) : onClose())}
              className="press-scale inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{step > 1 ? "Back" : "Cancel"}</span>
            </button>

            {step < STEPS.length ? (
              <button
                type="button"
                disabled={!canProceed()}
                onClick={() => setStep((s) => s + 1)}
                className="press-scale inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--action)] px-4 text-xs font-semibold text-[var(--action-text)] disabled:opacity-50"
              >
                <span>Next</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="press-scale inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--action)] px-5 text-xs font-semibold text-[var(--action-text)] disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saving ? "Saving..." : isEdit ? "Save Changes" : "Publish Hotel"}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddHotelWizardModal;
