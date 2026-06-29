import React, { useState } from 'react';
import { BookOpen, Plus, Search, ChevronDown, ChevronUp, Edit, Save, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ContactLog as ContactLogEntity } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CLASSES } from '@/lib/constants';
import useStudents from '@/lib/useStudents';
import useDemoUser from '@/lib/demoUser';
import usePagination from '@/lib/usePagination';
import PaginationBar from '@/components/ui/PaginationBar';
import StudentPicker from '@/components/students/StudentPicker';

const CONTACT_TYPES = ['電話聯絡', '面談', '家訪', '書面通知', '其他'];

export default function ContactBook() {
  const { userName } = useDemoUser();
  const { students: allStudents } = useStudents();
  const queryClient = useQueryClient();

  const [filterClass, setFilterClass] = useState('all');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const [form, setForm] = useState({
    student_id: '',
    contact_type: '電話聯絡',
    summary: '',
    detail: '',
    follow_up: '',
  });

  const { data: records = [] } = useQuery({
    queryKey: ['contactlog-records'],
    queryFn: () => ContactLogEntity.list('-created_date', 200),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => {
      if (editingRecord) {
        return ContactLogEntity.update(editingRecord.id, data);
      }
      return ContactLogEntity.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contactlog-records'] });
      closeForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => ContactLogEntity.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contactlog-records'] }),
  });

  const closeForm = () => {
    setShowForm(false);
    setEditingRecord(null);
    setForm({ student_id: '', contact_type: '電話聯絡', summary: '', detail: '', follow_up: '' });
  };

  const openNew = () => {
    setEditingRecord(null);
    setForm({ student_id: '', contact_type: '電話聯絡', summary: '', detail: '', follow_up: '' });
    setShowForm(true);
  };

  const openEdit = (record) => {
    setEditingRecord(record);
    setForm({
      student_id: record.student_id || '',
      contact_type: record.contact_type || '電話聯絡',
      summary: record.teacher_message || record.summary || '',
      detail: record.detail || '',
      follow_up: record.follow_up || '',
    });
    setShowForm(true);
  };

  const handleSave = () => {
    const student = allStudents.find(s => s.id === form.student_id);
    if (!student || !form.summary.trim()) return;
    saveMutation.mutate({
      student_id: student.id,
      date: new Date().toISOString().split('T')[0],
      teacher_name: userName,
      summary: form.summary,
      contact_type: form.contact_type,
      detail: form.detail,
      follow_up: form.follow_up,
    });
  };

  const enrichedRecords = records.map(r => {
    const student = allStudents.find(s => s.id === r.student_id);
    return { ...r, student_name: student?.name_zh || '未知', class_name: student?.class_name };
  });

  const filteredRecordsAll = enrichedRecords.filter(r => {
    if (filterClass !== 'all' && r.class_name !== filterClass) return false;
    if (search) {
      const q = search.toLowerCase();
      return (r.student_name?.includes(search)) ||
             (r.summary?.toLowerCase().includes(q));
    }
    return true;
  });

  const { paged: filteredRecords, page, totalPages, total, goTo } = usePagination(filteredRecordsAll, 15);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">聯絡記錄</h1>
            <p className="text-muted-foreground text-sm">記錄及查閱學生的聯絡往來</p>
          </div>
        </div>
        <Button className="gap-1.5" onClick={openNew}>
          <Plus className="w-4 h-4" /> 新增記錄
        </Button>
      </div>

      {/* Filters */}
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
        <div className="relative flex-1 min-w-40">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜尋學生或內容..." className="pl-9 h-9" />
        </div>
      </div>

      {/* Stats */}
      <p className="text-xs text-muted-foreground">
        共 {filteredRecordsAll.length} 條記錄
      </p>

      {/* Records list */}
      {filteredRecords.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground border border-dashed rounded-xl">
          <BookOpen className="w-10 h-10 mx-auto mb-2 opacity-20" />
          <p className="text-sm">暫無聯絡記錄</p>
          <Button size="sm" variant="outline" className="mt-3 gap-1.5" onClick={openNew}>
            <Plus className="w-3.5 h-3.5" /> 新增記錄
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredRecords.map(record => {
            const student = allStudents.find(s => s.id === record.student_id);
            const expanded = expandedId === record.id;

            return (
              <Card key={record.id} className="transition-shadow hover:shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    {student && (
                      <img src={student.photo_url} alt={record.student_name} className="w-9 h-9 rounded-full flex-shrink-0" onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }} />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm">{record.student_name}</p>
                        <span className="text-xs text-muted-foreground">{record.class_name}班</span>
                        {record.contact_type && (
                          <Badge variant="secondary" className="text-[10px]">{record.contact_type}</Badge>
                        )}
                        <span className="text-xs text-muted-foreground">{record.date}</span>
                      </div>
                      <p className="text-sm text-foreground/80 mt-0.5 line-clamp-1">
                        {record.summary}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span className="text-[10px] text-muted-foreground hidden sm:block">{record.teacher_name}</span>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(record)} title="編輯">
                        <Edit className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => { if (confirm('確定刪除此記錄？')) deleteMutation.mutate(record.id); }} title="刪除">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                      <button onClick={() => setExpandedId(expanded ? null : record.id)} className="text-muted-foreground hover:text-foreground p-1">
                        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-3 pt-3 border-t space-y-2 text-sm">
                      <div>
                        <p className="text-xs text-muted-foreground mb-0.5">聯絡摘要</p>
                        <p>{record.teacher_message || record.summary || '—'}</p>
                      </div>
                      {record.detail && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">詳情</p>
                          <p>{record.detail}</p>
                        </div>
                      )}
                      {record.follow_up && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">跟進事項</p>
                          <p className="text-primary">{record.follow_up}</p>
                        </div>
                      )}
                      <div className="text-xs text-muted-foreground pt-1">
                        記錄人：{record.teacher_name} · {record.date} · {record.created_date?.substring(11, 16) || ''}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
          <PaginationBar page={page} totalPages={totalPages} total={total} onPageChange={goTo} noun="條記錄" />
        </div>
      )}

      {/* New / Edit Record Dialog */}
      <Dialog open={showForm} onOpenChange={v => !v && closeForm()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              {editingRecord ? '編輯聯絡記錄' : '新增聯絡記錄'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">學生 *</label>
                <StudentPicker
                  students={allStudents}
                  value={form.student_id}
                  onChange={(id) => setForm(p => ({ ...p, student_id: id }))}
                  maxVisible={5}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">聯絡類型</label>
                <Select value={form.contact_type} onValueChange={v => setForm(p => ({ ...p, contact_type: v }))}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CONTACT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">聯絡摘要 *</label>
              <Input
                value={form.summary}
                onChange={e => setForm(p => ({ ...p, summary: e.target.value }))}
                placeholder="簡要描述聯絡內容"
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">詳細內容</label>
              <Textarea
                value={form.detail}
                onChange={e => setForm(p => ({ ...p, detail: e.target.value }))}
                placeholder="詳細記錄聯絡內容（選填）"
                className="text-sm min-h-[80px]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">跟進事項</label>
              <Input
                value={form.follow_up}
                onChange={e => setForm(p => ({ ...p, follow_up: e.target.value }))}
                placeholder="需要跟進的事項（選填）"
                className="h-9 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={closeForm}>取消</Button>
              <Button
                onClick={handleSave}
                disabled={!form.student_id || !form.summary.trim() || saveMutation.isPending}
                className="gap-1.5"
              >
                <Save className="w-4 h-4" />
                {saveMutation.isPending ? '儲存中...' : '儲存記錄'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
