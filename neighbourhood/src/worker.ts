import { D1Store, type D1Database } from "./d1";
import { handle, lookupSpecials } from "./service";
import type { Homes } from "./cloud";
import { Home as HomeBase, type HomeEnv, type HomeState } from "./home";
import { sendPush, vapidFrom } from "./push";

interface Env {
  DB: D1Database;
  REEF_KEY?: string;
  /** 32 random bytes, base64: encrypts what accounts keep. Without it, accounts are off. */
  DATA_KEY?: string;
  /** The service's key for phone alerts (push.ts). Without it, there are none. */
  VAPID_KEY?: string;
  /** The admin's email address (or several, comma-separated): who gets Coles specials and the Korean word. */
  ADMIN_EMAIL?: string;
  /** The app's address: who the alerts say they're from (wrangler.toml). */
  PUBLIC_URL?: string;
  HOME?: { idFromName(name: string): unknown; get(id: unknown): { fetch(req: Request): Promise<Response> } };
}

const vapidOf = (env: Env) => vapidFrom(env.VAPID_KEY, env.PUBLIC_URL || "https://github.com/ijacab/Lifeboard");

/** A home, with what its alerts need from Cloudflare: the specials search and push. */
export class Home extends HomeBase {
  constructor(ctx: HomeState, env: Env & HomeEnv) {
    const store = new D1Store(env.DB);
    const vapid = vapidOf(env);
    super(ctx, env, {
      lookup: env.REEF_KEY ? (terms, postcode, who, now) => lookupSpecials(store, env.REEF_KEY!, terms, postcode, who, now) : undefined,
      push: vapid ? (sub, alert) => sendPush(sub, alert, vapid) : undefined,
    });
  }
}

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    const ns = env.HOME;
    const homes: Homes | undefined = ns && { fetch: (home, r) => ns.get(ns.idFromName(home)).fetch(r) };
    return handle(req, new D1Store(env.DB), Date.now(), { reefKey: env.REEF_KEY, dataKey: env.DATA_KEY, homes, vapid: vapidOf(env), adminEmails: env.ADMIN_EMAIL?.split(",").filter((e) => e.trim()) }).catch((e: unknown) => {
      console.error(e);
      return new Response(JSON.stringify({ error: "Something went wrong here. Try again soon." }), {
        status: 500,
        headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
      });
    });
  },
};
