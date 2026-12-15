export const TRACKED_PATHS = [
  "/",
  "/portofolio",
  "/portofolio/act",
  "/portofolio/bloodline",
  "/hall-of-fame",
  "/join",
  "/poster",
  "/akses",
] as const;

export const TRACKED_EVENT_TYPES = [
  "pageview",
  "click_join",
  "click_discord",
  "click_act",
  "click_bloodline",
  "click_member",
  "click_portfolio",
  "audio_start",
  "gate_success",
  "gate_fail",
] as const;

export type TrackedEventType = (typeof TRACKED_EVENT_TYPES)[number];

