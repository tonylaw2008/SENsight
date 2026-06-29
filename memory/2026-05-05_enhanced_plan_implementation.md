# Enhanced Plan Implementation — 2026-05-05

## What was done

### Phase 1: DB Migration
- **File**: `supabase/migrations/20260505113019_skill_dimensions_and_annual_reports.sql`
- Added `skill_dimension` text column to `training_library`
- Populated defaults based on type + category mapping:
  - PT: 軀幹穩定 · 上肢力量 · 下肢力量 · 平衡 · 步態移位 · 耐力
  - OT: 精細動作 · 書寫 · 自理 · 感覺調節 · 視覺感知 · 輔具使用
  - ST: 詞彙理解 · 口語表達 · 社交溝通 · 仿說 · 指示遵從 · AAC
  - 班主任訓練: 課堂行為 · 同儕互動 · 情緒管理 · 任務專注
- Created `annual_reports` table with RLS policies and auto-update trigger

### Phase 2: TrainingLibrary UI
- **File**: `src/pages/TrainingLibrary.jsx`
- Added `SKILL_DIMENSIONS` constant (exported for reuse)
- Added skill_dimension dropdown to item edit dialog
- Added skill_dimension badge on each item row

### Phase 3: Add Student
- Already implemented in `StudentList.jsx` — verified existing dialog with auto-suggest student code, validation, and mutation

### Phase 4: TherapyDashboard Rewrite
- **File**: `src/pages/TherapyDashboard.jsx` — complete rewrite
- Replaced all hardcoded/demo data with real queries
- 3-block layout: Alerts panel, Monthly trend line chart, Skill radar chart
- Per-type PT/OT/ST cards with goal counts and latest records
- All-students summary table with filtering by class
- Student picker and class filter

### Phase 5: TimelineView
- Already uses real data (records, scores, milestones)
- Fixed broken import: `SKILL_DIMENSIONS` now imported from `@/pages/TrainingLibrary` instead of `@/lib/constants`

### Phase 6: Annual Report
- **File**: `src/pages/AnnualReport.jsx` — new page
- Route added at `/AnnualReport` in `App.jsx`
- Nav item added in `AppLayout.jsx` with FileText icon
- Features:
  - Student + year selector
  - Create / edit / delete reports
  - Per-type sections with radar chart + goal table + editable summary
  - Overall progress + recommendations sections
  - Status management (草稿 / 已完成)
  - Print support

### Phase 7: Small Fixes
- Removed `|| students[0]` fallback in `StudentProfile.jsx` and `StudentGoals.jsx`
- Improved null-student message in `StudentProfile.jsx`

## Files Changed
- `supabase/migrations/20260505113019_skill_dimensions_and_annual_reports.sql` (new)
- `src/pages/TrainingLibrary.jsx` (modified)
- `src/pages/TherapyDashboard.jsx` (rewritten)
- `src/pages/AnnualReport.jsx` (new)
- `src/App.jsx` (modified — added route)
- `src/components/layout/AppLayout.jsx` (modified — added nav item)
- `src/components/students/TimelineView.jsx` (modified — fixed import)
- `src/pages/StudentProfile.jsx` (modified — removed fallback)
- `src/pages/StudentGoals.jsx` (modified — removed fallback)
