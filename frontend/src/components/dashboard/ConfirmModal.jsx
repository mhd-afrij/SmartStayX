import { useEffect, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

// ConfirmModal — Reusable confirmation dialog for destructive actions (delete, etc.)
const ConfirmModal = ({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  onConfirm,
  onCancel,
}) => {
  const confirmRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onCancel?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    confirmRef.current?.focus();
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel]);

  const confirmStyle =
    variant === "danger"
      ? "bg-alert text-on-accent hover:opacity-90"
      : "bg-warn text-on-accent hover:opacity-90";

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4 overscroll-contain"
          onClick={onCancel}
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md"
          >
            <div className="rounded-xl border border-line bg-panel p-6 shadow-[var(--shadow-lg)]">
              {title && (
                <h3
                  id="confirm-modal-title"
                  className="text-base font-semibold text-adaptive"
                >
                  {title}
                </h3>
              )}
              {message && (
                <p className="mt-2 text-sm leading-relaxed text-muted">{message}</p>
              )}
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onCancel}
                  className="press-scale rounded-lg border border-line bg-panel px-4 py-2 text-sm font-medium text-adaptive transition-colors hover:bg-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]"
                >
                  {cancelLabel}
                </button>
                <button
                  type="button"
                  ref={confirmRef}
                  onClick={onConfirm}
                  className={`press-scale rounded-lg px-4 py-2 text-sm font-semibold transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] ${confirmStyle}`}
                >
                  {confirmLabel}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ConfirmModal;
