import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { useAppContext } from "../../context/AppContext";
import API_ENDPOINTS from "../../config/endpoints";
import { Input, KpiCard, EmptyState } from "../../components/ui";
import RevenueChart from "../../components/dashboard/RevenueChart";
import useOperationsApi from "../services/useOperationsApi";
import { toDateInput, formatMoney } from "../utils/operations";

const E = API_ENDPOINTS.operations;
const thirtyDaysAgo = () => {
  const d = new Date();
  d.setDate(d.getDate() - 29);
  return toDateInput(d);
};

// Analytics — operational KPIs over the same ownership-scoped booking data as reports.
const Analytics = () => {
  const { currency } = useAppContext();
  const request = useOperationsApi();
  const [from, setFrom] = useState(thirtyDaysAgo());
  const [to, setTo] = useState(toDateInput());
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { analytics: data } = await request("get", E.analytics, { params: { from, to } });
      setAnalytics(data);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [request, from, to]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="luxury-section space-y-6 text-ivory">
      <header>
        <p className="luxury-kicker">Insights</p>
        <h1 className="luxury-title">Operational Analytics</h1>
        <p className="luxury-copy">Revenue trends, occupancy, rate performance and booking health.</p>
      </header>

      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-panel/50 p-5 sm:flex-row">
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
      </section>

      {!analytics && !loading ? (
        <EmptyState title="No analytics yet" description="Add bookings to see performance metrics." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <KpiCard title="Average daily rate" value={formatMoney(analytics?.averageDailyRate, currency)} subtitle={`${analytics?.period?.days || 0}-day period`} />
            <KpiCard title="RevPAR" value={formatMoney(analytics?.revpar, currency)} subtitle="Revenue per available room" />
            <KpiCard title="Occupancy" value={`${analytics?.roomOccupancy?.percent || 0}%`}
              subtitle={`${analytics?.roomOccupancy?.occupiedNights || 0} of ${analytics?.roomOccupancy?.availableNights || 0} room nights`} />
            <KpiCard title="Booking conversion" value={`${analytics?.bookingConversion || 0}%`} />
            <KpiCard title="Cancellation rate" value={`${analytics?.cancellationRate || 0}%`} />
            <KpiCard title="Bookings in period" value={analytics?.revenueTrends?.length || 0} subtitle="Days with paid revenue" />
          </div>

          <section className="rounded-2xl border border-line bg-panel/50 p-5">
            <h2 className="mb-3 text-lg font-semibold">Revenue trend</h2>
            <RevenueChart revenueData={analytics?.revenueTrends || []} />
          </section>
        </>
      )}
    </div>
  );
};

export default Analytics;
