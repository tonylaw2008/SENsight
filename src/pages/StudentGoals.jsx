import React, { useState } from 'react';
import { Target, Plus, Star, ChevronDown, ChevronUp, CheckCircle, Clock, Pause, ArrowLeft, Edit, Trash2, Trophy, Award } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useLocation, useNavigate } from 'react-router-dom';
import useDemoUser from '@/lib/demoUser';
import useStudents from '@/lib/useStudents';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TrainingLibraryItem, StudentGoal, StudentGoalScore } from '@/api/entities';
import FiveWOneHInput from '@/components/forms/FiveWOneHInput';
import {
  emptyW5h1hFields,
  isAiFormValidateEnabled,
  gateW5h1hSubmit,
  buildW5h1hPayload,
} from '@/lib/fiveWOneH';

import {
  ALL_GOAL_TYPES,
  EXTENDED_THERAPY_TABS,
} from '@/lib/therapyTypes';
import { getTrainingLibraryLanguage } from '@/lib/trainingLibraryLanguagePreference';
import { getLibraryItemsForLanguage } from '@/lib/trainingLibraryDisplay';

const CORE_TYPE_COLORS = {
  PT: { badge: 'bg-green-100 text-green-700', border: 'border-l-green-500', score: 'bg-green-500' },
  OT: { badge: 'bg-purple-100 text-purple-700', border: 'border-l-purple-500', score: 'bg-purple-500' },
  ST: { badge: 'bg-orange-100 text-orange-700', border: 'border-l-orange-500', score: 'bg-orange-500' },
};
const TYPE_COLORS = {
  ...CORE_TYPE_COLORS,
  ...Object.fromEntries(
    EXTENDED_THERAPY_TABS.map((t) => [t.type, { badge: t.badge, border: t.border, score: t.score }])
  ),
};
if (TYPE_COLORS['遊戲治療']) {
  TYPE_COLORS['班主任訓練'] = TYPE_COLORS['遊戲治療'];
}

const STATUS_ICONS = {
  進行中: <Clock className="w-3.5 h-3.5 text-amber-500" />,
  已達成: <CheckCircle className="w-3.5 h-3.5 text-green-500" />,
  暫停: <Pause className="w-3.5 h-3.5 text-gray-400" />,
};

const EXTENDED_TYPES = EXTENDED_THERAPY_TABS.map((t) => t.type);
const EDITABLE_TYPES = {
  pt: ['PT'],
  ot: ['OT'],
  st: ['ST'],
  class_teacher: EXTENDED_TYPES,
  social_worker: ['情緒治療', '行為治療'],
  subject_teacher: ['學科'],
  subject_head: ['學科', ...EXTENDED_TYPES],
  admin: ['PT', 'OT', 'ST', ...EXTENDED_TYPES],
  principal: ['PT', 'OT', 'ST', ...EXTENDED_TYPES],
  vice_principal: ['PT', 'OT', 'ST', ...EXTENDED_TYPES],
  assistant_principal: ['PT', 'OT', 'ST', ...EXTENDED_TYPES],
};

const SCORE_LABELS = { 1: '未達標', 2: '初步嘗試', 3: '持續進展', 4: '基本達成', 5: '完全達成' };

