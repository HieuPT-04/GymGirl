export type Role = "customer" | "pt";
export type CustomerTabKey = "home" | "book" | "calendar" | "progress" | "account";
export type PtTabKey = "ptSchedule" | "ptClasses" | "ptAssessment" | "ptAccount";
export type TabKey = CustomerTabKey | PtTabKey;
export type GlyphKey = "home" | "book" | "calendar" | "progress";

export type TabItem = {
  key: TabKey;
  label: string;
  glyph: GlyphKey;
  activeKeys?: TabKey[];
};

