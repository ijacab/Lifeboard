import { D1Store, type D1Database } from "./d1";
import { handle } from "./service";
import type { Homes } from "./cloud";

export { Home } from "./home";

interface Env {
  DB: D1Database;
  REEF_KEY?: string;
  /** 32 random bytes, base64: encrypts what accounts keep. Without it, accounts are off. */
  DATA_KEY?: string;
  HOME?: { idFromName(name: string): unknown; get(id: unknown): { fetch(req: Request): Promise<Response> } };
}

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    const ns = env.HOME;
    const homes: Homes | undefined = ns && { fetch: (home, r) => ns.get(ns.idFromName(home)).fetch(r) };
    return handle(req, new D1Store(env.DB), Date.now(), { reefKey: env.REEF_KEY, dataKey: env.DATA_KEY, homes }).catch((e: unknown) => {
      console.error(e);
      return new Response(JSON.stringify({ error: "Something went wrong here. Try again soon." }), {
        status: 500,
        headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
      });
    });
  },
};
