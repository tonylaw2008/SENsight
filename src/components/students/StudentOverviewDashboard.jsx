import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, AlertTriangle, HeartPulse, Stethoscope } from 'lucide-react';
import useStudents from '@/lib/useStudents';

const CLASSES_ORDER = ['1A','1B','2A','2B','3A','3B','4A','4B','5A','5B','6A','6B'];
const PIE_COLORS = ['#3b82f6','#8b5cf6','#f59e0b','#22c55e','#ef4444','#ec4899','#06b6d4','#f97316'];

export default function StudentOverviewDashboard() {
  const { students } = useStudents();

  // Class distribution
  const classData = CLASSES_ORDER.map(c => ({
    name: c,
    count: students.filter(s => s.class_name === c).length,
  })).filter(c => c.count > 0);

  // Health alerts
  const dietaryAlerts = students.filter(s => s.dietary_alert).length;
  const epilepsyAlerts = students.filter(s => s.epilepsy).length;
  const wheelchairCount = students.filter(s => s.wheelchair).length;
  const tubeFeedingCount = students.filter(s => s.tube_feeding && s.tube_feeding !== '').length;

  // Disability distribution
  const disabilityMap = {};
  students.forEach(s => {
    (s.disability_types || []).forEach(d => {
      const short = d.split(' ')[0];
      disabilityMap[short] = (disabilityMap[short] || 0) + 1;
    });
  });
  const disabilityData = Object.entries(disabilityMap).map(([name, value]) => ({ name, value }));

  // Gender
  const male = students.filter(s => s.gender === '男').length;
  const female = students.filter(s => s.gender === '女').length;

  // Nationality
  const chinese = students.filter(s => s.nationality === '華語').length;
  const nonChinese = students.filter(s => s.nationality === '非華語').length;

  const statCards = [
    { label: '在學學生總數', value: students.length, icon: Users, color: 'text-primary', bg: 'bg-primary/10' },
    { label: '個別學生飲食禁忌', value: dietaryAlerts, icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50' },
    { label: '癲癇症學生', value: epilepsyAlerts, icon: HeartPulse, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: '輪椅使用者', value: wheelchairCount, icon: Stethoscope, color: 'text-blue-600', bg: 'bg-blue-50' },
  ];

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(s => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <div className={`w-9 h-9 ${s.bg} rounded-lg flex items-center justify-center mb-2`}>
                <s.icon className={`w-5 h-5 ${s.color}`} />
              </div>
              <p className="text-2xl font-bold">{s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Class distribution bar chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">各班人數分布</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={classData} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip formatter={(v) => [`${v}人`, '人數']} />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
            <div className="flex gap-4 text-xs text-muted-foreground mt-2 justify-center">
              <span>A班 = 輕度/無智障</span>
              <span>B班 = 中度/嚴重智障</span>
            </div>
          </CardContent>
        </Card>

        {/* Disability pie chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">殘障類型分布</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <PieChart width={160} height={160}>
                <Pie data={disabilityData} cx={75} cy={75} innerRadius={40} outerRadius={70} dataKey="value">
                  {disabilityData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v, n) => [`${v}人`, n]} />
              </PieChart>
              <div className="space-y-1.5 flex-1">
                {disabilityData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                    <span className="text-muted-foreground flex-1">{d.name}</span>
                    <span className="font-semibold">{d.value}人</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: '男生', value: male, total: students.length },
          { label: '女生', value: female, total: students.length },
          { label: '華語', value: chinese, total: students.length },
          { label: '非華語', value: nonChinese, total: students.length },
        ].map(item => (
          <Card key={item.label}>
            <CardContent className="p-3 text-center">
              <p className="text-xl font-bold text-primary">{item.value}</p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <div className="mt-1.5 bg-muted rounded-full h-1.5">
                <div className="bg-primary h-1.5 rounded-full" style={{ width: `${Math.round(item.value / item.total * 100)}%` }} />
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5">{Math.round(item.value / item.total * 100)}%</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Health alerts detail */}
      <Card className="border-amber-200 bg-amber-50/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-amber-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> 健康警示學生名單
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {students.filter(s => s.dietary_alert || s.epilepsy || s.tube_feeding).map(s => (
              <div key={s.id} className="flex items-center gap-2 text-xs p-2 bg-white rounded-lg border border-amber-200">
                <img src={s.photo_url} className="w-6 h-6 rounded-full" onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }} />
                <span className="font-medium">{s.name_zh}</span>
                <span className="text-muted-foreground">{s.class_name}班</span>
                <div className="flex gap-1 ml-auto">
                  {s.dietary_alert && <span className="bg-red-100 text-red-700 px-1 rounded">飲食禁忌</span>}
                  {s.epilepsy && <span className="bg-amber-100 text-amber-700 px-1 rounded">癲癇</span>}
                  {s.tube_feeding && <span className="bg-blue-100 text-blue-700 px-1 rounded">胃喉</span>}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}