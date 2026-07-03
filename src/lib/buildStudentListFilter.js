export function buildStudentListFilter({
  search = '',
  filterGender = 'all',
  filterClass = 'all',
  filterNationality = 'all',
  filterDisability = 'all',
  filterAgeMin = '',
  filterAgeMax = '',
  filterBirthMonth = 'all',
}) {
  const conditions = [];

  const q = search.trim();
  if (q) {
    conditions.push({
      logic: 'or',
      conditions: [
        { field: 'name_zh', op: 'contains', value: q },
        { field: 'name_en', op: 'contains', value: q },
        { field: 'student_code', op: 'contains', value: q },
      ],
    });
  }
  if (filterGender !== 'all') conditions.push({ field: 'gender', op: 'eq', value: filterGender });
  if (filterClass !== 'all') conditions.push({ field: 'class_name', op: 'eq', value: filterClass });
  if (filterNationality !== 'all') conditions.push({ field: 'nationality', op: 'eq', value: filterNationality });
  if (filterAgeMin) conditions.push({ field: 'age', op: 'gte', value: Number(filterAgeMin) });
  if (filterAgeMax) conditions.push({ field: 'age', op: 'lte', value: Number(filterAgeMax) });

  return { logic: 'and', conditions };
}
