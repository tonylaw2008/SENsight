import React, { useState } from 'react';
import { BookOpen, Plus, Edit, Trash2, ChevronDown, ChevronRight, Save, Upload, Download, Languages, FileOutput } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import useDemoUser from '@/lib/demoUser';
import { useAuth } from '@/lib/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TrainingLibraryItem } from '@/api/entities';
import { ALL_GOAL_TYPES, EXTENDED_THERAPY_TABS } from '@/lib/therapyTypes';
import { DEFAULT_TRAINING_LIBRARY_LANGUAGE, TRAINING_LIBRARY_LANGUAGE_CODES, TRAINING_LIBRARY_LANGUAGE_LABELS } from '@/lib/trainingLibraryLanguages';
import TrainingLibraryImportDialog from '@/components/training/TrainingLibraryImportDialog';
import TrainingLibraryMediaDialog from '@/components/training/TrainingLibraryMediaDialog';
import { exportTrainingLibrary } from '@/api/trainingLibraryImport';

const TYPE_COLORS = {
  PT: 'bg-green-100 text-green-700 border-green-200',
  OT: 'bg-purple-100 text-purple-700 border-purple-200',
  ST: 'bg-orange-100 text-orange-700 border-orange-200',
  ...Object.fromEntries(EXTENDED_THERAPY_TABS.map((t) => [t.type, t.libraryBadge])),
};

const TYPES = ALL_GOAL_TYPES;

