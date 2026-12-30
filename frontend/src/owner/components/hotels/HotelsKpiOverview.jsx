import { Building2, CheckCircle2, Clock, PauseCircle, TrendingUp } from "lucide-react";
import { Card, CardContent } from "../../../components/ui/Card";

const HotelsKpiOverview = ({ stats = {} }) => {
  const { total = 0, active = 0, pending = 0, inactive = 0 } = stats;
  const activePct = total > 0 ? Math.round((active / total) * 100) : 0;

  const items = [
    {
      key: "total",
      label: "Total Hotels",
      value: total,
      hint: total === 1 ? "1 registered property" : `${total} registered properties`,
      trend: total > 0 ? "Portfolio live" : "Add first property",
      icon: Building2,
      tone: "text-[var(--accent)] bg-[var(--accent-soft)]",
    },
    {
      key: "active",
      label: "Active Hotels",
      value: active,
      hint: `${activePct}% of portfolio approved`,
      trend: active > 0 ? `${activePct}% active` : "0% active",
      icon: CheckCircle2,
      tone: "text-[var(--success)] bg-[var(--success-bg)]",
    },
    {
      key: "pending",
      label: "Pending Approval",
      value: pending,
      hint: pending > 0 ? "Awaiting admin verification" : "All submissions reviewed",
      trend: pending > 0 ? "Needs review" : "Up to date",
      icon: Clock,
      tone: "text-[var(--warning)] bg-[var(--warning-bg)]",
    },
    {
      key: "inactive",
      label: "Inactive Hotels",
      value: inactive,
      hint: "Paused or suspended listings",
      trend: inactive > 0 ? "Attention" : "None paused",
      icon: PauseCircle,
      tone: "text-[var(--text-muted)] bg-[var(--surface-sunken)]",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.key} className="gap-0 py-4">
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  {item.label}
                </p>
                <span className={`grid h-8 w-8 place-items-center rounded-lg ${item.tone}`}>
                  <Icon className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <p className="tabular-nums text-3xl font-semibold tracking-tight text-[var(--text)]">
                  {item.value}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                  <TrendingUp className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                  <span>{item.trend}</span>
                </span>
              </div>

              <p className="text-xs text-[var(--text-muted)]">{item.hint}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default HotelsKpiOverview;
