import React, { useState } from 'react';
import { Milestone } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Trophy, TrendingUp, Upload } from 'lucide-react';
import useDemoUser from '@/lib/demoUser';
import FiveWOneHInput from '@/components/forms/FiveWOneHInput';
import MilestoneMediaDialog from '@/components/students/MilestoneMediaDialog';
import {
  emptyW5h1hFields,
  isAiFormValidateEnabled,
  gateW5h1hSubmit,
  buildW5h1hPayload,
  formatSupabaseError,
} from '@/lib/fiveWOneH';

const CATEGORIES = ['學習技能', '生活自理', '溝通語言', '社交情緒', '肢體運動', '其他'];
const LEVELS = ['初步嘗試', '需提示達成', '獨立達成', '穩定掌握'];
const LEVEL_COLORS = {
  '初步嘗試': 'bg-gray-100 text-gray-600',
  '需提示達成': 'bg-amber-100 text-amber-700',
  '獨立達成': 'bg-blue-100 text-blue-700',
  '穩定掌握': 'bg-green-100 text-green-700',
};
const CAT_COLORS = {
  '學習技能': 'bg-purple-100 text-purple-700',
  '生活自理': 'bg-orange-100 text-orange-700',
  '溝通語言': 'bg-blue-100 text-blue-700',
  '社交情緒': 'bg-pink-100 text-pink-700',
  '肢體運動': 'bg-green-100 text-green-700',
  '其他': 'bg-gray-100 text-gray-600',
};
const CAT_ICONS = {
  '學習技能': '📚', '生活自理': '🏠', '溝通語言': '💬',
  '社交情緒': '🤝', '肢體運動': '🏃', '其他': '⭐',
};

