// Intentional negative fixture for ARCH-STATE-01 (stored pageSlot missing version and parser/schema)
import { plugin } from "@earendil-works/pi-roam/v1/web";

const sample = plugin("igouss.sample");
export const BadSlot = sample.pageSlot("bad", {
  initial: "default",
  stored: {},
});
