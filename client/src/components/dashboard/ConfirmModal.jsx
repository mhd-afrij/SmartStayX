import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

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

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onCancel?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    confirmRef.current?.focus();
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel]);

  const confirmColor =
    variant === "danger" ? "bg-alert" : "bg-warn";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={onCancel}
        >
          <motion.div
            initial={false}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md mx-4"
          >
            <div className="rounded-2xl border border-adaptive/[0.06] bg-ink/95 backdrop-blur-xl p-6 shadow-2xl">
              {title && (
                <h3
                  id="confirm-modal-title"
                  className="text-lg font-semibold text-adaptive mb-2"
                >
                  {title}
                </h3>
              )}
              {message && (
                <p className="text-sm text-adaptive/60 mb-6">{message}</p>
              )}
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={onCancel}
                  className="px-4 py-2 text-sm font-medium rounded-xl border border-adaptive/[0.06] text-adaptive/50 hover:text-adaptive hover:bg-adaptive/[0.06] transition-all"
                >
                  {cancelLabel}
                </button>
                <button
                  ref={confirmRef}
                  onClick={onConfirm}
                  className={`px-4 py-2 text-sm font-medium rounded-xl text-adaptive ${confirmColor} hover:opacity-90 transition-all`}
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
