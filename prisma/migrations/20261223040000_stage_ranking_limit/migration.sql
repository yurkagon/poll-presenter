ALTER TABLE "christmas_vote"."display_settings"
ADD COLUMN "ranking_limit" INTEGER NOT NULL DEFAULT 5,
ADD CONSTRAINT "display_settings_ranking_limit_check" CHECK ("ranking_limit" IN (3, 5));
