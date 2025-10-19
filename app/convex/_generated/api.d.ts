/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as aiFengShui from "../aiFengShui.js";
import type * as aiForecast from "../aiForecast.js";
import type * as aiOverview from "../aiOverview.js";
import type * as aiRelationships from "../aiRelationships.js";
import type * as aiSnapshot from "../aiSnapshot.js";
import type * as authHelpers from "../authHelpers.js";
import type * as daily from "../daily.js";
import type * as fengshui from "../fengshui.js";
import type * as internalFengShui from "../internalFengShui.js";
import type * as internalForecast from "../internalForecast.js";
import type * as internalOverviews from "../internalOverviews.js";
import type * as internalSnapshots from "../internalSnapshots.js";
import type * as internalUsers from "../internalUsers.js";
import type * as llm from "../llm.js";
import type * as logs from "../logs.js";
import type * as migrations_dailyTasks from "../migrations/dailyTasks.js";
import type * as migrations_fengshui from "../migrations/fengshui.js";
import type * as purge from "../purge.js";
import type * as relationships from "../relationships.js";
import type * as snapshots from "../snapshots.js";
import type * as user from "../user.js";
import type * as utils from "../utils.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  aiFengShui: typeof aiFengShui;
  aiForecast: typeof aiForecast;
  aiOverview: typeof aiOverview;
  aiRelationships: typeof aiRelationships;
  aiSnapshot: typeof aiSnapshot;
  authHelpers: typeof authHelpers;
  daily: typeof daily;
  fengshui: typeof fengshui;
  internalFengShui: typeof internalFengShui;
  internalForecast: typeof internalForecast;
  internalOverviews: typeof internalOverviews;
  internalSnapshots: typeof internalSnapshots;
  internalUsers: typeof internalUsers;
  llm: typeof llm;
  logs: typeof logs;
  "migrations/dailyTasks": typeof migrations_dailyTasks;
  "migrations/fengshui": typeof migrations_fengshui;
  purge: typeof purge;
  relationships: typeof relationships;
  snapshots: typeof snapshots;
  user: typeof user;
  utils: typeof utils;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;