export default function StudentGoals() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const studentId = params.get('id');
  const qc = useQueryClient();
  const { allStudents, isLoading: studentsLoading } = useStudents();
  const { data: TRAINING_LIBRARY = [] } = useQuery({ queryKey: ['training_library'], queryFn: () => TrainingLibraryItem.list() });
  
  const { data: goals = [] } = useQuery({ 
    queryKey: ['student_goals', studentId], 
    queryFn: () => StudentGoal.filter({ student_id: studentId }) 
  });
  
  const { data: scores = [] } = useQuery({ 
    queryKey: ['student_goal_scores', studentId], 
    queryFn: () => StudentGoalScore.filter({ student_id: studentId }) 
  });

  const student = allStudents.find(s => s.id === studentId);

  const { currentRole, userName } = useDemoUser();
  const editableTypes = EDITABLE_TYPES[currentRole] || [];
  const isAdmin = ['admin', 'principal', 'vice_principal', 'assistant_principal'].includes(currentRole);

  const [activeType, setActiveType] = useState('PT');
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [showScoreDialog, setShowScoreDialog] = useState(null);
  const [showEditGoal, setShowEditGoal] = useState(null);
  const [editGoalForm, setEditGoalForm] = useState({ custom_note: '', target_date: '' });
  const [expandedGoal, setExpandedGoal] = useState(null);
  const [scoreForm, setScoreForm] = useState({ score: 3, note: '', period: '' });
  const [scoreW5h1h, setScoreW5h1h] = useState(emptyW5h1hFields);
  const [scoreAiText, setScoreAiText] = useState('');
  const [scoreW5h1hError, setScoreW5h1hError] = useState('');
  const [scoreSubmitting, setScoreSubmitting] = useState(false);
  const aiFormMode = isAiFormValidateEnabled();
  const [addForm, setAddForm] = useState({ type: 'PT', stage: '', item_id: '', custom_note: '', target_date: '' });

  const libraryOfType = getLibraryItemsForLanguage(
    TRAINING_LIBRARY,
    addForm.type,
    getTrainingLibraryLanguage(),
  );
  const stagesOfType = [...new Set(libraryOfType.map(i => i.stage))];
  const itemsOfStage = libraryOfType.filter(i => i.stage === addForm.stage);

  const canEditType = (type) => editableTypes.includes(type);

  const addGoalMutation = useMutation({
    mutationFn: (newGoal) => StudentGoal.create(newGoal),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student_goals'] })
  });

  const updateGoalStatusMutation = useMutation({
    mutationFn: ({ id, status }) => StudentGoal.update(id, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student_goals'] })
  });

  const submitScoreMutation = useMutation({
    mutationFn: (newScore) => StudentGoalScore.create(newScore),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student_goal_scores'] })
  });

  const updateGoalMutation = useMutation({
    mutationFn: ({ id, fields }) => StudentGoal.update(id, fields),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student_goals'] })
  });

  const deleteGoalMutation = useMutation({
    mutationFn: (id) => StudentGoal.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student_goals'] })
  });

  if (!student && studentsLoading) {
    return (
      <div className="p-4 md:p-6 max-w-5xl mx-auto">
        <div className="text-center py-16 text-muted-foreground">正在載入學生資料...</div>
      </div>
    );
  }
  if (!student) {
    return (
      <div className="p-4 md:p-6 max-w-5xl mx-auto">
        <div className="text-center py-16 text-muted-foreground">找不到學生資料</div>
      </div>
    );
  }

  const addGoal = () => {
    const item = TRAINING_LIBRARY.find(i => i.id === addForm.item_id);
    if (!item) return;
    const newGoal = {
      student_id: student.id,
      training_item_id: item.id,
      type: item.type,
      stage: item.stage,
      category: item.category,
      title: item.title,
      custom_note: addForm.custom_note,
      assigned_by: userName,
      assigned_date: new Date().toISOString().split('T')[0],
      target_date: addForm.target_date || null,
      status: '進行中',
    };
    addGoalMutation.mutate(newGoal);
    setShowAddGoal(false);
    setAddForm({ type: 'PT', stage: '', item_id: '', custom_note: '', target_date: '' });
  };

  const updateGoalStatus = (goalId, status) => {
    updateGoalStatusMutation.mutate({ id: goalId, status });
  };

  const resetScoreDialog = () => {
    setShowScoreDialog(null);
    setScoreForm({ score: 3, note: '', period: '' });
    setScoreW5h1h(emptyW5h1hFields());
    setScoreAiText('');
    setScoreW5h1hError('');
  };

  const submitScore = async (goalId) => {
    const goal = goals.find(g => g.id === goalId);
    if (!goal || !scoreForm.score) return;

    setScoreSubmitting(true);
    setScoreW5h1hError('');
    try {
      const gate = await gateW5h1hSubmit({
        aiMode: aiFormMode,
        fields: scoreW5h1h,
        aiText: scoreAiText,
        context: `新增評分：${goal.title}`,
      });
      if (!gate.complete) {
        setScoreW5h1hError(gate.message || '請填寫完整的 5W1H 內容。');
        return;
      }

      const { w5h1h, text } = buildW5h1hPayload({
        aiMode: aiFormMode,
        fields: scoreW5h1h,
        aiText: scoreAiText,
      });

      const newScore = {
        student_goal_id: goalId,
        student_id: student.id,
        type: goal.type,
        title: goal.title,
        score: scoreForm.score,
        note: text,
        w5h1h,
        scored_by: userName,
        scored_by_role: currentRole,
        score_date: new Date().toISOString().split('T')[0],
        period: scoreForm.period || new Date().toLocaleDateString('zh-HK', { year: 'numeric', month: 'long' }),
      };
      submitScoreMutation.mutate(newScore);
      resetScoreDialog();
    } finally {
      setScoreSubmitting(false);
    }
  };

  const getGoalScores = (goalId) => scores.filter(s => s.student_goal_id === goalId).sort((a, b) => b.score_date.localeCompare(a.score_date));
  const getLatestScore = (goalId) => getGoalScores(goalId)[0];

  const TYPES = ALL_GOAL_TYPES;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" className="mt-1" onClick={() => navigate(-1)}><ArrowLeft className="w-5 h-5" /></Button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <img src={student?.photo_url} alt={student?.name_zh} className="w-12 h-12 rounded-full border" onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }} />
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" /> {student?.name_zh} 的目標
              </h1>
              <p className="text-xs text-muted-foreground">{student?.student_id} · {student?.class_name}班 · 共 {goals.length} 個目標</p>
            </div>
          </div>
        </div>
        {(canEditType(activeType) || isAdmin) && (
          <Button onClick={() => setShowAddGoal(true)} className="gap-2 self-start">
            <Plus className="w-4 h-4" /> 新增目標
          </Button>
        )}
      </div>

      <Tabs value={activeType} onValueChange={setActiveType}>
        <TabsList className="flex-wrap h-auto gap-1">
          {TYPES.map(t => (
            <TabsTrigger key={t} value={t}>
              {t} ({goals.filter(g => g.type === t).length})
            </TabsTrigger>
          ))}
        </TabsList>

        {TYPES.map(type => {
          const typeGoals = goals.filter(g => g.type === type);
          return (
          <TabsContent key={type} value={type} className="mt-4 space-y-3">
            {typeGoals.length === 0 && (
              <div className="text-center py-10 text-muted-foreground text-sm">此類別尚無目標</div>
            )}
            {typeGoals.map(goal => {
              const tc = TYPE_COLORS[goal.type] || TYPE_COLORS.PT;
              const latestScore = getLatestScore(goal.id);
              const goalScores = getGoalScores(goal.id);
              const isExpanded = expandedGoal === goal.id;

              return (
                <Card key={goal.id} className={`border-l-4 ${tc.border}`}>
                  <div className="p-4 cursor-pointer hover:bg-muted/20 transition-colors" onClick={() => setExpandedGoal(isExpanded ? null : goal.id)}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${tc.badge}`}>{goal.stage}</span>
                          {goal.category && <span className="text-xs text-muted-foreground">{goal.category}</span>}
                          {STATUS_ICONS[goal.status]}
                        </div>
                        <p className="font-semibold text-sm">{goal.title}</p>
                        {goal.custom_note && <p className="text-xs text-muted-foreground mt-0.5">{goal.custom_note}</p>}
                        <p className="text-xs text-muted-foreground mt-1">指派：{goal.assigned_by} · {goal.assigned_date}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {latestScore ? (
                          <div className="text-center">
                            <div className="flex gap-0.5">
                              {[1,2,3,4,5].map(s => (
                                <div key={s} className={`w-2 h-4 rounded-sm ${s <= latestScore.score ? tc.score : 'bg-muted'}`} />
                              ))}
                            </div>
                            <span className="text-xs text-muted-foreground">{latestScore.score}/5</span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">未評分</span>
                        )}
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <CardContent className="pt-0 pb-4 px-4 border-t space-y-4">
                      {/* Score history */}
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground mb-2">評分記錄</p>
                        {goalScores.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">尚無評分記錄</p>
                        ) : (
                          <div className="space-y-2">
                            {goalScores.map(sc => (
                              <div key={sc.id} className="flex items-start gap-3 bg-muted/30 rounded-lg p-2.5">
                                <div className="flex gap-0.5 flex-shrink-0 mt-0.5">
                                  {[1,2,3,4,5].map(s => (
                                    <Star key={s} className={`w-3.5 h-3.5 ${s <= sc.score ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground'}`} />
                                  ))}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-medium">{sc.score}/5 · {SCORE_LABELS[sc.score]}</span>
                                    <span className="text-xs text-muted-foreground">{sc.period || sc.score_date}</span>
                                    <span className="text-xs text-muted-foreground">— {sc.scored_by}</span>
                                  </div>
                                  {sc.note && <p className="text-xs text-foreground mt-0.5">{sc.note}</p>}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Target date */}
                      {goal.target_date && (
                        <p className="text-xs text-muted-foreground">預期達成：{goal.target_date}</p>
                      )}

                      {/* Actions */}
                      <div className="flex gap-2 flex-wrap pt-1">
                        {canEditType(goal.type) && (
                          <Button size="sm" onClick={() => { setShowScoreDialog(goal.id); setScoreForm({ score: 3, note: '', period: '' }); setScoreW5h1h(emptyW5h1hFields()); setScoreAiText(''); setScoreW5h1hError(''); }} className="gap-1.5 h-8 text-xs">
                            <Star className="w-3.5 h-3.5" /> 新增評分
                          </Button>
                        )}
                        {canEditType(goal.type) && (
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate(`/StudentProfile?id=${student.id}&tab=milestones&open=milestone`); }} className="gap-1.5 h-8 text-xs">
                            <Trophy className="w-3.5 h-3.5" /> 記錄新里程碑
                          </Button>
                        )}
                        {canEditType(goal.type) && (
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate(`/StudentProfile?id=${student.id}&tab=timeline&open=rating&type=${goal.type}`); }} className="gap-1.5 h-8 text-xs">
                            <Award className="w-3.5 h-3.5" /> 年度能力評估
                          </Button>
                        )}
                        {(canEditType(goal.type) || isAdmin) && (
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setShowEditGoal(goal.id); setEditGoalForm({ custom_note: goal.custom_note || '', target_date: goal.target_date || '' }); }} className="gap-1.5 h-8 text-xs">
                            <Edit className="w-3.5 h-3.5" /> 編輯
                          </Button>
                        )}
                        {(canEditType(goal.type) || isAdmin) && goal.status === '進行中' && (
                          <Button size="sm" variant="outline" onClick={() => updateGoalStatus(goal.id, '已達成')} className="gap-1.5 h-8 text-xs text-green-600">
                            <CheckCircle className="w-3.5 h-3.5" /> 標記達成
                          </Button>
                        )}
                        {(canEditType(goal.type) || isAdmin) && goal.status === '進行中' && (
                          <Button size="sm" variant="ghost" onClick={() => updateGoalStatus(goal.id, '暫停')} className="gap-1.5 h-8 text-xs text-muted-foreground">
                            <Pause className="w-3.5 h-3.5" /> 暫停
                          </Button>
                        )}
                        {(canEditType(goal.type) || isAdmin) && goal.status !== '進行中' && (
                          <Button size="sm" variant="outline" onClick={() => updateGoalStatus(goal.id, '進行中')} className="gap-1.5 h-8 text-xs">
                            <Clock className="w-3.5 h-3.5" /> 重新啟動
                          </Button>
                        )}
                        {(canEditType(goal.type) || isAdmin) && (
                          <Button size="sm" variant="ghost" onClick={() => { if (confirm('確定要刪除此目標？此操作無法復原。')) deleteGoalMutation.mutate(goal.id); }} className="gap-1.5 h-8 text-xs text-destructive hover:text-destructive">
                            <Trash2 className="w-3.5 h-3.5" /> 刪除
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </TabsContent>
          );
        })}
      </Tabs>

      {/* Add Goal Dialog */}
      <Dialog open={showAddGoal} onOpenChange={v => !v && setShowAddGoal(false)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>為 {student?.name_zh} 新增目標</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">訓練類型</label>
              <Select value={addForm.type} onValueChange={v => setAddForm(p => ({ ...p, type: v, stage: '', item_id: '' }))}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ALL_GOAL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">發展階段</label>
              <Select value={addForm.stage} onValueChange={v => setAddForm(p => ({ ...p, stage: v, item_id: '' }))}>
                <SelectTrigger className="h-9"><SelectValue placeholder="請選擇階段" /></SelectTrigger>
                <SelectContent>
                  {stagesOfType.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {addForm.stage && (
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">訓練項目</label>
                <Select value={addForm.item_id} onValueChange={v => setAddForm(p => ({ ...p, item_id: v }))}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="請選擇項目" /></SelectTrigger>
                  <SelectContent>
                    {itemsOfStage.map(i => <SelectItem key={i.id} value={i.id}>{i.category ? `[${i.category}] ` : ''}{i.title}</SelectItem>)}
                  </SelectContent>
                </Select>
                {addForm.item_id && (() => {
                  const item = TRAINING_LIBRARY.find(i => i.id === addForm.item_id);
                  return item?.description ? (
                    <p className="text-xs text-muted-foreground mt-1 bg-muted/50 rounded p-2">{item.description}</p>
                  ) : null;
                })()}
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">個別化備註</label>
              <Textarea value={addForm.custom_note} onChange={e => setAddForm(p => ({ ...p, custom_note: e.target.value }))} placeholder="針對此學生的特別說明（可選）" className="min-h-[60px] text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">預期達成日期</label>
              <Input type="date" value={addForm.target_date} onChange={e => setAddForm(p => ({ ...p, target_date: e.target.value }))} className="h-9" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowAddGoal(false)}>取消</Button>
              <Button onClick={addGoal} disabled={!addForm.item_id}>新增目標</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Goal Dialog */}
      <Dialog open={!!showEditGoal} onOpenChange={v => !v && setShowEditGoal(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>編輯目標</DialogTitle>
            {showEditGoal && <p className="text-sm text-muted-foreground">{goals.find(g => g.id === showEditGoal)?.title}</p>}
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">個別化備註</label>
              <Textarea value={editGoalForm.custom_note} onChange={e => setEditGoalForm(p => ({ ...p, custom_note: e.target.value }))} placeholder="針對此學生的特別說明" className="min-h-[70px] text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">預期達成日期</label>
              <Input type="date" value={editGoalForm.target_date} onChange={e => setEditGoalForm(p => ({ ...p, target_date: e.target.value }))} className="h-9" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowEditGoal(null)}>取消</Button>
              <Button onClick={() => { updateGoalMutation.mutate({ id: showEditGoal, fields: { custom_note: editGoalForm.custom_note, target_date: editGoalForm.target_date || null } }); setShowEditGoal(null); }}>
                儲存變更
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Score Dialog */}
      <Dialog open={!!showScoreDialog} onOpenChange={v => !v && resetScoreDialog()}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>新增評分</DialogTitle>
            {showScoreDialog && <p className="text-sm text-muted-foreground">{goals.find(g => g.id === showScoreDialog)?.title}</p>}
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-2 block">評分 (1-5分)</label>
              <div className="flex gap-2">
                {[1,2,3,4,5].map(s => (
                  <button key={s} onClick={() => setScoreForm(p => ({ ...p, score: s }))}
                    className={`flex-1 py-3 rounded-lg border-2 font-bold transition-all text-sm ${scoreForm.score === s ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/50'}`}>
                    {s}
                  </button>
                ))}
              </div>
              <p className="text-xs text-center text-muted-foreground mt-1">{SCORE_LABELS[scoreForm.score]}</p>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">評核期</label>
              <Input value={scoreForm.period} onChange={e => setScoreForm(p => ({ ...p, period: e.target.value }))} placeholder="如：2026年3月" className="h-9 text-sm" />
            </div>
            <FiveWOneHInput
              aiMode={aiFormMode}
              fields={scoreW5h1h}
              onFieldsChange={setScoreW5h1h}
              aiText={scoreAiText}
              onAiTextChange={setScoreAiText}
              context={showScoreDialog ? `新增評分：${goals.find(g => g.id === showScoreDialog)?.title || ''}` : ''}
              validationMessage={scoreW5h1hError}
              onValidationMessageChange={setScoreW5h1hError}
              aiTextLabel="備註"
              aiTextPlaceholder="簡短說明進展情況，須涵蓋 5W1H…"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={resetScoreDialog}>取消</Button>
              <Button onClick={() => submitScore(showScoreDialog)} disabled={scoreSubmitting}>
                <Star className="w-4 h-4 mr-1.5" /> {scoreSubmitting ? '驗證中...' : '提交評分'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}