const CAN_EDIT = {
  PT: ['pt', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  OT: ['ot', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  ST: ['st', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  ...Object.fromEntries(EXTENDED_THERAPY_TABS.map((t) => [t.type, t.libraryEditRoles])),
};

export const SKILL_DIMENSIONS = {
  PT: ['軀幹穩定', '上肢力量', '下肢力量', '平衡', '步態移位', '耐力'],
  OT: ['精細動作', '書寫', '自理', '感覺調節', '視覺感知', '輔具使用'],
  ST: ['詞彙理解', '口語表達', '社交溝通', '仿說', '指示遵從', 'AAC'],
  ...Object.fromEntries(EXTENDED_THERAPY_TABS.map((t) => [t.type, t.skillDims])),
};

const BLANK_ITEM = {
  type: 'PT',
  stage: '',
  stage_order: 1,
  category: '',
  title: '',
  description: '',
  method: '',
  language_code: DEFAULT_TRAINING_LIBRARY_LANGUAGE,
};

export default function TrainingLibrary() {
  const { currentRole } = useDemoUser();
  const { user: authUser } = useAuth();
  const isDemoAdmin = authUser?.role === 'demo_admin';
  const queryClient = useQueryClient();
  const { data: library = [] } = useQuery({ queryKey: ['training_library'], queryFn: () => TrainingLibraryItem.list() });
  const [activeType, setActiveType] = useState('PT');
  const [expandedStages, setExpandedStages] = useState({});
  const [editItem, setEditItem] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaTargetItem, setMediaTargetItem] = useState(null);
  const [activeLanguage, setActiveLanguage] = useState(DEFAULT_TRAINING_LIBRARY_LANGUAGE);
  const [editOriginalLanguage, setEditOriginalLanguage] = useState(null);

  const isAdmin = ['admin', 'principal', 'vice_principal', 'assistant_principal'].includes(currentRole);
  const canEditType = (type) => CAN_EDIT[type]?.includes(currentRole);

  const itemsOfType = library.filter(i => i.type === activeType && (i.language_code || DEFAULT_TRAINING_LIBRARY_LANGUAGE) === activeLanguage);
  // Group by stage
  const stages = [...new Set(itemsOfType.map(i => i.stage))].sort((a, b) => {
    const aOrder = itemsOfType.find(i => i.stage === a)?.stage_order || 99;
    const bOrder = itemsOfType.find(i => i.stage === b)?.stage_order || 99;
    return aOrder - bOrder;
  });

  const toggleStage = (stage) => setExpandedStages(prev => ({ ...prev, [stage]: !prev[stage] }));

  const openNew = () => {
    setEditOriginalLanguage(null);
    setEditItem({ ...BLANK_ITEM, type: activeType, language_code: activeLanguage });
    setIsNew(true);
  };
  const openEdit = (item) => {
    const lang = item.language_code || DEFAULT_TRAINING_LIBRARY_LANGUAGE;
    setEditOriginalLanguage(lang);
    setEditItem({ ...item, language_code: lang });
    setIsNew(false);
  };
  const closeEdit = () => {
    setEditItem(null);
    setIsNew(false);
    setEditOriginalLanguage(null);
  };

  const saveMutation = useMutation({
    mutationFn: (item) => {
      // Strip server-managed columns so they are never sent in writes
      const { id, created_date: _cd, updated_date: _ud, demo_tenant_id: _dtid, ...fields } = item;
      if (isNew) return TrainingLibraryItem.create(fields);
      return TrainingLibraryItem.update(id, fields);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training_library'] });
      closeEdit();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => TrainingLibraryItem.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['training_library'] }),
  });

  const saveItem = () => {
    if (!editItem.title || !editItem.stage || !editItem.language_code) return;
    saveMutation.mutate(editItem);
  };

  const deleteItem = (id) => {
    if (confirm('確定刪除此訓練項目？')) deleteMutation.mutate(id);
  };

  const onExport = async () => {
    try {
      const blob = await exportTrainingLibrary({ scope: 'current', type: activeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `訓練目標_${activeType}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message || '匯出失敗');
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">訓練目標資料庫</h1>
            <p className="text-sm text-muted-foreground">管理 PT / OT / ST / 遊戲治療 / 情緒治療 / 行為治療 / 學科的分階段目標項目</p>
          </div>
        </div>
        {canEditType(activeType) && (
          <div className="flex flex-wrap gap-2 items-center">
            <Select value={activeLanguage} onValueChange={setActiveLanguage}>
              <SelectTrigger className="w-[150px] h-9">
                <Languages className="w-4 h-4 mr-1" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRAINING_LIBRARY_LANGUAGE_CODES.map((lang) => (
                  <SelectItem key={lang} value={lang}>{TRAINING_LIBRARY_LANGUAGE_LABELS[lang]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" className="gap-2" asChild>
              <a href="/templates/training_library_import_template.xlsx" download>
                <Download className="w-4 h-4" /> 導入模版
              </a>
            </Button>
            <Button variant="outline" className="gap-2" onClick={() => setImportOpen(true)}>
              <Upload className="w-4 h-4" /> 批量導入
            </Button>
            <Button variant="outline" className="gap-2" onClick={onExport}>
              <FileOutput className="w-4 h-4" /> 匯出
            </Button>
            <Button onClick={openNew} className="gap-2">
              <Plus className="w-4 h-4" /> 新增項目
            </Button>
          </div>
        )}
      </div>

      {isDemoAdmin && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 text-xs text-amber-700">
          示範模式：此訓練資料庫屬於您的個人沙盒，不會與其他用戶或真實學校共享。
        </div>
      )}

      {!canEditType(activeType) && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 text-xs text-blue-700">
          您目前以唯讀模式查看。只有相關治療師或管理員可以編輯此類別的項目。
        </div>
      )}

      <Tabs value={activeType} onValueChange={setActiveType}>
        <TabsList className="flex-wrap h-auto gap-1">
          {TYPES.map(t => (
            <TabsTrigger key={t} value={t} className="gap-1.5">
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${TYPE_COLORS[t]}`}>{t}</span>
              <span className="text-xs text-muted-foreground">({library.filter(i => i.type === t).length})</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {TYPES.map(type => (
          <TabsContent key={type} value={type} className="mt-4 space-y-2">
            {stages.length === 0 && (
              <div className="text-center py-10 text-muted-foreground text-sm">尚無項目，請新增</div>
            )}
            {stages.map(stage => {
              const items = itemsOfType.filter(i => i.stage === stage);
              const isOpen = expandedStages[stage] !== false; // default open
              // Group by category
              const cats = [...new Set(items.map(i => i.category).filter(Boolean))];
              const uncatItems = items.filter(i => !i.category);

              return (
                <Card key={stage}>
                  <div
                    className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() => toggleStage(stage)}
                  >
                    <div className="flex items-center gap-2">
                      {isOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                      <h3 className="font-semibold">{stage}</h3>
                      <Badge variant="outline" className="text-xs">{items.length} 項</Badge>
                    </div>
                  </div>

                  {isOpen && (
                    <CardContent className="pt-0 pb-4 space-y-3">
                      {/* Categorized items */}
                      {cats.map(cat => (
                        <div key={cat}>
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 mt-2">{cat}</p>
                          <div className="space-y-1.5">
                            {items.filter(i => i.category === cat).map(item => (
                              <ItemRow
                                key={item.id}
                                item={item}
                                canEdit={canEditType(type)}
                                onEdit={openEdit}
                                onDelete={deleteItem}
                                onUploadMedia={(target) => {
                                  setMediaTargetItem(target);
                                  setMediaOpen(true);
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                      {/* Uncategorized */}
                      {uncatItems.length > 0 && (
                        <div className="space-y-1.5 mt-2">
                          {uncatItems.map(item => (
                            <ItemRow
                              key={item.id}
                              item={item}
                              canEdit={canEditType(type)}
                              onEdit={openEdit}
                              onDelete={deleteItem}
                              onUploadMedia={(target) => {
                                setMediaTargetItem(target);
                                setMediaOpen(true);
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </TabsContent>
        ))}
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={!!editItem} onOpenChange={v => !v && closeEdit()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isNew ? '新增訓練項目' : '編輯訓練項目'}</DialogTitle>
          </DialogHeader>
          {editItem && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">訓練類型</label>
                  <Select value={editItem.type} onValueChange={v => setEditItem(p => ({ ...p, type: v }))}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">階段排序</label>
                  <Input type="number" min={1} value={editItem.stage_order} onChange={e => setEditItem(p => ({ ...p, stage_order: Number(e.target.value) }))} className="h-9" />
                </div>
              </div>
              {isNew ? (
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">選擇語言版本 *</label>
                  <Select value={editItem.language_code || DEFAULT_TRAINING_LIBRARY_LANGUAGE} onValueChange={v => setEditItem(p => ({ ...p, language_code: v }))}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TRAINING_LIBRARY_LANGUAGE_CODES.map((lang) => (
                        <SelectItem key={lang} value={lang}>{TRAINING_LIBRARY_LANGUAGE_LABELS[lang]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="rounded-md border bg-muted/30 px-3 py-2.5 space-y-2">
                  <p className="text-xs text-muted-foreground">
                    目前語言版本：
                    <span className="ml-1 font-medium text-foreground">
                      {TRAINING_LIBRARY_LANGUAGE_LABELS[editOriginalLanguage || DEFAULT_TRAINING_LIBRARY_LANGUAGE]}
                    </span>
                    <span className="ml-1 text-muted-foreground">({editOriginalLanguage || DEFAULT_TRAINING_LIBRARY_LANGUAGE})</span>
                  </p>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">撤換語言版本</label>
                    <Select value={editItem.language_code || DEFAULT_TRAINING_LIBRARY_LANGUAGE} onValueChange={v => setEditItem(p => ({ ...p, language_code: v }))}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {TRAINING_LIBRARY_LANGUAGE_CODES.map((lang) => (
                          <SelectItem key={lang} value={lang}>{TRAINING_LIBRARY_LANGUAGE_LABELS[lang]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground mt-1">僅在需要將此筆紀錄改掛至另一語言版本時才變更。</p>
                  </div>
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">發展階段 *</label>
                <Input value={editItem.stage} onChange={e => setEditItem(p => ({ ...p, stage: e.target.value }))} placeholder="如：第一階段 / 基礎能力建立期" className="h-9" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">子分類</label>
                <Input value={editItem.category} onChange={e => setEditItem(p => ({ ...p, category: e.target.value }))} placeholder="如：手部功能 / 姿勢控制" className="h-9" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">項目名稱 *</label>
                <Input value={editItem.title} onChange={e => setEditItem(p => ({ ...p, title: e.target.value }))} placeholder="如：掌心抓握" className="h-9" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">內容說明</label>
                <Textarea value={editItem.description} onChange={e => setEditItem(p => ({ ...p, description: e.target.value }))} placeholder="詳細說明此訓練項目的觀察指標或要求" className="min-h-[80px] text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">建議方法</label>
                <Textarea value={editItem.method} onChange={e => setEditItem(p => ({ ...p, method: e.target.value }))} placeholder="建議的訓練活動或介入方法" className="min-h-[60px] text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={closeEdit}>取消</Button>
                <Button onClick={saveItem} disabled={!editItem.title || !editItem.stage || !editItem.language_code}>
                  <Save className="w-4 h-4 mr-1.5" /> 儲存
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TrainingLibraryImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        impersonateRole={currentRole}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['training_library'] })}
      />
      <TrainingLibraryMediaDialog
        open={mediaOpen}
        onOpenChange={(v) => {
          setMediaOpen(v);
          if (!v) setMediaTargetItem(null);
        }}
        trainingItem={mediaTargetItem}
        canEdit={mediaTargetItem ? canEditType(mediaTargetItem.type) : false}
      />
    </div>
  );
}

function ItemRow({ item, canEdit, onEdit, onDelete, onUploadMedia }) {
  const [showDetail, setShowDetail] = useState(false);
  return (
    <div className="border rounded-lg px-3 py-2.5 bg-card hover:bg-muted/20 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setShowDetail(v => !v)}>
          <p className="text-sm font-medium">{item.title}</p>
          {item.description && !showDetail && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{item.description}</p>
          )}
          {showDetail && item.description && (
            <p className="text-xs text-muted-foreground mt-1 whitespace-pre-line">{item.description}</p>
          )}
          {showDetail && item.method && (
            <p className="text-xs text-primary mt-1"><span className="font-medium">方法：</span>{item.method}</p>
          )}
        </div>
        {canEdit && (
          <div className="flex gap-1 flex-shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              title="upload item training goal media"
              onClick={(e) => {
                e.stopPropagation();
                onUploadMedia?.(item);
              }}
            >
              <Upload className="w-3.5 h-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(item)}>
              <Edit className="w-3.5 h-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => onDelete(item.id)}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}