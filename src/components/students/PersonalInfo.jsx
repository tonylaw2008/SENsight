import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

function InfoRow({ label, value }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 pb-2.5 border-b last:border-0 last:pb-0">
      <span className="text-xs font-medium text-muted-foreground w-28 flex-shrink-0">{label}</span>
      <span className="text-sm text-foreground">{value || '—'}</span>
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

function DobInput({ value, onChange }) {
  const yearRef = React.useRef(null);
  const monthRef = React.useRef(null);
  const dayRef = React.useRef(null);

  const parts = (value || '').split('-');
  const [y, setY] = React.useState(parts[0] || '');
  const [m, setM] = React.useState(parts[1] || '');
  const [d, setD] = React.useState(parts[2] || '');

  React.useEffect(() => {
    const p = (value || '').split('-');
    setY(p[0] || ''); setM(p[1] || ''); setD(p[2] || '');
  }, [value]);

  const emit = (yy, mm, dd) => {
    if (yy.length === 4 && mm.length === 2 && dd.length === 2) {
      onChange(`${yy}-${mm}-${dd}`);
    }
  };

  const handleYear = (e) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 4);
    setY(v);
    if (v.length === 4) { emit(v, m, d); monthRef.current?.focus(); monthRef.current?.select(); }
  };
  const handleMonth = (e) => {
    let v = e.target.value.replace(/\D/g, '').slice(0, 2);
    if (v.length === 1 && Number(v) > 1) v = '0' + v;
    setM(v);
    if (v.length === 2) {
      const clamped = String(Math.min(Math.max(Number(v), 1), 12)).padStart(2, '0');
      setM(clamped);
      emit(y, clamped, d);
      dayRef.current?.focus(); dayRef.current?.select();
    }
  };
  const handleDay = (e) => {
    let v = e.target.value.replace(/\D/g, '').slice(0, 2);
    if (v.length === 1 && Number(v) > 3) v = '0' + v;
    setD(v);
    if (v.length === 2) {
      const maxDay = y && m ? new Date(Number(y), Number(m), 0).getDate() : 31;
      const clamped = String(Math.min(Math.max(Number(v), 1), maxDay)).padStart(2, '0');
      setD(clamped);
      emit(y, m, clamped);
      dayRef.current?.blur();
    }
  };

  const handleBlur = () => {
    const mm = m ? String(Math.min(Math.max(Number(m), 1), 12)).padStart(2, '0') : '';
    const maxDay = y.length === 4 && mm ? new Date(Number(y), Number(mm), 0).getDate() : 31;
    const dd = d ? String(Math.min(Math.max(Number(d), 1), maxDay)).padStart(2, '0') : '';
    setM(mm);
    setD(dd);
    if (y.length === 4 && mm && dd) onChange(`${y}-${mm}-${dd}`);
  };

  const inputClass = "h-9 rounded-md border border-input bg-transparent text-sm text-center shadow-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-primary transition-colors";

  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground mb-1 block">出生日期</label>
      <div className="flex items-center gap-1">
        <input ref={yearRef} type="text" inputMode="numeric" value={y} onChange={handleYear} onBlur={handleBlur}
          placeholder="年" maxLength={4} className={`${inputClass} w-[72px]`} onFocus={e => e.target.select()} />
        <span className="text-muted-foreground font-medium">/</span>
        <input ref={monthRef} type="text" inputMode="numeric" value={m} onChange={handleMonth} onBlur={handleBlur}
          placeholder="月" maxLength={2} className={`${inputClass} w-[52px]`} onFocus={e => e.target.select()} />
        <span className="text-muted-foreground font-medium">/</span>
        <input ref={dayRef} type="text" inputMode="numeric" value={d} onChange={handleDay} onBlur={handleBlur}
          placeholder="日" maxLength={2} className={`${inputClass} w-[52px]`} onFocus={e => e.target.select()} />
      </div>
    </div>
  );
}

function calcAge(dob) {
  if (!dob) return '—';
  const today = new Date();
  const birth = new Date(dob);
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
  return `${age} 歲`;
}

export default function PersonalInfo({ data, isEditing, set }) {
  return (
    <div className="space-y-4">
      {/* Basic personal info */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">個人基本資料</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <DobInput value={data.date_of_birth} onChange={v => set('date_of_birth', v)} />
              <EditField label="通訊地址" value={data.address} onChange={v => set('address', v)} />
            </div>
          ) : (
            <>
              <InfoRow label="學生編號" value={data.student_id} />
              <InfoRow label="出生日期" value={data.date_of_birth ? `${data.date_of_birth} （${calcAge(data.date_of_birth)}）` : '—'} />
              <InfoRow label="性別" value={data.gender} />
              <InfoRow label="國籍" value={data.nationality} />
              <InfoRow label="班別" value={`${data.class_name}班`} />
              <InfoRow label="通訊地址" value={data.address} />
              <InfoRow label="就學狀態" value={data.status} />
            </>
          )}
        </CardContent>
      </Card>

      {/* Emergency contact */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">緊急聯絡人</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <EditField label="緊急聯絡人" value={data.emergency_contact} onChange={v => set('emergency_contact', v)} />
              <EditField label="緊急聯絡電話" value={data.emergency_phone} onChange={v => set('emergency_phone', v)} />
            </div>
          ) : (
            <>
              <InfoRow label="緊急聯絡人" value={data.emergency_contact} />
              <InfoRow label="電話" value={data.emergency_phone} />
            </>
          )}
        </CardContent>
      </Card>

      {/* Parents */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">父母聯絡資料</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <EditField label="父親姓名" value={data.father_name} onChange={v => set('father_name', v)} />
              <EditField label="父親電話" value={data.father_phone} onChange={v => set('father_phone', v)} />
              <EditField label="母親姓名" value={data.mother_name} onChange={v => set('mother_name', v)} />
              <EditField label="母親電話" value={data.mother_phone} onChange={v => set('mother_phone', v)} />
            </div>
          ) : (
            <>
              <InfoRow label="父親姓名" value={data.father_name} />
              <InfoRow label="父親電話" value={data.father_phone} />
              <InfoRow label="母親姓名" value={data.mother_name} />
              <InfoRow label="母親電話" value={data.mother_phone} />
            </>
          )}
        </CardContent>
      </Card>

      {/* Family background */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">家庭背景 · 社工備註</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {isEditing ? (
            <div className="space-y-3">
              <EditField label="家庭背景" value={data.family_background} onChange={v => set('family_background', v)} multiline />
              <EditField label="社工備註" value={data.social_worker_notes} onChange={v => set('social_worker_notes', v)} multiline />
            </div>
          ) : (
            <>
              <InfoRow label="家庭背景" value={data.family_background || '無記錄'} />
              <InfoRow label="社工備註" value={data.social_worker_notes || '無記錄'} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}