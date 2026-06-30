import React, { useState, useEffect } from 'react';
import { Shield, Check, Plus, Trash2, Save, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ROLES, DATA_CATEGORIES, ADMIN_ROLES, DEMO_ROLES, normalizeAppRole } from '@/lib/constants';
import useDemoUser from '@/lib/demoUser';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/api/supabaseClient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const buildDefaultPerms = () => {
  const perms = {};
  const fullAccess = Object.fromEntries(DATA_CATEGORIES.map(c => [c.key, [1, 1]]));
  const viewOnly = Object.fromEntries(DATA_CATEGORIES.map(c => [c.key, [1, 0]]));
  const noAccess = Object.fromEntries(DATA_CATEGORIES.map(c => [c.key, [0, 0]]));

  perms.principal = fullAccess;
  perms.vice_principal = fullAccess;
  perms.assistant_principal = fullAccess;
  perms.admin = fullAccess;
  perms.subject_head = { ...viewOnly, pt: [1, 1], ot: [1, 1], st: [1, 1], play_therapy: [1, 1], emotion_therapy: [1, 0], behavior_therapy: [1, 0], subjects: [1, 1], academic: [1, 1], social: [0, 0], transport: [0, 0], learning: [1, 1] };
  perms.class_teacher = { ...viewOnly, play_therapy: [1, 1], emotion_therapy: [1, 0], behavior_therapy: [1, 0], subjects: [1, 0], academic: [1, 1], learning: [1, 1] };
  perms.subject_teacher = { ...viewOnly, social: [0, 0], transport: [0, 0], academic: [1, 1], subjects: [1, 1], learning: [1, 1] };
  perms.pt = { basic: [1, 0], medical: [1, 0], pt: [1, 1], ot: [0, 0], st: [0, 0], play_therapy: [1, 0], emotion_therapy: [0, 0], behavior_therapy: [0, 0], subjects: [0, 0], social: [0, 0], academic: [1, 0], transport: [0, 0], learning: [1, 1] };
  perms.ot = { basic: [1, 0], medical: [1, 0], pt: [0, 0], ot: [1, 1], st: [0, 0], play_therapy: [1, 0], emotion_therapy: [0, 0], behavior_therapy: [0, 0], subjects: [0, 0], social: [0, 0], academic: [1, 0], transport: [0, 0], learning: [1, 1] };
  perms.st = { basic: [1, 0], medical: [1, 0], pt: [0, 0], ot: [0, 0], st: [1, 1], play_therapy: [1, 0], emotion_therapy: [0, 0], behavior_therapy: [0, 0], subjects: [0, 0], social: [0, 0], academic: [1, 0], transport: [0, 0], learning: [1, 1] };
  perms.social_worker = { basic: [1, 0], medical: [1, 0], pt: [0, 0], ot: [0, 0], st: [0, 0], play_therapy: [0, 0], emotion_therapy: [1, 1], behavior_therapy: [1, 1], subjects: [0, 0], social: [1, 1], academic: [0, 0], transport: [0, 0], learning: [1, 0] };
  perms.ta = { basic: [1, 0], medical: [1, 0], pt: [0, 0], ot: [0, 0], st: [0, 0], play_therapy: [0, 0], emotion_therapy: [0, 0], behavior_therapy: [0, 0], subjects: [0, 0], social: [0, 0], academic: [1, 0], transport: [1, 0], learning: [1, 0] };
  perms.janitor = { basic: [1, 0], medical: [1, 0], pt: [0, 0], ot: [0, 0], st: [0, 0], play_therapy: [0, 0], emotion_therapy: [0, 0], behavior_therapy: [0, 0], subjects: [0, 0], social: [0, 0], academic: [0, 0], transport: [1, 0], learning: [0, 0] };
  return perms;
};

