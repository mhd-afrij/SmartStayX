// TestimonialsManagement — Owner panel for managing guest testimonials and visibility
import { useCallback, useEffect, useMemo, useState } from "react"
import { useAppContext } from "../../context/useAppContext"
import { toast } from "react-hot-toast"
import { runOptimistic } from "../../utils/optimistic"
import { Eye, EyeOff, Award } from "lucide-react"
import PageHeader from "../../components/dashboard/shared/PageHeader"
import SectionCard from "../../components/dashboard/shared/SectionCard"
import StatusBadge from "../../components/dashboard/shared/StatusBadge"

// TestimonialsManagement — Owner panel for viewing, editing visibility, and updating guest testimonials
const TestimonialsManagement = () => {
  const { axios, getToken, user } = useAppContext()
  const [rows, setRows] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({ name: "", address: "", rating: 5, review: "" })
  const [loading, setLoading] = useState(false)

  const visibleCount = useMemo(() => rows.filter((item) => item.isVisible).length, [rows])

  // toggleVisibility — Optimistically toggles visibility and rolls back on failure
  const toggleVisibility = async (item) => {
    const prevRows = rows
    const nextVisibility = !item.isVisible
    await runOptimistic({
      apply: () =>
        setRows((prev) =>
          prev.map((row) => (row._id === item._id ? { ...row, isVisible: nextVisibility } : row))
        ),
      rollback: () => setRows(prevRows),
      request: async () => {
        const token = await getToken()
        const { data } = await axios.patch(
          `/api/testimonials/${item._id}/visibility`,
          { isVisible: nextVisibility },
          { headers: { Authorization: `Bearer ${token}` } }
        )
        return data
      },
      errorMessage: "Failed to update visibility",
    })
  }

  // startEdit — Populates the edit form with testimonial data
  const startEdit = (item) => {
    setEditingId(item._id)
    setForm({ name: item.name, address: item.address, rating: item.rating, review: item.review })
  }

  // cancelEdit — Clears the edit form and exits editing mode
  const cancelEdit = () => {
    setEditingId(null)
    setForm({ name: "", address: "", rating: 5, review: "" })
  }

  // saveEdit — Optimistically updates testimonial row and rolls back on failure
  const saveEdit = async () => {
    if (!editingId) return
    const targetId = editingId
    const prevRows = rows
    const safeRating = Math.min(5, Math.max(1, Number(form.rating) || 1))
    const payload = {
      name: form.name.trim(),
      address: form.address.trim(),
      rating: safeRating,
      review: form.review.trim(),
    }
    const ok = await runOptimistic({
      apply: () => {
        setRows((prev) =>
          prev.map((item) =>
            item._id === targetId
              ? {
                  ...item,
                  name: payload.name || item.name,
                  address: payload.address || item.address,
                  rating: payload.rating,
                  review: payload.review || item.review,
                }
              : item
          )
        )
        cancelEdit()
      },
      rollback: () => setRows(prevRows),
      request: async () => {
        const token = await getToken()
        const { data } = await axios.put(`/api/testimonials/${targetId}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        })
        return data
      },
      successMessage: "Testimonial updated",
      errorMessage: "Failed to update testimonial",
    })
    if (!ok) {
      setEditingId(targetId)
      setForm(payload)
    }
  }

  // fetchTestimonials — Loads all testimonials for the owner
  const fetchTestimonials = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const token = await getToken()
      const { data } = await axios.get("/api/testimonials/owner", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (data.success) {
        setRows(data.testimonials || [])
      } else {
        toast.error(data.message || "Failed to load testimonials")
      }
    } catch (error) {
      toast.error(error.message || "Failed to load testimonials")
    } finally {
      setLoading(false)
    }
  }, [user, axios, getToken])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) fetchTestimonials()
    })
    return () => { cancelled = true }
  }, [fetchTestimonials])

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Testimonials"
        description="Manage guest feedback visibility for your storefront."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-line bg-panel p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Total Testimonials</p>
          <p className="mt-1.5 text-2xl font-semibold text-adaptive tabular-nums">{rows.length}</p>
        </div>
        <div className="rounded-xl border border-line bg-panel p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Visible</p>
          <p className="mt-1.5 text-2xl font-semibold text-[color:var(--success)] tabular-nums">{visibleCount}</p>
        </div>
        <div className="rounded-xl border border-line bg-panel p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Hidden</p>
          <p className="mt-1.5 text-2xl font-semibold text-alert tabular-nums">{rows.length - visibleCount}</p>
        </div>
      </div>

      <SectionCard bodyClassName="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-sunken/50">
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Guest</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Location</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Rating</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Review</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Status</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((item) => (
                <tr key={item._id} className="align-top transition-colors hover:bg-sunken/60">
                  <td className="py-3 px-4 font-medium text-adaptive">{item.name}</td>
                  <td className="py-3 px-4 text-muted">{item.address}</td>
                  <td className="py-3 px-4 text-adaptive tabular-nums">{item.rating}/5</td>
                  <td className="py-3 px-4 max-w-md text-muted">{item.review}</td>
                  <td className="py-3 px-4">
                    <StatusBadge status={item.isVisible ? "visible" : "hidden"} />
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="press-scale rounded-lg border border-line bg-sunken px-3 py-1.5 text-xs font-medium text-adaptive transition-colors hover:border-[color:var(--accent)]/40 hover:text-gold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleVisibility(item)}
                        aria-label={item.isVisible ? "Hide testimonial" : "Show testimonial"}
                        className="press-scale rounded-lg border border-line bg-sunken p-1.5 text-muted transition-colors hover:border-[color:var(--warning)]/40 hover:text-[color:var(--warning)]"
                        title={item.isVisible ? "Hide" : "Show"}
                      >
                        {item.isVisible ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {loading && <p className="border-t border-line p-4 text-sm text-muted">Loading testimonials...</p>}

        {editingId !== null && (
          <div className="m-5 rounded-xl border border-line bg-sunken p-5">
            <h4 className="mb-3 text-sm font-semibold text-adaptive">Edit Testimonial</h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted">Guest Name</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-adaptive outline-none focus:border-[color:var(--accent)]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted">Location</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-adaptive outline-none focus:border-[color:var(--accent)]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted">Rating (1-5)</label>
                <input
                  type="number" min="1" max="5"
                  value={form.rating}
                  onChange={(e) => setForm((prev) => ({ ...prev, rating: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-adaptive outline-none focus:border-[color:var(--accent)] tabular-nums"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-medium text-muted">Review</label>
                <textarea
                  rows="4"
                  value={form.review}
                  onChange={(e) => setForm((prev) => ({ ...prev, review: e.target.value }))}
                  className="mt-1 w-full resize-none rounded-lg border border-line bg-panel px-3 py-2 text-sm text-adaptive outline-none focus:border-[color:var(--accent)]"
                />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={saveEdit}
                className="press-scale rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="press-scale rounded-lg border border-line bg-panel px-4 py-2 text-sm font-medium text-adaptive transition-colors hover:bg-sunken"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  )
}

export default TestimonialsManagement
