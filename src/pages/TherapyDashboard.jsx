import React, { useState, useMemo } from 'react';
import { TrendingUp, Award, CalendarCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import useStudents from '@/lib/useStudents';
import { useQuery } from '@tanstack/react-query';
import { StudentGoal, StudentSkillRating } from '@/api/entities';
import { CLASSES } from '@/lib/constants';
import { SKILL_DIMENSIONS } from '@/pages/TrainingLibrary';
import StudentPicker from '@/components/students/StudentPicker';
import { useNavigate } from 'react-router-dom';

import { ALL_GOAL_TYPES, EXTENDED_THERAPY_TABS } from '@/lib/therapyTypes';

const TYPE_COLORS = {
  PT: '#22c55e',
  OT: '#a855f7',
  ST: '#f97316',
  ...Object.fromEntries(EXTENDED_THERAPY_TABS.map((t) => [t.type, t.hex])),
};
const TYPE_LABELS = {
  PT: 'PT 物理治療',
  OT: 'OT 職業治療',
  ST: 'ST 言語治療',
  ...Object.fromEntries(EXTENDED_THERAPY_TABS.map((t) => [t.type, t.label])),
};
const RADAR_FILLS = { ...TYPE_COLORS };
TYPE_COLORS['班主任訓練'] = TYPE_COLORS['遊戲治療'];
TYPE_LABELS['班主任訓練'] = '遊戲治療';
RADAR_FILLS['班主任訓練'] = RADAR_FILLS['遊戲治療'];

export default function TherapyDashboard() {
  const navigate = useNavigate();
  const { students: allStudents } = useStudents();
  const { data: allGoals = [] } = useQuery({ queryKey: ['student_goals_all'], queryFn: () => StudentGoal.list() });
  const { data: allSkillRatings = [] } = useQuery({ queryKey: ['student_skill_ratings_all'], queryFn: () => StudentSkillRating.list() });

  const [filterClass, setFilterClass] = useState('all');
  const [selectedStudent, setSelectedStudent] = useState(null);

  const filtered = allStudents.filter(s => filterClass === 'all' || s.class_name === filterClass);
  const student = selectedStudent ? allStudents.find(s => s.id === selectedStudent) : null;

  const studentGoals = useMemo(() => allGoals.filter(g => g.student_id === student?.id), [allGoals, student?.id]);
  const studentRatings = useMemo(() => allSkillRatings.filter(r => r.student_id === student?.id), [allSkillRatings, student?.id]);

  const radarDataByType = useMemo(() => {
    const result = {};
    for (const type of Object.keys(SKILL_DIMENSIONS)) {
      const dims = SKILL_DIMENSIONS[type];
      const typeRatings = studentRatings.filter(r => r.type === type);
      if (typeRatings.length === 0) continue;

      const latestByDim = {};
      for (const r of typeRatings) {
        const prev = latestByDim[r.dimension];
        if (!prev || r.rated_date > prev.rated_date) {
          latestByDim[r.dimension] = r;
        }
      }

      result[type] = dims.map(dim => ({
        dimension: dim,
        score: latestByDim[dim]?.score || 0,
        fullMark: 5,
      }));
    }
    return result;
  }, [studentRatings]);

  const goalStats = useMemo(() => {
    const active = studentGoals.filter(g => g.status === '進行中').length;
    const achieved = studentGoals.filter(g => g.status === '已達成').length;
    return { active, achieved, total: studentGoals.length };
  }, [studentGoals]);

  const summaryRows = useMemo(() => {
    return filtered.slice(0, 20).map(s => {
      const goals = allGoals.filter(g => g.student_id === s.id);
      const active = goals.filter(g => g.status === '進行中').length;
      const achieved = goals.filter(g => g.status === '已達成').length;
      const ratings = allSkillRatings.filter(r => r.student_id === s.id);
      const latestRating = ratings.sort((a, b) => (b.rated_date || '').localeCompare(a.rated_date || ''))[0];
      return { student: s, active, achieved, total: goals.length, latestRatingDate: latestRating?.rated_date || null };
    });
  }, [filtered, allGoals, allSkillRatings]);

  const typesWithData = Object.keys(radarDataByType);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex items-center gap-2">
        <TrendingUp className="w-6 h-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">學生進度儀表板</h1>
          <p className="text-muted-foreground text-sm">訓練目標 · 能力評估</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">班別</label>
          <Select value={filterClass} onValueChange={setFilterClass}>
            <SelectTrigger className="w-28 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部</SelectItem>
              {CLASSES.map(c => <SelectItem key={c} value={c}>{c}班</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1 min-w-48">
          <label className="text-xs font-medium text-muted-foreground mb-1 block">選擇學生</label>
          <StudentPicker students={filtered} value={selectedStudent} onChange={setSelectedStudent} maxVisible={5} />
        </div>
      </div>

      {!student && (
        <div className="text-center py-10 text-muted-foreground text-sm border rounded-lg bg-muted/20">
          請先選擇學生以查看詳細進度
        </div>
      )}

      {/* Student summary card */}
      {student && <Card>
        <CardContent className="p-4 flex items-center gap-4 flex-wrap">
          <img src={student.photo_url} alt={student.name_zh} className="w-14 h-14 rounded-full border-2 border-border flex-shrink-0" onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-lg">{student.name_zh}</h2>
              <span className="text-muted-foreground text-sm">{student.student_id} · {student.class_name}班</span>
            </div>
            <div className="flex flex-wrap gap-1 mt-1">
              {student.disability_types?.map(d => <Badge key={d} variant="outline" className="text-xs">{d}</Badge>)}
            </div>
          </div>
          <div className="flex gap-6 flex-wrap">
            <div className="text-center">
              <p className="text-2xl font-bold text-amber-600">{goalStats.active}</p>
              <p className="text-xs text-muted-foreground">進行中目標</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">{goalStats.achieved}</p>
              <p className="text-xs text-muted-foreground">已達成目標</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-muted-foreground">{goalStats.total}</p>
              <p className="text-xs text-muted-foreground">總目標數</p>
            </div>
          </div>
        </CardContent>
      </Card>}


      {/* Skill Radar Charts */}
      {student && <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Award className="w-4 h-4" /> 最新能力發展雷達圖
          </CardTitle>
        </CardHeader>
        <CardContent>
          {typesWithData.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              尚未進行能力評估（可在學生成長軌跡中新增）
            </div>
          ) : (
            <div className={`grid gap-4 ${typesWithData.length === 1 ? 'grid-cols-1 max-w-md mx-auto' : typesWithData.length === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2'}`}>
              {typesWithData.map(type => (
                <div key={type} className="space-y-1">
                  <p className="text-sm font-medium text-center" style={{ color: TYPE_COLORS[type] }}>{TYPE_LABELS[type] || type}</p>
                  <ResponsiveContainer width="100%" height={240}>
                    <RadarChart data={radarDataByType[type]} cx="50%" cy="50%" outerRadius="70%">
                      <PolarGrid stroke="#e5e7eb" />
                      <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11 }} />
                      <PolarRadiusAxis angle={90} domain={[0, 5]} tickCount={6} tick={{ fontSize: 9 }} />
                      <Radar dataKey="score" stroke={RADAR_FILLS[type]} fill={RADAR_FILLS[type]} fillOpacity={0.25} strokeWidth={2} />
                      <Tooltip formatter={(val) => [`${val}/5`, '評分']} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>}

      {/* All students summary table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Award className="w-4 h-4" /> {filterClass === 'all' ? '全校' : `${filterClass}班`}學生進度總覽
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {summaryRows.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">無學生資料</p>
          ) : (
            <table className="w-full text-sm min-w-[400px]">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 pr-4 font-medium text-muted-foreground">學生</th>
                  <th className="text-center py-2 px-3 font-medium text-muted-foreground">進行中</th>
                  <th className="text-center py-2 px-3 font-medium text-muted-foreground">已達成</th>
                  <th className="text-center py-2 px-3 font-medium text-muted-foreground">最近評估</th>
                </tr>
              </thead>
              <tbody>
                {summaryRows.map(row => (
                  <tr
                    key={row.student.id}
                    className={`border-b last:border-0 hover:bg-muted/20 cursor-pointer ${selectedStudent === row.student.id ? 'bg-primary/5' : ''}`}
                    onClick={() => setSelectedStudent(row.student.id)}
                  >
                    <td className="py-2 pr-4">
                      <div className="flex items-center gap-2">
                        <img src={row.student.photo_url} alt={row.student.name_zh} className="w-7 h-7 rounded-full flex-shrink-0" onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }} />
                        <div>
                          <p className="font-medium text-sm">{row.student.name_zh}</p>
                          <p className="text-xs text-muted-foreground">{row.student.class_name}班</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="text-amber-600 font-medium">{row.active}</span>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="text-green-600 font-medium">{row.achieved}</span>
                    </td>
                    <td className="py-2 px-3 text-center text-xs text-muted-foreground">
                      {row.latestRatingDate || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
