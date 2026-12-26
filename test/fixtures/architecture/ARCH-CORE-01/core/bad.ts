// Intentional negative fixture for ARCH-CORE-01 (bare Node builtin import without node: prefix)
import { readFileSync } from "fs";

export function bad(path: string): string {
  return readFileSync(path, "utf8");
}
