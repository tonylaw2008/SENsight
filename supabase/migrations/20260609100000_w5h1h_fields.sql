-- Case 51: structured 5W1H on score, milestone, and annual assessment records
ALTER TABLE public.student_goal_scores
  ADD COLUMN IF NOT EXISTS w5h1h jsonb;

ALTER TABLE public.milestones
  ADD COLUMN IF NOT EXISTS w5h1h jsonb;

ALTER TABLE public.student_skill_ratings
  ADD COLUMN IF NOT EXISTS w5h1h jsonb;
