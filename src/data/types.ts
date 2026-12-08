export type RoomId = "attic" | "study" | "nook" | "kitchen" | "hearth" | "bedroom";

/** Rooms that open a sheet. The nook is just for sitting in. */
export type SheetRoom = "study" | "kitchen" | "attic" | "hearth" | "bedroom";

export interface Task {
  id: string;
  title: string;
  done: boolean;
  /** Local date, YYYY-MM-DD */
  due?: string;
  createdAt: number;
  doneAt?: number;
}

export interface CalEvent {
  id: string;
  title: string;
  /** Local date, YYYY-MM-DD */
  date: string;
  /** HH:MM, empty means all day */
  start?: string;
  end?: string;
}

export interface Place {
  name: string;
  detail?: string;
  lat: number;
  lon: number;
}

export interface Settings {
  unit: "c" | "f";
  clock: "12" | "24";
  /** A chosen town. When missing, the browser location is used. */
  place?: Place;
  /** Hallway display: big glance info, controls that hide when idle, drift and night dimming. */
  kiosk: boolean;
  /** Quiet hours for the hallway display, "HH:MM". Dimmed from `dimFrom` until `dimTo`. */
  dimFrom: string;
  dimTo: string;
}

/** A lamp the user switched by hand. It holds until the automatic state changes. */
export interface LampOverride {
  on: boolean;
  autoWas: boolean;
}

export interface AppState {
  version: 1;
  tasks: Task[];
  events: CalEvent[];
  settings: Settings;
  lamps: Partial<Record<RoomId, LampOverride>>;
}
