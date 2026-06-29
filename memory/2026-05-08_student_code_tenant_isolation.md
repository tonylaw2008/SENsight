# Student Code Tenant Isolation
Date: 2026-05-08

## Problem
The `students.student_code` column had a global `UNIQUE` constraint, which prevented demo sandbox tenants from generating the same student code (e.g. `SEN-2627-001`) as other tenants. In addition, the frontend logic for suggesting the next available code only looked at `activeStudents`, leading to duplicate generation if an archived or deleted student used that code, or if it matched across tenants but the UI only loaded local tenant data.

## Solution
1. **Database Migration**: Created `20260508000000_student_code_tenant_isolation.sql` to drop the global `students_student_code_key` unique constraint and replace it with two separate unique indexes:
   - `idx_students_code_real` for real school data (`demo_tenant_id IS NULL`).
   - `idx_students_code_demo` isolated per tenant (`demo_tenant_id, student_code`) when `demo_tenant_id IS NOT NULL`.
2. **Frontend Update**: Updated `suggestStudentCode` in `src/pages/StudentList.jsx` to check against both `activeStudents` and `archivedStudents` and to loop until a unique suggestion is found, resolving conflicts caused by invisible local records.