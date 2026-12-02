export const CATEGORIES = [
  { value: "GENERAL", label: "General" },
  { value: "AI_TECH", label: "AI & Tech" },
  { value: "BUSINESS", label: "Business" },
  { value: "CRYPTO_WEB3", label: "Crypto & Web3" },
  { value: "MARKETING", label: "Marketing" },
  { value: "CREATOR_ECONOMY", label: "Creator economy" },
  { value: "FINANCE", label: "Finance" },
  { value: "LIFESTYLE", label: "Lifestyle" },
  { value: "NEWS", label: "News" },
  { value: "OTHER", label: "Other" },
] as const;

export type CategoryValue = (typeof CATEGORIES)[number]["value"];
export const CATEGORY_VALUES = CATEGORIES.map((c) => c.value) as [CategoryValue, ...CategoryValue[]];

export function categoryLabel(value: string | null | undefined): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? "General";
}
