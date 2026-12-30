import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { Download, FileText } from "lucide-react";
import { useAppContext } from "../../context/useAppContext";
import API_ENDPOINTS from "../../config/endpoints";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import SectionCard from "../../components/dashboard/shared/SectionCard";
import { Button, Select, KpiCard, EmptyState } from "../../components/ui";
import DatePicker from "../../components/ui/DatePicker";
import useOperationsApi from "../services/useOperationsApi";
import { toDateInput, formatMoney, buildPrintableReport } from "../utils/operations";
import { parseDate } from "@internationalized/date";

const E = API_ENDPOINTS.operations;
const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};
const REPORT_TYPES = ["revenue", "occupancy", "bookings", "payments", "tax"].map((value) => ({ value, label: value }));

// Reports — owner-scoped CSV/PDF exports and period summaries.
const Reports = () => {
  const { currency } = useAppContext();
  const request = useOperationsApi();
  const [type, setType] = useState("revenue");
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(toDateInput());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const params = { type, from, to };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { report: data } = await request("get", E.reports, { params: { type, from, to } });
      setReport(data);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [request, type, from, to]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) load();
    });
    return () => { cancelled = true; };
  }, [load]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const blob = await request("get", E.reports, { params: { ...params, format: "csv" }, responseType: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${type}-report.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setExporting(false);
    }
  };

  const exportPdf = () => {
    const rows = report.revenueTrends?.length
      ? report.revenueTrends
      : [{ period: `${report.period?.from} to ${report.period?.to}`, bookings: report.totalBookings, revenue: report.revenue }];
    const summary = `${report.period?.from} to ${report.period?.to} · Revenue ${formatMoney(report.revenue, currency)} · Occupancy ${report.occupancyPercent}%`;
    const win = window.open("", "_blank");
    if (!win) { toast.error("Allow pop-ups to export a PDF"); return; }
    win.document.write(buildPrintableReport(`${type} report`, summary, rows));
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Reports"
        description="Revenue, occupancy, booking, payment and tax summaries for your properties."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" icon={Download} loading={exporting} onClick={exportCsv}>Export CSV</Button>
            <Button variant="secondary" icon={FileText} onClick={exportPdf}>Export PDF</Button>
          </div>
        }
      />

      <SectionCard bodyClassName="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <Select label="Report" options={REPORT_TYPES} value={type} onChange={(e) => setType(e.target.value)} />
        <DatePicker
          label="From"
          value={from ? parseDate(from) : null}
          minValue={null}
          onChange={(value) => setFrom(value ? value.toString() : '')}
        />
        <DatePicker
          label="To"
          value={to ? parseDate(to) : null}
          minValue={from ? parseDate(from) : null}
          onChange={(value) => setTo(value ? value.toString() : '')}
        />
      </SectionCard>

      {!report && !loading ? (
        <EmptyState title="No data" description="No bookings fall inside this period." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard title="Revenue" value={formatMoney(report?.revenue, currency)} subtitle={`${report?.totalBookings || 0} bookings`} />
            <KpiCard title="Occupancy" value={`${report?.occupancyPercent || 0}%`} subtitle={`${report?.occupiedRoomNights || 0} room nights`} />
            <KpiCard title="Average daily rate" value={formatMoney(report?.averageDailyRate, currency)} />
            <KpiCard title="RevPAR" value={formatMoney(report?.revpar, currency)} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionCard title="Payments">
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Paid</dt><dd className="font-medium text-adaptive tabular-nums">{formatMoney(report?.paidTotal, currency)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Unpaid</dt><dd className="font-medium text-adaptive tabular-nums">{formatMoney(report?.unpaidTotal, currency)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Refunded</dt><dd className="font-medium text-adaptive tabular-nums">{formatMoney(report?.refundedTotal, currency)}</dd></div>
              </dl>
            </SectionCard>
            <SectionCard title="Tax">
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Taxable revenue</dt><dd className="font-medium text-adaptive tabular-nums">{formatMoney(report?.revenue, currency)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Rate</dt><dd className="font-medium text-adaptive tabular-nums">{Math.round((report?.taxRate || 0) * 100)}%</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Collected</dt><dd className="font-medium text-adaptive tabular-nums">{formatMoney(report?.taxCollected, currency)}</dd></div>
                <div className="flex justify-between border-t border-line pt-2"><dt className="font-medium text-adaptive">Net</dt><dd className="font-semibold text-adaptive tabular-nums">{formatMoney(report?.netRevenue, currency)}</dd></div>
              </dl>
            </SectionCard>
            <SectionCard title="Booking health">
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Conversion</dt><dd className="font-medium text-adaptive tabular-nums">{report?.bookingConversionPercent || 0}%</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Cancellations</dt><dd className="font-medium text-adaptive tabular-nums">{report?.cancellationRatePercent || 0}%</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Period</dt><dd className="font-medium text-adaptive tabular-nums">{report?.period?.days || 0} days</dd></div>
              </dl>
            </SectionCard>
          </div>

          <SectionCard title="Revenue trend">
            {report?.revenueTrends?.length ? (
              <ul className="divide-y divide-line text-sm">
                {report.revenueTrends.map((row) => (
                  <li key={row.date} className="flex justify-between py-2.5">
                    <span className="text-muted tabular-nums">{row.date}</span>
                    <span className="font-medium text-adaptive tabular-nums">{formatMoney(row.revenue, currency)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No paid stays in this period.</p>}
          </SectionCard>
        </>
      )}
    </div>
  );
};

export default Reports;
