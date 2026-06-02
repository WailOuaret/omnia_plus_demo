/**
 * formatKgLabel.ts
 * Converts raw KG identifiers into human-readable display names (UI only).
 */

const ENTITY_LABEL_MAP: Record<string, string> = {
  Q76: "Barack Obama",
  Q30: "United States",
  Q49108: "Columbia University",
  Q142: "France",
  Q183: "Germany",
  Q145: "United Kingdom",
  Q1860: "English language",
  "/people/person/nationality": "nationality",
  "/people/person/place_of_birth": "place of birth",
  "/organization/organization/founded": "founded",
  "/location/location/containedby": "contained by",
  _hypernym: "is a type of",
  _hyponym: "has subtype",
  _meronym: "has part",
  _holonym: "part of",
  _member_of_domain_topic: "topic domain",
  _synset_domain_topic_of: "domain topic of",
};

export function formatKgLabel(rawId: string): string {
  if (!rawId) return "Unknown";
  if (ENTITY_LABEL_MAP[rawId]) return ENTITY_LABEL_MAP[rawId];
  if (/^Q\d+$/.test(rawId)) return rawId;
  if (rawId.startsWith("/")) {
    const parts = rawId.split("/").filter(Boolean);
    const last = parts[parts.length - 1];
    return last.replace(/_/g, " ");
  }
  if (rawId.includes("_")) return rawId.replace(/_/g, " ");
  const spaced = rawId.replace(/([A-Z])/g, " $1").toLowerCase().trim();
  if (spaced !== rawId) return spaced;
  return rawId;
}

export function truncateLabel(label: string, maxLength: number = 20): string {
  const formatted = formatKgLabel(label);
  if (formatted.length <= maxLength) return formatted;
  return `${formatted.substring(0, maxLength - 1)}…`;
}
