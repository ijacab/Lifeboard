import type { Action } from "./reducer";
import type { AppState } from "./types";

/** One change, as it travels between a device and the home hub. */
export interface Op {
  /** Unique, so a change sent twice (after a dropped connection) is applied once. */
  id: string;
  /** When it was made, on the device that made it. */
  at: number;
  action: Action;
}

export type ClientMessage =
  /** Sent on connecting: the hub answers with its whole state. */
  | { t: "hello" }
  | { t: "op"; op: Op };

export type HubMessage =
  /** The whole state, with the ids of recent changes so a device can drop ones already in it. */
  | { t: "state"; rev: number; state: AppState; recent: string[] }
  /** A change applied on the hub, sent to every device; `rev` counts every change ever applied. */
  | { t: "op"; rev: number; op: Op }
  /** A change the hub had already applied, for the device that sent it again. */
  | { t: "ack"; id: string; rev: number };

/** What GET /api/hub says about the hub, and about the device asking. */
export interface HubInfo {
  hub: true;
  name: string;
  /** The device is the hub's own screen (or another program on the same machine). */
  local: boolean;
  /** The device may sync: it's local or it sent a token the hub knows. */
  allowed: boolean;
}

/** Settings that belong to one screen, not the household: a phone is not a hallway display. */
export const DEVICE_SETTINGS = ["kiosk", "dimFrom", "dimTo"] as const;
export type DeviceSettingKey = (typeof DEVICE_SETTINGS)[number];
