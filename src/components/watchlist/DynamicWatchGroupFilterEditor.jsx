import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { listSkillDimensions } from '@/api/skillDimensions';
import { useQuery } from '@tanstack/react-query';

const OPS = [
  { value: 'eq', label: '=' },
  { value: 'gte', label: '>=' },
  { value: 'lte', label: '<=' },
  { value: 'gt', label: '>' },
  { value: 'lt', label: '<' },
];

function buildFilter({ skillType, dimension, op, score, goalTitle }) {
  const conditions = [];
  if (dimension) {
    conditions.push({
      field: 'skill_score',
      op,
      value: Number(score) || 1,
      meta: { type: skillType, dimension },
    });
  }
  if (goalTitle?.trim()) {
    conditions.push({ field: 'goal_title', op: 'contains', value: goalTitle.trim() });
  }
  return { logic: 'and', conditions };
}

function parseFilter(filter) {
  const skill = filter?.conditions?.find((c) => c.field === 'skill_score');
  const goal = filter?.conditions?.find((c) => c.field === 'goal_title');
  return {
    skillType: skill?.meta?.type || 'OT',
    dimension: skill?.meta?.dimension || '',
    op: skill?.op || 'gte',
    score: String(skill?.value ?? '2'),
    goalTitle: goal?.value || '',
  };
}

export default function DynamicWatchGroupFilterEditor({ value, onChange }) {
  const parsed = parseFilter(value || {});
  const [skillType, setSkillType] = React.useState(parsed.skillType);
  const [dimension, setDimension] = React.useState(parsed.dimension);
  const [op, setOp] = React.useState(parsed.op);
  const [score, setScore] = React.useState(parsed.score);
  const [goalTitle, setGoalTitle] = React.useState(parsed.goalTitle);

  const { data: dimensions = [] } = useQuery({
    queryKey: ['skill_dimensions', skillType],
    queryFn: () => listSkillDimensions(skillType),
  });

  const emit = (patch) => {
    const next = {
      skillType,
      dimension,
      op,
      score,
      goalTitle,
      ...patch,
    };
    if (!next.dimension && dimensions[0]) next.dimension = dimensions[0].name;
    onChange(buildFilter(next));
  };

  React.useEffect(() => {
    if (!dimension && dimensions[0]) {
      setDimension(dimensions[0].name);
      emit({ dimension: dimensions[0].name });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimensions]);

  return (
    <div className="space-y-3 border rounded-lg p-3 bg-muted/20">
      <p className="text-xs font-medium text-muted-foreground">動態篩選條件（MVP）</p>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[11px] text-muted-foreground mb-1 block">專業</label>
          <Select value={skillType} onValueChange={(v) => { setSkillType(v); setDimension(''); emit({ skillType: v, dimension: '' }); }}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {['PT', 'OT', 'ST'].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-[11px] text-muted-foreground mb-1 block">能力維度</label>
          <Select value={dimension} onValueChange={(v) => { setDimension(v); emit({ dimension: v }); }}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="選擇維度" /></SelectTrigger>
            <SelectContent>
              {dimensions.map((d) => <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-[11px] text-muted-foreground mb-1 block">運算子</label>
          <Select value={op} onValueChange={(v) => { setOp(v); emit({ op: v }); }}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {OPS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-[11px] text-muted-foreground mb-1 block">分數 (1-5)</label>
          <Input type="number" min={1} max={5} value={score} onChange={(e) => { setScore(e.target.value); emit({ score: e.target.value }); }} className="h-8 text-xs" />
        </div>
      </div>
      <div>
        <label className="text-[11px] text-muted-foreground mb-1 block">訓練目標名稱（包含）</label>
        <Input value={goalTitle} onChange={(e) => { setGoalTitle(e.target.value); emit({ goalTitle: e.target.value }); }} placeholder="選填" className="h-8 text-xs" />
      </div>
    </div>
  );
}

export { buildFilter as buildDynamicWatchGroupFilter };
