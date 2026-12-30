import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { Save, RefreshCw } from "lucide-react";
import { useAppContext } from "../../context/useAppContext";
import API_ENDPOINTS from "../../config/endpoints";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import SectionCard from "../../components/dashboard/shared/SectionCard";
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
    return <div className="py-4"><EmptyState title="No properties" description="Register a hotel to configure its pricing rules." /></div>;
  }

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Dynamic Pricing"
        description="Leave a field blank to inherit the global default. Every rule is validated before it is applied."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>Refresh</Button>}
      />

      <form onSubmit={save} className="max-w-4xl space-y-6">
        <Select label="Property" options={configs.map((config) => ({ value: config.hotelId, label: config.hotelName }))}
          value={hotelId} onChange={(e) => setHotelId(e.target.value)} />

        <SectionCard title="Surcharges & discounts">
          <div className="grid gap-4 sm:grid-cols-2">
            {NUMERIC_FIELDS.map((field) => (
              <Input key={field.key} label={field.label} type="number" step="any"
                placeholder={String(defaults[field.key] ?? "")}
                value={draft[field.key]} onChange={(e) => setValue(field.key, e.target.value)} />
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Seasonal & length-of-stay rules"
          description="JSON arrays. Seasons use MM-DD ranges; stay tiers use minNights and discount (0–1)."
        >
          <div className="grid gap-4">
            {LIST_FIELDS.map((field) => (
              <label key={field.key} className="block space-y-1.5">
                <span className="block text-xs font-semibold uppercase tracking-wider text-muted">{field.label}</span>
                <textarea rows={4} spellCheck={false}
                  className="w-full rounded-lg border border-line bg-sunken px-3 py-2 font-mono text-xs text-adaptive placeholder:text-subtle focus:border-[color:var(--accent)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)]/20"
                  placeholder={JSON.stringify(field.key === "seasonalOverrides" ? defaults.seasonalOverrides : defaults.lengthOfStayDiscounts, null, 2)}
                  value={draft[field.key]} onChange={(e) => setValue(field.key, e.target.value)} />
              </label>
            ))}
          </div>
        </SectionCard>

        {error && <p role="alert" className="rounded-lg border border-alert/40 bg-[var(--danger-bg)] p-3 text-sm text-alert">{error}</p>}

        <div className="flex justify-end">
          <Button type="submit" icon={Save} loading={saving}>Save pricing rules</Button>
        </div>
      </form>
    </div>
  );
};

export default Pricing;
