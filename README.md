# Waifu Wars

Two anime characters. Pick your favorite or skip to the next matchup. The leaderboard tracks total wins and win rate.

![Original Waifu Wars matchup](public/preview.png)

## Local development

Use Bun 1.4.5, Node.js 26, and a local PostgreSQL database. Copy `.env.example` to `.env.local` and set the two PostgreSQL connection strings.

```sh
bun install --frozen-lockfile
bun run db:migrate
bun run db:restore
bun run dev
```

`DATABASE_URL` is the app connection and can point to PgBouncer. `DIRECT_URL` is the direct PostgreSQL connection for migrations and restores. Bun loads the local environment files when running these commands.

## Restoring the voting history

`bun run db:restore` imports the April 2024 snapshot unless `LEGACY_DATABASE_URL` is set. With that variable set, it reads the roster and votes from the original MySQL database in a read-only transaction. Use the VPN if MySQL is only reachable on the private network.

Restore into a freshly migrated database to reproduce the original standings. The importer preserves character IDs, vote IDs, and timestamps. Legacy MySQL timestamps are interpreted as UTC. Rerunning the import skips existing IDs and leaves later votes in place.

## Verification and deployment

```sh
bun run check
bun run typecheck
bun run build
```

`bun run check` runs Biome formatting, lint, and import checks. Use `bun run format:write` to format files and `bun run lint:fix` to apply safe lint fixes.

Vercel installs through Bun and uses Node.js 26 for the Next.js runtime. Set the pooled `DATABASE_URL` in the app's environment. Apply Drizzle migrations separately with the direct connection before deploying. The deployed server needs network access to its PostgreSQL endpoint.
