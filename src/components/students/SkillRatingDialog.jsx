import React, { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { StudentSkillRating } from '@/api/entities';
import { listSkillDimensions } from '@/api/skillDimensions';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import useDemoUser from '@/lib/demoUser';

const SCORE_LABELS = {
  1: '1 - 未達標',
  2: '2 - 初步嘗試',
  3: '3 - 持續進展',
  4: '4 - 基本達成',
  5: '5 - 完全達成',
};

export default function SkillRatingDialog({ open, onOpenChange, student, therapyType, canEdit }) {
  const { userName } = useDemoUser();
  const qc = useQueryClient();
  const [draft, setDraft] = useState({});
  const [comments, setComments] = useState({});
  const [error, setError] = useState('');

  const studentId = student?.id;

  const { data: dimensions = [], isLoading: dimsLoading } = useQuery({
    queryKey: ['skill_dimensions', therapyType],
    queryFn: () => listSkillDimensions(therapyType),
    enabled: open && !!therapyType,
  });

  const { data: ratings = [], isLoading: ratingsLoading } = useQuery({
    queryKey: ['student_skill_ratings', studentId, therapyType],
    queryFn: () => StudentSkillRating.filter({ student_id: studentId, type: therapyType }),
    enabled: open && !!studentId && !!therapyType,
  });

  useEffect(() => {
    if (!open) {
      setDraft({});
      setComments({});
      setError('');
      return;
    }
    const nextDraft = {};
    const nextComments = {};
    for (const dim of dimensions) {
      const row = ratings.find((r) => r.skill_dimension_id === dim.id || r.dimension === dim.name);
      if (row) {
        nextDraft[dim.id] = row.score;
        nextComments[dim.id] = row.comment || '';
      }
    }
    setDraft(nextDraft);
    setComments(nextComments);
  }, [open, dimensions, ratings]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const today = new Date().toISOString().split('T')[0];
      for (const dim of dimensions) {
        const score = draft[dim.id];
        if (!score) continue;
        const existing = ratings.find((r) => r.skill_dimension_id === dim.id || r.dimension === dim.name);
        const payload = {
          student_id: studentId,
          type: therapyType,
          dimension: dim.name,
          skill_dimension_id: dim.id,
          score: Number(score),
          comment: comments[dim.id] || null,
          rated_by: userName,
          rated_date: today,
        };
        if (existing?.id) {
          await StudentSkillRating.update(existing.id, payload);
        } else {
          await StudentSkillRating.create(payload);
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['student_skill_ratings'] });
      onOpenChange(false);
    },
    onError: (err) => setError(err.message || '儲存失敗'),
  });

  const loading = dimsLoading || ratingsLoading;

  if (!student || !therapyType) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{therapyType} 能力維度評分</DialogTitle>
          <p className="text-sm text-muted-foreground">{student.name_zh} · {student.student_code || student.student_id}</p>
        </DialogHeader>

        {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</div>}

        <div className="overflow-auto flex-1 space-y-3 pr-1">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-6 justify-center">
              <Loader2 className="w-4 h-4 animate-spin" /> 載入中...
            </div>
          ) : dimensions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">尚未設定 {therapyType} 能力維度，請聯絡管理員。</p>
          ) : (
            dimensions.map((dim) => (
              <div key={dim.id} className="border rounded-lg p-3 space-y-2">
                <p className="text-sm font-medium">{dim.name}</p>
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setDraft((p) => ({ ...p, [dim.id]: n }))}
                      className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                        draft[dim.id] === n
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background border-border hover:border-primary'
                      } ${!canEdit ? 'opacity-60 cursor-not-allowed' : ''}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {draft[dim.id] && (
                  <p className="text-[11px] text-muted-foreground">{SCORE_LABELS[draft[dim.id]]}</p>
                )}
                <Textarea
                  value={comments[dim.id] || ''}
                  onChange={(e) => setComments((p) => ({ ...p, [dim.id]: e.target.value }))}
                  placeholder="備註（選填）"
                  className="text-xs min-h-[52px]"
                  disabled={!canEdit}
                />
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>關閉</Button>
          {canEdit && (
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || dimensions.length === 0}>
              {saveMutation.isPending ? '儲存中...' : '儲存評分'}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
