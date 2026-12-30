// ServiceManagement — Owner panel for managing guest room service requests
import { useEffect, useState, useMemo, useCallback } from "react"
import { useAppContext } from "../../context/useAppContext"
import { toast } from "react-hot-toast"
import { ConciergeBell, CheckCircle, XCircle } from "lucide-react"
import ConfirmModal from "../../components/dashboard/ConfirmModal"
import { TableSkeleton } from "../../components/ui/Skeletons"
import PageHeader from "../../components/dashboard/shared/PageHeader"
import SectionCard from "../../components/dashboard/shared/SectionCard"

// SERVICE_TYPES — Supported room service categories
const SERVICE_TYPES = ["Housekeeping", "Maintenance", "Room Service", "Other"]
// STATUS_OPTIONS — Possible service request lifecycle statuses
const STATUS_OPTIONS = ["pending", "assigned", "completed", "cancelled"]

// ServiceManagement — Owner panel for managing guest room service requests with status updates
const ServiceManagement = () => {
  const { user, getToken, axios, selectedHotelId } = useAppContext()
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState(null)
  const [filterType, setFilterType] = useState("all")
  const [filterStatus, setFilterStatus] = useState("all")
  const [confirmState, setConfirmState] = useState({ open: false, id: null, title: "", message: "", status: "" })

  // requestConfirm — Opens a confirmation modal before status change
  const requestConfirm = (id, title, message, status) => {
    setConfirmState({ open: true, id, title, message, status })
  }

  // handleConfirmed — Executes the status update after modal confirmation
  const handleConfirmed = () => {
    const { id, status } = confirmState
    setConfirmState({ open: false, id: null, title: "", message: "", status: "" })
    if (id && status) executeStatusUpdate(id, status)
  }

  // fetchRequests — Loads service request history for the selected hotel
  const fetchRequests = useCallback(async () => {
    try {
      const token = await getToken()
      const { data } = await axios.get(`/api/services/history?hotelId=${selectedHotelId || "all"}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (data.success) {
        setRequests(data.history || [])
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [axios, getToken, selectedHotelId])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) fetchRequests()
    })
    return () => { cancelled = true }
  }, [user, fetchRequests])

  // executeStatusUpdate — Sends a status update for a service request
  const executeStatusUpdate = async (requestId, status) => {
    setProcessingId(requestId)
    try {
      const { data } = await axios.post(
        "/api/services/update-status",
        { requestId, status },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      )
      if (data.success) {
        toast.success(data.message)
        fetchRequests()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    } finally {
      setProcessingId(null)
    }
  }

  // handleUpdateStatus — Opens a confirmation dialog before updating request status
  const handleUpdateStatus = (requestId, status) => {
    requestConfirm(requestId, "Update Status", `Mark this request as "${status}"?`, status)
  }

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      if (filterType !== "all" && r.serviceType !== filterType) return false
      if (filterStatus !== "all" && r.status !== filterStatus) return false
      return true
    })
  }, [requests, filterType, filterStatus])

  const stats = useMemo(() => {
    const total = requests.length
    const pending = requests.filter((r) => r.status === "pending").length
    const assigned = requests.filter((r) => r.status === "assigned").length
    const completed = requests.filter((r) => r.status === "completed").length
    const cancelled = requests.filter((r) => r.status === "cancelled").length
    return { total, pending, assigned, completed, cancelled }
  }, [requests])

  // formatDate — Formats a date value to a locale string or dash if empty
  const formatDate = (v) => (v ? new Date(v).toLocaleString() : "-")

  const statusBadge = (status) => {
    const map = {
      pending: "bg-[var(--warning-bg)] text-[color:var(--warning)] border-[color:var(--warning)]/30",
      assigned: "bg-[var(--info-bg)] text-[color:var(--info)] border-[color:var(--info)]/30",
      completed: "bg-[var(--success-bg)] text-[color:var(--success)] border-[color:var(--success)]/30",
      cancelled: "bg-[var(--danger-bg)] text-[color:var(--danger)] border-[color:var(--danger)]/30",
    }
    return map[status] || "bg-sunken text-muted border-line"
  }

  const statCards = [
    { label: "Total", value: stats.total, textColor: "text-adaptive" },
    { label: "Pending", value: stats.pending, textColor: "text-[color:var(--warning)]" },
    { label: "Assigned", value: stats.assigned, textColor: "text-[color:var(--info)]" },
    { label: "Completed", value: stats.completed, textColor: "text-[color:var(--success)]" },
    { label: "Cancelled", value: stats.cancelled, textColor: "text-[color:var(--danger)]" },
  ]

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Service Requests"
        description="View, filter, and manage all guest service requests across your properties."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((s) => (
          <div key={s.label} className="rounded-xl border border-line bg-panel p-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">{s.label}</p>
            <p className={`mt-1.5 text-2xl font-semibold tabular-nums ${s.textColor}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <SectionCard bodyClassName="p-0 overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <select
            aria-label="Filter by service type"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="min-w-[9rem] rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)]"
          >
            <option value="all">All Types</option>
            {SERVICE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select
            aria-label="Filter by status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="min-w-[9rem] rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)]"
          >
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
          <span className="ml-auto text-xs text-muted tabular-nums">{filtered.length} request{filtered.length !== 1 ? "s" : ""}</span>
        </div>

        {loading ? (
          <TableSkeleton rows={5} columns={5} className="border-0 rounded-none" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-sm">
              <thead>
                <tr className="border-b border-line bg-sunken/50 text-[11px] uppercase tracking-[0.14em] text-muted">
                  <th className="py-3.5 px-5 text-left font-medium">Type</th>
                  <th className="py-3.5 px-5 text-left font-medium">Details</th>
                  <th className="py-3.5 px-5 text-left font-medium">Room</th>
                  <th className="py-3.5 px-5 text-left font-medium">Staff</th>
                  <th className="py-3.5 px-5 text-left font-medium">Requested</th>
                  <th className="py-3.5 px-5 text-left font-medium">Status</th>
                  <th className="py-3.5 px-5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => (
                  <tr key={r._id} className="transition-colors hover:bg-sunken/60">
                    <td className="py-3.5 px-5">
                      <span className="font-medium text-adaptive">{r.serviceType}</span>
                    </td>
                    <td className="py-3.5 px-5 max-w-[200px]">
                      <span className="block truncate text-muted">{r.requestDetails || "-"}</span>
                    </td>
                    <td className="py-3.5 px-5 text-adaptive">{r.room?.roomType || "N/A"}</td>
                    <td className="py-3.5 px-5">
                      <span className="text-muted">{r.staffAssigned?.name || "Unassigned"}</span>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-muted tabular-nums">{formatDate(r.createdAt)}</td>
                    <td className="py-3.5 px-5">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${statusBadge(r.status)}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1">
                        {r.status === "assigned" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(r._id, "completed")}
                              disabled={processingId === r._id}
                              aria-label="Mark completed"
                              className="press-scale rounded-lg p-2 text-muted transition-colors hover:bg-[var(--success-bg)] hover:text-[color:var(--success)] disabled:opacity-40"
                              title="Mark completed"
                            >
                              <CheckCircle className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(r._id, "cancelled")}
                              disabled={processingId === r._id}
                              aria-label="Cancel request"
                              className="press-scale rounded-lg p-2 text-muted transition-colors hover:bg-[var(--danger-bg)] hover:text-alert disabled:opacity-40"
                              title="Cancel"
                            >
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        )}
                        {r.status === "pending" && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(r._id, "cancelled")}
                            disabled={processingId === r._id}
                            aria-label="Cancel request"
                            className="press-scale rounded-lg p-2 text-muted transition-colors hover:bg-[var(--danger-bg)] hover:text-alert disabled:opacity-40"
                            title="Cancel"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                        {r.status === "completed" && (
                          <span className="flex items-center gap-1 text-xs text-[color:var(--success)]">
                            <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" /> Done
                          </span>
                        )}
                        {r.status === "cancelled" && (
                          <span className="flex items-center gap-1 text-xs text-muted">
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Closed
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-16 text-center">
                      <ConciergeBell className="mx-auto mb-3 h-9 w-9 text-muted" aria-hidden="true" />
                      <p className="text-sm text-muted">No service requests found.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        variant="danger"
        onConfirm={handleConfirmed}
        onCancel={() => setConfirmState({ open: false, id: null, title: "", message: "", status: "" })}
      />
    </div>
  )
}

export default ServiceManagement
