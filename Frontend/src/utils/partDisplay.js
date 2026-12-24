// Public display rules for catalogue parts: generic names, generic categories, sample numbers.

export const PART_CATEGORIES = ["Filters", "Belts", "Batteries", "Lube oil", "Fuel system", "Controls"];

// Order matters: "oil filter" and "fuel filter" are filters first.
const CATEGORY_RULES = [
  ["Filters", /filter/i],
  ["Belts", /belt/i],
  ["Batteries", /batter/i],
  ["Fuel system", /fuel|injector|injection|lift pump/i],
  ["Lube oil", /\boil\b|lubric/i],
  ["Controls", /control|\bavr\b|\bats\b|sensor|governor|relay|switch|\bpcb\b/i],
];

export function partCategory(part) {
  const text = `${part?.name || ""} ${part?.partCategory || ""}`;
  return CATEGORY_RULES.find(([, rule]) => rule.test(text))?.[0] || null;
}

/** The part name without the manufacturer's brand, e.g. "Oil filter". */
export function partDisplayName(part) {
  let name = String(part?.name || "");
  const brands = [part?.brand, ...(part?.compatibleGeneratorBrands || [])].filter(Boolean);
  for (const brand of brands) {
    const escaped = String(brand).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (escaped) name = name.replace(new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, "gi"), " ");
  }
  name = name.replace(/\s+/g, " ").trim();
  if (!name) return partCategory(part) || "Spare part";
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Generated from the record id, so a manufacturer's part number is never shown. */
export function samplePartNumber(part) {
  return `SAMPLE-${String(part?._id || "").slice(-6).toUpperCase()}`;
}
