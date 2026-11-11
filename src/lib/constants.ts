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

/** Режим срока: конкретная дата, плавающий срок или неизвестен. */
export const DATE_MODES = ["DATE", "FLOATING", "UNKNOWN"] as const;

export const DATE_MODE_LABEL: Record<string, string> = {
  DATE: "Дата",
  FLOATING: "Плавающий",
  UNKNOWN: "Неизвестно",
};

/** Заказчик: физлицо (НПД 4%) или юрлицо (НПД 6%). */
export const ENTITY_TYPES = ["INDIVIDUAL", "LEGAL"] as const;

export const ENTITY_TYPE_LABEL: Record<string, string> = {
  INDIVIDUAL: "Физлицо",
  LEGAL: "Юрлицо",
};

export const TAX_RATE_PERCENT: Record<string, number> = {
  INDIVIDUAL: 4,
  LEGAL: 6,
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
