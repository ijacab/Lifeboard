import type { AppState, CalEvent, RoomId, Settings, Task } from "./types";

export const STORAGE_KEY = "lifeboard:v1";

export const initialState: AppState = {
  version: 1,
  tasks: [],
  events: [],
  settings: { unit: "c", clock: "24", kiosk: false, dimFrom: "23:00", dimTo: "06:30" },
  lamps: {},
};

export type Action =
  | { type: "task/add"; title: string; due?: string; now: number; id: string }
  | { type: "task/toggle"; id: string; now: number }
  | { type: "task/edit"; id: string; title?: string; due?: string | null }
  | { type: "task/delete"; id: string }
  | { type: "task/clearDone" }
  | { type: "event/add"; event: CalEvent }
  | { type: "event/edit"; event: CalEvent }
  | { type: "event/delete"; id: string }
  | { type: "settings/set"; patch: Partial<Settings> }
  | { type: "lamp/toggle"; room: RoomId; autoOn: boolean }
  | { type: "lamp/resetAll" }
  | { type: "state/replace"; state: AppState };

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "task/add": {
      const title = action.title.trim();
      if (!title) return state;
      const task: Task = { id: action.id, title, done: false, createdAt: action.now };
      if (action.due) task.due = action.due;
      return { ...state, tasks: [...state.tasks, task] };
    }
    case "task/toggle":
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.id
            ? { ...t, done: !t.done, doneAt: t.done ? undefined : action.now }
            : t,
        ),
      };
    case "task/edit":
      return {
        ...state,
        tasks: state.tasks.map((t) => {
          if (t.id !== action.id) return t;
          const next = { ...t };
          if (action.title !== undefined && action.title.trim()) next.title = action.title.trim();
          if (action.due === null) delete next.due;
          else if (action.due !== undefined) next.due = action.due;
          return next;
        }),
      };
    case "task/delete":
      return { ...state, tasks: state.tasks.filter((t) => t.id !== action.id) };
    case "task/clearDone":
      return { ...state, tasks: state.tasks.filter((t) => !t.done) };
    case "event/add":
      if (!action.event.title.trim()) return state;
      return { ...state, events: [...state.events, { ...action.event, title: action.event.title.trim() }] };
    case "event/edit":
      return {
        ...state,
        events: state.events.map((e) => (e.id === action.event.id ? action.event : e)),
      };
    case "event/delete":
      return { ...state, events: state.events.filter((e) => e.id !== action.id) };
    case "settings/set":
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case "lamp/toggle": {
      const current = lampOn(state, action.room, action.autoOn);
      return {
        ...state,
        lamps: { ...state.lamps, [action.room]: { on: !current, autoWas: action.autoOn } },
      };
    }
    case "lamp/resetAll":
      return { ...state, lamps: {} };
    case "state/replace":
      return action.state;
  }
}

/** A hand-set lamp holds until the automatic state flips (sunset, sunrise, weather). */
export function lampOn(state: AppState, room: RoomId, autoOn: boolean): boolean {
  const o = state.lamps[room];
  if (o && o.autoWas === autoOn) return o.on;
  return autoOn;
}

export function load(raw: string | null): AppState {
  if (!raw) return initialState;
  try {
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (parsed.version !== 1) return initialState;
    return {
      ...initialState,
      ...parsed,
      settings: { ...initialState.settings, ...parsed.settings },
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      lamps: parsed.lamps ?? {},
    };
  } catch {
    return initialState;
  }
}

export function save(state: AppState): string {
  return JSON.stringify(state);
}
