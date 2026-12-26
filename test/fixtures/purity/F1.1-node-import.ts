import { readFileSync } from "node:fs";

export function badRead(path: string): string {
  return readFileSync(path, "utf8");
}
