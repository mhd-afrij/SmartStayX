// StaffManagement — Owner panel for managing hotel staff accounts and permissions
import { useEffect, useState, useCallback } from "react"
import PageHeader from "../../components/dashboard/shared/PageHeader"
import SectionCard from "../../components/dashboard/shared/SectionCard"
import { useAppContext } from "../../context/useAppContext"
import { toast } from "react-hot-toast"
import { Users, Plus, Pencil, Trash2, ToggleLeft, ToggleRight } from "lucide-react"
import ConfirmModal from "../../components/dashboard/ConfirmModal"
import { TableSkeleton } from "../../components/ui/Skeletons"

// ROLES — Available staff role types
const ROLES = ["Housekeeping", "Maintenance", "Room Service", "Front Desk"]

// StaffManagement — Owner panel for managing hotel staff accounts, roles, and availability
const StaffManagement = () => {
  const { user, getToken, axios, selectedHotelId, setSelectedHotelId } = useAppContext()
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: "", role: "Housekeeping" })
  const [, setHotels] = useState([])
  const [confirmState, setConfirmState] = useState({ open: false, id: null, title: "", message: "" })

  // requestConfirm — Opens a confirmation modal before deleting staff
  const requestConfirm = (id, title, message) => {
    setConfirmState({ open: true, id, title, message })
  }

  // handleConfirmed — Executes staff deletion after modal confirmation
  const handleConfirmed = () => {
    const { id } = confirmState
    setConfirmState({ open: false, id: null, title: "", message: "" })
    if (id) executeDelete(id)
  }

  // fetchOwnerHotels — Loads owner's hotels to scope staff management
  const fetchOwnerHotels = useCallback(async () => {
    try {
      const token = await getToken()
      const { data } = await axios.get("/api/hotels/owner", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (data.success) {
        const list = data.hotels || []
        setHotels(list)
        if (list.length === 1 && selectedHotelId === "all") {
          setSelectedHotelId(list[0]._id)
        }
      }
    } catch (error) {
      toast.error(error.message || "Failed to load hotels")
    }
  }, [axios, getToken, selectedHotelId, setSelectedHotelId])

  // fetchStaff — Loads staff members for the selected hotel
  const fetchStaff = useCallback(async () => {
    try {
      setLoading(true)
      const token = await getToken()
      const { data } = await axios.get(`/api/services/staff?hotelId=${selectedHotelId || "all"}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (data.success) {
        setStaff(data.staff || [])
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
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) fetchOwnerHotels()
    })
    return () => { cancelled = true }
  }, [fetchOwnerHotels])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) fetchStaff()
    })
    return () => { cancelled = true }
  }, [user, fetchStaff])

  // openAdd — Opens the modal in "add" mode
  const openAdd = () => {
    setEditing(null)
    setForm({ name: "", role: "Housekeeping" })
    setShowModal(true)
  }

  // openEdit — Opens the modal in "edit" mode with existing staff data
  const openEdit = (s) => {
    setEditing(s)
    setForm({ name: s.name, role: s.role })
    setShowModal(true)
  }

  // handleSave — Creates or updates a staff member via API
  const handleSave = async () => {
    if (!form.name.trim()) return toast.error("Name is required")
    if (!selectedHotelId || selectedHotelId === "all") return toast.error("Please select a specific hotel before adding staff")
    try {
      const token = await getToken()
      if (editing) {
        const { data } = await axios.put(`/api/services/staff/${editing._id}`, form, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (data.success) {
          toast.success("Staff updated")
        } else {
          return toast.error(data.message)
        }
      } else {
        const { data } = await axios.post("/api/services/add-staff", { ...form, hotelId: selectedHotelId }, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (data.success) {
          toast.success("Staff added")
        } else {
          return toast.error(data.message)
        }
      }
      setShowModal(false)
      fetchStaff()
    } catch (error) {
      toast.error(error.message)
    }
  }

  // executeDelete — Deletes a staff member by ID
  const executeDelete = async (id) => {
    try {
      const { data } = await axios.delete(`/api/services/staff/${id}`, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      })
      if (data.success) {
        toast.success(data.message)
        fetchStaff()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    }
  }

  // handleDelete — Requests confirmation then deletes a staff member
  const handleDelete = (id) => {
    requestConfirm(id, "Remove Staff", "Remove this staff member?")
  }

  // handleToggle — Toggles a staff member's availability status
  const handleToggle = async (id) => {
    try {
      const { data } = await axios.patch(`/api/services/staff/${id}/toggle-availability`, {}, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      })
      if (data.success) {
        toast.success("Availability toggled")
        fetchStaff()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    }
  }

  const stats = {
    total: staff.length,
    available: staff.filter((s) => s.isAvailable).length,
    busy: staff.filter((s) => !s.isAvailable).length,
  }

  const statCards = [
    { label: "Total Staff", value: stats.total, textColor: "text-adaptive" },
    { label: "Available", value: stats.available, textColor: "text-[color:var(--success)]" },
    { label: "Busy", value: stats.busy, textColor: "text-[color:var(--danger)]" },
  ]

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Staff Management"
        description="Add, edit, remove, and toggle availability for your service staff."
        actions={
          <button
            type="button"
            onClick={openAdd}
            disabled={!selectedHotelId || selectedHotelId === "all"}
            className="press-scale inline-flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            title={!selectedHotelId || selectedHotelId === "all" ? "Select a specific hotel from the top bar first" : ""}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add Staff
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {statCards.map((s) => (
          <div key={s.label} className="rounded-xl border border-line bg-panel p-5">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">{s.label}</p>
            <p className={`mt-1.5 text-2xl font-semibold tabular-nums ${s.textColor}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <SectionCard bodyClassName="p-0 overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} columns={4} className="border-0 rounded-none" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm">
              <thead>
                <tr className="border-b border-line bg-sunken/50 text-[11px] uppercase tracking-[0.14em] text-muted">
                  <th className="py-3.5 px-5 text-left font-medium">Name</th>
                  <th className="py-3.5 px-5 text-left font-medium">Role</th>
                  <th className="py-3.5 px-5 text-left font-medium">Workload</th>
                  <th className="py-3.5 px-5 text-left font-medium">Status</th>
                  <th className="py-3.5 px-5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {staff.map((s) => (
                  <tr key={s._id} className="transition-colors hover:bg-sunken/60">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[color:var(--accent)]/30 bg-[var(--accent-soft)] text-xs font-semibold text-gold">
                          {s.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-adaptive">{s.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="text-muted">{s.role}</span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="text-muted tabular-nums">{s.workload || 0} active</span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        s.isAvailable
                          ? "border-[color:var(--success)]/30 bg-[var(--success-bg)] text-[color:var(--success)]"
                          : "border-alert/30 bg-[var(--danger-bg)] text-alert"
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${s.isAvailable ? "bg-[color:var(--success)]" : "bg-alert"}`} aria-hidden="true" />
                        {s.isAvailable ? "Available" : "Busy"}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggle(s._id)}
                          aria-label={`Toggle availability for ${s.name}`}
                          className="press-scale rounded-lg p-2 text-muted transition-colors hover:bg-sunken hover:text-adaptive"
                          title="Toggle availability"
                        >
                          {s.isAvailable ? <ToggleLeft className="h-4 w-4" aria-hidden="true" /> : <ToggleRight className="h-4 w-4" aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          aria-label={`Edit ${s.name}`}
                          className="press-scale rounded-lg p-2 text-muted transition-colors hover:bg-sunken hover:text-gold"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s._id)}
                          aria-label={`Delete ${s.name}`}
                          className="press-scale rounded-lg p-2 text-muted transition-colors hover:bg-[var(--danger-bg)] hover:text-alert"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {staff.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-16 text-center">
                      <Users className="mx-auto mb-3 h-9 w-9 text-muted" aria-hidden="true" />
                      <p className="text-sm text-muted">No staff yet.</p>
                      <button
                        type="button"
                        onClick={openAdd}
                        disabled={!selectedHotelId || selectedHotelId === "all"}
                        className="press-scale mt-4 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                        title={!selectedHotelId || selectedHotelId === "all" ? "Select a specific hotel from the top bar first" : ""}
                      >
                        Add your first staff member
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-[var(--overlay)] p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-modal-title"
            className="w-full max-w-md rounded-xl border border-line bg-panel p-6 shadow-[var(--shadow-lg)]"
          >
            <h3 id="staff-modal-title" className="text-lg font-semibold text-adaptive">{editing ? "Edit Staff" : "Add Staff"}</h3>
            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)]"
                  placeholder="Staff name"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)]"
                >
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <button type="button" onClick={() => setShowModal(false)} className="press-scale rounded-lg border border-line bg-panel px-4 py-2 text-sm font-medium text-adaptive transition-colors hover:bg-sunken">
                Cancel
              </button>
              <button type="button" onClick={handleSave} className="press-scale rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90">
                {editing ? "Update" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        variant="danger"
        onConfirm={handleConfirmed}
        onCancel={() => setConfirmState({ open: false, id: null, title: "", message: "" })}
      />
    </div>
  )
}

export default StaffManagement
