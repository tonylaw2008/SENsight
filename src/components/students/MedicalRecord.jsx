import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

function InfoRow({ label, value, alert }) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 pb-2.5 border-b last:border-0 last:pb-0`}>
      <span className="text-xs font-medium text-muted-foreground w-32 flex-shrink-0">{label}</span>
      <span className={`text-sm ${alert ? 'text-red-700 font-semibold' : 'text-foreground'}`}>{value || '—'}</span>
    </div>
  );
}

function EditField({ label, value, onChange, multiline }) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground mb-1 block">{label}</label>
      {multiline
        ? <Textarea value={value || ''} onChange={e => onChange(e.target.value)} className="text-sm min-h-[60px]" />
        : <Input value={value || ''} onChange={e => onChange(e.target.value)} className="h-9 text-sm" />}
    </div>
  );
}

function BoolField({ label, value, onChange }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <input type="checkbox" id={label} checked={!!value} onChange={e => onChange(e.target.checked)} className="w-4 h-4" />
      <label htmlFor={label} className="text-sm font-medium">{label}</label>
    </div>
  );
}

export default function MedicalRecord({ data, isEditing, set }) {
  return (
    <div className="space-y-4">
      {/* Epilepsy / alerts */}
      {(data.epilepsy || data.dietary_alert) && !isEditing && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex flex-wrap gap-2">
          {data.epilepsy && <span className="flex items-center gap-1 text-xs text-red-700 font-semibold"><AlertTriangle className="w-3.5 h-3.5" /> 癲癇症</span>}
          {data.dietary_alert && <span className="flex items-center gap-1 text-xs text-red-700 font-semibold"><AlertTriangle className="w-3.5 h-3.5" /> 個別學生飲食禁忌</span>}
        </div>
      )}

      {/* 健康服藥敏感史 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">健康狀況 · 服藥 · 敏感史</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <BoolField label="癲癇症" value={data.epilepsy} onChange={v => set('epilepsy', v)} />
              <BoolField label="椅上安全帶" value={data.chair_safety_belt} onChange={v => set('chair_safety_belt', v)} />
              <BoolField label="個別學生飲食禁忌" value={data.dietary_alert} onChange={v => set('dietary_alert', v)} />
              <div className="sm:col-span-2"><EditField label="癲癇備註" value={data.epilepsy_notes} onChange={v => set('epilepsy_notes', v)} multiline /></div>
              <div className="sm:col-span-2"><EditField label="胃喉餵奶/服藥時間" value={data.tube_feeding} onChange={v => set('tube_feeding', v)} /></div>
              <EditField label="藥物敏感" value={data.drug_allergy} onChange={v => set('drug_allergy', v)} />
              <EditField label="食物敏感/限制" value={data.food_allergy} onChange={v => set('food_allergy', v)} />
              <EditField label="其他敏感" value={data.other_allergy} onChange={v => set('other_allergy', v)} />
              <div className="sm:col-span-2"><EditField label="運動/活動限制" value={data.activity_restriction} onChange={v => set('activity_restriction', v)} /></div>
              <div className="sm:col-span-2"><EditField label="服用藥物" value={data.medications} onChange={v => set('medications', v)} /></div>
              <div className="sm:col-span-2"><EditField label="病歷及注意事項" value={data.medical_history_notes} onChange={v => set('medical_history_notes', v)} multiline /></div>
            </div>
          ) : (
            <>
              <InfoRow label="癲癇症" value={data.epilepsy ? '有' : '否'} alert={data.epilepsy} />
              {data.epilepsy && <InfoRow label="癲癇備註" value={data.epilepsy_notes} />}
              <InfoRow label="椅上安全帶" value={data.chair_safety_belt ? '需要' : '不需要'} />
              <InfoRow label="胃喉/鼻飼管" value={data.tube_feeding || '否'} />
              <InfoRow label="藥物敏感" value={data.drug_allergy || '無'} />
              <InfoRow label="食物敏感/限制" value={data.food_allergy || '無'} alert={!!data.food_allergy && data.food_allergy !== '無'} />
              <InfoRow label="其他敏感" value={data.other_allergy || '無'} />
              <InfoRow label="運動/活動限制" value={data.activity_restriction || '無'} />
              <InfoRow label="服用藥物" value={data.medications || '無'} />
              <InfoRow label="病歷及注意事項" value={data.medical_history_notes || '無記錄'} />
            </>
          )}
        </CardContent>
      </Card>

      {/* 溝通及輔具 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">溝通及輔具</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <BoolField label="溝通障礙" value={data.communication_disorder} onChange={v => set('communication_disorder', v)} />
              <EditField label="溝通模式" value={data.communication_mode} onChange={v => set('communication_mode', v)} />
              <EditField label="輔助工具(1)" value={data.aac_tool_1} onChange={v => set('aac_tool_1', v)} />
              <EditField label="輔助工具(2)" value={data.aac_tool_2} onChange={v => set('aac_tool_2', v)} />
            </div>
          ) : (
            <>
              <InfoRow label="溝通障礙" value={data.communication_disorder ? '有' : '否'} />
              <InfoRow label="溝通模式" value={data.communication_mode} />
              {data.aac_tool_1 && <InfoRow label="輔助工具(1)" value={data.aac_tool_1} />}
              {data.aac_tool_2 && <InfoRow label="輔助工具(2)" value={data.aac_tool_2} />}
            </>
          )}
        </CardContent>
      </Card>

      {/* 飲食 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">飲食安排</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <BoolField label="吞嚥障礙" value={data.swallowing_disorder} onChange={v => set('swallowing_disorder', v)} />
              <EditField label="進食模式" value={data.eating_mode} onChange={v => set('eating_mode', v)} />
              <EditField label="食物處理質感" value={data.food_texture} onChange={v => set('food_texture', v)} />
              <EditField label="流質處理" value={data.fluid_thickener} onChange={v => set('fluid_thickener', v)} />
              <EditField label="進食餐具" value={data.eating_utensil} onChange={v => set('eating_utensil', v)} />
              <EditField label="進飲餐具" value={data.drinking_utensil} onChange={v => set('drinking_utensil', v)} />
              <EditField label="持餐具用手" value={data.dominant_hand} onChange={v => set('dominant_hand', v)} />
              <div className="sm:col-span-2"><EditField label="食物敏感/限制" value={data.food_allergy} onChange={v => set('food_allergy', v)} /></div>
            </div>
          ) : (
            <>
              <InfoRow label="吞嚥障礙" value={data.swallowing_disorder ? '有' : '否'} alert={data.swallowing_disorder} />
              <InfoRow label="進食模式" value={data.eating_mode} />
              <InfoRow label="食物質感" value={data.food_texture} />
              <InfoRow label="流質處理" value={data.fluid_thickener} />
              <InfoRow label="進食餐具" value={data.eating_utensil} />
              <InfoRow label="進飲餐具" value={data.drinking_utensil} />
              <InfoRow label="持餐具用手" value={data.dominant_hand} />
              <InfoRow label="食物敏感/限制" value={data.food_allergy || '無'} alert={!!data.food_allergy && data.food_allergy !== '無'} />
            </>
          )}
        </CardContent>
      </Card>

      {/* 步行及輔具 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">步行及輔具</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <EditField label="校內助行用具" value={data.indoor_mobility} onChange={v => set('indoor_mobility', v)} />
              <EditField label="出外助行用具" value={data.outdoor_mobility} onChange={v => set('outdoor_mobility', v)} />
              <EditField label="自行上落斜路" value={data.ramp_ability} onChange={v => set('ramp_ability', v)} />
              <EditField label="自行上落樓梯" value={data.stair_ability} onChange={v => set('stair_ability', v)} />
              <EditField label="出外人手比例" value={data.outdoor_staff_ratio} onChange={v => set('outdoor_staff_ratio', v)} />
              <EditField label="腳托" value={data.foot_rest} onChange={v => set('foot_rest', v)} />
            </div>
          ) : (
            <>
              <InfoRow label="校內助行用具" value={data.indoor_mobility} />
              <InfoRow label="出外助行用具" value={data.outdoor_mobility} />
              <InfoRow label="上落斜路能力" value={data.ramp_ability} />
              <InfoRow label="上落樓梯能力" value={data.stair_ability} />
              <InfoRow label="出外人手比例" value={data.outdoor_staff_ratio} />
              <InfoRow label="腳托" value={data.foot_rest || '不需要'} />
            </>
          )}
        </CardContent>
      </Card>

      {/* 聽力視力 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">聽力 · 視力</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <EditField label="視力備註" value={data.vision_notes} onChange={v => set('vision_notes', v)} />
              <EditField label="助視器" value={data.hearing_aid} onChange={v => set('hearing_aid', v)} />
              <EditField label="左耳聽力" value={data.hearing_left} onChange={v => set('hearing_left', v)} />
              <EditField label="右耳聽力" value={data.hearing_right} onChange={v => set('hearing_right', v)} />
            </div>
          ) : (
            <>
              <InfoRow label="視力" value={data.vision_notes || '正常'} />
              <InfoRow label="左耳聽力" value={data.hearing_left} />
              <InfoRow label="右耳聽力" value={data.hearing_right} />
              <InfoRow label="助聽器" value={data.hearing_aid || '否'} />
            </>
          )}
        </CardContent>
      </Card>

      {/* 書寫輸入 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">書寫及輸入</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <EditField label="主手（書寫）" value={data.writing_hand} onChange={v => set('writing_hand', v)} />
              <EditField label="書寫/輸入組" value={data.writing_group} onChange={v => set('writing_group', v)} />
              <EditField label="書寫工具" value={data.writing_tool} onChange={v => set('writing_tool', v)} />
              <EditField label="書寫方格大小" value={data.writing_grid} onChange={v => set('writing_grid', v)} />
            </div>
          ) : (
            <>
              <InfoRow label="主手（書寫）" value={data.writing_hand} />
              <InfoRow label="組別" value={data.writing_group} />
              <InfoRow label="書寫工具" value={data.writing_tool} />
              <InfoRow label="書寫方格" value={data.writing_grid} />
            </>
          )}
        </CardContent>
      </Card>

      {/* 如廁 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">如廁安排</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">自行如廁 / 需要輔助</label>
                <div className="flex gap-2">
                  {['自行如廁', '需要輔助'].map(opt => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => set('toilet_independence', opt)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${
                        data.toilet_independence === opt
                          ? opt === '自行如廁'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700 ring-2 ring-offset-1 ring-emerald-400'
                            : 'bg-amber-50 border-amber-300 text-amber-700 ring-2 ring-offset-1 ring-amber-400'
                          : 'bg-white border-border text-muted-foreground hover:bg-muted/60'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <EditField label="備註（如廁次數、包片模式、表達方式等）" value={data.toilet_notes} onChange={v => set('toilet_notes', v)} multiline />
            </div>
          ) : (
            <>
              <InfoRow
                label="如廁能力"
                value={data.toilet_independence || (data.diaper_mode?.includes('自行') ? '自行如廁' : '需要輔助')}
                alert={data.toilet_independence === '需要輔助' || (!data.toilet_independence && !data.diaper_mode?.includes('自行'))}
              />
              <InfoRow label="備註" value={data.toilet_notes || [data.toilet_frequency, data.diaper_mode, data.toilet_expression].filter(Boolean).join('；') || '—'} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}