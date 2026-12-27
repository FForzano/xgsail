// Opt-in, per device: the sheet that opens by itself was too intrusive as a default.
const KEY = "sf_quiz_daily_popup";

export function dailyPopupEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function setDailyPopupEnabled(on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY, "on");
    else localStorage.removeItem(KEY);
  } catch {
    // Storage unavailable: the popup simply stays off.
  }
}
