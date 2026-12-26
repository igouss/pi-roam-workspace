import type { Location } from "@earendil-works/pi-roam/v1/harness";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { LocationPicker } from "@earendil-works/pi-roam/v1/web/sessions";
import { useCallback, useState } from "react";
import type { SandboxLauncherProps } from "./contract.web.ts";
import { messages } from "./messages.ts";
import styles from "./workspace.module.css";

/**
 * Built-in default implementation of `SandboxLauncherToken`.
 * Delegates to Pi Roam's native `LocationPicker` whenever `igouss.gondolin` is disabled.
 */
export function DefaultSandboxLauncher({ workspace, disabled, onResolved }: SandboxLauncherProps) {
  const { t } = useMessages(messages);
  const [selected, setSelected] = useState<Location | null>(null);

  const handleChange = useCallback(
    (location: Location) => {
      setSelected(location);
      onResolved({ machine: location.machine, folder: location.folder });
    },
    [onResolved],
  );

  return (
    <div className={styles.launcherBox} data-workspace-sandbox-launcher="fallback">
      <div className={styles.launcherLabel}>{t("launcherLabel")}</div>
      <LocationPicker
        empty={messages.message("launcherFallbackHint")}
        look="pill"
        onChange={disabled ? undefined : handleChange}
        takes="folder"
        value={selected}
        workspace={workspace}
      />
    </div>
  );
}
