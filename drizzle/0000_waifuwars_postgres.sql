CREATE TABLE "votes" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"voted_for_id" integer NOT NULL,
	"voted_against_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "waifus" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"image" text NOT NULL,
	"name_kanji" text,
	"bio" text,
	"image_large" text,
	"image_custom" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_voted_for_id_waifus_id_fk" FOREIGN KEY ("voted_for_id") REFERENCES "public"."waifus"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_voted_against_id_waifus_id_fk" FOREIGN KEY ("voted_against_id") REFERENCES "public"."waifus"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "votes_voted_for_id_index" ON "votes" USING btree ("voted_for_id");--> statement-breakpoint
CREATE INDEX "votes_voted_against_id_index" ON "votes" USING btree ("voted_against_id");