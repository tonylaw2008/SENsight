/**
 * Part 3 Case 35: security smoke tests for query builder.
 * Run: node scripts/test-query-builder-security.js
 */
import { validateFilterQuery, applyStudentFilter } from '../lib/queryBuilder.js';

const students = [
  { id: '1', name_zh: '陳小明', student_code: 'SEN-001', class_name: '1A', gender: '男', age: 10 },
];

const attacks = [
  { field: "'; DROP TABLE students; --", op: 'eq', value: 'x' },
  { field: 'name_zh', op: 'OR 1=1', value: 'x' },
  { field: 'name_zh', op: 'eq', value: "' OR '1'='1" },
  { field: 'name_zh', op: 'eq', value: 'x', logic: 'and', conditions: [{ field: 'name_zh', op: 'eq', value: 'y' }] },
];

let failed = 0;

for (const attack of attacks) {
  const result = validateFilterQuery(attack.conditions ? attack : { logic: 'and', conditions: [attack] });
  if (result.ok) {
    console.error('FAIL: attack accepted', attack);
    failed++;
  }
}

const legit = validateFilterQuery({
  logic: 'and',
  conditions: [
    { field: 'class_name', op: 'eq', value: '1A' },
    { field: 'skill_score', op: 'gte', value: 2, meta: { type: 'OT', dimension: '精細肌肉' } },
  ],
});
if (!legit.ok) {
  console.error('FAIL: legitimate filter rejected', legit.error);
  failed++;
}

const filtered = applyStudentFilter(students, legit.filter, {
  skillRatings: [{ student_id: '1', type: 'OT', dimension: '精細肌肉', score: 3 }],
});
if (filtered.length !== 1) {
  console.error('FAIL: legitimate filter did not match');
  failed++;
}

if (failed) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}

console.log('Query builder security tests passed.');
