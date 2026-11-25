import { serve } from "@hono/node-server";
import { app } from "./app";
import { startAutoSyncScheduler } from "./lms/sync-service";

const port = Number(process.env.PORT ?? 3001);

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`DDP API listening on http://localhost:${info.port}`);
    void startAutoSyncScheduler();
  }
);
