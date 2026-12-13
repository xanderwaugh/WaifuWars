import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { env } from "~/env";

const rateLimiter =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Ratelimit({
        redis: Redis.fromEnv(),
        limiter: Ratelimit.fixedWindow(20, "10 s"),
      })
    : undefined;

export async function ratelimit(headers: Headers, action: "pair" | "vote") {
  if (!rateLimiter) return true;

  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headers.get("x-real-ip") ??
    "unknown";

  const { success, pending } = await rateLimiter.limit(`${action}:${ip}`);
  await pending;
  return success;
}
