ALTER TABLE "christmas_vote"."candidates"
ADD COLUMN "invite_id" SERIAL NOT NULL;

CREATE UNIQUE INDEX "candidates_invite_id_key"
ON "christmas_vote"."candidates"("invite_id");
