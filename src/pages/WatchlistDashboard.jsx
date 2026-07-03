import React, { useState, useMemo } from 'react';
import {
  Eye, Plus, Trash2, UserPlus, UserMinus, Search, AlertTriangle, Pill,
  Trophy, Edit2, Check, Zap,
  Utensils, ChevronDown, ChevronUp,
  ShieldAlert, Stethoscope, BellRing, RefreshCw, Camera
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { WatchGroup, WatchGroupStudent, Milestone } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import useStudents from '@/lib/useStudents';
import { REHAB_ICONS } from '@/lib/constants';
import useDemoUser from '@/lib/demoUser';
import { Link } from 'react-router-dom';
import usePagination from '@/lib/usePagination';
import PaginationBar from '@/components/ui/PaginationBar';
import DynamicWatchGroupFilterEditor from '@/components/watchlist/DynamicWatchGroupFilterEditor';
import { queryStudents } from '@/api/studentQuery';

const GROUP_COLORS = [
  '#6366f1', '#ef4444', '#f97316', '#22c55e', '#0ea5e9', '#a855f7', '#ec4899', '#14b8a6',
];

const today = new Date().toISOString().split('T')[0];

function calcAge(dob) {
  const now = new Date();
  const birth = new Date(dob);
  let age = now.getFullYear() - birth.getFullYear();
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) age--;
  return age;
}

