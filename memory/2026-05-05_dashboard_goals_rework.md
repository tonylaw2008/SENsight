# Dashboard and Goals Rework — 2026-05-05

## Changes Made

### 1. DB Migration (`20260505122813_skill_ratings_and_goal_dates.sql`)
- Created `student_skill_ratings` table (id, student_id, type, dimension, score 1-5, comment, rated_by, rated_date)
- RLS: select=authenticated, insert/update/delete = `can_edit_training_library(type)` or admin
- Added `start_date date` column to `student_goals`
- Dropped `skill_dimension` column from `training_library`

### 2. Cleaned prior migration (`20260505113019`)
- Removed all skill_dimension ALTER/UPDATE statements
- Kept only `annual_reports` table creation

### 3. TherapyDashboard (full rewrite)
- Monthly chart: changed from score trend → session count bar chart
- Removed alerts panel entirely
- Removed radar chart (skill rating now lives in TimelineView)
- Removed `r.status === '已確認'` filter (no more status workflow)
- Summary table: shows session count instead of avg score

### 4. TrainingLibrary
- Removed `skill_dimension` dropdown from edit dialog
- Removed `skill_dimension` badge from item rows
- Removed from `BLANK_ITEM`
- Kept `SKILL_DIMENSIONS` export (used by TimelineView + AnnualReport)

### 5. TimelineView (annual skill assessment)
- New "新增年度能力評估" button + dialog
- Dialog: select type → date → rate all dimensions 1-5 with optional comments
- Creates N rows in `student_skill_ratings` (one per dimension)
- Radar chart now reads from `student_skill_ratings` instead of `student_goal_scores`
- Skill rating events appear in timeline as "PT 年度能力評估"
- New entity: `StudentSkillRating` in entities.js

### 6. StudentProfile — therapy record status removed
- Removed `THERAPY_STATUS_MAP` and `TherapyStatusBadge`
- Removed `updateRecordStatusMutation`
- Removed status dropdown from therapy record rows
- Record creation no longer sets `status: '草稿'`

### 7. StudentProfile — goal start_date
- Added `start_date` to addGoalForm and editGoalForm
- Added date inputs in both add and edit dialogs
- Goal creation mutation includes `start_date`
- Goal row shows start_date (or falls back to assigned_date)

### 8. AnnualReport cleanup
- Replaced `TrainingLibraryItem` import with `StudentSkillRating`
- Removed `dimLookup` (no longer derives from training_library)
- Added `yearSkillRatings` query
- Radar charts now read from `student_skill_ratings`
- Added empty state message "尚未進行能力評估"

## Files Changed
- `supabase/migrations/20260505113019_skill_dimensions_and_annual_reports.sql` (cleaned)
- `supabase/migrations/20260505122813_skill_ratings_and_goal_dates.sql` (new)
- `src/api/entities.js` (added StudentSkillRating)
- `src/pages/TherapyDashboard.jsx` (rewritten)
- `src/pages/TrainingLibrary.jsx` (removed skill_dimension UI)
- `src/components/students/TimelineView.jsx` (rewritten with annual assessment)
- `src/pages/StudentProfile.jsx` (removed status flow, added start_date)
- `src/pages/AnnualReport.jsx` (uses student_skill_ratings)

## RLS Hotfix — 2026-05-05

- **Issue:** inserting into `student_skill_ratings` failed with `42501` (`new row violates row-level security policy`), especially for `demo_admin`.
- **Cause:** policy only checked `can_edit_training_library(type)` / `is_admin`, and did not include demo-tenant ownership logic.
- **Fix:** added migration `20260505132000_student_skill_ratings_tenant_isolation.sql` to rebuild `skill_ratings_*` policies using `students.demo_tenant_id`:
  - `demo_admin` => can access only rows for students with `demo_tenant_id = auth.uid()`
  - real staff => can access only rows for students with `demo_tenant_id IS NULL`
  - insert/update/delete for real staff still require `can_edit_training_library(type)` or admin
