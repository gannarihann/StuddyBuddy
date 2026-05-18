-- Backfill null preference fields so matching can score users who skipped optional prefs
UPDATE "cached_user_data"
SET
  "group_size" = COALESCE("group_size", 2),
  "study_pace" = COALESCE("study_pace", 'Medium'),
  "study_mode" = COALESCE("study_mode", 'Online'),
  "study_style" = COALESCE("study_style", ''),
  "availability" = COALESCE("availability", '[]'::jsonb)
WHERE
  "group_size" IS NULL
  OR "study_pace" IS NULL
  OR "study_mode" IS NULL
  OR "study_style" IS NULL
  OR "availability" IS NULL;

ALTER TABLE "cached_user_data" ALTER COLUMN "study_pace" DROP NOT NULL;
ALTER TABLE "cached_user_data" ALTER COLUMN "study_mode" DROP NOT NULL;
ALTER TABLE "cached_user_data" ALTER COLUMN "group_size" DROP NOT NULL;
ALTER TABLE "cached_user_data" ALTER COLUMN "study_style" DROP NOT NULL;