export default function WatchlistDashboard() {
  const { userEmail, userName } = useDemoUser();
  const { students: allStudents } = useStudents();
  const qc = useQueryClient();

  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [newGroup, setNewGroup] = useState({ name: '', description: '', color: '#6366f1', group_mode: 'static', filter_definition: { logic: 'and', conditions: [] } });
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editName, setEditName] = useState('');
  const [expandedCards, setExpandedCards] = useState({});
  const [alertFilter, setAlertFilter] = useState('all');
  const [noteDrafts, setNoteDrafts] = useState({});
  const [noteEditorOpen, setNoteEditorOpen] = useState({});

  const { data: groups = [] } = useQuery({
    queryKey: ['watch-groups'],
    queryFn: () => WatchGroup.list('-created_date'),
  });

  const { data: groupStudents = [] } = useQuery({
    queryKey: ['watch-group-students'],
    queryFn: () => WatchGroupStudent.list(),
  });

  const { data: recentMilestones = [] } = useQuery({
    queryKey: ['recent-milestones'],
    queryFn: () => Milestone.list('-achieved_date', 30),
  });

  // Mutations
  const createGroupMutation = useMutation({
    mutationFn: (data) => WatchGroup.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['watch-groups'] });
      setShowNewGroup(false);
      setNewGroup({ name: '', description: '', color: '#6366f1', group_mode: 'static', filter_definition: { logic: 'and', conditions: [] } });
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (id) => WatchGroup.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['watch-groups'] });
      qc.invalidateQueries({ queryKey: ['watch-group-students'] });
      if (selectedGroupId) setSelectedGroupId(null);
    },
  });

  const renameGroupMutation = useMutation({
    mutationFn: ({ id, name }) => WatchGroup.update(id, { name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['watch-groups'] });
      setEditingGroupId(null);
    },
  });

  const addStudentMutation = useMutation({
    mutationFn: (data) => WatchGroupStudent.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['watch-group-students'] }),
  });

  const removeStudentMutation = useMutation({
    mutationFn: (id) => WatchGroupStudent.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['watch-group-students'] }),
  });

  const updateStudentNoteMutation = useMutation({
    mutationFn: ({ id, note }) => WatchGroupStudent.update(id, { note }),
    onSuccess: (data, variables) => {
      qc.setQueryData(['watch-group-students'], old => {
        if (!old) return old;
        return old.map(item => item.id === variables.id ? { ...item, note: variables.note } : item);
      });
      qc.invalidateQueries({ queryKey: ['watch-group-students'] });
    },
  });

  const handleRemoveStudent = (student, link) => {
    if (!link) return;
    const msg = `確定將「${student.name_zh}」從「${selectedGroup?.name}」移出？\n移出後仍可再次加入此關注組。`;
    if (confirm(msg)) removeStudentMutation.mutate(link.id);
  };

  // Derived data
  const selectedGroup = groups.find(g => g.id === selectedGroupId);
  const isDynamicGroup = selectedGroup?.group_mode === 'dynamic';

  const { data: dynamicQueryResult, isLoading: dynamicLoading, refetch: refetchDynamic } = useQuery({
    queryKey: ['watch-group-dynamic', selectedGroupId, JSON.stringify(selectedGroup?.filter_definition)],
    queryFn: () => queryStudents(selectedGroup.filter_definition),
    enabled: !!selectedGroup && isDynamicGroup && !!selectedGroup?.filter_definition?.conditions?.length,
  });

  const selectedStudentLinks = groupStudents.filter(gs => gs.group_id === selectedGroupId);
  const staticStudentIds = selectedStudentLinks.map(gs => gs.student_id);
  const dynamicStudentIds = (dynamicQueryResult?.students || []).map((s) => s.id);
  const selectedStudentIds = isDynamicGroup ? dynamicStudentIds : staticStudentIds;
  const selectedStudents = allStudents.filter(s => selectedStudentIds.includes(s.id));

  const getLatestMilestone = (sid) => recentMilestones.find(m => m.student_id === sid);

  // Aggregate alerts for banner
  const alerts = useMemo(() => {
    if (!selectedStudents.length) return { dietary: [], epilepsy: [], medication: [] };
    const dietary = selectedStudents.filter(s => s.dietary_alert);
    const epilepsy = selectedStudents.filter(s => s.epilepsy);
    const medication = selectedStudents.filter(s => s.medications && s.medications !== '無');
    return { dietary, epilepsy, medication };
  }, [selectedStudents]);

  const totalAlerts = alerts.dietary.length + alerts.epilepsy.length + alerts.medication.length;

  // Filter students by alert type
  const filteredStudents = useMemo(() => {
    if (alertFilter === 'all') return selectedStudents;
    if (alertFilter === 'dietary') return selectedStudents.filter(s => s.dietary_alert);
    if (alertFilter === 'medication') return selectedStudents.filter(s => s.medications && s.medications !== '無');
    if (alertFilter === 'epilepsy') return selectedStudents.filter(s => s.epilepsy);
    return selectedStudents;
  }, [selectedStudents, alertFilter]);

  const { paged: pagedStudents, page: studentPage, totalPages: studentTotalPages, total: studentTotal, goTo: goToStudentPage } = usePagination(filteredStudents, 10);

  const toggleExpand = (id) => setExpandedCards(prev => ({ ...prev, [id]: !prev[id] }));

  const searchResults = studentSearch.trim()
    ? allStudents.filter(s =>
        (s.name_zh.includes(studentSearch) || (s.student_id || '').includes(studentSearch) || (s.name_en || '').toLowerCase().includes(studentSearch.toLowerCase()))
        && !selectedStudentIds.includes(s.id)
      )
    : [];

  const handleAddStudent = (student) => {
    addStudentMutation.mutate({
      group_id: selectedGroupId,
      student_id: student.id,
    });
    setStudentSearch('');
  };

  const handleDoubleClick = (student) => {
    // Optional: Double click action
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Eye className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">關注組</h1>
            <p className="text-muted-foreground text-sm">每日必看 — 注意事項、警報、治療目標</p>
          </div>
        </div>
        <Button className="gap-1.5" onClick={() => setShowNewGroup(true)}>
          <Plus className="w-4 h-4" /> 新增關注組
        </Button>
      </div>

      <div className="flex flex-col lg:flex-row gap-4">
        {/* Group sidebar — horizontal scroll on mobile, vertical on desktop */}
        <div className="lg:w-64 flex-shrink-0 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible -mx-4 px-4 lg:mx-0 lg:px-0 pb-1 lg:pb-0 snap-x snap-mandatory lg:snap-none">
          {groups.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Eye className="w-10 h-10 mx-auto mb-2 opacity-20" />
              <p className="text-sm">尚無關注組</p>
              <p className="text-xs mt-1">點擊「新增關注組」開始</p>
            </div>
          ) : (
            groups.map(g => {
              const count = groupStudents.filter(gs => gs.group_id === g.id).length;
              const isSelected = selectedGroupId === g.id;
              const gStudentIds = groupStudents.filter(gs => gs.group_id === g.id).map(gs => gs.student_id);
              const groupAlertCount = allStudents
                .filter(s => gStudentIds.includes(s.id))
                .filter(s => s.dietary_alert || s.epilepsy || (s.medications && s.medications !== '無')).length;

              return (
                <div
                  key={g.id}
                  onClick={() => { setSelectedGroupId(g.id); setAlertFilter('all'); }}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all flex-shrink-0 min-w-[220px] lg:min-w-0 snap-start ${
                    isSelected ? 'bg-primary/5 border-primary shadow-sm' : 'bg-card hover:bg-muted/50 border-border'
                  }`}
                >
                  <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: g.color }} />
                  <div className="flex-1 min-w-0">
                    {editingGroupId === g.id ? (
                      <div className="flex items-center gap-1">
                        <Input
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                          className="h-7 text-sm"
                          autoFocus
                          onClick={e => e.stopPropagation()}
                          onKeyDown={e => { if (e.key === 'Enter') renameGroupMutation.mutate({ id: g.id, name: editName }); }}
                        />
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={e => { e.stopPropagation(); renameGroupMutation.mutate({ id: g.id, name: editName }); }}>
                          <Check className="w-3 h-3" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="font-medium text-sm truncate">{g.name}</p>
                        {g.group_mode === 'dynamic' && (
                          <Badge variant="outline" className="text-[9px] px-1 py-0 shrink-0">動態</Badge>
                        )}
                      </div>
                    )}
                    {g.description && editingGroupId !== g.id && (
                      <p className="text-xs text-muted-foreground truncate">{g.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {groupAlertCount > 0 && (
                      <span className="w-5 h-5 rounded-full bg-destructive/15 text-destructive text-[10px] font-bold flex items-center justify-center">
                        {groupAlertCount}
                      </span>
                    )}
                    <Badge variant="secondary" className="text-xs">
                      {g.group_mode === 'dynamic' ? '自動' : count}
                    </Badge>
                  </div>
                  {isSelected && editingGroupId !== g.id && (
                    <div className="flex gap-0.5">
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={e => { e.stopPropagation(); setEditingGroupId(g.id); setEditName(g.name); }}>
                        <Edit2 className="w-3 h-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={e => { e.stopPropagation(); if (confirm('確定刪除此關注組？')) deleteGroupMutation.mutate(g.id); }}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          {!selectedGroup ? (
            <div className="text-center py-20 text-muted-foreground">
              <Eye className="w-12 h-12 mx-auto mb-3 opacity-15" />
              <p>請從左側選擇一個關注組</p>
              <p className="text-sm mt-1">查看學生注意事項及每日警報</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Group header + add */}
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: selectedGroup.color }} />
                  <h2 className="text-lg font-bold">{selectedGroup.name}</h2>
                  {isDynamicGroup && <Badge variant="outline" className="text-xs">動態關注組</Badge>}
                  <Badge variant="outline" className="text-xs">{selectedStudents.length} 名學生</Badge>
                  {isDynamicGroup && dynamicLoading && <span className="text-xs text-muted-foreground">計算中...</span>}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {isDynamicGroup && (
                    <>
                      <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => refetchDynamic()}>
                        <RefreshCw className="w-3.5 h-3.5" /> 重新整理名單
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 text-xs"
                        onClick={async () => {
                          if (!dynamicQueryResult?.students?.length) return;
                          const created = await WatchGroup.create({
                            name: `${selectedGroup.name}（快照）`,
                            description: selectedGroup.description,
                            color: selectedGroup.color,
                            owner_email: userEmail,
                            group_mode: 'static',
                            filter_definition: null,
                          });
                          for (const s of dynamicQueryResult.students) {
                            await WatchGroupStudent.create({ group_id: created.id, student_id: s.id });
                          }
                          qc.invalidateQueries({ queryKey: ['watch-groups'] });
                          qc.invalidateQueries({ queryKey: ['watch-group-students'] });
                          setSelectedGroupId(created.id);
                        }}
                      >
                        <Camera className="w-3.5 h-3.5" /> 快照為靜態組
                      </Button>
                    </>
                  )}
                  {!isDynamicGroup && (
                    <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setShowAddStudent(true)}>
                      <UserPlus className="w-3.5 h-3.5" /> 新增學生
                    </Button>
                  )}
                </div>
              </div>

              {/* Alerts banner */}
              {selectedStudents.length > 0 && totalAlerts > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <AlertBadge
                    icon={<Utensils className="w-3.5 h-3.5" />}
                    label="飲食禁忌"
                    count={alerts.dietary.length}
                    color="red"
                    active={alertFilter === 'dietary'}
                    onClick={() => setAlertFilter(alertFilter === 'dietary' ? 'all' : 'dietary')}
                    names={alerts.dietary.map(s => s.name_zh)}
                  />
                  <AlertBadge
                    icon={<Pill className="w-3.5 h-3.5" />}
                    label="服藥提醒"
                    count={alerts.medication.length}
                    color="amber"
                    active={alertFilter === 'medication'}
                    onClick={() => setAlertFilter(alertFilter === 'medication' ? 'all' : 'medication')}
                    names={alerts.medication.map(s => s.name_zh)}
                  />
                  <AlertBadge
                    icon={<Zap className="w-3.5 h-3.5" />}
                    label="癲癇注意"
                    count={alerts.epilepsy.length}
                    color="purple"
                    active={alertFilter === 'epilepsy'}
                    onClick={() => setAlertFilter(alertFilter === 'epilepsy' ? 'all' : 'epilepsy')}
                    names={alerts.epilepsy.map(s => s.name_zh)}
                  />
                </div>
              )}

              {selectedStudents.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground border border-dashed rounded-xl">
                  <UserPlus className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="text-sm">此關注組暫無學生</p>
                  <Button size="sm" variant="outline" className="mt-3 gap-1.5" onClick={() => setShowAddStudent(true)}>
                    <Plus className="w-3.5 h-3.5" /> 新增學生到此組
                  </Button>
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <p className="text-sm">此篩選條件下沒有學生</p>
                  <Button size="sm" variant="ghost" className="mt-2" onClick={() => setAlertFilter('all')}>顯示全部</Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {pagedStudents.map(student => {
                    const milestone = getLatestMilestone(student.id);
                    const link = selectedStudentLinks.find(l => l.student_id === student.id);
                    const expanded = expandedCards[student.id];
                    const age = calcAge(student.date_of_birth);
                    const hasAlerts = student.dietary_alert || student.epilepsy ||
                      (student.medications && student.medications !== '無') ||
                      (student.activity_restriction && student.activity_restriction !== '無');

                    return (
                      <Card
                        key={student.id}
                        className={`overflow-hidden transition-shadow hover:shadow-md ${
                          hasAlerts ? 'border-l-[3px] border-l-amber-400' : ''
                        }`}
                      >
                        <CardContent className="p-0">
                          {/* Compact header row */}
                          <div className="flex items-start gap-3 p-4 pb-0">
                            <Link to={`/StudentProfile?id=${student.id}`} onClick={e => e.stopPropagation()}>
                              <img
                                src={student.photo_url}
                                alt={student.name_zh}
                                className="w-12 h-12 rounded-full border-2 border-border hover:border-primary transition-colors flex-shrink-0"
                                onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }}
                              />
                            </Link>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Link to={`/StudentProfile?id=${student.id}`} className="font-bold text-base hover:text-primary transition-colors" onClick={e => e.stopPropagation()}>
                                  {student.name_zh}
                                </Link>
                                {hasAlerts && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {student.student_id} · {student.class_name}班 · {student.gender} · {age}歲
                              </p>
                              {/* Disability badges + rehab icons */}
                              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                {(student.disability_types || []).map(d => {
                                  const short = d.split(' ')[0];
                                  return (
                                    <span key={d} className="text-[10px] px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                                      {short}
                                    </span>
                                  );
                                })}
                                <span className="text-muted-foreground text-[10px] mx-0.5">|</span>
                                {(student.weekly_rehab_focus || []).map(f => (
                                  <span key={f} title={f} className="text-base leading-none cursor-help">
                                    {REHAB_ICONS[f] || '🎯'}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* Right side: remove */}
                            <div className="flex items-center flex-shrink-0">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1.5 text-xs text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                                onClick={(e) => { e.stopPropagation(); handleRemoveStudent(student, link); }}
                                disabled={!link || removeStudentMutation.isPending}
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                                從此組移出
                              </Button>
                            </div>
                          </div>

                          {/* Therapy goals (always visible — the core 注意事項) */}
                          <div className="px-4 py-3 space-y-1.5">
                            {student.pt_goals && (
                              <div className="flex items-start gap-2 text-xs">
                                <span className="font-bold text-green-700 bg-green-50 px-1.5 py-0.5 rounded text-[10px] flex-shrink-0 mt-px">PT</span>
                                <span className="text-foreground/80">{student.pt_goals}</span>
                              </div>
                            )}
                            {student.ot_goals && (
                              <div className="flex items-start gap-2 text-xs">
                                <span className="font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded text-[10px] flex-shrink-0 mt-px">OT</span>
                                <span className="text-foreground/80">{student.ot_goals}</span>
                              </div>
                            )}
                            {student.st_goals && (
                              <div className="flex items-start gap-2 text-xs">
                                <span className="font-bold text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded text-[10px] flex-shrink-0 mt-px">ST</span>
                                <span className="text-foreground/80">{student.st_goals}</span>
                              </div>
                            )}
                            {link && (
                              <div className="pt-2 mt-1 border-t border-border/60">
                                <div className="flex flex-row items-center justify-between pb-1.5">
                                  <p className="text-[10px] font-semibold text-muted-foreground">關注備註</p>
                                  {!noteEditorOpen[link.id] && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setNoteDrafts(prev => ({ ...prev, [link.id]: link.note ?? '' }));
                                        setNoteEditorOpen(prev => ({ ...prev, [link.id]: true }));
                                      }}
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </Button>
                                  )}
                                </div>
                                {noteEditorOpen[link.id] ? (
                                  <div className="space-y-2">
                                    <Textarea
                                      value={noteDrafts[link.id] ?? link.note ?? ''}
                                      onChange={(e) => setNoteDrafts(prev => ({ ...prev, [link.id]: e.target.value }))}
                                      placeholder="輸入提醒或要點，快速共享情況..."
                                      className="min-h-[60px] text-sm"
                                    />
                                    <div className="flex gap-2 justify-end">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setNoteEditorOpen(prev => ({ ...prev, [link.id]: false }));
                                          setNoteDrafts(prev => {
                                            const copy = { ...prev };
                                            delete copy[link.id];
                                            return copy;
                                          });
                                        }}
                                      >
                                        取消
                                      </Button>
                                      <Button
                                        size="sm"
                                        className="h-7 text-xs"
                                        disabled={updateStudentNoteMutation.isPending}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          updateStudentNoteMutation.mutate({
                                            id: link.id,
                                            note: (noteDrafts[link.id] ?? link.note ?? '').trim(),
                                          }, {
                                            onSuccess: () => {
                                              setNoteDrafts(prev => {
                                                const copy = { ...prev };
                                                delete copy[link.id];
                                                return copy;
                                              });
                                              setNoteEditorOpen(prev => ({ ...prev, [link.id]: false }));
                                            },
                                          });
                                        }}
                                      >
                                        儲存
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="text-sm text-muted-foreground">{link.note?.trim() || '尚未設定'}</p>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Alerts strip */}
                          {hasAlerts && (
                            <div className="px-4 pb-2 flex flex-wrap gap-1.5">
                              {student.dietary_alert && (
                                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-md bg-red-50 text-red-700 border border-red-200">
                                  <Utensils className="w-3 h-3" /> {student.dietary_restrictions}
                                </span>
                              )}
                              {student.medications && student.medications !== '無' && (
                                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                                  <Pill className="w-3 h-3" /> {student.medications}
                                </span>
                              )}
                              {student.epilepsy && (
                                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                                  <Zap className="w-3 h-3" /> 癲癇：{student.epilepsy_notes?.slice(0, 40) || '有癲癇史'}
                                </span>
                              )}
                              {student.activity_restriction && student.activity_restriction !== '無' && (
                                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                                  <ShieldAlert className="w-3 h-3" /> {student.activity_restriction}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Expand toggle for more details */}
                          <button
                            onClick={() => toggleExpand(student.id)}
                            className="w-full flex items-center justify-center gap-1 py-1.5 text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors border-t"
                          >
                            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            {expanded ? '收起詳情' : '更多詳情'}
                          </button>

                          {/* Expanded section */}
                          {expanded && (
                            <div className="px-4 pb-4 pt-2 space-y-3 border-t bg-muted/20">
                              {/* Status row */}
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                <div className="p-2 rounded-lg bg-card border">
                                  <p className="text-[10px] text-muted-foreground mb-0.5">座位需求</p>
                                  <p className="font-medium">{student.seating_requirement || '—'}</p>
                                </div>
                                <div className="p-2 rounded-lg bg-card border">
                                  <p className="text-[10px] text-muted-foreground mb-0.5">室內行動</p>
                                  <p className="font-medium">{student.indoor_mobility || '—'}</p>
                                </div>
                                <div className="p-2 rounded-lg bg-card border">
                                  <p className="text-[10px] text-muted-foreground mb-0.5">溝通方式</p>
                                  <p className="font-medium">{student.communication_mode || '—'}</p>
                                </div>
                                <div className="p-2 rounded-lg bg-card border">
                                  <p className="text-[10px] text-muted-foreground mb-0.5">進食方式</p>
                                  <p className="font-medium">{student.eating_mode || '—'}</p>
                                </div>
                              </div>

                              {/* Behavior note */}
                              {student.behavior_notes && (
                                <div className="text-xs">
                                  <span className="font-semibold text-foreground">行為提示：</span>
                                  <span className="text-muted-foreground">{student.behavior_notes}</span>
                                </div>
                              )}

                              {/* Medical condition */}
                              {student.medical_conditions && student.medical_conditions !== '無' && (
                                <div className="flex items-start gap-2 text-xs p-2 rounded-lg bg-card border">
                                  <Stethoscope className="w-3.5 h-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                                  <div>
                                    <p className="font-semibold text-foreground">醫療狀況</p>
                                    <p className="text-muted-foreground">{student.medical_conditions}</p>
                                  </div>
                                </div>
                              )}

                              {/* Tube feeding */}
                              {student.tube_feeding && (
                                <div className="flex items-start gap-2 text-xs p-2 rounded-lg bg-amber-50 border border-amber-200">
                                  <BellRing className="w-3.5 h-3.5 text-amber-600 mt-0.5 flex-shrink-0" />
                                  <div>
                                    <p className="font-semibold text-amber-700">胃喉餵食</p>
                                    <p className="text-amber-600">{student.tube_feeding}</p>
                                  </div>
                                </div>
                              )}

                              {/* Latest milestone */}
                              {milestone && (
                                <div className="flex items-center gap-2 text-xs p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                                  <Trophy className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                                  <span className="text-emerald-700 truncate">{milestone.title}</span>
                                  <span className="text-emerald-500 flex-shrink-0 ml-auto">{milestone.achieved_date}</span>
                                </div>
                              )}

                              {/* Emergency contact */}
                              <div className="text-xs text-muted-foreground">
                                緊急聯絡：{student.emergency_contact} {student.emergency_phone}
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                  <PaginationBar page={studentPage} totalPages={studentTotalPages} total={studentTotal} onPageChange={goToStudentPage} noun="名學生" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* New Group Dialog */}
      <Dialog open={showNewGroup} onOpenChange={v => !v && setShowNewGroup(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Plus className="w-4 h-4" /> 新增關注組</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">組名 *</label>
              <Input value={newGroup.name} onChange={e => setNewGroup(p => ({ ...p, name: e.target.value }))} placeholder="如：言語治療跟進組" className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">描述</label>
              <Textarea value={newGroup.description} onChange={e => setNewGroup(p => ({ ...p, description: e.target.value }))} placeholder="此組的用途說明（選填）" className="text-sm min-h-[60px]" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">標籤顏色</label>
              <div className="flex gap-2 flex-wrap">
                {GROUP_COLORS.map(c => (
                  <button
                    key={c}
                    onClick={() => setNewGroup(p => ({ ...p, color: c }))}
                    className={`w-7 h-7 rounded-full border-2 transition-all ${newGroup.color === c ? 'border-foreground scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">組別類型</label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={newGroup.group_mode === 'static' ? 'default' : 'outline'}
                  onClick={() => setNewGroup((p) => ({ ...p, group_mode: 'static' }))}
                >
                  靜態關注組
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={newGroup.group_mode === 'dynamic' ? 'default' : 'outline'}
                  onClick={() => setNewGroup((p) => ({ ...p, group_mode: 'dynamic' }))}
                >
                  動態關注組
                </Button>
              </div>
            </div>
            {newGroup.group_mode === 'dynamic' && (
              <DynamicWatchGroupFilterEditor
                value={newGroup.filter_definition}
                onChange={(filter_definition) => setNewGroup((p) => ({ ...p, filter_definition }))}
              />
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setShowNewGroup(false)}>取消</Button>
              <Button
                onClick={() => createGroupMutation.mutate({
                  ...newGroup,
                  owner_email: userEmail,
                  filter_definition: newGroup.group_mode === 'dynamic' ? newGroup.filter_definition : null,
                })}
                disabled={!newGroup.name.trim() || createGroupMutation.isPending || (newGroup.group_mode === 'dynamic' && !newGroup.filter_definition?.conditions?.length)}
              >
                {createGroupMutation.isPending ? '建立中...' : '建立'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Student Dialog */}
      <Dialog open={showAddStudent} onOpenChange={v => { if (!v) { setShowAddStudent(false); setStudentSearch(''); } }}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><UserPlus className="w-4 h-4" /> 新增學生到「{selectedGroup?.name}」</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={studentSearch}
                onChange={e => setStudentSearch(e.target.value)}
                placeholder="搜尋學生姓名或編號..."
                className="pl-9 h-9 text-sm"
                autoFocus
              />
            </div>
            {studentSearch.trim() && searchResults.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">找不到符合條件的學生</p>
            )}
            <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">
              {searchResults.slice(0, 20).map(s => (
                <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg border hover:bg-muted/50 transition-colors">
                  <img src={s.photo_url} alt={s.name_zh} className="w-9 h-9 rounded-full" onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{s.name_zh}</p>
                    <p className="text-xs text-muted-foreground">{s.class_name}班 · {s.student_id}</p>
                  </div>
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => handleAddStudent(s)}>
                    <Plus className="w-3 h-3" /> 加入
                  </Button>
                </div>
              ))}
            </div>
            {selectedStudents.length > 0 && (
              <div className="border-t pt-3">
                <p className="text-xs font-medium text-muted-foreground mb-2">已在此組（{selectedStudents.length} 人）</p>
                <div className="flex flex-wrap gap-2">
                  {selectedStudents.map(s => (
                    <div key={s.id} className="flex items-center gap-1.5 bg-muted rounded-full px-2.5 py-1">
                      <img src={s.photo_url} alt={s.name_zh} className="w-5 h-5 rounded-full" onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }} />
                      <span className="text-xs font-medium">{s.name_zh}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}


function AlertBadge({ icon, label, count, color, active, onClick, names }) {
  if (count === 0) return null;
  const colorMap = {
    red: 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100',
    amber: 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100',
    purple: 'bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100',
    blue: 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100',
    slate: 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100',
  };
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs transition-all ${colorMap[color]} ${
        active ? 'ring-2 ring-offset-1 ring-current shadow-sm' : ''
      }`}
      title={names?.join('、')}
    >
      {icon}
      <div className="text-left flex-1 min-w-0">
        <p className="font-bold">{count}</p>
        <p className="text-[10px] opacity-80 truncate">{label}</p>
      </div>
    </button>
  );
}
