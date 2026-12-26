// Intentional negative fixture for ARCH-CORE-02 (host package import in core/)
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";

export function bad(id: WorkspaceId): string {
  return String(id);
}
