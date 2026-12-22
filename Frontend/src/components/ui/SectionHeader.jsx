/**
 * Shared section heading template: eyebrow, title, optional description.
 * Every public section and page header uses this so type scale and spacing stay consistent.
 */
export default function SectionHeader({
  eyebrow,
  title,
  description,
  as: Tag = "h2",
  align = "left",
  className = "",
  children,
}) {
  const sizes =
    Tag === "h1"
      ? "text-4xl sm:text-5xl"
      : "text-3xl sm:text-4xl";
  return (
    <div
      className={`mb-10 max-w-2xl ${align === "center" ? "mx-auto text-center" : ""} ${className}`}
    >
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <Tag className={`font-display font-semibold leading-tight text-ink-primary ${sizes}`}>
        {title}
      </Tag>
      {description && (
        <p className="mt-4 text-base sm:text-lg text-ink-secondary leading-relaxed">{description}</p>
      )}
      {children}
    </div>
  );
}