export default function MilestoneTracker({ studentId, studentName, initialOpen = false }) {
  const { currentRole, userName } = useDemoUser();
  const [showAdd, setShowAdd] = useState(initialOpen);
  const [filterCat, setFilterCat] = useState('all');
  const [form, setForm] = useState({ category: '學習技能', title: '', achieved_date: new Date().toISOString().split('T')[0], level: '獨立達成' });
  const [w5h1hFields, setW5h1hFields] = useState(emptyW5h1hFields);
  const [aiText, setAiText] = useState('');
  const [w5h1hError, setW5h1hError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [aiValidated, setAiValidated] = useState(false);
  const [mediaMilestone, setMediaMilestone] = useState(null);
  const aiFormMode = isAiFormValidateEnabled();
  const qc = useQueryClient();

  const canAdd = ['class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal', 'ta', 'pt', 'ot', 'st'].includes(currentRole);

  const { data: milestones = [], isLoading } = useQuery({
    queryKey: ['milestones', studentId],
    queryFn: () => Milestone.filter({ student_id: studentId }, '-achieved_date'),
  });

  const resetForm = () => {
    setForm({ category: '學習技能', title: '', achieved_date: new Date().toISOString().split('T')[0], level: '獨立達成' });
    setW5h1hFields(emptyW5h1hFields());
    setAiText('');
    setW5h1hError('');
    setAiValidated(false);
  };

  const addMutation = useMutation({
    mutationFn: (payload) => Milestone.create(payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['milestones', studentId] }); setShowAdd(false); resetForm(); },
    onError: (err) => setW5h1hError(formatSupabaseError(err)),
  });

  const handleAdd = async () => {
    if (!form.title) return;
    setSubmitting(true);
    setW5h1hError('');
    try {
      const gate = await gateW5h1hSubmit({
        aiMode: aiFormMode,
        fields: w5h1hFields,
        aiText,
        context: `記錄新里程碑：${form.title}`,
        skipAiRevalidate: aiValidated,
      });
      if (!gate.complete) {
        setW5h1hError(gate.message || '請填寫完整的 5W1H 內容。');
        return;
      }
      const { w5h1h, text } = buildW5h1hPayload({ aiMode: aiFormMode, fields: w5h1hFields, aiText });
      await addMutation.mutateAsync({
        ...form,
        description: text,
        evidence_notes: null,
        w5h1h,
        student_id: studentId,
        recorded_by: userName,
      });
    } catch (err) {
      if (!addMutation.isError) setW5h1hError(formatSupabaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = filterCat === 'all' ? milestones : milestones.filter(m => m.category === filterCat);

  // Group by year-month for timeline
  const grouped = {};
  filtered.forEach(m => {
    const ym = m.achieved_date?.slice(0, 7) || '未知';
    if (!grouped[ym]) grouped[ym] = [];
    grouped[ym].push(m);
  });
  const sortedMonths = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  // Category counts
  const catCounts = {};
  CATEGORIES.forEach(c => { catCounts[c] = milestones.filter(m => m.category === c).length; });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-semibold flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" /> 里程碑進度追蹤
          </h3>
          <p className="text-xs text-muted-foreground">共 {milestones.length} 個里程碑記錄</p>
        </div>
        {canAdd && (
          <Button size="sm" className="gap-1.5" onClick={() => setShowAdd(true)}>
            <Plus className="w-3.5 h-3.5" /> 記錄里程碑
          </Button>
        )}
      </div>

      {/* Category summary */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
        {CATEGORIES.map(c => (
          <button key={c} onClick={() => setFilterCat(filterCat === c ? 'all' : c)}
            className={`p-2 rounded-lg border text-center transition-all ${filterCat === c ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'}`}>
            <div className="text-lg">{CAT_ICONS[c]}</div>
            <div className="text-[10px] font-medium mt-0.5">{c}</div>
            <div className="text-xs font-bold text-primary">{catCounts[c]}</div>
          </button>
        ))}
      </div>

      {/* Development trend bar */}
      {milestones.length > 0 && (
        <Card className="bg-gradient-to-r from-primary/5 to-transparent">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <span className="text-xs font-medium">發展程度分布</span>
            </div>
            <div className="flex gap-1">
              {LEVELS.map(l => {
                const cnt = milestones.filter(m => m.level === l).length;
                const pct = milestones.length ? Math.round(cnt / milestones.length * 100) : 0;
                return (
                  <div key={l} className="flex-1 text-center">
                    <div className="text-xs font-bold text-primary">{cnt}</div>
                    <div className={`h-2 rounded-full mt-1 ${LEVEL_COLORS[l].split(' ')[0]}`} style={{ opacity: 0.8 }} />
                    <div className="text-[9px] text-muted-foreground mt-1 leading-tight">{l.replace('達成','')}</div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Timeline */}
      {isLoading ? (
        <p className="text-xs text-muted-foreground text-center py-4">載入中...</p>
      ) : sortedMonths.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <Trophy className="w-10 h-10 mx-auto mb-2 opacity-20" />
          <p className="text-sm">暫無里程碑記錄</p>
          {canAdd && <p className="text-xs mt-1">點擊「記錄里程碑」開始追蹤學生進度</p>}
        </div>
      ) : (
        <div className="space-y-4">
          {sortedMonths.map(ym => (
            <div key={ym}>
              <div className="flex items-center gap-2 mb-2">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs font-medium text-muted-foreground px-2">{ym}</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="space-y-2">
                {grouped[ym].map(m => (
                  <div key={m.id} className="flex gap-3 p-3 bg-card border rounded-xl hover:shadow-sm transition-shadow">
                    <div className="text-2xl flex-shrink-0">{CAT_ICONS[m.category]}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <p className="font-medium text-sm">{m.title}</p>
                          <div className="flex gap-1.5 mt-1 flex-wrap">
                            <Badge className={`text-[10px] px-1.5 py-0 ${CAT_COLORS[m.category]}`}>{m.category}</Badge>
                            <Badge className={`text-[10px] px-1.5 py-0 ${LEVEL_COLORS[m.level]}`}>{m.level}</Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            title="上載媒體"
                            onClick={() => setMediaMilestone(m)}
                          >
                            <Upload className="w-3.5 h-3.5" />
                          </Button>
                          <span className="text-xs text-muted-foreground">{m.achieved_date}</span>
                        </div>
                      </div>
                      {m.description && <p className="text-xs text-muted-foreground mt-1.5">{m.description}</p>}
                      {m.evidence_notes && (
                        <p className="text-xs text-primary/70 mt-1 bg-primary/5 px-2 py-1 rounded">📝 {m.evidence_notes}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-1.5">記錄人：{m.recorded_by}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add milestone dialog */}
      <Dialog open={showAdd} onOpenChange={v => !v && setShowAdd(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Trophy className="w-4 h-4 text-amber-500" /> 記錄新里程碑</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">類別</label>
                <Select value={form.category} onValueChange={v => setForm(p => ({ ...p, category: v }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{CAT_ICONS[c]} {c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">達成程度</label>
                <Select value={form.level} onValueChange={v => setForm(p => ({ ...p, level: v }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{LEVELS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">里程碑標題 *</label>
              <Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="例：首次獨立執筆書寫" className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">達成日期</label>
              <Input type="date" value={form.achieved_date} onChange={e => setForm(p => ({ ...p, achieved_date: e.target.value }))} className="h-9 text-sm" />
            </div>
            <FiveWOneHInput
              aiMode={aiFormMode}
              fields={w5h1hFields}
              onFieldsChange={setW5h1hFields}
              aiText={aiText}
              onAiTextChange={(v) => { setAiText(v); setAiValidated(false); }}
              context={`記錄新里程碑：${form.title || studentName || ''}`}
              validationMessage={w5h1hError}
              onValidationMessageChange={setW5h1hError}
              onAiValidated={setAiValidated}
              aiTextLabel="詳細描述 / 觀察記錄"
              aiTextPlaceholder="描述學生表現、課堂觀察或佐證，須涵蓋 5W1H…"
            />
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => { setShowAdd(false); resetForm(); }}>取消</Button>
              <Button onClick={handleAdd} disabled={!form.title || submitting}>
                {submitting ? '儲存中...' : '記錄里程碑'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <MilestoneMediaDialog
        open={!!mediaMilestone}
        onOpenChange={(v) => !v && setMediaMilestone(null)}
        milestone={mediaMilestone}
        studentId={studentId}
        canEdit={canAdd}
      />
    </div>
  );
}