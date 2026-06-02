// Canonical label helpers — shared by presentation and workbench UIs.
import { formatKgLabel, truncateLabel } from "../utils/formatKgLabel";

const RELATION_LABELS: Record<string, string> = {
  P106: "occupation",
  P101: "field of work",
  P27: "country of citizenship",
  P69: "educated at",
  P19: "place of birth",
  P20: "place of death",
  P161: "cast member",
  P463: "member of",
  P172: "ethnic group",
  P840: "narrative location",
  P39: "position held",
  P166: "award received",
  P108: "employer",
  P135: "movement",
  _hypernym: "hypernym",
  _hyponym: "hyponym",
  _derivationally_related_form: "derivationally related form",
  _synset_domain_topic_of: "domain topic of",
  _member_meronym: "member meronym",
  _member_holonym: "member holonym",
  _instance_hypernym: "instance hypernym",
  _has_part: "has part",
  _part_of: "part of",
  _also_see: "also see",
  _verb_group: "verb group",
  _similar_to: "similar to",
  treats: "treats",
  causes: "causes",
};

const DEMO_ENTITY_LABELS: Record<string, string> = {
  Q30: "United States",
  Q11813: "Barack Obama",
  Q76: "Barack Obama",
  remdesivir: "remdesivir",
  chloroquine: "chloroquine",
  "sars-cov-2": "SARS-CoV-2",
  "covid-19": "COVID-19",
  fda: "FDA",
};

export interface EntityDisplayParts {
  primary: string;
  secondary?: string;
  isRawId: boolean;
}

export function formatRelationLabel(relation: string | null | undefined): string {
  if (!relation) return "";
  const raw = String(relation).trim();
  if (RELATION_LABELS[raw]) return RELATION_LABELS[raw];
  return formatKgLabel(raw);
}

export function formatEntityLabel(id: string | null | undefined, label?: string | null): string {
  return formatEntityDisplayParts(id, label).primary;
}

export function formatEntityDisplayParts(id: string | null | undefined, label?: string | null): EntityDisplayParts {
  if (!id) return { primary: "", isRawId: false };
  const raw = String(id).trim();
  const demo = DEMO_ENTITY_LABELS[raw];
  const fromLabel = label?.trim() && label.trim() !== raw ? label.trim() : null;

  if (demo) {
    return demo !== raw ? { primary: demo, secondary: raw, isRawId: true } : { primary: demo, isRawId: false };
  }
  if (fromLabel) {
    return { primary: fromLabel, secondary: raw, isRawId: true };
  }
  const mapped = formatKgLabel(raw);
  if (mapped !== raw) {
    return { primary: mapped, secondary: raw, isRawId: true };
  }
  if (raw.startsWith("/m/")) {
    return { primary: raw.slice(3), isRawId: false };
  }
  return { primary: raw, isRawId: /^Q\d+$/i.test(raw) || raw.startsWith("/") };
}

export function shortNodeLabel(id: string | null | undefined, label?: string | null): string {
  const text = formatEntityLabel(id, label);
  return truncateLabel(text, 14);
}
