import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, SlidersHorizontal, Archive, UserPlus, Download, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import StudentCard from '@/components/students/StudentCard';
import StudentOverviewDashboard from '@/components/students/StudentOverviewDashboard';
import { CLASSES, DISABILITY_TYPES, ADMIN_ROLES, normalizeAppRole } from '@/lib/constants';
import { LayoutDashboard, List } from 'lucide-react';
import usePagination from '@/lib/usePagination';
import PaginationBar from '@/components/ui/PaginationBar';
import useStudents from '@/lib/useStudents';
import useDemoUser from '@/lib/demoUser';
import { useAuth } from '@/lib/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { StudentGoal, Student } from '@/api/entities';
import { exportStudentsExcel } from '@/api/studentQuery';
import { buildStudentListFilter } from '@/lib/buildStudentListFilter';

const ALL_CLASSES = ['1A','1B','2A','2B','3A','3B','4A','4B','5A','5B','6A','6B'];

const BLANK_STUDENT_FORM = {
  name_zh: '',
  name_en: '',
  student_code: '',
  class_name: '',
  gender: '',
  date_of_birth: '',
  nationality: '華語',
  disability_types: [],
  photo_url: '',
};

export default function StudentList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { currentRole } = useDemoUser();
  const { user: authUser } = useAuth();
  const canAdd = ADMIN_ROLES.includes(currentRole) || ADMIN_ROLES.includes(normalizeAppRole(authUser?.role)) || normalizeAppRole(authUser?.role) === 'demo_admin' || currentRole === 'demo_admin';

  const [showArchived, setShowArchived] = useState(false);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [addForm, setAddForm] = useState(BLANK_STUDENT_FORM);
  const [addError, setAddError] = useState('');
  const { students: activeStudents, archivedStudents, archiveStudent, unarchiveStudent, isArchiving, isLoading } = useStudents();
  const allStudents = showArchived ? archivedStudents : activeStudents;

  const createStudentMutation = useMutation({
    mutationFn: (record) => Student.create(record),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      setShowAddStudent(false);
      setAddForm(BLANK_STUDENT_FORM);
      setAddError('');
      if (created?.id) navigate(`/StudentProfile?id=${created.id}`);
    },
    onError: (err) => {
      setAddError(err?.message || '建立學生時發生錯誤');
    },
  });

  const submitNewStudent = () => {
    setAddError('');
    if (!addForm.name_zh.trim()) return setAddError('請輸入中文姓名');
    if (!addForm.student_code.trim()) return setAddError('請輸入學號 (Student Code)');
    if (!addForm.class_name) return setAddError('請選擇班別');
    if (!addForm.gender) return setAddError('請選擇性別');
    if (!addForm.date_of_birth) return setAddError('請輸入出生日期');
    
    // Generate default avatar if no photo is provided
    let finalPhotoUrl = addForm.photo_url?.trim();
    if (!finalPhotoUrl) {
      // Use DiceBear Avataaars with deterministic seed based on their name (or student code)
      const seed = addForm.name_en ? addForm.name_en.replace(/\s+/g, '') : addForm.student_code;
      // Assign background color based on gender
      const bgColor = addForm.gender === '男' ? 'b6e3f4' : addForm.gender === '女' ? 'ffdfbf' : 'd1d4f9';
      finalPhotoUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${bgColor}`;
    }

    createStudentMutation.mutate({
      name_zh: addForm.name_zh.trim(),
      name_en: addForm.name_en.trim() || null,
      student_code: addForm.student_code.trim(),
      class_name: addForm.class_name,
      gender: addForm.gender,
      date_of_birth: addForm.date_of_birth,
      nationality: addForm.nationality || null,
      disability_types: addForm.disability_types.length > 0 ? addForm.disability_types : null,
      photo_url: finalPhotoUrl,
      status: '在學',
    });
  };

  const toggleDisability = (d) => setAddForm(p => ({
    ...p,
    disability_types: p.disability_types.includes(d) ? p.disability_types.filter(x => x !== d) : [...p.disability_types, d]
  }));

  // Suggest next student_code based on existing pattern (e.g. SEN-2526-008 → SEN-2526-009)
  const suggestStudentCode = () => {
    const allCodes = [...activeStudents, ...archivedStudents].map(s => s.student_code || s.student_id).filter(Boolean);
    const yearPrefix = `SEN-${String(new Date().getFullYear() - 2000).slice(-2)}${String(new Date().getFullYear() - 1999).slice(-2)}`;
    const matching = allCodes.filter(c => c?.startsWith?.(yearPrefix));
    const numbers = matching.map(c => parseInt(c.split('-').pop(), 10)).filter(n => !isNaN(n));
    const next = (numbers.length > 0 ? Math.max(...numbers) : 0) + 1;
    let suggestion = `${yearPrefix}-${String(next).padStart(3, '0')}`;
    let attempt = next;
    while (allCodes.includes(suggestion)) {
      attempt++;
      suggestion = `${yearPrefix}-${String(attempt).padStart(3, '0')}`;
    }
    return suggestion;
  };
  const [view, setView] = useState('list'); // 'list' | 'dashboard'
  const [search, setSearch] = useState('');
  const [filterGender, setFilterGender] = useState('all');
  const [filterClass, setFilterClass] = useState('all');
  const [filterNationality, setFilterNationality] = useState('all');
  const [filterDisability, setFilterDisability] = useState('all');
  const [filterAgeMin, setFilterAgeMin] = useState('');
  const [filterAgeMax, setFilterAgeMax] = useState('');
  const [filterBirthMonth, setFilterBirthMonth] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { data: studentGoals = [] } = useQuery({
    queryKey: ['student_goals'],
    queryFn: () => StudentGoal.list('-assigned_date'),
  });
  const goalSummaryByStudent = useMemo(() => {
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

  const filtered = useMemo(() => {
    return allStudents.filter(s => {
      const q = search.toLowerCase();
      const matchSearch = !q || s.name_zh.includes(q) || (s.name_en || '').toLowerCase().includes(q) || (s.student_id || '').toLowerCase().includes(q);
      const matchGender = filterGender === 'all' || s.gender === filterGender;
      const matchClass = filterClass === 'all' || s.class_name === filterClass;
      const matchNationality = filterNationality === 'all' || s.nationality === filterNationality;
      const matchDisability = filterDisability === 'all' || s.disability_types?.some(d => d === filterDisability);
      const matchAgeMin = !filterAgeMin || (s.age >= parseInt(filterAgeMin));
      const matchAgeMax = !filterAgeMax || (s.age <= parseInt(filterAgeMax));
      const matchBirthMonth = filterBirthMonth === 'all' || (s.date_of_birth && s.date_of_birth.substring(5, 7) === filterBirthMonth);
      return matchSearch && matchGender && matchClass && matchNationality && matchDisability && matchAgeMin && matchAgeMax && matchBirthMonth;
    });
  }, [allStudents, search, filterGender, filterClass, filterNationality, filterDisability, filterAgeMin, filterAgeMax, filterBirthMonth]);

  const activeFilters = [filterGender, filterClass, filterNationality, filterDisability, filterBirthMonth].filter(f => f !== 'all').length + (filterAgeMin ? 1 : 0) + (filterAgeMax ? 1 : 0);

  const { paged, page, totalPages, total, goTo, reset: resetPage } = usePagination(filtered, 12);


  const clearFilters = () => {
    setFilterGender('all');
    setFilterClass('all');
    setFilterNationality('all');
    setFilterDisability('all');
    setFilterAgeMin('');
    setFilterAgeMax('');
    setFilterBirthMonth('all');
  };

  const currentFilter = useMemo(() => buildStudentListFilter({
    search,
    filterGender,
    filterClass,
    filterNationality,
    filterDisability,
    filterAgeMin,
    filterAgeMax,
    filterBirthMonth,
  }), [search, filterGender, filterClass, filterNationality, filterDisability, filterAgeMin, filterAgeMax, filterBirthMonth]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportStudentsExcel(currentFilter);
    } catch (err) {
      alert(err.message || '匯出失敗');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">
            {showArchived ? '已封存學生' : '學生資料目錄'}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {showArchived
              ? `共 ${archivedStudents.length} 名已封存學生`
              : `共 ${activeStudents.length} 名學生${archivedStudents.length > 0 ? `（${archivedStudents.length} 名已封存）` : ''}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canAdd && !showArchived && (
            <Button
              size="sm"
              className="gap-1.5 h-8 text-xs"
              onClick={() => { setAddForm({ ...BLANK_STUDENT_FORM, student_code: suggestStudentCode() }); setAddError(''); setShowAddStudent(true); }}
            >
              <UserPlus className="w-3.5 h-3.5" /> 新增學生
            </Button>
          )}
          <Button
            size="sm"
            variant={showArchived ? 'default' : 'outline'}
            className="gap-1.5 h-8 text-xs"
            onClick={() => setShowArchived(!showArchived)}
          >
            <Archive className="w-3.5 h-3.5" />
            {showArchived ? '返回在學名單' : `已封存 (${archivedStudents.length})`}
          </Button>
          {!showArchived && (
            <div className="flex gap-1 bg-muted rounded-lg p-1">
              <Button size="sm" variant={view === 'dashboard' ? 'default' : 'ghost'} className="gap-1.5 h-8" onClick={() => setView('dashboard')}>
                <LayoutDashboard className="w-3.5 h-3.5" /> 總覽
              </Button>
              <Button size="sm" variant={view === 'list' ? 'default' : 'ghost'} className="gap-1.5 h-8" onClick={() => setView('list')}>
                <List className="w-3.5 h-3.5" /> 名單
              </Button>
            </div>
          )}
        </div>
      </div>

      {view === 'dashboard' && <StudentOverviewDashboard />}
      {view === 'list' && (<>

      {/* Search & Filter bar */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜尋學生姓名、學號..."
            className="pl-9"
          />
        </div>
        <Button
          variant="outline"
          className="gap-2"
          onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal className="w-4 h-4" />
          篩選
          {activeFilters > 0 && <Badge className="bg-primary text-primary-foreground ml-1 text-xs px-1.5">{activeFilters}</Badge>}
        </Button>
        {activeFilters > 0 && (
          <Button variant="ghost" size="icon" onClick={clearFilters}>
            <X className="w-4 h-4" />
          </Button>
        )}
        <Button variant="outline" className="gap-2" onClick={handleExport} disabled={exporting}>
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          匯出 Excel
        </Button>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="bg-card border rounded-xl p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">性別</label>
            <Select value={filterGender} onValueChange={setFilterGender}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="全部" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                <SelectItem value="男">男</SelectItem>
                <SelectItem value="女">女</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">班別</label>
            <Select value={filterClass} onValueChange={setFilterClass}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="全部" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                {CLASSES.map(c => <SelectItem key={c} value={c}>{c}班</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">國籍</label>
            <Select value={filterNationality} onValueChange={setFilterNationality}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="全部" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                <SelectItem value="華語">華語</SelectItem>
                <SelectItem value="非華語">非華語</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">殘障類型</label>
            <Select value={filterDisability} onValueChange={setFilterDisability}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="全部" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                {DISABILITY_TYPES.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">出生月份</label>
            <Select value={filterBirthMonth} onValueChange={setFilterBirthMonth}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="全部" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部月份</SelectItem>
                {['01','02','03','04','05','06','07','08','09','10','11','12'].map(m => (
                  <SelectItem key={m} value={m}>{parseInt(m)}月</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">最小年齡</label>
            <Input type="number" min={3} max={25} value={filterAgeMin} onChange={e => setFilterAgeMin(e.target.value)} placeholder="如：10" className="h-9 text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">最大年齡</label>
            <Input type="number" min={3} max={25} value={filterAgeMax} onChange={e => setFilterAgeMax(e.target.value)} placeholder="如：16" className="h-9 text-sm" />
          </div>
        </div>
      )}

      {/* Summary badges */}
      <div className="flex gap-2 overflow-x-auto sm:flex-wrap text-xs -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0">
        {[
          { label: '全部', count: allStudents.length, filter: () => clearFilters() },
          ...ALL_CLASSES.map(c => ({
            label: `${c}班`,
            count: allStudents.filter(s => s.class_name === c).length,
            filter: () => setFilterClass(c)
          })).filter(item => item.count > 0)
        ].map(item => (
          <button
            key={item.label}
            onClick={item.filter}
            className={`px-2.5 py-1 rounded-full border transition-colors whitespace-nowrap flex-shrink-0 ${
              (item.label === '全部' && filterClass === 'all') || item.label === `${filterClass}班`
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card text-muted-foreground border-border hover:border-primary hover:text-primary'
            }`}
          >
            {item.label} {item.count}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {paged.map(s => (
              <StudentCard
                key={s.id}
                student={s}
                goalSummary={goalSummaryByStudent[s.id]}
                showArchiveAction
                isArchived={showArchived}
                onArchive={() => archiveStudent(s.id)}
                onUnarchive={() => unarchiveStudent(s.id)}
                isArchiving={isArchiving}
              />
            ))}
          </div>
          <PaginationBar page={page} totalPages={totalPages} total={total} onPageChange={goTo} noun="名學生" />
        </>
      ) : (
        <div className="text-center py-16 text-muted-foreground">
          <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>{showArchived ? '暫無已封存學生' : '找不到符合條件的學生'}</p>
        </div>
      )}
      </>)}

      {/* New Student Dialog */}
      <Dialog open={showAddStudent} onOpenChange={v => !v && setShowAddStudent(false)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserPlus className="w-4 h-4" /> 新增學生</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">中文姓名 *</label>
                <Input value={addForm.name_zh} onChange={e => setAddForm(p => ({ ...p, name_zh: e.target.value }))} placeholder="如：陳小明" className="h-9 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">英文姓名</label>
                <Input value={addForm.name_en} onChange={e => setAddForm(p => ({ ...p, name_en: e.target.value }))} placeholder="如：Chan Siu Ming" className="h-9 text-sm" />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">學號 (Student Code) *</label>
              <Input value={addForm.student_code} onChange={e => setAddForm(p => ({ ...p, student_code: e.target.value }))} placeholder="SEN-YYYY-NNN" className="h-9 text-sm" />
              <p className="text-[10px] text-muted-foreground mt-1">已自動建議下一個學號，可自行修改</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">班別 *</label>
                <Select value={addForm.class_name} onValueChange={v => setAddForm(p => ({ ...p, class_name: v }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="選擇" /></SelectTrigger>
                  <SelectContent>
                    {CLASSES.map(c => <SelectItem key={c} value={c}>{c}班</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">性別 *</label>
                <Select value={addForm.gender} onValueChange={v => setAddForm(p => ({ ...p, gender: v }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="選擇" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="男">男</SelectItem>
                    <SelectItem value="女">女</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">國籍</label>
                <Select value={addForm.nationality} onValueChange={v => setAddForm(p => ({ ...p, nationality: v }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="華語">華語</SelectItem>
                    <SelectItem value="非華語">非華語</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">出生日期 *</label>
              <Input type="date" value={addForm.date_of_birth} onChange={e => setAddForm(p => ({ ...p, date_of_birth: e.target.value }))} className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">殘障類型 (可選擇多項)</label>
              <div className="flex flex-wrap gap-1.5">
                {DISABILITY_TYPES.map(d => {
                  const active = addForm.disability_types.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDisability(d)}
                      className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                        active ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted border-border'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
            
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">照片網址 (選填)</label>
              <Input 
                value={addForm.photo_url || ''} 
                onChange={e => setAddForm(p => ({ ...p, photo_url: e.target.value }))} 
                placeholder="https://... (若留空，將自動生成頭像)" 
                className="h-9 text-sm" 
              />
            </div>

            {addError && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700">
                {addError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowAddStudent(false)} disabled={createStudentMutation.isPending}>取消</Button>
              <Button onClick={submitNewStudent} disabled={createStudentMutation.isPending}>
                {createStudentMutation.isPending ? '建立中...' : '建立並前往資料頁'}
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground text-center">建立後會自動跳至學生資料頁，可繼續完善其他資料（醫療、家庭、訓練目標等）</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}