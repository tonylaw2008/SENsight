-- 20260420000005_fix_demo_student_photos.sql
-- Backfill photo_url for demo students that were seeded without one.
-- Matches by name_en so it is idempotent and safe to re-run.

UPDATE students
SET photo_url = 'https://api.dicebear.com/7.x/avataaars/svg?seed=ChanSiuMing&backgroundColor=b6e3f4'
WHERE name_en = 'Chan Siu-ming'
  AND (photo_url IS NULL OR photo_url = '');

UPDATE students
SET photo_url = 'https://api.dicebear.com/7.x/avataaars/svg?seed=LamMeiling&backgroundColor=ffdfbf'
WHERE name_en = 'Lam Mei-ling'
  AND (photo_url IS NULL OR photo_url = '');

UPDATE students
SET photo_url = 'https://api.dicebear.com/7.x/avataaars/svg?seed=CheungWaikeung&backgroundColor=c0aede'
WHERE name_en = 'Cheung Wai-keung'
  AND (photo_url IS NULL OR photo_url = '');

UPDATE students
SET photo_url = 'https://api.dicebear.com/7.x/avataaars/svg?seed=WongYanyi&backgroundColor=d1d4f9'
WHERE name_en = 'Wong Yan-yi'
  AND (photo_url IS NULL OR photo_url = '');
