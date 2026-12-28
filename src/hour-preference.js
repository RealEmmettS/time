// Copyright QubeTX — tikset.com

const key = "use24Hour";

export function read24HourPreference(browser = window) {
  try {
    return browser.localStorage.getItem(key) === "true";
  } catch {
    // Browsers can deny access even to the localStorage property.
    return false;
  }
}

export function save24HourPreference(enabled, browser = window) {
  try {
    browser.localStorage.setItem(key, String(enabled));
  } catch {
    // Keep the current page usable if persistence is blocked or full.
  }
}
