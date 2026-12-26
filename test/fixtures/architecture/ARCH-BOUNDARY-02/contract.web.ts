// Intentional negative fixture for ARCH-BOUNDARY-02 (createContext + re-exporting ./contract.ts)
import { createContext } from "react";
export * from "./contract.ts";

export const BadCtx = createContext<string | null>(null);
