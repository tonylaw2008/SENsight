import React, { useState } from 'react';
import { BookOpen, Plus, Edit, Trash2, ChevronDown, ChevronRight, Upload, Download, Languages, FileOutput } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import useDemoUser from '@/lib/demoUser';
import { useAuth } from '@/lib/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TrainingLibraryItem } from '@/api/entities';
import { ALL_GOAL_TYPES, EXTENDED_THERAPY_TABS } from '@/lib/therapyTypes';
import { TRAINING_LIBRARY_LANGUAGE_CODES, TRAINING_LIBRARY_LANGUAGE_LABELS } from '@/lib/trainingLibraryLanguages';
import {
  getTrainingLibraryLanguage,
  setTrainingLibraryLanguage,
} from '@/lib/trainingLibraryLanguagePreference';
import {
  buildEditBundleFromItem,
  buildNewEditBundle,
  getLibraryItemsForLanguage,
} from '@/lib/trainingLibraryDisplay';
import TrainingLibraryImportDialog from '@/components/training/TrainingLibraryImportDialog';
import TrainingLibraryMediaDialog from '@/components/training/TrainingLibraryMediaDialog';
import TrainingLibraryItemEditDialog from '@/components/training/TrainingLibraryItemEditDialog';
import TrainingLibraryItemDetailsDialog from '@/components/training/TrainingLibraryItemDetailsDialog';
import TrainingLibraryExportDialog from '@/components/training/TrainingLibraryExportDialog';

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

export default function TrainingLibrary() {
  const { currentRole } = useDemoUser();
  const { user: authUser } = useAuth();
  const isDemoAdmin = authUser?.role === 'demo_admin';
  const queryClient = useQueryClient();
  const { data: library = [] } = useQuery({ queryKey: ['training_library'], queryFn: () => TrainingLibraryItem.list() });
  const [activeType, setActiveType] = useState('PT');
  const [expandedStages, setExpandedStages] = useState({});
  const [editBundle, setEditBundle] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaTargetItem, setMediaTargetItem] = useState(null);
  const [detailItem, setDetailItem] = useState(null);
  const [activeLanguage, setActiveLanguage] = useState(getTrainingLibraryLanguage);

  const canEditType = (type) => CAN_EDIT[type]?.includes(currentRole);

  const itemsOfType = getLibraryItemsForLanguage(library, activeType, activeLanguage);
  const stages = [...new Set(itemsOfType.map(i => i.stage))].sort((a, b) => {
    const aOrder = itemsOfType.find(i => i.stage === a)?.stage_order || 99;
    const bOrder = itemsOfType.find(i => i.stage === b)?.stage_order || 99;
    return aOrder - bOrder;
  });

  const toggleStage = (stage) => setExpandedStages(prev => ({ ...prev, [stage]: !prev[stage] }));

  const onLanguageChange = (lang) => {
    setActiveLanguage(lang);
    setTrainingLibraryLanguage(lang);
  };

  const openNew = () => {
    setEditBundle(buildNewEditBundle(activeType, activeLanguage));
    setIsNew(true);
  };

  const openEdit = (item) => {
    setEditBundle(buildEditBundleFromItem(item, library));
    setIsNew(false);
  };

  const closeEdit = () => {
    setEditBundle(null);
    setIsNew(false);
  };

  const deleteMutation = useMutation({
    mutationFn: (id) => TrainingLibraryItem.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['training_library'] }),
  });

  const deleteItem = (id) => {
    if (confirm('確定刪除此訓練項目語言版本？')) deleteMutation.mutate(id);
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
            <Select value={activeLanguage} onValueChange={onLanguageChange}>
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
            <Button variant="outline" className="gap-2" onClick={() => setExportOpen(true)}>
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
              const isOpen = expandedStages[stage] !== false;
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
                                onDetails={setDetailItem}
                                onUploadMedia={(target) => {
                                  setMediaTargetItem(target);
                                  setMediaOpen(true);
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                      {uncatItems.length > 0 && (
                        <div className="space-y-1.5 mt-2">
                          {uncatItems.map(item => (
                            <ItemRow
                              key={item.id}
                              item={item}
                              canEdit={canEditType(type)}
                              onEdit={openEdit}
                              onDelete={deleteItem}
                              onDetails={setDetailItem}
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

      <TrainingLibraryItemEditDialog
        open={!!editBundle}
        onOpenChange={(v) => !v && closeEdit()}
        bundle={editBundle}
        isNew={isNew}
        types={TYPES}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ['training_library'] })}
      />

      <TrainingLibraryImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        impersonateRole={currentRole}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['training_library'] })}
      />
      <TrainingLibraryExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        activeType={activeType}
      />
      <TrainingLibraryItemDetailsDialog
        open={!!detailItem}
        onOpenChange={(v) => !v && setDetailItem(null)}
        item={detailItem}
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

function ItemRow({ item, canEdit, onEdit, onDelete, onDetails, onUploadMedia }) {
  return (
    <div className="border rounded-lg px-3 py-2.5 bg-card hover:bg-muted/20 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => onDetails?.(item)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onDetails?.(item);
            }
          }}
          role="button"
          tabIndex={0}
          title="查看訓練項目詳情"
        >
          <p className="text-sm font-medium hover:text-primary transition-colors">{item.title}</p>
          {item._isLanguageFallback && item._missingLanguageLabel && (
            <p className="text-[10px] text-amber-700 mt-0.5">{item._missingLanguageLabel}</p>
          )}
          {item.description && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{item.description}</p>
          )}
        </div>
        <div className="flex gap-1 flex-shrink-0 items-center">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={() => onDetails?.(item)}
          >
            Details
          </Button>
          {canEdit && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                title="upload item training goal media"
                onClick={() => onUploadMedia?.(item)}
              >
                <Upload className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(item)}>
                <Edit className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => onDelete(item.id)}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
