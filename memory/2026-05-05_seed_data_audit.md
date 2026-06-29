# Seed Data Audit — 2026-05-05

## Issues Found & Fixed

1. **`training_library` type mismatch**: 12 rows had `type = '遊戲訓練'` but the system now uses `'班主任訓練'`. Fixed all 12 rows (IDs d50–d61).

2. **`therapy_records` dead data**: The `therapy_records` table was removed from the frontend. Removed the 4-row INSERT from seed to avoid confusion. The DB table still exists for historical reference.

3. **Missing seed data for core tables**: The following tables had zero seed data despite being central to the current system:
   - `student_goals` — Added 12 demo goals across PT/OT/ST/班主任訓練 for students 001-005, 007
   - `student_goal_scores` — Added 15 demo scores showing progression over time
   - `student_skill_ratings` — Added 30 demo ratings covering PT/OT/ST dimensions for students 001, 003, 005
   - `annual_reports` — Added 1 demo completed report for student 001 (year 2025)

4. **`attendance_records` too sparse**: Only had 5 records for a single day. Added 15 more records spanning 3 days with mixed statuses (出席/遲到/缺席/病假) for dashboard analytics demo.
