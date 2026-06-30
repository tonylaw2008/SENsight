import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { StudentGoalScore, Milestone, StudentSkillRating, Student } from '@/api/entities';
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { SKILL_DIMENSIONS } from '@/pages/TrainingLibrary';
import { Trophy, Star, Plus, Award, Sparkles, Loader2 } from 'lucide-react';
import useDemoUser from '@/lib/demoUser';
import { useAuth } from '@/lib/AuthContext';
import { invokeLLM } from '@/api/integrations';
import { buildTimelineSummaryContext } from '@/lib/timelineSummaryContext';
import { normalizeMarkdownForDisplay } from '@/lib/normalizeMarkdownForDisplay';
import RichMarkdown from '@/components/ui/RichMarkdown';
import FiveWOneHInput from '@/components/forms/FiveWOneHInput';
import {
  emptyW5h1hFields,
  isAiFormValidateEnabled,
  gateW5h1hSubmit,
  buildW5h1hPayload,
} from '@/lib/fiveWOneH';

import {
  buildTypeStyleMap,
  buildCategoryToType,
  ALL_GOAL_TYPES,
} from '@/lib/therapyTypes';

const _typeStyle = buildTypeStyleMap();
const TYPE_COLORS = Object.fromEntries(
  Object.entries(_typeStyle).map(([k, v]) => [k, `${v.text} ${v.bgSoft}`])
);
const TYPE_DOT = Object.fromEntries(
  Object.entries(_typeStyle).map(([k, v]) => [k, v.dot])
);
TYPE_COLORS['班主任訓練'] = TYPE_COLORS['遊戲治療'] || 'text-blue-600 bg-blue-50 border-blue-200';
TYPE_DOT['班主任訓練'] = TYPE_DOT['遊戲治療'] || 'bg-blue-500';
const RADAR_COLORS = ['#94a3b8', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#a855f7'];
const SCORE_LABELS = { 1: '未開始', 2: '初步', 3: '發展中', 4: '接近達成', 5: '完全達成' };

function buildTimeline({ scores, milestones, skillRatings }) {
  const events = [];

  for (const s of scores) {
    if (s.score !== 5 || !s.score_date) continue;
    events.push({
      id: `s-${s.id}`, kind: 'achievement', icon: Trophy,
      date: s.score_date, year: String(new Date(s.score_date).getFullYear()),
      type: s.type, title: `達成目標：${s.title}`,
      content: s.note || `獲得最高評分`, score: 100,
    });
  }

  for (const m of milestones) {
    if (!m.achieved_date) continue;
    events.push({
      id: `m-${m.id}`, kind: 'milestone', icon: Star,
      date: m.achieved_date, year: String(new Date(m.achieved_date).getFullYear()),
      type: m.category || '里程碑', title: m.title,
      content: m.description || m.evidence_notes || '', score: null,
    });
  }

  const ratingsByDateType = {};
  for (const r of skillRatings) {
    if (r.dimension === '整體評語') continue;
    const key = `${r.rated_date}-${r.type}`;
    if (!ratingsByDateType[key]) ratingsByDateType[key] = { ...r, dims: [] };
    ratingsByDateType[key].dims.push({ dimension: r.dimension, score: r.score });
  }
  const overallComments = {};
  for (const r of skillRatings) {
    if (r.dimension === '整體評語' && r.comment) {
      overallComments[`${r.rated_date}-${r.type}`] = r.comment;
    }
  }
  for (const [key, group] of Object.entries(ratingsByDateType)) {
    const avgScore = Math.round((group.dims.reduce((a, d) => a + d.score, 0) / group.dims.length) * 10) / 10;
    const oc = overallComments[key];
    events.push({
      id: `sk-${key}`, kind: 'skill_rating', icon: Award,
      date: group.rated_date, year: String(new Date(group.rated_date).getFullYear()),
      type: group.type, title: `${group.type} 年度能力評估`,
      content: `${group.dims.length} 個維度 · 評分者：${group.rated_by || '—'}${oc ? `\n評語：${oc}` : ''}`,
      score: avgScore,
      dims: group.dims,
      ratedBy: group.rated_by || '—',
      overallComment: oc || '',
    });
  }

  events.sort((a, b) => b.date.localeCompare(a.date));
  return events;
}

function buildYearlyRadar(ratings, type, years) {
  const dims = SKILL_DIMENSIONS[type] || [];
  return dims.map(dim => {
    const row = { axis: dim };
    for (const y of years) {
      const vals = ratings.filter(r =>
        r.type === type && r.dimension === dim &&
        r.rated_date?.startsWith(y) && typeof r.score === 'number'
      ).map(r => r.score);
      row[y] = vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
    }
    return row;
  });
}

const CATEGORY_TO_TYPE = buildCategoryToType();

export default function TimelineView({ student, editableTypes = [], initialOpenRating = false, initialRatingType = null }) {
  const allowedTypes = editableTypes.map(c => CATEGORY_TO_TYPE[c]).filter(Boolean);
  const [filterType, setFilterType] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [radarType, setRadarType] = useState('PT');
  const [showRatingDialog, setShowRatingDialog] = useState(false);
  const defaultType = allowedTypes.length > 0 ? allowedTypes[0] : 'PT';
  const [ratingForm, setRatingForm] = useState({ type: defaultType, rated_date: new Date().toISOString().split('T')[0], dimensions: {} });
  const [overallW5h1h, setOverallW5h1h] = useState(emptyW5h1hFields);
  const [overallAiText, setOverallAiText] = useState('');
  const [overallW5h1hError, setOverallW5h1hError] = useState('');
  const aiFormMode = isAiFormValidateEnabled();
  const [detailEvent, setDetailEvent] = useState(null);

  const { userName } = useDemoUser();
  const { user } = useAuth();
  const canUseAi = user?.profile?.can_use_ai !== false;
  const queryClient = useQueryClient();
  const [aiSummary, setAiSummary] = useState(() =>
    normalizeMarkdownForDisplay(student?.ai_timeline_summary || ''),
  );
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    setAiSummary(normalizeMarkdownForDisplay(student?.ai_timeline_summary || ''));
  }, [student?.id, student?.ai_timeline_summary]);

  useEffect(() => {
    if (!initialOpenRating) return;
    const type = initialRatingType && allowedTypes.includes(initialRatingType)
      ? initialRatingType
      : defaultType;
    const dims = SKILL_DIMENSIONS[type] || [];
    const initDims = {};
    dims.forEach(d => { initDims[d] = { score: null, comment: '' }; });
    setRatingForm({ type, rated_date: new Date().toISOString().split('T')[0], dimensions: initDims });
    setOverallW5h1h(emptyW5h1hFields());
    setOverallAiText('');
    setOverallW5h1hError('');
    setShowRatingDialog(true);
  }, [initialOpenRating, initialRatingType]);

  const { data: scores = [] } = useQuery({
    queryKey: ['student_goal_scores', student?.id],
    queryFn: () => StudentGoalScore.filter({ student_id: student.id }),
    enabled: !!student?.id,
  });

  const { data: milestones = [] } = useQuery({
    queryKey: ['milestones', student?.id],
    queryFn: () => Milestone.filter({ student_id: student.id }),
    enabled: !!student?.id,
  });

  const { data: skillRatings = [] } = useQuery({
    queryKey: ['student_skill_ratings', student?.id],
    queryFn: () => StudentSkillRating.filter({ student_id: student.id }),
    enabled: !!student?.id,
  });

  const events = useMemo(() => buildTimeline({ scores, milestones, skillRatings }), [scores, milestones, skillRatings]);

  const allYears = useMemo(() => {
    const fromEvents = events.map(e => e.year);
    const fromRatings = skillRatings.map(r => r.rated_date?.slice(0, 4)).filter(Boolean);
    return [...new Set([...fromEvents, ...fromRatings])].sort();
  }, [events, skillRatings]);

  const radarYears = useMemo(() => allYears.slice(-3), [allYears]);

  const filtered = events.filter(e => {
    const matchType = filterType === 'all' || e.type === filterType;
    const matchYear = filterYear === 'all' || e.year === filterYear;
    return matchType && matchYear;
  });

  const byYear = useMemo(() => {
    const groups = new Map();
    for (const e of filtered) {
      if (!groups.has(e.year)) groups.set(e.year, []);
      groups.get(e.year).push(e);
    }
    return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const radarData = useMemo(() => buildYearlyRadar(skillRatings, radarType, radarYears), [skillRatings, radarType, radarYears]);
  const hasRadarData = radarData.some(d => radarYears.some(y => d[y] !== null));

  const yearStats = (yearEvents) => {
    const recs = yearEvents.filter(e => e.kind === 'record');
    const ach = yearEvents.filter(e => e.kind === 'achievement').length;
    const milestoneCount = yearEvents.filter(e => e.kind === 'milestone').length;
    const ratingCount = yearEvents.filter(e => e.kind === 'skill_rating').length;
    const byType = ['PT', 'OT', 'ST'].map(t => ({ t, n: recs.filter(r => r.type === t).length })).filter(x => x.n > 0);
    const parts = [];
    if (ach > 0) parts.push(`達成 ${ach} 個目標`);
    parts.push(...byType.map(x => `${x.t} 治療 ${x.n} 次`));
    if (milestoneCount > 0) parts.push(`${milestoneCount} 個里程碑`);
    if (ratingCount > 0) parts.push(`${ratingCount} 次能力評估`);
    return parts.join(' · ') || '尚無記錄';
  };

  const resetRatingForm = () => {
    const dims = SKILL_DIMENSIONS[defaultType] || [];
    const initDims = {};
    dims.forEach(d => { initDims[d] = { score: null, comment: '' }; });
    setRatingForm({ type: defaultType, rated_date: new Date().toISOString().split('T')[0], dimensions: initDims });
    setOverallW5h1h(emptyW5h1hFields());
    setOverallAiText('');
    setOverallW5h1hError('');
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const gate = await gateW5h1hSubmit({
        aiMode: aiFormMode,
        fields: overallW5h1h,
        aiText: overallAiText,
        context: `${ratingForm.type} 年度能力評估`,
      });
      if (!gate.complete) {
        throw new Error(gate.message || '請填寫完整的 5W1H 整體評語。');
      }
      const { w5h1h, text } = buildW5h1hPayload({
        aiMode: aiFormMode,
        fields: overallW5h1h,
        aiText: overallAiText,
      });

      const dims = SKILL_DIMENSIONS[ratingForm.type] || [];
      const promises = dims.map(dim => {
        const entry = ratingForm.dimensions[dim];
        if (!entry || !entry.score) return null;
        return StudentSkillRating.create({
          student_id: student.id,
          type: ratingForm.type,
          dimension: dim,
          score: entry.score,
          comment: entry.comment || null,
          rated_by: userName || '',
          rated_date: ratingForm.rated_date,
        });
      }).filter(Boolean);

      promises.push(StudentSkillRating.create({
        student_id: student.id,
        type: ratingForm.type,
        dimension: '整體評語',
        score: 3,
        comment: text,
        w5h1h,
        rated_by: userName || '',
        rated_date: ratingForm.rated_date,
      }));

      return Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student_skill_ratings', student?.id] });
      setShowRatingDialog(false);
      resetRatingForm();
    },
    onError: (err) => {
      setOverallW5h1hError(err.message || '儲存失敗');
    },
  });

  const openRatingDialog = () => {
    const activeType = defaultType;
    const dims = SKILL_DIMENSIONS[activeType] || [];
    const initDims = {};
    dims.forEach(d => { initDims[d] = { score: null, comment: '' }; });
    setRatingForm({ type: activeType, rated_date: new Date().toISOString().split('T')[0], dimensions: initDims });
    setOverallW5h1h(emptyW5h1hFields());
    setOverallAiText('');
    setOverallW5h1hError('');
    setShowRatingDialog(true);
  };

  const handleTypeChange = (type) => {
    const dims = SKILL_DIMENSIONS[type] || [];
    const initDims = {};
    dims.forEach(d => { initDims[d] = { score: null, comment: '' }; });
    setRatingForm({ type, rated_date: ratingForm.rated_date, dimensions: initDims });
    setOverallW5h1h(emptyW5h1hFields());
    setOverallAiText('');
    setOverallW5h1hError('');
  };

  const allDimsRated = useMemo(() => {
    const dims = SKILL_DIMENSIONS[ratingForm.type] || [];
    return dims.length > 0 && dims.every(d => ratingForm.dimensions[d]?.score);
  }, [ratingForm]);

  const generateAiSummary = async () => {
    setAiLoading(true);
    try {
      const context = buildTimelineSummaryContext({
        student,
        events,
        scores,
        skillRatings,
        radarYears,
      });
      const result = await invokeLLM({
        prompt: null,
        action: 'timeline_summary',
        payload: { student_name: student?.name_zh || '學生', context },
        response_json_schema: null,
      });
      const raw = typeof result === 'string' ? result : result?.content || result?.result || JSON.stringify(result);
      const text = normalizeMarkdownForDisplay(raw);
      setAiSummary(text);
      if (student?.id) {
        try { await Student.update(student.id, { ai_timeline_summary: text }); } catch (_) {}
      }
    } catch (err) {
      setAiSummary('AI 摘要生成失敗：' + (err.message || '未知錯誤'));
    }
    setAiLoading(false);
  };

  return (
    <div className="space-y-4">
      {/* Add assessment button */}
      <div className="flex justify-end gap-2">
        {canUseAi && (
          <Button size="sm" variant="outline" className="gap-1.5" onClick={generateAiSummary} disabled={aiLoading || events.length === 0}>
            {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {aiSummary ? '重新生成摘要' : 'AI 進度摘要'}
          </Button>
        )}
        {allowedTypes.length > 0 && (
          <Button size="sm" className="gap-1.5" onClick={openRatingDialog}>
            <Plus className="w-3.5 h-3.5" /> 新增年度能力評估
          </Button>
        )}
      </div>

      {/* AI Summary */}
      {canUseAi && (aiSummary || aiLoading) && (
        <Card className="border-violet-200 bg-violet-50/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-violet-700">
              <Sparkles className="w-4 h-4" /> AI 進度摘要
            </CardTitle>
          </CardHeader>
          <CardContent>
            {aiLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> 正在分析歷年訓練記錄...
              </div>
            ) : (
              <RichMarkdown className="text-sm">{aiSummary}</RichMarkdown>
            )}
          </CardContent>
        </Card>
      )}

      {/* Yearly skill radar */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-base">能力發展雷達圖（各年度比較）</CardTitle>
            <div className="flex gap-1">
              {ALL_GOAL_TYPES.map(t => (
                <button key={t} onClick={() => setRadarType(t)}
                  className={`px-2 py-1 rounded-md text-xs border transition-colors ${radarType === t ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted border-border'}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!hasRadarData || radarYears.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
              {radarType} 尚未進行能力評估
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <RadarChart data={radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 5]} tickCount={6} tick={{ fontSize: 9 }} />
                {radarYears.map((y, idx) => (
                  <Radar key={y} name={`${y}年`} dataKey={y}
                    stroke={RADAR_COLORS[idx % RADAR_COLORS.length]}
                    fill={RADAR_COLORS[idx % RADAR_COLORS.length]}
                    fillOpacity={0.2} />
                ))}
                <Tooltip formatter={v => v !== null ? `${v} 分` : '無資料'} />
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue placeholder="類型" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部類型</SelectItem>
            {ALL_GOAL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterYear} onValueChange={setFilterYear}>
          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue placeholder="年份" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部年份</SelectItem>
            {allYears.map(y => <SelectItem key={y} value={y}>{y}年</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Timeline */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 text-sm text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
          {events.length === 0 ? '此學生尚無治療記錄、目標達成或里程碑資料' : '所選條件下沒有資料'}
        </div>
      ) : (
        <div className="space-y-5">
          {byYear.map(([year, items]) => (
            <div key={year}>
              <div className="sticky top-0 bg-background py-1 z-10 mb-2">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <span className="text-lg">{year}年</span>
                  <span className="text-xs text-muted-foreground font-normal">{yearStats(items)}</span>
                </h3>
              </div>
              <div className="relative pl-6 space-y-2.5">
                <div className="absolute left-2.5 top-1 bottom-1 w-0.5 bg-border" />
                {items.map(item => {
                  const Icon = item.icon;
                  const isRating = item.kind === 'skill_rating';
                  return (
                    <div key={item.id} className="relative">
                      <div className={`absolute -left-[1.1325rem] top-3 w-3 h-3 rounded-full border-2 border-card ${TYPE_DOT[item.type] || 'bg-slate-400'}`} />
                      <div
                        className={`ml-2 p-3 rounded-lg border ${TYPE_COLORS[item.type] || 'bg-muted border-border'} ${isRating ? 'cursor-pointer hover:ring-2 hover:ring-primary/30 transition-shadow' : ''}`}
                        onClick={isRating ? () => setDetailEvent(item) : undefined}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5">
                            <Icon className="w-3.5 h-3.5" />
                            <span className="text-xs font-semibold">{item.date} · {item.title}</span>
                          </div>
                          {item.score !== null && (
                            <Badge variant="outline" className="text-[10px] flex-shrink-0">
                              {isRating ? `${item.score} 分` : `${item.score}%`}
                            </Badge>
                          )}
                        </div>
                        {item.content && <p className="text-xs">{item.content}</p>}
                        {isRating && <p className="text-[10px] text-muted-foreground mt-1">點擊查看詳情</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-[10px] text-muted-foreground text-center">
        資料來源：student_goal_scores · milestones · student_skill_ratings
      </p>

      {/* Annual Skill Rating Dialog */}
      <Dialog open={showRatingDialog} onOpenChange={v => !v && setShowRatingDialog(false)}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto p-0">
          <div className="px-5 pt-5 pb-3">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <Award className="w-4 h-4" /> 年度能力評估
              </DialogTitle>
            </DialogHeader>
            <div className="flex gap-2 mt-3">
              {allowedTypes.map(t => (
                <button key={t} onClick={() => handleTypeChange(t)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition-all ${ratingForm.type === t ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted border-border text-muted-foreground'}`}>
                  {t}
                </button>
              ))}
            </div>
            <div className="mt-2">
              <Input type="date" value={ratingForm.rated_date} onChange={e => setRatingForm(p => ({ ...p, rated_date: e.target.value }))} className="h-8 text-xs" />
            </div>
          </div>

          <div className="border-t">
            {(SKILL_DIMENSIONS[ratingForm.type] || []).map((dim, idx) => {
              const entry = ratingForm.dimensions[dim] || { score: null, comment: '' };
              const scoreColors = ['', 'bg-red-500', 'bg-orange-400', 'bg-amber-400', 'bg-lime-500', 'bg-green-500'];
              return (
                <div key={dim} className={`px-5 py-3 ${idx > 0 ? 'border-t' : ''} ${entry.score ? 'bg-muted/20' : ''}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{dim}</p>
                      {entry.score && <p className="text-[10px] text-muted-foreground mt-0.5">{SCORE_LABELS[entry.score]}</p>}
                    </div>
                    <div className="flex gap-0.5 flex-shrink-0">
                      {[1, 2, 3, 4, 5].map(n => (
                        <button key={n} onClick={() => setRatingForm(p => ({ ...p, dimensions: { ...p.dimensions, [dim]: { ...p.dimensions[dim], score: n } } }))}
                          className={`w-7 h-7 rounded-full text-[11px] font-bold transition-all ${
                            entry.score === n ? `${scoreColors[n]} text-white shadow-sm scale-110` :
                            entry.score && n <= entry.score ? `${scoreColors[n]} text-white opacity-40` :
                            'bg-muted/60 text-muted-foreground hover:bg-muted'
                          }`}>
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  {entry.score && (
                    <input
                      type="text"
                      value={entry.comment}
                      onChange={e => setRatingForm(p => ({ ...p, dimensions: { ...p.dimensions, [dim]: { ...p.dimensions[dim], comment: e.target.value } } }))}
                      placeholder="評語（選填）"
                      className="w-full mt-2 text-xs bg-transparent border-b border-dashed border-border/50 focus:border-primary outline-none pb-1 placeholder:text-muted-foreground/40"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="px-5 py-3 border-t">
            <FiveWOneHInput
              aiMode={aiFormMode}
              fields={overallW5h1h}
              onFieldsChange={setOverallW5h1h}
              aiText={overallAiText}
              onAiTextChange={setOverallAiText}
              context={`${ratingForm.type} 年度能力評估 — ${student?.name_zh || ''}`}
              validationMessage={overallW5h1hError}
              onValidationMessageChange={setOverallW5h1hError}
              aiTextLabel="整體評語"
              aiTextPlaceholder="對此學生的整體能力表現、進步或建議，須涵蓋 5W1H…"
            />
          </div>

          <div className="flex items-center justify-between px-5 py-3 border-t bg-muted/30">
            <p className="text-xs text-muted-foreground">
              {Object.values(ratingForm.dimensions).filter(d => d.score).length} / {(SKILL_DIMENSIONS[ratingForm.type] || []).length} 已評分
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowRatingDialog(false)}>取消</Button>
              <Button size="sm" onClick={() => saveMutation.mutate()} disabled={!allDimsRated || saveMutation.isPending}>
                {saveMutation.isPending ? '儲存中...' : '儲存評估'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Rating Detail Dialog */}
      <Dialog open={!!detailEvent} onOpenChange={v => !v && setDetailEvent(null)}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto p-0">
          {detailEvent && (() => {
            const scoreColors = ['', 'bg-red-500', 'bg-orange-400', 'bg-amber-400', 'bg-lime-500', 'bg-green-500'];
            return (
              <>
                <div className="px-5 pt-5 pb-3">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-base">
                      <Award className="w-4 h-4" /> {detailEvent.title}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                    <span>日期：{detailEvent.date}</span>
                    <span>評分者：{detailEvent.ratedBy}</span>
                    <Badge variant="outline" className="text-[10px]">平均 {detailEvent.score} 分</Badge>
                  </div>
                </div>
                <div className="border-t divide-y">
                  {(detailEvent.dims || []).map(dim => (
                    <div key={dim.dimension} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{dim.dimension}</p>
                        <p className="text-[10px] text-muted-foreground">{SCORE_LABELS[dim.score] || ''}</p>
                      </div>
                      <div className="flex gap-0.5 flex-shrink-0">
                        {[1, 2, 3, 4, 5].map(n => (
                          <div key={n} className={`w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center ${
                            n <= dim.score ? `${scoreColors[n]} text-white` : 'bg-muted/60 text-muted-foreground'
                          }`}>
                            {n}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                {detailEvent.overallComment && (
                  <div className="px-5 py-3 border-t">
                    <p className="text-xs font-medium text-muted-foreground mb-1">整體評語</p>
                    <p className="text-sm">{detailEvent.overallComment}</p>
                  </div>
                )}
                <div className="px-5 py-3 border-t bg-muted/30 flex justify-end">
                  <Button variant="outline" size="sm" onClick={() => setDetailEvent(null)}>關閉</Button>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
