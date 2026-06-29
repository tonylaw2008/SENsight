import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { User } from '@/api/entities';
import { supabase } from '@/api/supabaseClient';
import { ROLES, ROLE_LABELS, ADMIN_ROLES, DEMO_ROLES, normalizeAppRole } from '@/lib/constants';
import useDemoUser from '@/lib/demoUser';
import { useAuth } from '@/lib/AuthContext';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Users, Search, Edit, Trash2, Shield, Loader2, UserPlus } from 'lucide-react';

export default function UserManagement() {
  const { currentRole } = useDemoUser();
  const { user: authUser } = useAuth();
  const qc = useQueryClient();
  const isRealAdmin = ADMIN_ROLES.includes(normalizeAppRole(authUser?.role));
  const isDemoAdmin = DEMO_ROLES.includes(normalizeAppRole(authUser?.role));
  // Page accessible when real admin, switched to an admin role, or in demo_admin mode
  const canAdmin = isRealAdmin || ADMIN_ROLES.includes(currentRole) || (isDemoAdmin && currentRole === 'demo_admin');

  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [editForm, setEditForm] = useState({ full_name: '', role: '', can_use_ai: true });
  const [createForm, setCreateForm] = useState({ email: '', password: '', full_name: '', role: 'authenticated', can_use_ai: true });
  const [createError, setCreateError] = useState('');
  const [createLoading, setCreateLoading] = useState(false);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => User.list('-created_date'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, fields }) => User.update(id, fields),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setShowEdit(false);
      setSelectedUser(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => User.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setShowDelete(false);
      setSelectedUser(null);
    },
  });

  const openEdit = (user) => {
    setSelectedUser(user);
    setEditForm({ full_name: user.full_name || '', role: user.role || 'authenticated', can_use_ai: user.can_use_ai !== false });
    setShowEdit(true);
  };

  const openDelete = (user) => {
    setSelectedUser(user);
    setShowDelete(true);
  };

  const handleCreateUser = async () => {
    setCreateError('');
    if (!createForm.email || !createForm.password) { setCreateError('電郵和密碼為必填項'); return; }
    if (createForm.password.length < 6) { setCreateError('密碼長度至少為 6 個字元'); return; }
    setCreateLoading(true);
    try {
      const baseUrl = import.meta.env.VITE_API_URL || '';
      const { data: { session } } = await supabase.auth.getSession();
      const resp = await fetch(`${baseUrl}/api/admin/create-user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify(createForm),
      });
      const result = await resp.json();
      if (!resp.ok) throw new Error(result.error || '建立失敗');
      qc.invalidateQueries({ queryKey: ['users'] });
      setShowCreate(false);
      setCreateForm({ email: '', password: '', full_name: '', role: 'authenticated', can_use_ai: true });
    } catch (err) {
      setCreateError(err.message);
    }
    setCreateLoading(false);
  };

  const filtered = users.filter(u => {
    const matchSearch = !search || u.full_name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase());
    const matchRole = filterRole === 'all' || u.role === filterRole;
    return matchSearch && matchRole;
  });

  if (!canAdmin) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <Shield className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <p className="text-lg font-medium">權限不足</p>
        <p className="text-sm mt-1">只有管理員可以存取用戶管理功能</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="w-6 h-6" /> 用戶管理
          </h1>
          <p className="text-sm text-muted-foreground mt-1">管理系統用戶帳號及角色</p>
        </div>
        {!isDemoAdmin && (
          <Button className="gap-2" onClick={() => { setCreateForm({ email: '', password: '', full_name: '', role: 'authenticated', can_use_ai: true }); setCreateError(''); setShowCreate(true); }}>
            <UserPlus className="w-4 h-4" /> 新增用戶
          </Button>
        )}
      </div>

      {isDemoAdmin && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-800 flex items-start gap-2">
          <Shield className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            您目前使用示範帳號登入。用戶管理功能僅供查閱，無法邀請或修改其他用戶。
          </span>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="搜尋姓名或電郵..."
                className="pl-9 h-9 text-sm"
              />
            </div>
            <Select value={filterRole} onValueChange={setFilterRole}>
              <SelectTrigger className="w-44 h-9 text-sm">
                <SelectValue placeholder="篩選角色" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部角色</SelectItem>
                {ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                <SelectItem value="authenticated">未指定角色</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" /> 載入中...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Users className="w-10 h-10 mx-auto mb-2 opacity-20" />
              <p className="text-sm">未找到用戶</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">姓名</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">電郵</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">角色</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground">AI 功能</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">建立日期</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(u => (
                    <tr key={u.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium">{u.full_name || '—'}</td>
                      <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                      <td className="px-4 py-3">
                        <Badge className={`text-xs ${u.role === 'admin' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                          {ROLE_LABELS[u.role] || u.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant="outline" className={`text-[10px] ${u.can_use_ai !== false ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                          {u.can_use_ai !== false ? '允許' : '禁止'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {u.created_date ? new Date(u.created_date).toLocaleDateString('zh-HK') : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isDemoAdmin && (
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(u)}>
                              <Edit className="w-3.5 h-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => openDelete(u)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="px-4 py-3 border-t text-xs text-muted-foreground">
            共 {filtered.length} 位用戶 {search || filterRole !== 'all' ? `（已篩選，總計 ${users.length}）` : ''}
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={showEdit} onOpenChange={v => !v && setShowEdit(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Edit className="w-4 h-4" /> 編輯用戶</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">電郵</label>
              <Input value={selectedUser?.email || ''} disabled className="h-9 text-sm bg-muted" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">姓名</label>
              <Input
                value={editForm.full_name}
                onChange={e => setEditForm(p => ({ ...p, full_name: e.target.value }))}
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">角色</label>
              <Select value={editForm.role} onValueChange={v => setEditForm(p => ({ ...p, role: v }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                  <SelectItem value="authenticated">未指定角色</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">AI 存取權限</label>
              <Select value={editForm.can_use_ai ? 'true' : 'false'} onValueChange={v => setEditForm(p => ({ ...p, can_use_ai: v === 'true' }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">允許 (可使用 AI 功能)</SelectItem>
                  <SelectItem value="false">禁止 (隱藏 AI 介面)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setShowEdit(false)}>取消</Button>
              <Button
                onClick={() => updateMutation.mutate({ id: selectedUser.id, fields: editForm })}
                disabled={updateMutation.isPending}
              >
                {updateMutation.isPending ? '儲存中...' : '儲存'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create User Dialog */}
      <Dialog open={showCreate} onOpenChange={v => !v && setShowCreate(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserPlus className="w-4 h-4" /> 新增用戶</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">電郵 *</label>
              <Input
                type="email"
                value={createForm.email}
                onChange={e => setCreateForm(p => ({ ...p, email: e.target.value }))}
                placeholder="user@example.com"
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">密碼 *（至少 6 個字元）</label>
              <Input
                type="password"
                value={createForm.password}
                onChange={e => setCreateForm(p => ({ ...p, password: e.target.value }))}
                placeholder="••••••"
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">姓名</label>
              <Input
                value={createForm.full_name}
                onChange={e => setCreateForm(p => ({ ...p, full_name: e.target.value }))}
                placeholder="用戶姓名"
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">角色</label>
              <Select value={createForm.role} onValueChange={v => setCreateForm(p => ({ ...p, role: v }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                  <SelectItem value="authenticated">未指定角色</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">AI 存取權限</label>
              <Select value={createForm.can_use_ai ? 'true' : 'false'} onValueChange={v => setCreateForm(p => ({ ...p, can_use_ai: v === 'true' }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">允許 (可使用 AI 功能)</SelectItem>
                  <SelectItem value="false">禁止 (隱藏 AI 介面)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {createError && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{createError}</div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setShowCreate(false)}>取消</Button>
              <Button onClick={handleCreateUser} disabled={createLoading}>
                {createLoading ? '建立中...' : '建立用戶'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDelete} onOpenChange={v => !v && setShowDelete(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-destructive">確認刪除用戶</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm">
              確定要刪除用戶 <strong>{selectedUser?.full_name || selectedUser?.email}</strong> 嗎？此操作無法復原。
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDelete(false)}>取消</Button>
              <Button
                variant="destructive"
                onClick={() => deleteMutation.mutate(selectedUser.id)}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? '刪除中...' : '確認刪除'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
