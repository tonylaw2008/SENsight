import React, { useState, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  FileText, Plus, Edit, Trash2, Save, Printer, ChevronDown, ChevronRight,
  CheckCircle, AlertCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Tooltip
} from 'recharts';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AnnualReport as AnnualReportEntity, StudentGoal, StudentGoalScore,
  StudentSkillRating
} from '@/api/entities';
import useStudents from '@/lib/useStudents';
import { SKILL_DIMENSIONS } from '@/pages/TrainingLibrary';
import { useAuth } from '@/lib/AuthContext';

import { ALL_GOAL_TYPES, EXTENDED_THERAPY_TABS } from '@/lib/therapyTypes';

const TYPE_COLORS = {
  PT: '#22c55e',
  OT: '#a855f7',
  ST: '#f97316',
  ...Object.fromEntries(EXTENDED_THERAPY_TABS.map((t) => [t.type, t.hex])),
};
const TYPES = ALL_GOAL_TYPES;
const TYPE_LABELS = {
  PT: 'PT 物理治療',
  OT: 'OT 職業治療',
  ST: 'ST 言語治療',
  ...Object.fromEntries(EXTENDED_THERAPY_TABS.map((t) => [t.type, t.label])),
};
TYPE_COLORS['班主任訓練'] = TYPE_COLORS['遊戲治療'];
TYPE_LABELS['班主任訓練'] = '遊戲治療';
const SCORE_LABELS = { 1: '1/5 未開始', 2: '2/5 初步', 3: '3/5 發展中', 4: '4/5 接近達成', 5: '5/5 完全達成' };
const STATUS_OPTIONS = ['草稿', '已完成'];

