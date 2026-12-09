import { D1Store, type D1Database } from "./d1";
import { handle } from "./service";

export default {
  fetch(req: Request, env: { DB: D1Database }): Promise<Response> {
    return handle(req, new D1Store(env.DB)).catch((e: unknown) => {
      console.error(e);
      return new Response(JSON.stringify({ error: "Something went wrong here. Try again soon." }), {
        status: 500,
        headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
      });
    });
  },
};
