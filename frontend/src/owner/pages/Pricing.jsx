import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { Save, RefreshCw } from "lucide-react";
import { useAppContext } from "../../context/useAppContext";
import API_ENDPOINTS from "../../config/endpoints";
import { Button, Input, Select, EmptyState } from "../../components/ui";
import useOperationsApi from "../services/useOperationsApi";
import { parseRuleList } from "../utils/operations";

const E = API_ENDPOINTS.operations;
const NUMERIC_FIELDS = [
  { key: "weekendSurcharge", label: "Weekend surcharge (0–2)" },
  { key: "highOccupancyThreshold", label: "High-occupancy threshold (0–1)" },
  { key: "highOccupancySurcharge", label: "High-occupancy surcharge (0–2)" },
  { key: "holdMinutes", label: "Booking hold (minutes)" },
  { key: "lastMinuteDiscount", label: "Last-minute discount (0–1)" },
  { key: "earlyBirdWindowDays", label: "Early-bird window (days)" },
  { key: "earlyBirdDiscount", label: "Early-bird discount (0–1)" },
  { key: "repeatGuestDiscount", label: "Repeat-guest discount (0–1)" },
];
const LIST_FIELDS = [
  { key: "seasonalOverrides", label: "Seasonal overrides (JSON)" },
  { key: "lengthOfStayDiscounts", label: "Length-of-stay discounts (JSON)" },
];
const ALL_FIELDS = [...NUMERIC_FIELDS, ...LIST_FIELDS];

const toDraft = (rules = {}) => ALL_FIELDS.reduce((acc, field) => {
  const value = rules[field.key];
  acc[field.key] = value === null || value === undefined ? "" : JSON.stringify(value);
  return acc;
}, {});

// Pricing — owner-editable rules; every value is validated on the server before it is saved.
const Pricing = () => {
  const { selectedHotelId } = useAppContext();
  const request = useOperationsApi();
  const [configs, setConfigs] = useState([]);
  const [defaults, setDefaults] = useState({});
  const [hotelId, setHotelId] = useState("");
  const [draft, setDraft] = useState(toDraft());
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { pricing } = await request("get", E.pricing);
      setConfigs(pricing.configs || []);
      setDefaults(pricing.defaults || {});
      setHotelId((current) => current || pricing.configs?.[0]?.hotelId || "");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) load();
    });
    return () => { cancelled = true; };
  }, [load]);

  useEffect(() => {
    if (selectedHotelId && selectedHotelId !== "all" && configs.some((c) => c.hotelId === selectedHotelId)) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (!cancelled) setHotelId(selectedHotelId);
      });
      return () => { cancelled = true; };
    }
  }, [selectedHotelId, configs]);

  const active = configs.find((config) => config.hotelId === hotelId);
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setDraft(toDraft(active?.rules));
    });
    return () => { cancelled = true; };
  }, [active]);

  const setValue = (key, value) => { setError(""); setDraft((current) => ({ ...current, [key]: value })); };

  const save = async (event) => {
    event.preventDefault();
    const body = { hotelId };
    for (const field of NUMERIC_FIELDS) {
      const raw = String(draft[field.key]).trim();
      if (raw === "") { body[field.key] = null; continue; }
      const value = Number(raw);
      if (!Number.isFinite(value)) { setError(`${field.label} must be a number`); return; }
      body[field.key] = value;
    }
    for (const field of LIST_FIELDS) {
      const parsed = parseRuleList(draft[field.key], field.key === "lengthOfStayDiscounts" ? "los" : "season");
      if (parsed?.error) { setError(`${field.label}: ${parsed.error}`); return; }
      body[field.key] = parsed;
    }

    setSaving(true);
    try {
      await request("put", E.pricing, { body });
      toast.success("Pricing rules saved");
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!loading && configs.length === 0) {
    return <div className="luxury-section"><EmptyState title="No properties" description="Register a hotel to configure its pricing rules." /></div>;
  }

  return (
    <div className="luxury-section space-y-6 text-ivory">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="luxury-kicker">Revenue</p>
          <h1 className="luxury-title">Dynamic Pricing</h1>
          <p className="luxury-copy">Leave a field blank to inherit the global default. Every rule is validated before it is applied.</p>
        </div>
        <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>Refresh</Button>
      </header>

      <form onSubmit={save} className="max-w-4xl space-y-6">
        <Select label="Property" options={configs.map((config) => ({ value: config.hotelId, label: config.hotelName }))}
          value={hotelId} onChange={(e) => setHotelId(e.target.value)} />

        <section className="rounded-2xl border border-line bg-panel/50 p-5">
          <h2 className="mb-4 text-lg font-semibold text-ivory">Surcharges & discounts</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {NUMERIC_FIELDS.map((field) => (
              <Input key={field.key} label={field.label} type="number" step="any"
                placeholder={String(defaults[field.key] ?? "")}
                value={draft[field.key]} onChange={(e) => setValue(field.key, e.target.value)} />
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-panel/50 p-5">
          <h2 className="mb-1 text-lg font-semibold text-ivory">Seasonal & length-of-stay rules</h2>
          <p className="mb-4 text-xs text-ivory/70">JSON arrays. Seasons use MM-DD ranges; stay tiers use minNights and discount (0–1).</p>
          <div className="grid gap-4">
            {LIST_FIELDS.map((field) => (
              <label key={field.key} className="block space-y-1.5">
                <span className="block text-xs font-semibold uppercase tracking-wider text-ivory/60">{field.label}</span>
                <textarea rows={4} spellCheck={false}
                  className="luxury-input w-full font-mono text-xs"
                  placeholder={JSON.stringify(field.key === "seasonalOverrides" ? defaults.seasonalOverrides : defaults.lengthOfStayDiscounts, null, 2)}
                  value={draft[field.key]} onChange={(e) => setValue(field.key, e.target.value)} />
              </label>
            ))}
          </div>
        </section>

        {error && <p role="alert" className="rounded-lg border border-alert/40 bg-alert/10 p-3 text-sm text-alert">{error}</p>}

        <div className="flex justify-end">
          <Button type="submit" icon={Save} loading={saving}>Save pricing rules</Button>
        </div>
      </form>
    </div>
  );
};

export default Pricing;
