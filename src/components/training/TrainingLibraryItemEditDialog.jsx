import React, { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrainingLibraryItem } from '@/api/entities';
import {
  TRAINING_LIBRARY_LANGUAGE_CODES,
  TRAINING_LIBRARY_LANGUAGE_LABELS,
} from '@/lib/trainingLibraryLanguages';

function stripManagedFields(record) {
  const {
    id: _id,
    created_date: _cd,
    updated_date: _ud,
    demo_tenant_id: _dt,
    _isLanguageFallback: _fb,
    _missingLanguageLabel: _ml,
    _startLang: _sl,
    ...fields
  } = record;
  return fields;
}

async function saveLocaleRow({ bundle, lang, content }) {
  const title = String(content.title || '').trim();
  const stage = String(content.stage || '').trim();
  if (!title || !stage) return null;

  const payload = stripManagedFields({
    item_id: bundle.item_id,
    type: bundle.type,
    stage_order: bundle.stage_order,
    language_code: lang,
    stage,
    category: content.category || '',
    title,
    description: content.description || '',
    method: content.method || '',
  });

  const rowId = bundle.ids[lang];
  if (rowId) {
    return TrainingLibraryItem.update(rowId, payload);
  }
  const created = await TrainingLibraryItem.create(payload);
  return created;
}

export default function TrainingLibraryItemEditDialog({
  open,
  onOpenChange,
  bundle,
  isNew,
  types,
  onSaved,
}) {
  const [form, setForm] = useState(null);
  const [editLangTab, setEditLangTab] = useState('zh-HK');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !bundle) return;
    setForm(bundle);
    setEditLangTab(bundle._startLang || 'zh-HK');
    setError('');
  }, [open, bundle]);

  if (!form) return null;

  const setLocaleField = (lang, field, value) => {
    setForm((prev) => ({
      ...prev,
      locales: {
        ...prev.locales,
        [lang]: { ...prev.locales[lang], [field]: value },
      },
    }));
  };

  const hasAnyLocale = TRAINING_LIBRARY_LANGUAGE_CODES.some((lang) => {
    const c = form.locales[lang];
    return c.title?.trim() && c.stage?.trim();
  });

  const save = async () => {
    if (!hasAnyLocale) {
      setError('請至少填寫一種語言的「發展階段」與「項目名稱」。');
      return;
    }
    setSaving(true);
    setError('');
    try {
      for (const lang of TRAINING_LIBRARY_LANGUAGE_CODES) {
        await saveLocaleRow({ bundle: form, lang, content: form.locales[lang] });
      }
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      setError(err.message || '儲存失敗');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isNew ? '新增訓練項目' : '編輯訓練項目'}</DialogTitle>
        </DialogHeader>

        {error && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">訓練類型</label>
              <Select value={form.type} onValueChange={(v) => setForm((p) => ({ ...p, type: v }))}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {types.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">階段排序</label>
              <Input
                type="number"
                min={1}
                value={form.stage_order}
                onChange={(e) => setForm((p) => ({ ...p, stage_order: Number(e.target.value) }))}
                className="h-9"
              />
            </div>
          </div>

          <Tabs value={editLangTab} onValueChange={setEditLangTab}>
            <TabsList className="w-full">
              {TRAINING_LIBRARY_LANGUAGE_CODES.map((lang) => (
                <TabsTrigger key={lang} value={lang} className="flex-1">
                  {TRAINING_LIBRARY_LANGUAGE_LABELS[lang]}
                </TabsTrigger>
              ))}
            </TabsList>
            {TRAINING_LIBRARY_LANGUAGE_CODES.map((lang) => {
              const locale = form.locales[lang];
              const hasRow = Boolean(form.ids[lang]);
              return (
                <TabsContent key={lang} value={lang} className="space-y-3 mt-3">
                  {!hasRow && !isNew && (
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                      尚無 {TRAINING_LIBRARY_LANGUAGE_LABELS[lang]} 版本；填寫後儲存將新增一列。
                    </p>
                  )}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">發展階段 *</label>
                    <Input
                      value={locale.stage}
                      onChange={(e) => setLocaleField(lang, 'stage', e.target.value)}
                      placeholder={lang === 'zh-HK' ? '如：第一階段 / 基礎能力建立期' : 'e.g. Stage 1'}
                      className="h-9"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">子分類</label>
                    <Input
                      value={locale.category}
                      onChange={(e) => setLocaleField(lang, 'category', e.target.value)}
                      className="h-9"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">項目名稱 *</label>
                    <Input
                      value={locale.title}
                      onChange={(e) => setLocaleField(lang, 'title', e.target.value)}
                      className="h-9"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">內容說明</label>
                    <Textarea
                      value={locale.description}
                      onChange={(e) => setLocaleField(lang, 'description', e.target.value)}
                      className="min-h-[80px] text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">建議方法</label>
                    <Textarea
                      value={locale.method}
                      onChange={(e) => setLocaleField(lang, 'method', e.target.value)}
                      className="min-h-[60px] text-sm"
                    />
                  </div>
                </TabsContent>
              );
            })}
          </Tabs>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
            <Button onClick={save} disabled={saving || !hasAnyLocale}>
              {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
              儲存
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