export default function AnnualReport() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: authUser } = useAuth();
  const { students: allStudents } = useStudents();
  const printRef = useRef(null);

  const studentIdParam = searchParams.get('student_id');
  const reportIdParam = searchParams.get('report_id');

  const [selectedStudentId, setSelectedStudentId] = useState(studentIdParam || '');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [editingReport, setEditingReport] = useState(null);
  const [expandedSections, setExpandedSections] = useState({
    pt: true, ot: true, st: true, class_teacher: true, overall: true
  });

  const effectiveStudentId = selectedStudentId || studentIdParam;
  const student = allStudents.find(s => s.id === effectiveStudentId);

  const { data: allReports = [] } = useQuery({
    queryKey: ['annual_reports'],
    queryFn: () => AnnualReportEntity.list('-year'),
  });

  const { data: allGoals = [] } = useQuery({
    queryKey: ['student_goals_all'],
    queryFn: () => StudentGoal.list(),
  });

  const { data: allScores = [] } = useQuery({
    queryKey: ['student_goal_scores_all'],
    queryFn: () => StudentGoalScore.list(),
  });

  const { data: allSkillRatings = [] } = useQuery({
    queryKey: ['student_skill_ratings_all'],
    queryFn: () => StudentSkillRating.list(),
  });

  const studentReports = useMemo(() =>
    allReports.filter(r => r.student_id === effectiveStudentId).sort((a, b) => b.year - a.year),
    [allReports, effectiveStudentId]
  );

  const activeReport = useMemo(() => {
    if (reportIdParam) return allReports.find(r => r.id === reportIdParam);
    return studentReports.find(r => r.year === selectedYear);
  }, [allReports, reportIdParam, studentReports, selectedYear]);

  const yearGoals = useMemo(() => {
    if (!effectiveStudentId || !selectedYear) return [];
    const yearStr = String(selectedYear);
    return allGoals.filter(g =>
      g.student_id === effectiveStudentId &&
      (g.assigned_date?.startsWith(yearStr) || g.created_date?.startsWith(yearStr))
    );
  }, [allGoals, effectiveStudentId, selectedYear]);

  const yearScores = useMemo(() => {
    if (!effectiveStudentId || !selectedYear) return [];
    const yearStr = String(selectedYear);
    return allScores.filter(s =>
      s.student_id === effectiveStudentId &&
      ((s.score_date || s.created_date || '').startsWith(yearStr))
    );
  }, [allScores, effectiveStudentId, selectedYear]);

  const yearSkillRatings = useMemo(() => {
    if (!effectiveStudentId || !selectedYear) return [];
    const yearStr = String(selectedYear);
    return allSkillRatings.filter(r =>
      r.student_id === effectiveStudentId && (r.rated_date || '').startsWith(yearStr)
    );
  }, [allSkillRatings, effectiveStudentId, selectedYear]);

  const radarDataByType = useMemo(() => {
    const result = {};
    TYPES.forEach(type => {
      const dims = SKILL_DIMENSIONS[type] || [];
      result[type] = dims.map(dim => {
        const vals = yearSkillRatings.filter(r => r.type === type && r.dimension === dim).map(r => r.score);
        return {
          axis: dim,
          value: vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length / 5) * 100) : 0,
          count: vals.length,
        };
      });
    });
    return result;
  }, [yearSkillRatings]);

  const goalSummaryByType = useMemo(() => {
    const result = {};
    TYPES.forEach(type => {
      const goals = yearGoals.filter(g => g.type === type);
      const active = goals.filter(g => g.status === '進行中').length;
      const achieved = goals.filter(g => g.status === '已達成').length;
      const total = goals.length;
      const latestScores = {};
      yearScores.filter(s => s.type === type).forEach(s => {
        if (!latestScores[s.student_goal_id] || (s.created_date || s.score_date || '') > (latestScores[s.student_goal_id].created_date || latestScores[s.student_goal_id].score_date || '')) {
          latestScores[s.student_goal_id] = s;
        }
      });
      result[type] = { goals, active, achieved, total, latestScores };
    });
    return result;
  }, [yearGoals, yearScores]);

  const createMutation = useMutation({
    mutationFn: (data) => AnnualReportEntity.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annual_reports'] });
      setShowNewDialog(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...data }) => AnnualReportEntity.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annual_reports'] });
      setEditingReport(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => AnnualReportEntity.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['annual_reports'] }),
  });

  const handlePrint = () => {
    window.print();
  };

  const toggleSection = (key) => setExpandedSections(p => ({ ...p, [key]: !p[key] }));

  const handleCreateReport = () => {
    if (!effectiveStudentId) return;
    createMutation.mutate({
      student_id: effectiveStudentId,
      year: selectedYear,
      status: '草稿',
      created_by: authUser?.email || '',
    });
  };

  const handleSaveReport = () => {
    if (!editingReport) return;
    updateMutation.mutate(editingReport);
  };

  const yearOptions = [];
  for (let y = new Date().getFullYear(); y >= 2024; y--) yearOptions.push(y);

  if (!effectiveStudentId) {
    return (
      <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-5">
        <div className="flex items-center gap-2 mb-6">
          <FileText className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">成長軌跡年度報告</h1>
            <p className="text-sm text-muted-foreground">選擇學生以查看或建立年度報告</p>
          </div>
        </div>

        <Card>
          <CardContent className="p-6">
            <label className="text-sm font-medium mb-2 block">選擇學生</label>
            <Select value={selectedStudentId} onValueChange={v => setSelectedStudentId(v)}>
              <SelectTrigger className="w-full"><SelectValue placeholder="選擇學生..." /></SelectTrigger>
              <SelectContent>
                {allStudents.map(s => (
                  <SelectItem key={s.id} value={s.id}>{s.name_zh} ({s.class_name}班) - {s.student_id}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {allReports.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">所有年度報告</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {allReports.slice(0, 20).map(r => {
                  const st = allStudents.find(s => s.id === r.student_id);
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/30 cursor-pointer transition-colors"
                      onClick={() => {
                        setSelectedStudentId(r.student_id);
                        setSelectedYear(r.year);
                      }}
                    >
                      <div>
                        <p className="text-sm font-medium">{st?.name_zh || '未知'} - {r.year}年度報告</p>
                        <p className="text-xs text-muted-foreground">{st?.class_name}班 · 建立於 {r.created_date?.split('T')[0]}</p>
                      </div>
                      <Badge className={r.status === '已完成' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}>
                        {r.status}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <FileText className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">成長軌跡年度報告</h1>
            <p className="text-sm text-muted-foreground">
              {student?.name_zh} ({student?.class_name}班) · {selectedYear}年度
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(selectedYear)} onValueChange={v => setSelectedYear(Number(v))}>
            <SelectTrigger className="w-28 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              {yearOptions.map(y => <SelectItem key={y} value={String(y)}>{y}年</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={selectedStudentId} onValueChange={v => setSelectedStudentId(v)}>
            <SelectTrigger className="w-48 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              {allStudents.map(s => (
                <SelectItem key={s.id} value={s.id}>{s.name_zh} ({s.class_name})</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {activeReport && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handlePrint}>
              <Printer className="w-3.5 h-3.5" /> 列印
            </Button>
          )}
        </div>
      </div>

      {/* No report yet → create */}
      {!activeReport && (
        <Card className="border-dashed">
          <CardContent className="p-8 text-center">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-30" />
            <p className="text-muted-foreground mb-4">此學生 {selectedYear}年尚未建立年度報告</p>
            <Button onClick={handleCreateReport} disabled={createMutation.isPending} className="gap-2">
              <Plus className="w-4 h-4" /> 建立 {selectedYear} 年度報告
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Report exists */}
      {activeReport && (
        <div ref={printRef} className="space-y-5 print:space-y-3">
          {/* Status bar */}
          <div className="flex items-center justify-between bg-muted/30 rounded-lg px-4 py-2">
            <div className="flex items-center gap-2">
              {activeReport.status === '已完成' ? (
                <CheckCircle className="w-4 h-4 text-green-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600" />
              )}
              <Badge className={activeReport.status === '已完成' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}>
                {activeReport.status}
              </Badge>
              <span className="text-xs text-muted-foreground">建立者：{activeReport.created_by || '—'}</span>
            </div>
            <div className="flex gap-2 print:hidden">
              {!editingReport ? (
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditingReport({ ...activeReport })}>
                  <Edit className="w-3.5 h-3.5" /> 編輯
                </Button>
              ) : (
                <>
                  <Button size="sm" variant="outline" onClick={() => setEditingReport(null)}>取消</Button>
                  <Button size="sm" className="gap-1.5" onClick={handleSaveReport} disabled={updateMutation.isPending}>
                    <Save className="w-3.5 h-3.5" /> 儲存
                  </Button>
                </>
              )}
              <Button
                size="sm" variant="ghost" className="text-destructive hover:text-destructive"
                onClick={() => { if (confirm('確定刪除此年度報告？')) deleteMutation.mutate(activeReport.id); }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          {/* Per-type sections */}
          {TYPES.map(type => {
            const key = type === 'PT' ? 'pt' : type === 'OT' ? 'ot' : type === 'ST' ? 'st' : 'class_teacher';
            const summaryField = `${key}_summary`;
            const summary = goalSummaryByType[type];
            const radar = radarDataByType[type];
            const isOpen = expandedSections[key];
            const hasRadarData = radar?.some(d => d.count > 0);

            return (
              <Card key={type} className="border-l-4 print:break-inside-avoid" style={{ borderLeftColor: TYPE_COLORS[type] }}>
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/20 transition-colors print:cursor-default"
                  onClick={() => toggleSection(key)}
                >
                  <div className="flex items-center gap-3">
                    {isOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground print:hidden" /> : <ChevronRight className="w-4 h-4 text-muted-foreground print:hidden" />}
                    <h3 className="font-semibold" style={{ color: TYPE_COLORS[type] }}>{TYPE_LABELS[type]}</h3>
                    <div className="flex gap-2 text-xs">
                      <span className="text-amber-600">{summary?.active || 0} 進行中</span>
                      <span className="text-green-600">{summary?.achieved || 0} 已達成</span>
                    </div>
                  </div>
                </div>

                {isOpen && (
                  <CardContent className="pt-0 space-y-4">
                    {/* Radar chart */}
                    {!hasRadarData && (
                      <div className="bg-muted/20 rounded-lg p-3 text-center">
                        <p className="text-xs text-muted-foreground py-4">尚未進行能力評估（可在學生成長軌跡中新增）</p>
                      </div>
                    )}
                    {hasRadarData && (
                      <div className="bg-muted/20 rounded-lg p-3">
                        <p className="text-xs font-medium text-muted-foreground mb-2">能力評級雷達圖</p>
                        <ResponsiveContainer width="100%" height={200}>
                          <RadarChart data={radar}>
                            <PolarGrid stroke="#e2e8f0" />
                            <PolarAngleAxis dataKey="axis" tick={{ fontSize: 10 }} />
                            <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 8 }} tickCount={5} />
                            <Radar dataKey="value" stroke={TYPE_COLORS[type]} fill={TYPE_COLORS[type]} fillOpacity={0.25} strokeWidth={2} />
                            <Tooltip formatter={v => `${v}%`} />
                          </RadarChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    {/* Goal table */}
                    {summary?.goals?.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-2">目標進度</p>
                        <div className="space-y-1.5">
                          {summary.goals.map(g => {
                            const latestScore = summary.latestScores[g.id];
                            return (
                              <div key={g.id} className="flex items-center justify-between p-2 rounded border bg-card text-xs">
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium">{g.title}</p>
                                  <p className="text-muted-foreground">{g.stage} · {g.category}</p>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <Badge variant="outline" className={`text-[10px] ${g.status === '已達成' ? 'border-green-300 text-green-700' : g.status === '進行中' ? 'border-amber-300 text-amber-700' : ''}`}>
                                    {g.status}
                                  </Badge>
                                  {latestScore && (
                                    <span className="text-muted-foreground">
                                      {SCORE_LABELS[latestScore.score] || `${latestScore.score}/5`}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Editable summary */}
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1">治療師總結</p>
                      {editingReport ? (
                        <Textarea
                          value={editingReport[summaryField] || ''}
                          onChange={e => setEditingReport(p => ({ ...p, [summaryField]: e.target.value }))}
                          placeholder={`撰寫 ${TYPE_LABELS[type]} 年度總結...`}
                          className="min-h-[80px] text-sm"
                        />
                      ) : (
                        <div className="bg-muted/20 rounded-lg p-3 min-h-[60px]">
                          <p className="text-sm whitespace-pre-line">
                            {activeReport[summaryField] || <span className="text-muted-foreground italic">尚未填寫</span>}
                          </p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}

          {/* Overall */}
          <Card className="print:break-inside-avoid">
            <div
              className="flex items-center gap-2 p-4 cursor-pointer hover:bg-muted/20 transition-colors print:cursor-default"
              onClick={() => toggleSection('overall')}
            >
              {expandedSections.overall ? <ChevronDown className="w-4 h-4 text-muted-foreground print:hidden" /> : <ChevronRight className="w-4 h-4 text-muted-foreground print:hidden" />}
              <h3 className="font-semibold">整體進展與建議</h3>
            </div>
            {expandedSections.overall && (
              <CardContent className="pt-0 space-y-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">整體進展</p>
                  {editingReport ? (
                    <Textarea
                      value={editingReport.overall_progress || ''}
                      onChange={e => setEditingReport(p => ({ ...p, overall_progress: e.target.value }))}
                      placeholder="描述學生本年度的整體進展..."
                      className="min-h-[100px] text-sm"
                    />
                  ) : (
                    <div className="bg-muted/20 rounded-lg p-3 min-h-[60px]">
                      <p className="text-sm whitespace-pre-line">
                        {activeReport.overall_progress || <span className="text-muted-foreground italic">尚未填寫</span>}
                      </p>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">建議與跟進</p>
                  {editingReport ? (
                    <Textarea
                      value={editingReport.recommendations || ''}
                      onChange={e => setEditingReport(p => ({ ...p, recommendations: e.target.value }))}
                      placeholder="下年度建議、注意事項..."
                      className="min-h-[100px] text-sm"
                    />
                  ) : (
                    <div className="bg-muted/20 rounded-lg p-3 min-h-[60px]">
                      <p className="text-sm whitespace-pre-line">
                        {activeReport.recommendations || <span className="text-muted-foreground italic">尚未填寫</span>}
                      </p>
                    </div>
                  )}
                </div>
                {editingReport && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">報告狀態</p>
                    <Select
                      value={editingReport.status}
                      onValueChange={v => setEditingReport(p => ({ ...p, status: v }))}
                    >
                      <SelectTrigger className="w-32 h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        </div>
      )}

      {/* Print styles */}
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .print\\:space-y-3, .print\\:space-y-3 * { visibility: visible; }
          .print\\:hidden { display: none !important; }
          .print\\:break-inside-avoid { break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}
