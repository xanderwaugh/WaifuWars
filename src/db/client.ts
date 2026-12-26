import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { env } from "~/env";

import * as schema from "./schema";
import { postgresTunnelOptions } from "./tunnel";

const globalForDb = globalThis as typeof globalThis & {
  waifuWarsSql?: ReturnType<typeof postgres>;
};

const sql =
  globalForDb.waifuWarsSql ??
  postgres(env.DATABASE_URL, {
    max: 5,
    prepare: false,
    ...postgresTunnelOptions(env.DATABASE_URL),
  });

if (env.NODE_ENV === "development") globalForDb.waifuWarsSql = sql;

export const db = drizzle(sql, { schema });