function PermCheckbox({ checked, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-7 h-7 rounded-md border-2 flex items-center justify-center transition-all ${
        checked
          ? 'bg-green-500 border-green-500 text-white'
          : 'bg-white border-gray-200 hover:border-gray-300'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      {checked && <Check className="w-4 h-4" strokeWidth={3} />}
    </button>
  );
}

export default function AdminPermissions() {
  const [permissions, setPermissions] = useState({});
  const [customRoles, setCustomRoles] = useState([]);
  const [showAddRole, setShowAddRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleLabel, setNewRoleLabel] = useState('');
  const [saved, setSaved] = useState(false);
  const { currentRole } = useDemoUser();
  const { user: authUser } = useAuth();
  const queryClient = useQueryClient();
  const isRealAdmin = ADMIN_ROLES.includes(normalizeAppRole(authUser?.role));
  const isDemoAdmin = DEMO_ROLES.includes(normalizeAppRole(authUser?.role));
  // demo_admin can VIEW but not EDIT global role permissions
  const canAdmin = !isDemoAdmin && (isRealAdmin || ADMIN_ROLES.includes(currentRole));

  const builtInRoles = ROLES;
  const builtInValues = builtInRoles.map(r => r.value);
  
  const allRoles = [
    ...builtInRoles.map(r => ({ ...r, system: true })),
    ...customRoles.map(r => ({ ...r, system: false })),
  ];

  // Fetch permissions from DB
  const { data: dbPerms, isLoading } = useQuery({
    queryKey: ['role_permissions'],
    queryFn: async () => {
      const { data, error } = await supabase.from('role_permissions').select('*');
      if (error) throw error;
      return data || [];
    }
  });

  // Sync DB permissions to local state
  useEffect(() => {
    if (dbPerms) {
      const permsMap = {};
      const customs = [];
      dbPerms.forEach(row => {
        permsMap[row.role] = row.permissions;
        if (!builtInValues.includes(row.role)) {
          customs.push({ value: row.role, label: row.role });
        }
      });
      // Fallback for built-ins if they don't exist yet
      builtInValues.forEach(role => {
        if (!permsMap[role]) {
           permsMap[role] = Object.fromEntries(DATA_CATEGORIES.map(c => [c.key, [0, 0]]));
        }
      });
      setPermissions(permsMap);
      setCustomRoles(customs);
    }
  }, [dbPerms]);

  const saveMutation = useMutation({
    mutationFn: async (permsToSave) => {
      const upserts = Object.entries(permsToSave).map(([role, perms]) => ({
        role,
        permissions: perms
      }));
      const { error } = await supabase.from('role_permissions').upsert(upserts);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['role_permissions']);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
  });

  const toggle = (role, category, idx) => {
    if (!canAdmin) return;
    setPermissions(prev => {
      const current = prev[role]?.[category] || [0, 0];
      const updated = [...current];
      updated[idx] = updated[idx] ? 0 : 1;
      if (idx === 0 && !updated[0]) updated[1] = 0;
      return { ...prev, [role]: { ...prev[role], [category]: updated } };
    });
  };

  const addCustomRole = () => {
    if (!newRoleName || !newRoleLabel) return;
    const value = newRoleName.toLowerCase().replace(/\s+/g, '_');
    if (allRoles.some(r => r.value === value)) return;
    setCustomRoles(prev => [...prev, { value, label: newRoleLabel }]);
    setPermissions(prev => ({
      ...prev,
      [value]: Object.fromEntries(DATA_CATEGORIES.map(c => [c.key, [0, 0]])),
    }));
    setShowAddRole(false);
    setNewRoleName('');
    setNewRoleLabel('');
  };

  const deleteCustomRole = async (value) => {
    setCustomRoles(prev => prev.filter(r => r.value !== value));
    setPermissions(prev => {
      const next = { ...prev };
      delete next[value];
      return next;
    });
    // Delete from DB immediately
    await supabase.from('role_permissions').delete().eq('role', value);
  };

  const handleSave = () => {
    saveMutation.mutate(permissions);
  };

  if (isLoading) {
    return <div className="p-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Shield className="w-6 h-6" /> 權限管理
        </h1>
        <p className="text-sm text-muted-foreground mt-1">設定各角色對學生資料類別的存取權限</p>
      </div>

      {saved && (
        <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-2 text-sm text-green-700 flex items-center gap-2">
          <Check className="w-4 h-4" /> 權限設定已儲存
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground sticky left-0 bg-card z-10 min-w-[180px]">
                    角色
                  </th>
                  {DATA_CATEGORIES.map(cat => (
                    <th key={cat.key} className="text-center px-2 py-3 font-medium text-muted-foreground" colSpan={2}>
                      <div className="text-xs leading-tight">{cat.label}</div>
                      <div className="flex justify-center gap-3 mt-1.5 text-[10px] text-muted-foreground/60">
                        <span>查看</span>
                        <span>編輯</span>
                      </div>
                    </th>
                  ))}
                  {customRoles.length > 0 && (
                    <th className="px-2 py-3 w-10"></th>
                  )}
                </tr>
              </thead>
              <tbody>
                {allRoles.map(role => {
                  const rolePerms = permissions[role.value] || {};
                  return (
                    <tr key={role.value} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 sticky left-0 bg-card z-10">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{role.label}</span>
                          {role.system && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-blue-600 border-blue-200 bg-blue-50">
                              系統
                            </Badge>
                          )}
                        </div>
                      </td>
                      {DATA_CATEGORIES.map(cat => {
                        const perm = rolePerms[cat.key] || [0, 0];
                        return (
                          <td key={cat.key} className="text-center px-2 py-3" colSpan={2}>
                            <div className="flex justify-center gap-3">
                              <PermCheckbox
                                checked={!!perm[0]}
                                onClick={() => toggle(role.value, cat.key, 0)}
                                disabled={!canAdmin}
                              />
                              <PermCheckbox
                                checked={!!perm[1]}
                                onClick={() => toggle(role.value, cat.key, 1)}
                                disabled={!canAdmin || !perm[0]}
                              />
                            </div>
                          </td>
                        );
                      })}
                      {customRoles.length > 0 && (
                        <td className="px-2 py-3 text-center">
                          {!role.system && canAdmin && (
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteCustomRole(role.value)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between px-4 py-3 border-t">
            {canAdmin ? (
              <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setShowAddRole(true)}>
                <Plus className="w-3.5 h-3.5" /> 新增角色
              </Button>
            ) : (
              <div />
            )}
            {canAdmin && (
              <Button size="sm" className="gap-1.5" onClick={handleSave}>
                <Save className="w-3.5 h-3.5" /> 儲存變更
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {isDemoAdmin ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 text-xs text-amber-800">
          您使用示範帳號登入，權限設定僅供查閱，無法修改。
        </div>
      ) : !canAdmin && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 text-xs text-blue-700">
          當前角色無法編輯權限設定，僅供查閱。
        </div>
      )}

      {/* Add Role Dialog */}
      <Dialog open={showAddRole} onOpenChange={v => !v && setShowAddRole(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>新增自訂角色</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">角色代碼（英文）</label>
              <Input
                value={newRoleName}
                onChange={e => setNewRoleName(e.target.value)}
                placeholder="e.g. music_therapist"
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">顯示名稱（中文）</label>
              <Input
                value={newRoleLabel}
                onChange={e => setNewRoleLabel(e.target.value)}
                placeholder="e.g. 音樂治療師"
                className="h-9 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setShowAddRole(false)}>取消</Button>
              <Button onClick={addCustomRole} disabled={!newRoleName || !newRoleLabel}>新增</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
