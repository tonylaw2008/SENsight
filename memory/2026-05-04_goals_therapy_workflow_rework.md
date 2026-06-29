# Goals & Therapy Workflow Rework — 2026-05-04

## Changes Made

### Rename: 遊戲訓練 → 班主任訓練
- DB migration `20260504153151_rename_game_therapy_to_class_teacher_training.sql` updates rows in `training_library`, `student_goals`, `student_goal_scores` and rebuilds the `can_edit_training_library()` RLS function
- UI strings updated in: StudentGoals, StudentProfile, TrainingLibrary, AdminPermissions (via constants.js), StudentCard
- Internal DB column names (`game_therapy_goals`) and permission keys (`game_therapy`) remain unchanged

### Fixes Applied
1. **Tab bug** in StudentGoals.jsx — `filteredGoals` was shared across all tabs; now computed per-type inside the `.map`
2. **Edit/Delete goals** added to StudentGoals.jsx — new edit dialog for `custom_note` + `target_date`, plus delete button
3. **TherapySection refactor** in StudentProfile.jsx — now uses `student_goals` table data (not legacy `pt_goals`/`ot_goals`/`st_goals` text fields), shows goal cards with score bars
4. **Therapy record create/edit** — new `TherapyRecordDialog` in StudentProfile for PT/OT/ST records
5. **班主任訓練 tab** added to StudentProfile, guarded by `canAccess('game_therapy')`
6. **Status badge fix** — replaced hardcoded "已發佈" with real `status` from `therapy_records` (`草稿` / `待確認` / `已確認`)
7. Removed dead code (`INITIAL_GOALS`, `INITIAL_SCORES`)

### Merged Goals into StudentProfile (phase 2)
- Full goal management (add/edit/score/delete goals, expandable cards with score history) moved from `StudentGoals.jsx` into each therapy tab (PT/OT/ST/班主任訓練) of `StudentProfile.jsx`
- 總覽 tab is read-only overview only (goal summary cards + recent therapy records)
- Removed the "訓練目標" shortcut link from StudentProfile header
- Removed "管理目標" links from overview cards
- `StudentGoals.jsx` still exists as a standalone page accessible by URL but no longer linked from StudentProfile

### StudentProfile Layout Redesign (phase 3)
- **Overview tab**: Replaced 4 confusing "本月目標" cards with a single "訓練目標總覽" summary table (color dot + type + active/achieved counts + score bar). Simplified "最近治療記錄" to a clean list (no status badges, read-only).
- **TherapySection**: Restructured into two clear Card sections (Goals Card + Records Card). Goals use compact rows with DropdownMenu (...) for actions instead of 5+ inline buttons. Records have inline status dropdown for editing status directly.
- Added `DropdownMenu` from `@/components/ui/dropdown-menu`, `MoreHorizontal` icon, `GoalStatusBadge` helper, `updateRecordStatusMutation`
- Removed unused `latestGoalsByType` memo and `useMemo` import

### UI Polish & Features (phase 4)
- **Badge redesign**: Therapy status badges changed from colored background `<Badge>` to dot+text `<span>` style. Status dropdown shows colored dots per option with checkmark on active.
- **Score sorting fix**: Changed sort key from `score_date` to `created_date` (full timestamp) for accurate "latest score" in both overview and goal rows.
- **Overall goal (本月訓練目標)**: Re-added `pt_goals`/`ot_goals`/`st_goals`/`game_therapy_goals` text fields from `students` table. Displayed in overview summary + editable in each therapy tab via inline edit card. Uses `updateStudentFieldMutation`.
- **評核期 quick input**: Score dialog period field now has 6-month quick-select buttons + free text input.
- **Recent records clickable**: Overview "最近治療記錄" items navigate to the corresponding therapy tab on click.
- **Controlled tabs**: Changed `<Tabs>` from `defaultValue` to controlled `value`/`onValueChange` to support programmatic tab switching.
