import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Student } from '@/api/entities';

function calcAge(dob) {
  if (!dob) return null;
  const today = new Date();
  const birth = new Date(dob);
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() ||
      (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
  return age;
}

export default function useStudents() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['students'],
    queryFn: () => Student.list(),
    staleTime: 5 * 60 * 1000,
  });

  const allStudents = (query.data ?? []).map(s => ({
    ...s,
    age: calcAge(s.date_of_birth),
    student_id: s.student_code,
  }));

  const archivedStudents = allStudents.filter(s => s.status === '已封存');
  const students = allStudents.filter(s => s.status !== '已封存');

  const archiveMutation = useMutation({
    mutationFn: ({ id, archive }) =>
      Student.update(id, { status: archive ? '已封存' : '在學' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  return {
    students,
    allStudents,
    archivedStudents,
    isLoading: query.isLoading,
    error: query.error,
    archiveStudent: (id) => archiveMutation.mutate({ id, archive: true }),
    unarchiveStudent: (id) => archiveMutation.mutate({ id, archive: false }),
    isArchiving: archiveMutation.isPending,
  };
}
