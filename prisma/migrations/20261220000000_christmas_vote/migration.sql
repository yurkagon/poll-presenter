-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "christmas_vote";

-- CreateEnum
CREATE TYPE "christmas_vote"."Role" AS ENUM ('ADMIN');

-- CreateTable
CREATE TABLE "christmas_vote"."candidates" (
    "id" UUID NOT NULL,
    "first_name" VARCHAR(60) NOT NULL,
    "last_name" VARCHAR(60) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "christmas_vote"."votes" (
    "telegram_id" BIGINT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT,
    "username" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "candidate_id" UUID NOT NULL,

    CONSTRAINT "votes_pkey" PRIMARY KEY ("telegram_id")
);

-- CreateTable
CREATE TABLE "christmas_vote"."display_settings" (
    "id" INTEGER NOT NULL,
    "show_ranking" BOOLEAN NOT NULL DEFAULT true,
    "show_qr" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "display_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "christmas_vote"."users" (
    "id" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "christmas_vote"."Role" NOT NULL DEFAULT 'ADMIN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "votes_candidate_id_created_at_idx" ON "christmas_vote"."votes"("candidate_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "users_nickname_key" ON "christmas_vote"."users"("nickname");

-- AddForeignKey
ALTER TABLE "christmas_vote"."votes" ADD CONSTRAINT "votes_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "christmas_vote"."candidates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

