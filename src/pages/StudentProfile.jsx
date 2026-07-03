import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, CheckCircle, Edit, Save, X, Target, Camera, Loader2, Plus, Star, ChevronDown, ChevronUp, Clock, Pause, Trash2, MoreHorizontal, MessageSquare, Award } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import useStudents from '@/lib/useStudents';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { StudentGoal, StudentGoalScore, Student, TrainingLibraryItem } from '@/api/entities';
import { REHAB_ICONS, DISABILITY_TYPES, CLASSES } from '@/lib/constants';
import useDemoUser from '@/lib/demoUser';
import { supabase } from '@/api/supabaseClient';
import TimelineView from '@/components/students/TimelineView';
import MedicalRecord from '@/components/students/MedicalRecord';
import PersonalInfo from '@/components/students/PersonalInfo';
import MilestoneTracker from '@/components/students/MilestoneTracker';
import StudentChatPanel from '@/components/students/StudentChatPanel';
import SkillRatingDialog from '@/components/students/SkillRatingDialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useAuth } from '@/lib/AuthContext';
import FiveWOneHInput from '@/components/forms/FiveWOneHInput';
import {
  emptyW5h1hFields,
  isAiFormValidateEnabled,
  gateW5h1hSubmit,
  buildW5h1hPayload,
} from '@/lib/fiveWOneH';
import {
  EXTENDED_THERAPY_TABS,
  expandLegacyCategories,
  buildOverviewTherapyRows,
  ALL_GOAL_TYPES,
  LEGACY_TAB_REDIRECT,
} from '@/lib/therapyTypes';
import { getTrainingLibraryLanguage } from '@/lib/trainingLibraryLanguagePreference';
import { getLibraryItemsForLanguage } from '@/lib/trainingLibraryDisplay';
import { openTrainingMediaUrl } from '@/lib/trainingMediaUrl';

const DISABILITY_COLORS = {
  'PD (肢體殘障)': 'bg-blue-100 text-blue-700 border-blue-200',
  'ASD (自閉症譜系)': 'bg-purple-100 text-purple-700 border-purple-200',
  'ADHD (專注力不足/過度活躍症)': 'bg-orange-100 text-orange-700 border-orange-200',
  '輕度智障': 'bg-green-100 text-green-700 border-green-200',
  '中度智障': 'bg-yellow-100 text-yellow-700 border-yellow-200',
  '嚴重智障': 'bg-red-100 text-red-700 border-red-200',
};

const ROLE_ACCESS = {
  principal: expandLegacyCategories(['basic', 'medical', 'pt', 'ot', 'st', 'social', 'academic', 'transport', 'game_therapy']),
  vice_principal: expandLegacyCategories(['basic', 'medical', 'pt', 'ot', 'st', 'social', 'academic', 'transport', 'game_therapy']),
  assistant_principal: expandLegacyCategories(['basic', 'medical', 'pt', 'ot', 'st', 'social', 'academic', 'transport', 'game_therapy']),
  class_teacher: expandLegacyCategories(['basic', 'medical', 'pt', 'ot', 'st', 'academic', 'transport', 'game_therapy']),
  subject_teacher: ['basic', 'medical', 'pt', 'ot', 'st', 'academic', 'subjects'],
  pt: ['basic', 'medical', 'pt', 'academic', 'play_therapy'],
  ot: ['basic', 'medical', 'ot', 'academic', 'play_therapy'],
  st: ['basic', 'medical', 'st', 'academic', 'play_therapy'],
  social_worker: ['basic', 'medical', 'social', 'emotion_therapy', 'behavior_therapy'],
  ta: ['basic', 'medical', 'academic', 'transport'],
  janitor: ['basic', 'transport'],
  subject_head: expandLegacyCategories(['basic', 'medical', 'pt', 'ot', 'st', 'academic', 'game_therapy', 'subjects']),
  admin: expandLegacyCategories(['basic', 'medical', 'pt', 'ot', 'st', 'social', 'academic', 'transport', 'behavior', 'game_therapy', 'subjects']),
};

