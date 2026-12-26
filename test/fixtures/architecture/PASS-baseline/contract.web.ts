import { namedContext } from "@earendil-works/pi-roam/v1/web";
import type { Route } from "./core/route.ts";

export const RouteContext = namedContext<Route | null>("igouss.workspace.route", null);
