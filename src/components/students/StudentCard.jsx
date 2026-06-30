import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Archive, ArchiveRestore } from 'lucide-react';
import { REHAB_ICONS } from '@/lib/constants';
import { EXTENDED_THERAPY_TABS } from '@/lib/therapyTypes';
import { Button } from '@/components/ui/button';

const DISABILITY_COLORS = {
  'PD (肢體殘障)': 'bg-blue-100 text-blue-700',
  'ASD (自閉症譜系)': 'bg-purple-100 text-purple-700',
  'ADHD (專注力不足/過度活躍症)': 'bg-orange-100 text-orange-700',
  '輕度智障': 'bg-green-100 text-green-700',
  '中度智障': 'bg-yellow-100 text-yellow-700',
  '嚴重智障': 'bg-red-100 text-red-700',
};

export default function StudentCard({
  student,
  goalSummary = {},
  compact = false,
  showArchiveAction = false,
  isArchived = false,
  onArchive,
  onUnarchive,
  isArchiving = false,
}) {
  return (
    <div className={`bg-card border rounded-xl hover:shadow-md transition-all group ${
      student.dietary_alert ? 'border-l-4 border-l-destructive' : ''
    } ${isArchived ? 'opacity-75' : ''} ${compact ? 'p-3' : 'p-4'}`}>
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <Link to={`/StudentProfile?id=${student.id}`} className="relative flex-shrink-0">
          <img 
            src={student.photo_url} 
            alt={student.name_zh}
            className={`rounded-full bg-muted object-cover cursor-pointer ${compact ? 'w-12 h-12' : 'w-16 h-16'}`}
            onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }}
          />
          {student.wheelchair && (
            <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center text-white text-xs">
              ♿
            </span>
          )}
        </Link>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link to={`/StudentProfile?id=${student.id}`}>
              <h3 className={`font-semibold hover:text-primary transition-colors cursor-pointer ${compact ? 'text-sm' : 'text-base'}`}>
                {student.name_zh}
              </h3>
            </Link>
            {student.dietary_alert && (
              <span title="個別學生飲食禁忌">
                <AlertTriangle className="w-4 h-4 text-destructive flex-shrink-0" />
              </span>
            )}
            {isArchived && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-200 text-gray-600 font-medium">已封存</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{student.student_id} · {student.class_name}班 · {student.gender}{student.age ? ` · ${student.age}歲` : ''}</p>
          
          {/* Disability badges */}
          <div className="flex flex-wrap gap-1 mt-1.5">
            {student.disability_types?.slice(0, compact ? 2 : 3).map(d => (
              <span key={d} className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${DISABILITY_COLORS[d] || 'bg-gray-100 text-gray-700'}`}>
                {d.split(' ')[0]}
              </span>
            ))}
            {student.disability_types?.length > (compact ? 2 : 3) && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                +{student.disability_types.length - (compact ? 2 : 3)}
              </span>
            )}
          </div>

          {!compact && (
            <>
              {/* Rehab focus icons */}
              {student.weekly_rehab_focus?.length > 0 && (
                <div className="flex gap-1 mt-2 flex-wrap">
                  {student.weekly_rehab_focus.map(focus => (
                    <span key={focus} title={focus} className="text-base cursor-help">
                      {REHAB_ICONS[focus] || '🎯'}
                    </span>
                  ))}
                </div>
              )}

              {/* Therapy goals — dynamically rendered from goalSummary + legacy fields */}
              <div className="mt-2 space-y-1">
                {[
                  { type: 'PT', color: 'text-green-600', legacy: student.pt_goals },
                  { type: 'OT', color: 'text-purple-600', legacy: student.ot_goals },
                  { type: 'ST', color: 'text-orange-600', legacy: student.st_goals },
                  ...EXTENDED_THERAPY_TABS.map((t) => ({
                    type: t.type,
                    color: t.text,
                    legacy: student[t.goalField] || (t.goalField === 'play_therapy_goals' ? student.game_therapy_goals : null),
                  })),
                ].filter(t => goalSummary?.[t.type] || (goalSummary?.['班主任訓練'] && t.type === '遊戲治療') || t.legacy).map(t => (
                  <p key={t.type} className="text-xs text-muted-foreground line-clamp-1">
                    <span className={`font-medium ${t.color}`}>{t.type}:</span> {goalSummary?.[t.type] || (t.type === '遊戲治療' ? goalSummary?.['班主任訓練'] : null) || t.legacy}
                  </p>
                ))}
              </div>
            </>
          )}

          {/* Archive action */}
          {showArchiveAction && (
            <div className="mt-2 pt-2 border-t">
              {isArchived ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1.5 text-green-600 hover:text-green-700 hover:bg-green-50"
                  onClick={() => onUnarchive?.()}
                  disabled={isArchiving}
                >
                  <ArchiveRestore className="w-3.5 h-3.5" />
                  {isArchiving ? '恢復中...' : '恢復學生'}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs gap-1.5 text-muted-foreground hover:text-destructive"
                  onClick={() => { if (confirm(`確定要封存 ${student.name_zh} 嗎？封存後將不會出現在選擇學生列表中。`)) onArchive?.(); }}
                  disabled={isArchiving}
                >
                  <Archive className="w-3.5 h-3.5" />
                  {isArchiving ? '封存中...' : '封存學生'}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}