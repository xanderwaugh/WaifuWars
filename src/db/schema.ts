import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const waifus = pgTable("waifus", {
  id: integer().primaryKey(),
  name: text().notNull(),
  url: text().notNull(),
  image: text().notNull(),
  nameKanji: text("name_kanji"),
  bio: text(),
  imageLarge: text("image_large"),
  imageCustom: text("image_custom"),
  createdAt: timestamp("created_at", { withTimezone: true, precision: 3 })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, precision: 3 })
    .notNull()
    .defaultNow(),
});

export const votes = pgTable(
  "votes",
  {
    id: text().primaryKey(),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 3 })
      .notNull()
      .defaultNow(),
    votedForId: integer("voted_for_id")
      .notNull()
      .references(() => waifus.id),
    votedAgainstId: integer("voted_against_id")
      .notNull()
      .references(() => waifus.id),
  },
  (table) => [index().on(table.votedForId), index().on(table.votedAgainstId)],
);
