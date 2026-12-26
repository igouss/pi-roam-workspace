import { useState } from "react";

export function badHostUse(): number {
  const [n] = useState(0);
  return n;
}
