import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Plus, Minus } from "lucide-react";

/**
 * Hairline-divided FAQ accordion with +/- toggle matching the reference design.
 */
export default function FaqAccordion({ items, defaultOpen = 0, className = "" }) {
  const [openIndex, setOpenIndex] = useState(defaultOpen);
  const reduce = useReducedMotion();

  return (
    <div className={`divide-y divide-surface-border border-t border-b border-surface-border ${className}`}>
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q} className="py-4 sm:py-5">
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between gap-4 text-left group"
            >
              <span className="text-sm sm:text-base font-medium text-ink-primary group-hover:text-ink-secondary transition-colors">
                {item.q}
              </span>
              <span className="w-7 h-7 rounded-full border border-surface-border flex items-center justify-center shrink-0 text-ink-primary group-hover:border-ink-primary transition-colors">
                {isOpen ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              </span>
            </button>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={reduce ? false : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={reduce ? undefined : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="pt-3 pr-10 text-sm text-ink-secondary leading-relaxed">
                    {item.a}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
