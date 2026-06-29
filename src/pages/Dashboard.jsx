import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, AlertTriangle, Users, Eye, Target, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import StudentCard from '@/components/students/StudentCard';
import { ROLE_LABELS } from '@/lib/constants';
import useDemoUser from '@/lib/demoUser';
import useStudents from '@/lib/useStudents';
import { useQuery } from '@tanstack/react-query';
import { Notification, StudentGoal, WatchGroup, WatchGroupStudent } from '@/api/entities';

export default function Dashboard() {
  const { currentRole, userName, assignedClass } = useDemoUser();
  const { students: allStudents } = useStudents();
  const { data: notifications = [] } = useQuery({ queryKey: ['notifications'], queryFn: () => Notification.list('-created_date', 10) });
  const { data: studentGoals = [] } = useQuery({ queryKey: ['student_goals'], queryFn: () => StudentGoal.list('-assigned_date') });
  const { data: watchGroups = [] } = useQuery({ queryKey: ['watch-groups'], queryFn: () => WatchGroup.list('-created_date') });
  const { data: watchGroupStudents = [] } = useQuery({ queryKey: ['watch-group-students'], queryFn: () => WatchGroupStudent.list() });
  const myStudents = allStudents.filter(s => s.class_name === assignedClass);
  const alertStudents = allStudents.filter(s => s.dietary_alert);
  const goalSummaryByStudent = React.useMemo(() => {
    const summary = {};
    for (const goal of studentGoals) {
      if (!goal?.student_id || !goal?.type || !goal?.title) continue;
      if (!summary[goal.student_id]) summary[goal.student_id] = {};
      if (!summary[goal.student_id][goal.type]) {
        summary[goal.student_id][goal.type] = goal.title;
      }
    }
    return summary;
  }, [studentGoals]);

  const activeGoals = studentGoals.filter(g => g.status === '進行中').length;
  const achievedGoals = studentGoals.filter(g => g.status === '已達成').length;
  const concernStudents = React.useMemo(() => {
    const groupMap = Object.fromEntries(watchGroups.map((group) => [group.id, group]));
    return watchGroupStudents
      .map((link) => {
        const student = allStudents.find((s) => s.id === link.student_id);
        if (!student) return null;
        return {
          id: `${link.group_id}:${link.student_id}`,
          student,
          groupName: groupMap[link.group_id]?.name || '關注組',
          note: link.note || '',
        };
      })
      .filter(Boolean)
      .slice(0, 6);
  }, [watchGroups, watchGroupStudents, allStudents]);

  const STATS = [
    { label: '在學學生', value: allStudents.length, icon: Users, color: 'text-primary', bg: 'bg-primary/10' },
    { label: '進行中目標', value: activeGoals, icon: Target, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: '已達成目標', value: achievedGoals, icon: TrendingUp, color: 'text-green-600', bg: 'bg-green-50' },
    { label: '個別學生飲食禁忌', value: alertStudents.length, icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50' },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">歡迎回來，{userName}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {ROLE_LABELS[currentRole]} · {new Date().toLocaleDateString('zh-HK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/Watchlist" className="w-full sm:w-auto">
            <Button className="gap-2 w-full sm:w-auto">
              <Eye className="w-4 h-4" />
              關注組
            </Button>
          </Link>
        </div>
      </div>

      {/* Urgent alerts */}
      {alertStudents.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <h2 className="font-semibold text-red-700">個別學生飲食禁忌</h2>
            <Badge className="bg-red-600 text-white">{alertStudents.length}</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {alertStudents.map(s => (
              <Link key={s.id} to={`/StudentProfile?id=${s.id}`}>
                <div className="bg-white border border-red-200 rounded-lg p-3 hover:bg-red-50 transition-colors">
                  <p className="font-semibold text-sm text-red-700">{s.name_zh} ({s.class_name}班)</p>
                  <p className="text-xs text-red-600 mt-0.5">{s.dietary_restrictions}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STATS.map(stat => (
          <Card key={stat.label} className="border">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className={`w-9 h-9 ${stat.bg} rounded-lg flex items-center justify-center`}>
                  <stat.icon className={`w-5 h-5 ${stat.color}`} />
                </div>
              </div>
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* My class students */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-foreground">{assignedClass}班 · 我的學生（{myStudents.length}人）</h2>
            <Link to="/StudentList" className="text-sm text-primary hover:underline">全部學生</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {myStudents.map(s => <StudentCard key={s.id} student={s} goalSummary={goalSummaryByStudent[s.id]} />)}
          </div>
          <Card className="mt-4">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Dashboard 關注組學生</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {concernStudents.length === 0 ? (
                <p className="text-sm text-muted-foreground">目前沒有關注組學生。</p>
              ) : (
                concernStudents.map((item) => (
                  <Link key={item.id} to={`/StudentProfile?id=${item.student.id}`} className="block">
                    <div className="rounded-lg border p-3 hover:bg-muted/40 transition-colors">
                      <p className="text-sm font-semibold">{item.student.name_zh} · {item.student.class_name}班</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{item.groupName}</p>
                      <p className="text-xs mt-1">{item.note || '（未填寫關注備註）'}</p>
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Notifications */}
          <Card>
            <CardHeader className="pb-2 px-4 pt-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Bell className="w-4 h-4" /> 最新通知
                </CardTitle>
                <Link to="/Notifications" className="text-xs text-primary hover:underline">全部</Link>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-2">
              {notifications.slice(0, 5).map(n => (
                <div key={n.id} className={`p-2.5 rounded-lg text-xs ${
                  n.type === 'urgent' ? 'bg-red-50 border border-red-200' :
                  n.type === 'conflict' ? 'bg-amber-50 border border-amber-200' :
                  'bg-muted'
                }`}>
                  <p className={`font-medium ${
                    n.type === 'urgent' ? 'text-red-700' :
                    n.type === 'conflict' ? 'text-amber-700' : 'text-foreground'
                  }`}>{n.title}</p>
                  <p className="text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                </div>
              ))}
            </CardContent>
          </Card>

        </div>
      </div>
    </div>
  );
}