export default function StudentProfile() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const studentId = params.get('id');
  const tabParam = params.get('tab');
  const openParam = params.get('open');
  const typeParam = params.get('type');
  const { allStudents } = useStudents();
  const originalStudent = allStudents.find(s => s.id === studentId);
  const [student, setStudent] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({});
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const effectiveStudent = student || originalStudent;
  const { currentRole, userName } = useDemoUser();
  const { user } = useAuth();
  const canUseAi = user?.profile?.can_use_ai !== false;
  const [chatOpen, setChatOpen] = useState(false);
  const [skillRatingType, setSkillRatingType] = useState(null);

  const { data: rolePermissionsDb = [] } = useQuery({
    queryKey: ['role_permissions'],
    queryFn: async () => {
      const { data, error } = await supabase.from('role_permissions').select('*');
      if (error) throw error;
      return data || [];
    }
  });

  const { data: studentGoals = [] } = useQuery({
    queryKey: ['student_goals', effectiveStudent?.id],
    queryFn: () => StudentGoal.filter({ student_id: effectiveStudent.id }),
    enabled: !!effectiveStudent?.id,
  });

  const { data: goalScores = [] } = useQuery({
    queryKey: ['student_goal_scores', effectiveStudent?.id],
    queryFn: () => StudentGoalScore.filter({ student_id: effectiveStudent.id }),
    enabled: !!effectiveStudent?.id,
  });

  const trainingItemIds = [...new Set((studentGoals || []).map((g) => g.training_item_id).filter(Boolean))];
  const { data: goalMedia = [] } = useQuery({
    queryKey: ['training_library_media', trainingItemIds.join(',')],
    queryFn: async () => {
      if (!trainingItemIds.length) return [];
      const { data, error } = await supabase
        .from('training_library_media')
        .select('id, training_item_id, file_name, storage_path, mime_type')
        .in('training_item_id', trainingItemIds)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: trainingItemIds.length > 0,
  });

  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState(LEGACY_TAB_REDIRECT[tabParam] || tabParam || 'overview');

  useEffect(() => {
    if (tabParam) setActiveTab(LEGACY_TAB_REDIRECT[tabParam] || tabParam);
  }, [tabParam]);

  const openMilestoneDialog = tabParam === 'milestones' && openParam === 'milestone';
  const openRatingDialog = tabParam === 'timeline' && openParam === 'rating';

  const [showAddGoal, setShowAddGoal] = useState(false);
  const [showScoreDialog, setShowScoreDialog] = useState(null);
  const [showEditGoal, setShowEditGoal] = useState(null);
  const [editGoalForm, setEditGoalForm] = useState({ custom_note: '', target_date: '', start_date: '' });
  const [scoreForm, setScoreForm] = useState({ score: 3, note: '', period: '' });
  const [scoreW5h1h, setScoreW5h1h] = useState(emptyW5h1hFields);
  const [scoreAiText, setScoreAiText] = useState('');
  const [scoreW5h1hError, setScoreW5h1hError] = useState('');
  const [scoreSubmitting, setScoreSubmitting] = useState(false);
  const aiFormMode = isAiFormValidateEnabled();
  const [addGoalForm, setAddGoalForm] = useState({ type: 'PT', stage: '', item_id: '', custom_note: '', target_date: '', start_date: '' });

  const { data: TRAINING_LIBRARY = [] } = useQuery({ queryKey: ['training_library'], queryFn: () => TrainingLibraryItem.list() });

  const { data: addGoalMediaCounts = {} } = useQuery({
    queryKey: ['training_library_media_counts', addGoalForm.type, addGoalForm.stage],
    queryFn: async () => {
      const items = getLibraryItemsForLanguage(TRAINING_LIBRARY, addGoalForm.type, getTrainingLibraryLanguage())
        .filter((i) => i.stage === addGoalForm.stage);
      const ids = items.map((i) => i.id);
      if (!ids.length) return {};
      const { data, error } = await supabase
        .from('training_library_media')
        .select('training_item_id')
        .in('training_item_id', ids);
      if (error) throw error;
      return (data || []).reduce((acc, m) => {
        acc[m.training_item_id] = (acc[m.training_item_id] || 0) + 1;
        return acc;
      }, {});
    },
    enabled: showAddGoal && !!addGoalForm.stage,
  });

  const updateStudentFieldMutation = useMutation({
    mutationFn: ({ field, value }) => Student.update(effectiveStudent.id, { [field]: value }),
    onSuccess: () => {
      setStudent(null);
      queryClient.invalidateQueries({ queryKey: ['students'] });
    }
  });

  const addGoalMutation = useMutation({
    mutationFn: (newGoal) => StudentGoal.create(newGoal),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student_goals'] })
  });

  const updateGoalMutation = useMutation({
    mutationFn: ({ id, fields }) => StudentGoal.update(id, fields),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student_goals'] })
  });

  const deleteGoalMutation = useMutation({
    mutationFn: (id) => StudentGoal.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student_goals'] })
  });

  const submitScoreMutation = useMutation({
    mutationFn: (newScore) => StudentGoalScore.create(newScore),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student_goal_scores'] })
  });

  const getAccessibleCategories = () => {
    const roleRow = rolePermissionsDb.find(r => r.role === currentRole);
    if (roleRow && roleRow.permissions) {
      const cats = Object.entries(roleRow.permissions)
        .filter(([key, perm]) => perm[0] === 1)
        .map(([key]) => key);
      return expandLegacyCategories(cats);
    }
    return ROLE_ACCESS[currentRole] || ROLE_ACCESS.ta;
  };

  const getCanEdit = () => {
    const roleRow = rolePermissionsDb.find(r => r.role === currentRole);
    if (roleRow && roleRow.permissions) {
      return Object.values(roleRow.permissions).some(perm => perm[1] === 1);
    }
    return ['class_teacher', 'subject_teacher', 'pt', 'ot', 'st', 'social_worker', 'admin', 'principal', 'vice_principal', 'assistant_principal'].includes(currentRole);
  };

  const accessibleCategories = getAccessibleCategories();
  const canEdit = getCanEdit();

  const canAccess = (cat) => accessibleCategories.includes(cat);
  const canEditCategory = (cat) => {
    const roleRow = rolePermissionsDb.find(r => r.role === currentRole);
    const permKeys = cat === 'play_therapy' ? ['play_therapy', 'game_therapy'] : [cat];
    if (roleRow && roleRow.permissions) {
      for (const key of permKeys) {
        if (roleRow.permissions[key]?.[1] === 1) return true;
      }
      if (roleRow.permissions[cat] !== undefined) return false;
    }
    const defaultEditable = {
      pt: ['admin', 'principal', 'vice_principal', 'assistant_principal', 'pt'],
      ot: ['admin', 'principal', 'vice_principal', 'assistant_principal', 'ot'],
      st: ['admin', 'principal', 'vice_principal', 'assistant_principal', 'st'],
      basic: ['class_teacher', 'subject_head', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
      medical: ['class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
      social: ['social_worker', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
      academic: ['class_teacher', 'subject_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
      transport: ['class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
      learning: ['class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
      ...Object.fromEntries(EXTENDED_THERAPY_TABS.map((t) => [t.permKey, t.canEditRoles])),
      game_therapy: ['class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
    };
    for (const key of permKeys) {
      if ((defaultEditable[key] || ['admin']).includes(currentRole)) return true;
    }
    return false;
  };
  const canEditSkillRating = (type) => {
    if (['admin', 'principal', 'vice_principal', 'assistant_principal'].includes(currentRole)) return true;
    if (type === 'PT' && currentRole === 'pt') return canEditCategory('pt');
    if (type === 'OT' && currentRole === 'ot') return canEditCategory('ot');
    if (type === 'ST' && currentRole === 'st') return canEditCategory('st');
    return false;
  };
  const startEdit = () => {
    setEditData({ ...effectiveStudent });
    setIsEditing(true);
    setSaved(false);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditData({});
  };

  const saveEdit = async () => {
    try {
      const { id, created_date, updated_date, age, student_id, ...fields } = editData;
      const updated = await Student.update(id, fields);
      setStudent({ ...updated });
      setIsEditing(false);
      setEditData({});
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      console.error(e);
      alert('儲存失敗：' + e.message);
    }
  };

  const set = (field, value) => setEditData(prev => ({ ...prev, [field]: value }));
  const toggleDisability = (d) => {
    const cur = editData.disability_types || [];
    set('disability_types', cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d]);
  };
  const toggleRehab = (f) => {
    const cur = editData.weekly_rehab_focus || [];
    set('weekly_rehab_focus', cur.includes(f) ? cur.filter(x => x !== f) : [...cur, f]);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `student-photos/${effectiveStudent.id}-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('documents').upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('documents').getPublicUrl(path);
      set('photo_url', urlData.publicUrl);
    } catch (err) {
      console.error('Upload failed:', err);
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (!effectiveStudent) return <div className="p-8 text-center text-muted-foreground">{studentId ? '載入中...' : '找不到學生資料，請從學生列表進入'}</div>;
  const data = isEditing ? editData : effectiveStudent;
  const mediaByTrainingItemId = (goalMedia || []).reduce((acc, m) => {
    if (!acc[m.training_item_id]) acc[m.training_item_id] = [];
    acc[m.training_item_id].push(m);
    return acc;
  }, {});

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-5">
      {/* Back + Header */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" className="mt-1" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative group">
              <img src={data.photo_url || '/placeholder-avatar.png'} alt={data.name_zh} className="w-16 h-16 rounded-full border-2 border-border object-cover" />
              {isEditing && canEditCategory('basic') && (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="absolute inset-0 w-16 h-16 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    {uploading
                      ? <Loader2 className="w-5 h-5 text-white animate-spin" />
                      : <Camera className="w-5 h-5 text-white" />}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </>
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold">{data.name_zh}</h1>
                <span className="text-muted-foreground text-sm">({data.name_en})</span>
                {data.dietary_alert && (
                  <Badge className="bg-red-600 text-white gap-1">
                    <AlertTriangle className="w-3 h-3" /> 個別學生飲食禁忌
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground text-sm">{data.student_id} · {data.class_name}班 · {data.gender} · {data.nationality}</p>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {data.disability_types?.map(d => (
                  <span key={d} className={`text-xs px-2 py-0.5 rounded-full border font-medium ${DISABILITY_COLORS[d] || ''}`}>
                    {d}
                  </span>
                ))}
              </div>
            </div>
            {/* Edit / Save / Cancel buttons */}
            {canEdit && (
              <div className="flex gap-2 ml-auto">
                {!isEditing ? (
                  <Button onClick={startEdit} variant="outline" className="gap-2">
                    <Edit className="w-4 h-4" /> 編輯
                  </Button>
                ) : (
                  <>
                    <Button onClick={saveEdit} className="gap-2 bg-green-600 hover:bg-green-700">
                      <Save className="w-4 h-4" /> 儲存
                    </Button>
                    <Button onClick={cancelEdit} variant="outline" className="gap-2 text-muted-foreground">
                      <X className="w-4 h-4" /> 取消
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saved confirmation */}
      {saved && (
        <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-2 text-sm text-green-700 flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> 學生資料已成功儲存
        </div>
      )}

      {/* Edit mode banner */}
      {isEditing && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg px-4 py-2 text-sm text-amber-700 flex items-center gap-2">
          <Edit className="w-4 h-4" /> 正在編輯模式 · 修改後請點擊「儲存」確認更改
        </div>
      )}

      {/* Role-based access warning */}
      {!isEditing && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 text-xs text-blue-700">
          當前角色視圖 · 僅顯示您有權限查看的資料類別
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap h-auto gap-1 bg-muted p-1">
          <TabsTrigger value="overview">總覽</TabsTrigger>
          <TabsTrigger value="personal">個人資料</TabsTrigger>
          {canAccess('medical') && <TabsTrigger value="medical">醫療記錄</TabsTrigger>}
          {canAccess('pt') && <TabsTrigger value="pt">PT 物理治療</TabsTrigger>}
          {canAccess('ot') && <TabsTrigger value="ot">OT 職業治療</TabsTrigger>}
          {canAccess('st') && <TabsTrigger value="st">ST 言語治療</TabsTrigger>}
          {EXTENDED_THERAPY_TABS.filter((t) => canAccess(t.permKey)).map((t) => (
            <TabsTrigger key={t.tabValue} value={t.tabValue}>{t.label}</TabsTrigger>
          ))}
          {canAccess('social') && <TabsTrigger value="social">社工</TabsTrigger>}
          {canAccess('academic') && <TabsTrigger value="academic">學業行為</TabsTrigger>}
          {canAccess('transport') && <TabsTrigger value="transport">交通安全</TabsTrigger>}
          {canAccess('learning') && <TabsTrigger value="milestones">里程碑</TabsTrigger>}
          {canAccess('learning') && <TabsTrigger value="timeline">成長軌跡</TabsTrigger>}
          {canUseAi && effectiveStudent && (
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-3 gap-1.5 shrink-0 text-sm font-medium"
                    onClick={() => setChatOpen(true)}
                    aria-label="當前學生 Chatbot"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Chatbot
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">當前學生 Chatbot</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="space-y-4 mt-4">
          {/* Weekly rehab focus */}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">本週復康重點</CardTitle></CardHeader>
            <CardContent>
              {isEditing && canEditCategory('academic') ? (
                <div className="flex flex-wrap gap-2">
                  {Object.keys(REHAB_ICONS).map(f => (
                    <button key={f} onClick={() => toggleRehab(f)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm transition-all ${
                        (editData.weekly_rehab_focus || []).includes(f)
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-card border-border hover:bg-muted'
                      }`}>
                      <span>{REHAB_ICONS[f]}</span> {f}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {(data.weekly_rehab_focus || []).map(f => (
                    <div key={f} className="flex items-center gap-2 bg-primary/10 rounded-lg px-3 py-2">
                      <span className="text-2xl">{REHAB_ICONS[f] || '🎯'}</span>
                      <span className="text-sm font-medium text-primary">{f}</span>
                    </div>
                  ))}
                  {(!data.weekly_rehab_focus || data.weekly_rehab_focus.length === 0) && <p className="text-sm text-muted-foreground">無記錄</p>}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Award className="w-4 h-4" /> 能力維度評分</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {['PT', 'OT', 'ST'].filter((t) => canAccess(t.toLowerCase())).map((type) => (
                <Button
                  key={type}
                  size="sm"
                  variant="outline"
                  className="text-xs"
                  onClick={() => setSkillRatingType(type)}
                >
                  {type} 能力維度評分
                </Button>
              ))}
            </CardContent>
          </Card>

          {/* Basic info edit fields - only shown in edit mode */}
          {isEditing && canEditCategory('basic') && (
            <Card className="border-amber-200 bg-amber-50/30">
              <CardHeader className="pb-2"><CardTitle className="text-base text-amber-700">基本資料</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <EditField label="中文姓名" value={editData.name_zh} onChange={v => set('name_zh', v)} />
                <EditField label="英文姓名" value={editData.name_en} onChange={v => set('name_en', v)} />
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">班別</label>
                  <Select value={editData.class_name} onValueChange={v => set('class_name', v)}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CLASSES.map(c => <SelectItem key={c} value={c}>{c}班</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">性別</label>
                  <Select value={editData.gender} onValueChange={v => set('gender', v)}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="男">男</SelectItem>
                      <SelectItem value="女">女</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">國籍</label>
                  <Select value={editData.nationality} onValueChange={v => set('nationality', v)}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="華語">華語</SelectItem>
                      <SelectItem value="非華語">非華語</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">殘障類型（可多選）</label>
                  <div className="flex flex-wrap gap-2">
                    {DISABILITY_TYPES.map(d => (
                      <button key={d} onClick={() => toggleDisability(d)}
                        className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-all ${
                          (editData.disability_types || []).includes(d)
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-card border-border hover:bg-muted'
                        }`}>
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Goal Progress Summary */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Target className="w-4 h-4" /> 訓練目標總覽
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {buildOverviewTherapyRows().filter(t => canAccess(t.access)).map(t => {
                  const typeGoals = studentGoals.filter(g => g.type === t.type || (t.type === '遊戲治療' && g.type === '班主任訓練'));
                  const activeCount = typeGoals.filter(g => g.status === '進行中').length;
                  const achievedCount = typeGoals.filter(g => g.status === '已達成').length;
                  const typeGoalIds = new Set(typeGoals.map(g => g.id));
                  const latestGoal = [...typeGoals].sort((a, b) => (b.assigned_date || b.created_date || '').localeCompare(a.assigned_date || a.created_date || ''))[0] || null;
                  const latestScore = latestGoal ? goalScores.filter(s => s.student_goal_id === latestGoal.id).sort((a, b) => (b.score_date || b.created_date || '').localeCompare(a.score_date || a.created_date || ''))[0] || null : null;


                  return (
                    <div key={t.type} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                      <div className={`w-2.5 h-2.5 rounded-full ${t.color} flex-shrink-0 mt-0.5`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-medium ${t.textColor}`}>{t.label}</span>
                          {typeGoals.length > 0 && (
                            <span className="text-xs text-muted-foreground">
                              {activeCount > 0 && <span className="text-amber-600">{activeCount} 進行中</span>}
                              {activeCount > 0 && achievedCount > 0 && ' · '}
                              {achievedCount > 0 && <span className="text-green-600">{achievedCount} 已達成</span>}
                            </span>
                          )}
                        </div>
                        {(effectiveStudent?.[t.goalField] || (t.goalField === 'play_therapy_goals' ? effectiveStudent?.game_therapy_goals : null)) && (
                          <p className="text-xs mt-0.5 truncate">{effectiveStudent[t.goalField] || effectiveStudent?.game_therapy_goals}</p>
                        )}
                        {latestScore ? (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">最新評分：{latestGoal.title}</p>
                        ) : latestGoal ? (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">最新目標：{latestGoal.title}</p>
                        ) : !(effectiveStudent?.[t.goalField] || (t.goalField === 'play_therapy_goals' && effectiveStudent?.game_therapy_goals)) ? (
                          <p className="text-xs text-muted-foreground mt-0.5">尚無目標</p>
                        ) : null}
                      </div>
                      <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                        {latestScore ? (
                          <>
                            <div className="flex items-center gap-1.5">
                              <div className="flex gap-0.5">
                                {[1,2,3,4,5].map(s => (
                                  <div key={s} className={`w-1.5 h-3 rounded-sm ${s <= latestScore.score ? t.color : 'bg-muted'}`} />
                                ))}
                              </div>
                              <span className="text-xs font-medium">{latestScore.score}/5</span>
                            </div>
                            <span className="text-[10px] text-muted-foreground">{SCORE_LABELS[latestScore.score]} · {latestScore.score_date}</span>
                          </>
                        ) : latestGoal ? (
                          <span className="text-xs text-muted-foreground">未評分</span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

        </TabsContent>

        {/* Personal Info */}
        <TabsContent value="personal" className="mt-4">
          <PersonalInfo data={data} isEditing={isEditing && canEditCategory('basic')} set={set} />
        </TabsContent>


        {/* Medical */}
        {canAccess('medical') && (
          <TabsContent value="medical" className="mt-4">
            <MedicalRecord data={data} isEditing={isEditing && canEditCategory('medical')} set={set} />
          </TabsContent>
        )}

        {/* PT */}
        {canAccess('pt') && (
          <TabsContent value="pt" className="mt-4 space-y-5">
            <TherapySection type="PT" student={data} color="green" goals={studentGoals.filter(g => g.type === 'PT')} scores={goalScores} canEdit={canEditCategory('pt')}
              mediaByTrainingItemId={mediaByTrainingItemId}
              overallGoal={effectiveStudent?.pt_goals || ''}
              onOverallGoalSave={(v) => updateStudentFieldMutation.mutate({ field: 'pt_goals', value: v })}
              onAddGoal={() => { setAddGoalForm({ type: 'PT', stage: '', item_id: '', custom_note: '', target_date: '', start_date: '' }); setShowAddGoal(true); }}
              onEditGoal={(goal) => { setShowEditGoal(goal.id); setEditGoalForm({ custom_note: goal.custom_note || '', target_date: goal.target_date || '', start_date: goal.start_date || '' }); }}
              onScoreGoal={(goalId) => { setShowScoreDialog(goalId); setScoreForm({ score: 3, note: '', period: '' }); }}
              onStatusChange={(goalId, status) => updateGoalMutation.mutate({ id: goalId, fields: { status } })}
              onDeleteGoal={(goalId) => deleteGoalMutation.mutate(goalId)}
              />
          </TabsContent>
        )}

        {/* OT */}
        {canAccess('ot') && (
          <TabsContent value="ot" className="mt-4 space-y-5">
            <TherapySection type="OT" student={data} color="purple" goals={studentGoals.filter(g => g.type === 'OT')} scores={goalScores} canEdit={canEditCategory('ot')}
              mediaByTrainingItemId={mediaByTrainingItemId}
              overallGoal={effectiveStudent?.ot_goals || ''}
              onOverallGoalSave={(v) => updateStudentFieldMutation.mutate({ field: 'ot_goals', value: v })}
              onAddGoal={() => { setAddGoalForm({ type: 'OT', stage: '', item_id: '', custom_note: '', target_date: '', start_date: '' }); setShowAddGoal(true); }}
              onEditGoal={(goal) => { setShowEditGoal(goal.id); setEditGoalForm({ custom_note: goal.custom_note || '', target_date: goal.target_date || '', start_date: goal.start_date || '' }); }}
              onScoreGoal={(goalId) => { setShowScoreDialog(goalId); setScoreForm({ score: 3, note: '', period: '' }); }}
              onStatusChange={(goalId, status) => updateGoalMutation.mutate({ id: goalId, fields: { status } })}
              onDeleteGoal={(goalId) => deleteGoalMutation.mutate(goalId)}
              />
          </TabsContent>
        )}

        {/* ST */}
        {canAccess('st') && (
          <TabsContent value="st" className="mt-4 space-y-5">
            <TherapySection type="ST" student={data} color="orange" goals={studentGoals.filter(g => g.type === 'ST')} scores={goalScores} canEdit={canEditCategory('st')}
              mediaByTrainingItemId={mediaByTrainingItemId}
              overallGoal={effectiveStudent?.st_goals || ''}
              onOverallGoalSave={(v) => updateStudentFieldMutation.mutate({ field: 'st_goals', value: v })}
              onAddGoal={() => { setAddGoalForm({ type: 'ST', stage: '', item_id: '', custom_note: '', target_date: '', start_date: '' }); setShowAddGoal(true); }}
              onEditGoal={(goal) => { setShowEditGoal(goal.id); setEditGoalForm({ custom_note: goal.custom_note || '', target_date: goal.target_date || '', start_date: goal.start_date || '' }); }}
              onScoreGoal={(goalId) => { setShowScoreDialog(goalId); setScoreForm({ score: 3, note: '', period: '' }); }}
              onStatusChange={(goalId, status) => updateGoalMutation.mutate({ id: goalId, fields: { status } })}
              onDeleteGoal={(goalId) => deleteGoalMutation.mutate(goalId)}
              />
          </TabsContent>
        )}

        {EXTENDED_THERAPY_TABS.filter((tab) => canAccess(tab.permKey)).map((tab) => (
          <TabsContent key={tab.tabValue} value={tab.tabValue} className="mt-4 space-y-5">
            <TherapySection
              type={tab.type}
              student={data}
              color={tab.color}
              goals={studentGoals.filter(g => g.type === tab.type || (tab.type === '遊戲治療' && g.type === '班主任訓練'))}
              scores={goalScores}
              mediaByTrainingItemId={mediaByTrainingItemId}
              canEdit={canEditCategory(tab.permKey)}
              overallGoal={effectiveStudent?.[tab.goalField] || (tab.goalField === 'play_therapy_goals' ? effectiveStudent?.game_therapy_goals : '') || ''}
              onOverallGoalSave={(v) => updateStudentFieldMutation.mutate({ field: tab.goalField, value: v })}
              onAddGoal={() => { setAddGoalForm({ type: tab.type, stage: '', item_id: '', custom_note: '', target_date: '', start_date: '' }); setShowAddGoal(true); }}
              onEditGoal={(goal) => { setShowEditGoal(goal.id); setEditGoalForm({ custom_note: goal.custom_note || '', target_date: goal.target_date || '', start_date: goal.start_date || '' }); }}
              onScoreGoal={(goalId) => { setShowScoreDialog(goalId); setScoreForm({ score: 3, note: '', period: '' }); }}
              onStatusChange={(goalId, status) => updateGoalMutation.mutate({ id: goalId, fields: { status } })}
              onDeleteGoal={(goalId) => deleteGoalMutation.mutate(goalId)}
            />
          </TabsContent>
        ))}

        {/* Social Work */}
        {canAccess('social') && (
          <TabsContent value="social" className="mt-4">
            <Card>
              <CardHeader><CardTitle className="text-base">家庭與社工資料</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {isEditing && canEditCategory('social') ? (
                  <div className="space-y-3">
                    <EditField label="家庭背景" value={editData.family_background} onChange={v => set('family_background', v)} multiline />
                    <EditField label="社工備註" value={editData.social_worker_notes} onChange={v => set('social_worker_notes', v)} multiline />
                  </div>
                ) : (
                  <>
                    <InfoRow label="家庭背景" value={data.family_background || '無記錄'} />
                    <InfoRow label="社工備註" value={data.social_worker_notes || '無記錄'} />
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Academic */}
        {canAccess('academic') && (
          <TabsContent value="academic" className="mt-4">
            <Card>
              <CardHeader><CardTitle className="text-base">學業與行為</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {isEditing && canEditCategory('academic') ? (
                  <div className="space-y-3">
                    <EditField label="學業水平" value={editData.academic_level} onChange={v => set('academic_level', v)} />
                    <EditField label="座位需求" value={editData.seating_requirement} onChange={v => set('seating_requirement', v)} />
                    <EditField label="行為備註" value={editData.behavior_notes} onChange={v => set('behavior_notes', v)} multiline />
                  </div>
                ) : (
                  <>
                    <InfoRow label="學業水平" value={data.academic_level || '無記錄'} />
                    <InfoRow label="座位需求" value={data.seating_requirement || '無記錄'} />
                    <InfoRow label="行為備註" value={data.behavior_notes || '無記錄'} />
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Transport */}
        {canAccess('transport') && (
          <TabsContent value="transport" className="mt-4">
            <Card>
              <CardHeader><CardTitle className="text-base">交通與安全</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {isEditing && canEditCategory('transport') ? (
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">交通方式</label>
                      <Select value={editData.transport_mode} onValueChange={v => set('transport_mode', v)}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {['校巴', '家長接送', '復康巴士', '自行上學'].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <EditField label="行動輔具" value={editData.mobility_aids} onChange={v => set('mobility_aids', v)} />
                    <div className="flex items-center gap-2">
                      <input type="checkbox" id="wheelchair" checked={!!editData.wheelchair} onChange={e => set('wheelchair', e.target.checked)} className="w-4 h-4" />
                      <label htmlFor="wheelchair" className="text-sm font-medium">使用輪椅</label>
                    </div>
                    <EditField label="交通備註" value={editData.transport_notes} onChange={v => set('transport_notes', v)} />
                  </div>
                ) : (
                  <>
                    <InfoRow label="交通方式" value={data.transport_mode} />
                    <InfoRow label="行動輔具" value={data.mobility_aids || '無'} />
                    <InfoRow label="使用輪椅" value={data.wheelchair ? '是' : '否'} />
                    <InfoRow label="交通備註" value={data.transport_notes || '無記錄'} />
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Milestones */}
        {canAccess('learning') && (
          <TabsContent value="milestones" className="mt-4">
            <MilestoneTracker
              studentId={data.id}
              studentName={data.name_zh}
              initialOpen={openMilestoneDialog}
            />
          </TabsContent>
        )}

        {/* Timeline */}
        {canAccess('learning') && (
          <TabsContent value="timeline" className="mt-4">
            <TimelineView
              student={data}
              editableTypes={['pt', 'ot', 'st', ...EXTENDED_THERAPY_TABS.map((t) => t.permKey)].filter(c => canEditCategory(c))}
              initialOpenRating={openRatingDialog}
              initialRatingType={typeParam}
            />
          </TabsContent>
        )}
      </Tabs>

      {canUseAi && effectiveStudent && (
        <StudentChatPanel
          open={chatOpen}
          onOpenChange={setChatOpen}
          student={effectiveStudent}
        />
      )}

      <SkillRatingDialog
        open={!!skillRatingType}
        onOpenChange={(v) => !v && setSkillRatingType(null)}
        student={effectiveStudent}
        therapyType={skillRatingType}
        canEdit={skillRatingType ? canEditSkillRating(skillRatingType) : false}
      />

      {/* Add Goal Dialog */}
      <Dialog open={showAddGoal} onOpenChange={v => !v && setShowAddGoal(false)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>為 {effectiveStudent?.name_zh} 新增目標</DialogTitle></DialogHeader>
          {(() => {
            const libraryOfType = getLibraryItemsForLanguage(
              TRAINING_LIBRARY,
              addGoalForm.type,
              getTrainingLibraryLanguage(),
            );
            const stagesOfType = [...new Set(libraryOfType.map(i => i.stage))];
            const itemsOfStage = libraryOfType.filter(i => i.stage === addGoalForm.stage);
            return (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">訓練類型</label>
                  <Select value={addGoalForm.type} onValueChange={v => setAddGoalForm(p => ({ ...p, type: v, stage: '', item_id: '' }))}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ALL_GOAL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">發展階段</label>
                  <Select value={addGoalForm.stage} onValueChange={v => setAddGoalForm(p => ({ ...p, stage: v, item_id: '' }))}>
                    <SelectTrigger className="h-9"><SelectValue placeholder="請選擇階段" /></SelectTrigger>
                    <SelectContent>
                      {stagesOfType.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {addGoalForm.stage && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">訓練項目</label>
                    <Select value={addGoalForm.item_id} onValueChange={v => setAddGoalForm(p => ({ ...p, item_id: v }))}>
                      <SelectTrigger className="h-9"><SelectValue placeholder="請選擇項目" /></SelectTrigger>
                      <SelectContent>
                        {itemsOfStage.map(i => {
                          const mediaCount = addGoalMediaCounts[i.id] || 0;
                          return (
                            <SelectItem key={i.id} value={i.id}>
                              {i.category ? `[${i.category}] ` : ''}{i.title}
                              {mediaCount > 0 ? ` · 📎 ${mediaCount}` : ''}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    {addGoalForm.item_id && (() => {
                      const item = itemsOfStage.find(i => i.id === addGoalForm.item_id)
                        || TRAINING_LIBRARY.find(i => i.id === addGoalForm.item_id);
                      const mediaCount = addGoalMediaCounts[addGoalForm.item_id] || 0;
                      return (
                        <>
                          {item?.description && (
                            <p className="text-xs text-muted-foreground mt-1 bg-muted/50 rounded p-2">{item.description}</p>
                          )}
                          {mediaCount > 0 && (
                            <p className="text-xs text-primary mt-1">此項目含 {mediaCount} 個媒體附件</p>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">個別化備註</label>
                  <Textarea value={addGoalForm.custom_note} onChange={e => setAddGoalForm(p => ({ ...p, custom_note: e.target.value }))} placeholder="針對此學生的特別說明（可選）" className="min-h-[60px] text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">開始日期</label>
                    <Input type="date" value={addGoalForm.start_date} onChange={e => setAddGoalForm(p => ({ ...p, start_date: e.target.value }))} className="h-9" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">預期達成日期</label>
                    <Input type="date" value={addGoalForm.target_date} onChange={e => setAddGoalForm(p => ({ ...p, target_date: e.target.value }))} className="h-9" />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setShowAddGoal(false)}>取消</Button>
                  <Button onClick={() => {
                    const item = TRAINING_LIBRARY.find(i => i.id === addGoalForm.item_id);
                    if (!item) return;
                    addGoalMutation.mutate({
                      student_id: effectiveStudent.id, training_item_id: item.id, type: item.type, stage: item.stage, category: item.category, title: item.title,
                      custom_note: addGoalForm.custom_note, assigned_by: userName, assigned_date: new Date().toISOString().split('T')[0],
                      start_date: addGoalForm.start_date || null, target_date: addGoalForm.target_date || null, status: '進行中',
                    });
                    setShowAddGoal(false);
                    setAddGoalForm({ type: 'PT', stage: '', item_id: '', custom_note: '', target_date: '', start_date: '' });
                  }} disabled={!addGoalForm.item_id}>新增目標</Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Edit Goal Dialog */}
      <Dialog open={!!showEditGoal} onOpenChange={v => !v && setShowEditGoal(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>編輯目標</DialogTitle>
            {showEditGoal && <p className="text-sm text-muted-foreground">{studentGoals.find(g => g.id === showEditGoal)?.title}</p>}
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">個別化備註</label>
              <Textarea value={editGoalForm.custom_note} onChange={e => setEditGoalForm(p => ({ ...p, custom_note: e.target.value }))} placeholder="針對此學生的特別說明" className="min-h-[70px] text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">開始日期</label>
                <Input type="date" value={editGoalForm.start_date} onChange={e => setEditGoalForm(p => ({ ...p, start_date: e.target.value }))} className="h-9" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">預期達成日期</label>
                <Input type="date" value={editGoalForm.target_date} onChange={e => setEditGoalForm(p => ({ ...p, target_date: e.target.value }))} className="h-9" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowEditGoal(null)}>取消</Button>
              <Button onClick={() => { updateGoalMutation.mutate({ id: showEditGoal, fields: { custom_note: editGoalForm.custom_note, start_date: editGoalForm.start_date || null, target_date: editGoalForm.target_date || null } }); setShowEditGoal(null); }}>
                儲存變更
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Score Dialog */}
      <Dialog open={!!showScoreDialog} onOpenChange={v => !v && (setShowScoreDialog(null), setScoreW5h1h(emptyW5h1hFields()), setScoreAiText(''), setScoreW5h1hError(''))}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>新增評分</DialogTitle>
            {showScoreDialog && <p className="text-sm text-muted-foreground">{studentGoals.find(g => g.id === showScoreDialog)?.title}</p>}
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
              <div className="flex flex-wrap gap-1.5 mb-2">
                {(() => {
                  const now = new Date();
                  const options = [];
                  for (let i = 0; i < 6; i++) {
                    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
                    options.push(d.toLocaleDateString('zh-HK', { year: 'numeric', month: 'long' }));
                  }
                  return options.map(m => (
                    <button key={m} type="button" onClick={() => setScoreForm(p => ({ ...p, period: m }))}
                      className={`px-2 py-1 text-xs rounded-md border transition-colors ${scoreForm.period === m ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted border-border'}`}>
                      {m}
                    </button>
                  ));
                })()}
              </div>
              <Input value={scoreForm.period} onChange={e => setScoreForm(p => ({ ...p, period: e.target.value }))} placeholder="或自行輸入，如：2026年第一學期" className="h-9 text-sm" />
            </div>
            <FiveWOneHInput
              aiMode={aiFormMode}
              fields={scoreW5h1h}
              onFieldsChange={setScoreW5h1h}
              aiText={scoreAiText}
              onAiTextChange={setScoreAiText}
              context={showScoreDialog ? `新增評分：${studentGoals.find(g => g.id === showScoreDialog)?.title || ''}` : ''}
              validationMessage={scoreW5h1hError}
              onValidationMessageChange={setScoreW5h1hError}
              aiTextLabel="備註"
              aiTextPlaceholder="簡短說明進展情況，須涵蓋 5W1H…"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setShowScoreDialog(null); setScoreW5h1h(emptyW5h1hFields()); setScoreAiText(''); setScoreW5h1hError(''); }}>取消</Button>
              <Button disabled={scoreSubmitting} onClick={async () => {
                const goal = studentGoals.find(g => g.id === showScoreDialog);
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
                  const { w5h1h, text } = buildW5h1hPayload({ aiMode: aiFormMode, fields: scoreW5h1h, aiText: scoreAiText });
                  submitScoreMutation.mutate({
                    student_goal_id: showScoreDialog, student_id: effectiveStudent.id, type: goal.type, title: goal.title,
                    score: scoreForm.score, note: text, w5h1h, scored_by: userName, scored_by_role: currentRole,
                    score_date: new Date().toISOString().split('T')[0],
                    period: scoreForm.period || new Date().toLocaleDateString('zh-HK', { year: 'numeric', month: 'long' }),
                  });
                  setShowScoreDialog(null);
                  setScoreForm({ score: 3, note: '', period: '' });
                  setScoreW5h1h(emptyW5h1hFields());
                  setScoreAiText('');
                } finally {
                  setScoreSubmitting(false);
                }
              }}>
                <Star className="w-4 h-4 mr-1.5" /> {scoreSubmitting ? '驗證中...' : '提交評分'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}

function InfoRow({ label, value, alert }) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 pb-3 border-b last:border-0 last:pb-0 ${alert ? 'text-red-700' : ''}`}>
      <span className="text-sm font-medium text-muted-foreground w-28 flex-shrink-0">{label}</span>
      <span className={`text-sm ${alert ? 'text-red-700 font-medium' : 'text-foreground'}`}>{value || '—'}</span>
    </div>
  );
}

function EditField({ label, value, onChange, multiline = false }) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground mb-1 block">{label}</label>
      {multiline ? (
        <Textarea value={value || ''} onChange={e => onChange(e.target.value)} className="text-sm min-h-[70px]" />
      ) : (
        <Input value={value || ''} onChange={e => onChange(e.target.value)} className="h-9 text-sm" />
      )}
    </div>
  );
}


const SCORE_LABELS = { 1: '未達標', 2: '初步嘗試', 3: '持續進展', 4: '基本達成', 5: '完全達成' };

const THERAPY_BADGE_COLORS = { green: 'bg-green-100 text-green-800 border border-green-300', purple: 'bg-purple-100 text-purple-800 border border-purple-300', orange: 'bg-orange-100 text-orange-800 border border-orange-300', blue: 'bg-blue-100 text-blue-800 border border-blue-300' };
const THERAPY_BORDER_COLORS = { green: 'border-l-green-500', purple: 'border-l-purple-500', orange: 'border-l-orange-500', blue: 'border-l-blue-500' };
const THERAPY_TITLE_COLORS = { green: 'text-green-600', purple: 'text-purple-600', orange: 'text-orange-600', blue: 'text-blue-600' };
const THERAPY_SCORE_COLORS = { green: 'bg-green-500', purple: 'bg-purple-500', orange: 'bg-orange-500', blue: 'bg-blue-500' };

const STATUS_CONFIG = {
  '進行中': { icon: Clock, className: 'bg-amber-100 text-amber-800 border border-amber-400 px-1.5 py-0.5 rounded-full', label: '進行中' },
  '已達成': { icon: CheckCircle, className: 'bg-green-100 text-green-800 border border-green-400 px-1.5 py-0.5 rounded-full', label: '已達成' },
  '暫停': { icon: Pause, className: 'bg-gray-100 text-gray-700 border border-gray-400 px-1.5 py-0.5 rounded-full', label: '暫停' },
};

function GoalStatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG['進行中'];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${cfg.className}`}>
      <Icon className="w-3 h-3" /> {cfg.label}
    </span>
  );
}

function TherapySection({ type, student, color, goals = [], scores = [], canEdit = false, onAddGoal, onEditGoal, onScoreGoal, onStatusChange, onDeleteGoal, overallGoal = '', onOverallGoalSave = null, mediaByTrainingItemId = {} }) {
  const [expandedGoal, setExpandedGoal] = useState(null);
  const [editingOverall, setEditingOverall] = useState(false);
  const [overallDraft, setOverallDraft] = useState(overallGoal);
  const [detailGoal, setDetailGoal] = useState(null);

  React.useEffect(() => {
    if (!editingOverall) setOverallDraft(overallGoal);
  }, [overallGoal, editingOverall]);
  const typeScores = scores.filter(s => s.type === type);
  const getGoalScores = (goalId) => typeScores.filter(s => s.student_goal_id === goalId).sort((a, b) => (b.created_date || b.score_date || '').localeCompare(a.created_date || a.score_date || ''));
  const getLatestScore = (goalId) => getGoalScores(goalId)[0];

  return (
    <div className="space-y-5">
      {/* ── Overall Goal Summary ── */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className={`text-sm ${THERAPY_TITLE_COLORS[color] || ''}`}>共享備註</CardTitle>
          {canEdit && !editingOverall && (
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => { setOverallDraft(overallGoal); setEditingOverall(true); }}>
              <Edit className="w-3.5 h-3.5" />
            </Button>
          )}
        </CardHeader>
        <CardContent className="pt-0">
          {editingOverall ? (
            <div className="space-y-2">
              <Textarea value={overallDraft} onChange={e => setOverallDraft(e.target.value)} placeholder="輸入提醒或要點，快速共享情況..." className="min-h-[60px] text-sm" />
              <div className="flex gap-2 justify-end">
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditingOverall(false)}>取消</Button>
                <Button size="sm" className="h-7 text-xs" onClick={() => { onOverallGoalSave?.(overallDraft); setEditingOverall(false); }}>儲存</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{overallGoal || '尚未設定'}</p>
          )}
        </CardContent>
      </Card>

      {/* ── Section A: Goals ── */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className={`text-base ${THERAPY_TITLE_COLORS[color] || ''}`}>
            {type} 訓練目標
            <span className="text-muted-foreground font-normal ml-1.5">({goals.length})</span>
          </CardTitle>
          {canEdit && onAddGoal && (
            <Button size="sm" className="gap-1.5 h-8 text-xs" onClick={onAddGoal}>
              <Plus className="w-3.5 h-3.5" /> 新增目標
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {goals.length === 0 ? (
            <div className="px-4 pb-4 text-center py-8">
              <Target className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">尚無訓練目標</p>
              {canEdit && onAddGoal && (
                <Button size="sm" variant="outline" className="mt-3 gap-1.5 text-xs" onClick={onAddGoal}>
                  <Plus className="w-3.5 h-3.5" /> 新增第一個目標
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {goals.map(goal => {
                const latest = getLatestScore(goal.id);
                const goalScoreList = getGoalScores(goal.id);
                const isExpanded = expandedGoal === goal.id;

                return (
                  <div key={goal.id}>
                    {/* Compact goal row */}
                    <div className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => setExpandedGoal(isExpanded ? null : goal.id)}>
                      <div className={`w-1 self-stretch rounded-full ${THERAPY_SCORE_COLORS[color] || 'bg-primary'} flex-shrink-0`} />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <GoalStatusBadge status={goal.status} />
                          <span className={`text-xs px-1.5 py-0.5 rounded ${THERAPY_BADGE_COLORS[color] || 'bg-muted'}`}>{goal.stage}</span>
                        </div>
                        <p className="text-sm font-medium mt-0.5 truncate">{goal.title}</p>
                      </div>

                      {/* Score */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {latest ? (
                          <div className="flex items-center gap-1.5">
                            <div className="flex gap-0.5">
                              {[1,2,3,4,5].map(s => (
                                <div key={s} className={`w-1.5 h-3.5 rounded-sm ${s <= latest.score ? (THERAPY_SCORE_COLORS[color] || 'bg-primary') : 'bg-muted'}`} />
                              ))}
                            </div>
                            <span className="text-xs text-muted-foreground">{latest.score}/5</span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">未評分</span>
                        )}

                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={(e) => { e.stopPropagation(); setDetailGoal(goal); }}
                        >
                          Details
                        </Button>

                        {/* Action dropdown */}
                        {canEdit && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={e => e.stopPropagation()}>
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                              {onScoreGoal && (
                                <DropdownMenuItem onClick={() => onScoreGoal(goal.id)}>
                                  <Star className="w-3.5 h-3.5 mr-2" /> 新增評分
                                </DropdownMenuItem>
                              )}
                              {onEditGoal && (
                                <DropdownMenuItem onClick={() => onEditGoal(goal)}>
                                  <Edit className="w-3.5 h-3.5 mr-2" /> 編輯備註
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              {onStatusChange && goal.status === '進行中' && (
                                <DropdownMenuItem onClick={() => onStatusChange(goal.id, '已達成')} className="text-green-600">
                                  <CheckCircle className="w-3.5 h-3.5 mr-2" /> 標記達成
                                </DropdownMenuItem>
                              )}
                              {onStatusChange && goal.status === '進行中' && (
                                <DropdownMenuItem onClick={() => onStatusChange(goal.id, '暫停')}>
                                  <Pause className="w-3.5 h-3.5 mr-2" /> 暫停
                                </DropdownMenuItem>
                              )}
                              {onStatusChange && goal.status !== '進行中' && (
                                <DropdownMenuItem onClick={() => onStatusChange(goal.id, '進行中')}>
                                  <Clock className="w-3.5 h-3.5 mr-2" /> 重新啟動
                                </DropdownMenuItem>
                              )}
                              {onDeleteGoal && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => { if (confirm('確定要刪除此目標？')) onDeleteGoal(goal.id); }} className="text-destructive focus:text-destructive">
                                    <Trash2 className="w-3.5 h-3.5 mr-2" /> 刪除目標
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}

                        {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </div>
                    </div>

                    {/* Expanded: score history */}
                    {isExpanded && (
                      <div className="px-4 pb-4 ml-4 border-l-2 border-muted space-y-3">
                        {goal.custom_note && (
                          <p className="text-xs text-muted-foreground bg-muted/30 rounded p-2">{goal.custom_note}</p>
                        )}
                        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                          <span>指派：{goal.assigned_by}</span>
                          {goal.start_date && <span>開始：{goal.start_date}</span>}
                          {!goal.start_date && goal.assigned_date && <span>{goal.assigned_date}</span>}
                          {goal.target_date && <span>預期達成：{goal.target_date}</span>}
                        </div>

                        {goalScoreList.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium text-muted-foreground">評分記錄</p>
                            {goalScoreList.map(sc => (
                              <div key={sc.id} className="flex items-center gap-2 text-xs bg-muted/20 rounded px-2.5 py-1.5">
                                <div className="flex gap-0.5 flex-shrink-0">
                                  {[1,2,3,4,5].map(s => (
                                    <Star key={s} className={`w-3 h-3 ${s <= sc.score ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground/30'}`} />
                                  ))}
                                </div>
                                <span className="font-medium">{SCORE_LABELS[sc.score]}</span>
                                <span className="text-muted-foreground">{sc.period || sc.score_date}</span>
                                <span className="text-muted-foreground ml-auto">{sc.scored_by}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {goalScoreList.length === 0 && (
                          <p className="text-xs text-muted-foreground italic">尚無評分記錄</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!detailGoal} onOpenChange={(v) => !v && setDetailGoal(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>目標 Details</DialogTitle>
          </DialogHeader>
          {detailGoal && (
            <div className="space-y-3">
              <div className="text-sm">
                <p className="font-medium">{detailGoal.title}</p>
                <p className="text-muted-foreground mt-1">{detailGoal.stage}</p>
                {detailGoal.custom_note && <p className="text-xs mt-2">{detailGoal.custom_note}</p>}
              </div>
              <div>
                <p className="text-sm font-medium mb-1">媒體附件</p>
                {(mediaByTrainingItemId[detailGoal.training_item_id] || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">無附件</p>
                ) : (
                  <div className="space-y-1">
                    {(mediaByTrainingItemId[detailGoal.training_item_id] || []).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className="w-full text-left text-xs underline text-primary truncate"
                        onClick={() => openTrainingMediaUrl(m.storage_path)}
                      >
                        {m.file_name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
}