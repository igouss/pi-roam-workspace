// Intentional negative fixture for ARCH-STATE-01 (raw browser storage instead of versioned pageSlot)
export function readLegacyPreference(): string | null {
  return window.localStorage.getItem("igouss.workspace.pref");
}
