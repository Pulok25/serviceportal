import { motion } from "framer-motion";

export const EASE = [0.22, 1, 0.36, 1];

/** Fades content up once as it scrolls into view. Reduced-motion is handled by MotionConfig. */
export default function Reveal({ children, delay = 0, as = "div", className = "" }) {
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -60px 0px" }}
      transition={{ duration: 0.6, delay, ease: EASE }}
    >
      {children}
    </Tag>
  );
}
