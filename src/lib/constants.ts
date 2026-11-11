export const CLIENT_KINDS = [
  "STUDIO",
  "PRODUCTION",
  "DIRECTOR",
  "BRAND",
  "AGENCY",
  "OTHER",
] as const;

export const CLIENT_KIND_LABEL: Record<string, string> = {
  STUDIO: "Студия",
  PRODUCTION: "Продакшн",
  DIRECTOR: "Режиссёр",
  BRAND: "Бренд",
  AGENCY: "Агентство",
  OTHER: "Другое",
};

export const PROJECT_TYPES = ["AD", "MUSIC_VIDEO", "FILM", "SERIES", "YOUTUBE", "OTHER"] as const;

export const PROJECT_TYPE_LABEL: Record<string, string> = {
  AD: "Реклама",
  MUSIC_VIDEO: "Клип",
  FILM: "Фильм",
  SERIES: "Сериал",
  YOUTUBE: "YouTube",
  OTHER: "Другое",
};

export const PROJECT_STATUSES = [
  "LEAD",
  "QUOTED",
  "APPROVED",
  "IN_PROGRESS",
  "REVIEW",
  "REVISIONS",
  "DELIVERED",
  "PAID",
  "CLOSED",
  "ON_HOLD",
  "CANCELLED",
] as const;

export const STAGE_KINDS = [
  "CONFORM",
  "PRIMARY",
  "SECONDARY",
  "LOOK_DEV",
  "REVIEW",
  "REVISIONS",
  "FINAL",
  "DELIVERY",
] as const;

export const STAGE_KIND_LABEL: Record<string, string> = {
  CONFORM: "Conform",
  PRIMARY: "Primary",
  SECONDARY: "Secondary",
  LOOK_DEV: "Look dev",
  REVIEW: "Ревью",
  REVISIONS: "Правки",
  FINAL: "Финал",
  DELIVERY: "Выдача",
};

export const STAGE_STATUSES = ["PENDING", "ACTIVE", "DONE"] as const;

export const QUOTE_ITEM_KINDS = ["FIXED", "DAY", "HOUR", "MINUTE", "CUSTOM"] as const;

export const QUOTE_ITEM_KIND_LABEL: Record<string, string> = {
  FIXED: "Фикс",
  DAY: "Смена",
  HOUR: "Час",
  MINUTE: "Минута",
  CUSTOM: "Своё",
};

export const PAYMENT_METHODS = ["BANK", "CARD", "CASH", "CRYPTO", "OTHER"] as const;

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  BANK: "Банк",
  CARD: "Карта",
  CASH: "Наличные",
  CRYPTO: "Крипта",
  OTHER: "Другое",
};

export const TAX_REGIMES = ["SELF_EMPLOYED", "IP", "INDIVIDUAL"] as const;

export const TAX_REGIME_LABEL: Record<string, string> = {
  SELF_EMPLOYED: "Самозанятый",
  IP: "ИП",
  INDIVIDUAL: "Физлицо",
};

export const DEFAULT_STAGE_TEMPLATES: Record<string, string[]> = {
  AD: ["CONFORM", "PRIMARY", "LOOK_DEV", "REVIEW", "REVISIONS", "FINAL", "DELIVERY"],
  MUSIC_VIDEO: ["CONFORM", "PRIMARY", "LOOK_DEV", "REVIEW", "REVISIONS", "FINAL", "DELIVERY"],
  FILM: ["CONFORM", "PRIMARY", "SECONDARY", "LOOK_DEV", "REVIEW", "REVISIONS", "FINAL", "DELIVERY"],
  SERIES: [
    "CONFORM",
    "PRIMARY",
    "SECONDARY",
    "LOOK_DEV",
    "REVIEW",
    "REVISIONS",
    "FINAL",
    "DELIVERY",
  ],
  YOUTUBE: ["CONFORM", "PRIMARY", "REVIEW", "REVISIONS", "FINAL", "DELIVERY"],
  OTHER: ["CONFORM", "PRIMARY", "REVIEW", "FINAL", "DELIVERY"],
};
