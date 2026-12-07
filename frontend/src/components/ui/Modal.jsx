import React, { useEffect, useId, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

// trapFocus — keeps Tab and Shift+Tab inside an open overlay and restores focus on close.
const useOverlay = (isOpen, onClose) => {
  const panelRef = useRef(null);
  const restoreRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    restoreRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = panelRef.current;
    const first = panel?.querySelector(FOCUSABLE);
    (first || panel)?.focus?.();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose?.();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll(FOCUSABLE)).filter(
        (el) => !el.hasAttribute('disabled') && el.offsetParent !== null
      );
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      restoreRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  return panelRef;
};

const CloseButton = ({ onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    className="rounded-md p-1.5 text-muted transition-colors hover:bg-sunken hover:text-adaptive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]"
  >
    <X className="h-5 w-5" aria-hidden="true" />
  </button>
);

export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
  className = '',
}) => {
  const panelRef = useOverlay(isOpen, onClose);
  const titleId = useId();

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6">
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--overlay)]"
          />

          <motion.div
            ref={panelRef}
            tabIndex={-1}
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 0.61, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-label={title ? undefined : 'Dialog'}
            className={`relative z-10 my-8 w-full ${maxWidth} overflow-hidden rounded-2xl border border-line bg-panel shadow-[var(--shadow-lg)] outline-none ${className}`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div className="min-w-0">
                {title && (
                  <h3 id={titleId} className="font-body text-lg font-semibold leading-6 text-adaptive">
                    {title}
                  </h3>
                )}
                {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
              </div>
              <CloseButton onClick={onClose} label="Close dialog" />
            </div>

            <div className="px-5 py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const Drawer = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  position = 'right',
  width = 'max-w-md',
  className = '',
}) => {
  const panelRef = useOverlay(isOpen, onClose);
  const titleId = useId();

  const slideVariants = {
    right: { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' } },
    left: { initial: { x: '-100%' }, animate: { x: 0 }, exit: { x: '-100%' } },
  };
  const edge = position === 'left' ? 'left-0' : 'right-0';
  const justify = position === 'left' ? 'justify-start' : 'justify-end';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className={`fixed inset-0 z-50 flex ${justify}`}>
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--overlay)]"
          />

          <motion.div
            ref={panelRef}
            tabIndex={-1}
            initial={slideVariants[position].initial}
            animate={slideVariants[position].animate}
            exit={slideVariants[position].exit}
            transition={{ duration: 0.22, ease: [0.22, 0.61, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-label={title ? undefined : 'Panel'}
            className={`relative ${edge} z-10 flex h-full w-full ${width} flex-col border-line bg-panel shadow-[var(--shadow-lg)] outline-none ${position === 'left' ? 'border-r' : 'border-l'} ${className}`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div className="min-w-0">
                {title && (
                  <h3 id={titleId} className="font-body text-lg font-semibold leading-6 text-adaptive">
                    {title}
                  </h3>
                )}
                {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
              </div>
              <CloseButton onClick={onClose} label="Close panel" />
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const Skeleton = ({ className = '', rounded = 'rounded-md' }) => (
  <div className={`animate-pulse bg-adaptive/10 ${rounded} ${className}`} aria-hidden="true" />
);


