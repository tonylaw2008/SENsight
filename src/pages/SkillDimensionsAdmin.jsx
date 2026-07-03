import React, { useState } from 'react';
import { Plus, Trash2, Pencil, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ADMIN_ROLES, normalizeAppRole } from '@/lib/constants';
import useDemoUser from '@/lib/demoUser';
import { useAuth } from '@/lib/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  SKILL_DIMENSION_TYPES,
  listSkillDimensions,
  createSkillDimension,
  updateSkillDimension,
  deleteSkillDimension,
  findSkillDimensionUsage,
} from '@/api/skillDimensions';

export default function SkillDimensionsAdmin() {
  const { currentRole } = useDemoUser();
  const { user: authUser } = useAuth();
  const qc = useQueryClient();
  const isAdmin = ADMIN_ROLES.includes(normalizeAppRole(authUser?.role)) || ADMIN_ROLES.includes(currentRole);

  const [activeType, setActiveType] = useState('PT');
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [editRow, setEditRow] = useState(null);
  const [editName, setEditName] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const { data: dimensions = [], isLoading } = useQuery({
    queryKey: ['skill_dimensions', activeType],
    queryFn: () => listSkillDimensions(activeType),
  });

  const createMutation = useMutation({
    mutationFn: () => createSkillDimension({ type: activeType, name: newName.trim(), sort_order: dimensions.length + 1 }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['skill_dimensions'] });
      setShowAdd(false);
      setNewName('');
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => updateSkillDimension(editRow.id, { name: editName.trim() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['skill_dimensions'] });
      setEditRow(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (row) => {
      const usage = await findSkillDimensionUsage(row);
      if (usage.length > 0) {
        const sample = usage.slice(0, 3).map((u) => `學生 ${u.student_id}（${u.rated_date || '—'}）`).join('、');
        throw new Error(`無法刪除：仍有 ${usage.length} 筆評分引用此維度，例如 ${sample}。請先清除相關評分。`);
      }
      await deleteSkillDimension(row.id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['skill_dimensions'] });
      setDeleteError('');
    },
    onError: (err) => setDeleteError(err.message || '刪除失敗'),
  });

  if (!isAdmin) {
    return (
      <div className="p-6 max-w-3xl mx-auto text-sm text-muted-foreground">
        僅系統管理員可管理能力維度。
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">能力維度管理</h1>
          <p className="text-sm text-muted-foreground">為 PT / OT / ST / 班主任定義評分維度（Case 38）</p>
        </div>
        <Button className="gap-1.5" onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4" /> 新增維度
        </Button>
      </div>

      {deleteError && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{deleteError}</div>
      )}

      <Tabs value={activeType} onValueChange={setActiveType}>
        <TabsList className="flex-wrap h-auto">
          {SKILL_DIMENSION_TYPES.map((t) => (
            <TabsTrigger key={t} value={t}>{t}</TabsTrigger>
          ))}
        </TabsList>

        {SKILL_DIMENSION_TYPES.map((t) => (
          <TabsContent key={t} value={t} className="mt-4">
            <Card>
              <CardContent className="p-0">
                {isLoading ? (
                  <div className="py-10 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> 載入中...
                  </div>
                ) : dimensions.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">尚無 {t} 維度</div>
                ) : (
                  <div className="divide-y">
                    {dimensions.map((row) => (
                      <div key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <span className="text-sm font-medium">{row.name}</span>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" className="h-8" onClick={() => { setEditRow(row); setEditName(row.name); }}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-destructive border-destructive/40"
                            onClick={() => deleteMutation.mutate(row)}
                            disabled={deleteMutation.isPending}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>新增 {activeType} 維度</DialogTitle></DialogHeader>
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="例：精細肌肉" className="h-9" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowAdd(false)}>取消</Button>
            <Button onClick={() => createMutation.mutate()} disabled={!newName.trim() || createMutation.isPending}>建立</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editRow} onOpenChange={(v) => !v && setEditRow(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>編輯維度名稱</DialogTitle></DialogHeader>
          <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="h-9" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditRow(null)}>取消</Button>
            <Button onClick={() => updateMutation.mutate()} disabled={!editName.trim() || updateMutation.isPending}>儲存</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
