import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import type { RowDataPacket } from "mysql2/promise";
import { createConnection } from "mysql2/promise";
import postgres from "postgres";
import { z } from "zod";

import { votes, waifus } from "../src/db/schema";

const snapshot = "db-backups/pscale_dump_waifuwars_main_20240409_191452";
const columns = {
  Waifu: [
    "id",
    "url",
    "name",
    "image",
    "name_kanji",
    "bio",
    "imageLarge",
    "createdAt",
    "updatedAt",
    "imageCustom",
  ],
  Vote: ["id", "createdAt", "votedForId", "votedAgainstId"],
} as const;
const mysqlDate = z
  .string()
  .transform((value) => new Date(`${value.replace(" ", "T")}Z`))
  .pipe(z.date());
const characterId = z.number().int().positive();
const nullableText = z.string().nullable();

const characterRow = z
  .tuple([
    characterId,
    z.string(),
    z.string(),
    z.string(),
    nullableText,
    nullableText,
    nullableText,
    mysqlDate,
    mysqlDate,
    nullableText,
  ])
  .transform(
    ([
      id,
      url,
      name,
      image,
      nameKanji,
      bio,
      imageLarge,
      createdAt,
      updatedAt,
      imageCustom,
    ]) => ({
      id,
      url,
      name,
      image,
      nameKanji,
      bio,
      imageLarge,
      createdAt,
      updatedAt,
      imageCustom,
    }),
  );
const voteRow = z
  .tuple([z.string(), mysqlDate, characterId, characterId])
  .transform(([id, createdAt, votedForId, votedAgainstId]) => ({
    id,
    createdAt,
    votedForId,
    votedAgainstId,
  }));

const escapeCharacters: Record<string, string> = {
  "0": "\0",
  b: "\b",
  n: "\n",
  r: "\r",
  t: "\t",
  Z: "\x1a",
};

async function readSnapshot(table: keyof typeof columns) {
  const file = await readFile(
    join(snapshot, `waifuwars.${table}.00001.sql`),
    "utf8",
  );
  const field =
    /\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|(-?\d+)|(NULL))\s*([,)])/sy;
  const start = `INSERT INTO \`${table}\`(${columns[table].map((name) => `\`${name}\``).join(",")}) VALUES`;
  const rows: unknown[][] = [];
  for (const statement of file.trim().split(/(?=^INSERT INTO )/m)) {
    if (!statement.startsWith(start))
      throw new Error(`Unexpected ${table} snapshot header`);
    let cursor = start.length;
    while (true) {
      const opening = /\s*\(/y;
      opening.lastIndex = cursor;
      if (!opening.exec(statement))
        throw new Error(`Expected a ${table} snapshot row`);
      field.lastIndex = opening.lastIndex;
      const values: unknown[] = [];
      let delimiter: string | undefined;
      do {
        const match = field.exec(statement);
        if (!match) throw new Error(`Invalid ${table} snapshot field`);
        const quoted = match[1] ?? match[2];
        values.push(
          quoted !== undefined
            ? quoted.replace(
                /\\(.)/gs,
                (_, escaped: string) => escapeCharacters[escaped] ?? escaped,
              )
            : match[3] === undefined
              ? null
              : Number(match[3]),
        );
        delimiter = match[5];
      } while (delimiter === ",");
      rows.push(values);
      cursor = field.lastIndex;
      const separator = statement.slice(cursor).match(/^\s*([,;])/);
      if (
        separator?.[1] === ";" &&
        !statement.slice(cursor + separator[0].length).trim()
      )
        break;
      if (separator?.[1] !== ",")
        throw new Error(`Invalid ${table} snapshot row separator`);
      cursor += separator[0].length;
    }
  }
  return rows;
}

async function readLegacy(uri: string) {
  if (new URL(uri).protocol !== "mysql:")
    throw new Error("LEGACY_DATABASE_URL must be a MySQL URL");
  const connection = await createConnection({
    uri,
    dateStrings: true,
    rowsAsArray: true,
    connectTimeout: 8000,
  });
  try {
    await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    await connection.query(
      "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY",
    );
    const [characters] = await connection.query<RowDataPacket[]>(
      `SELECT ${columns.Waifu.join(", ")} FROM Waifu`,
    );
    const [ballots] = await connection.query<RowDataPacket[]>(
      `SELECT ${columns.Vote.join(", ")} FROM Vote`,
    );
    return [characters, ballots] as const;
  } finally {
    await connection.end();
  }
}

async function restore() {
  const directUrl = process.env.DIRECT_URL;
  if (!directUrl || !/^postgres(?:ql)?:\/\//.test(directUrl)) {
    throw new Error("Set DIRECT_URL to a direct PostgreSQL connection");
  }
  const legacyUrl = process.env.LEGACY_DATABASE_URL;
  const [characterRows, voteRows] = legacyUrl
    ? await readLegacy(legacyUrl)
    : await Promise.all([readSnapshot("Waifu"), readSnapshot("Vote")]);
  const characters = characterRow.array().parse(characterRows);
  const ballots = voteRow.array().parse(voteRows);
  const connection = postgres(directUrl, { max: 1 });
  try {
    await drizzle(connection).transaction(async (tx) => {
      await tx
        .insert(waifus)
        .values(characters)
        .onConflictDoNothing({ target: waifus.id });
      for (let i = 0; i < ballots.length; i += 1000) {
        await tx
          .insert(votes)
          .values(ballots.slice(i, i + 1000))
          .onConflictDoNothing({ target: votes.id });
      }
    });
    console.log(
      `Restored from ${legacyUrl ? "legacy MySQL" : "the April 2024 snapshot"}: ${characters.length} characters and ${ballots.length} votes processed.`,
    );
  } finally {
    await connection.end();
  }
}

await restore();
