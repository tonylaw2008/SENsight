import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Users, Bell, BookOpen, FileText,
  Shield, ChevronLeft, ChevronRight,
  Menu, UserCircle, MessageSquare, TrendingUp, Eye, UserPlus, LogOut, Award } from
'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { ROLES, ROLE_LABELS, ADMIN_ROLES, DEMO_ROLES, normalizeAppRole } from '@/lib/constants';
import useDemoUser from '@/lib/demoUser';
import { useAuth } from '@/lib/AuthContext';
import Chatbot from '@/components/chatbot/Chatbot';
import { useQuery } from '@tanstack/react-query';
import { UnreadNotification } from '@/api/entities';

const navItems = [
{ path: '/Dashboard', label: '主頁', icon: LayoutDashboard },
{ path: '/Watchlist', label: '關注組', icon: Eye },
{ path: '/StudentList', label: '學生資料', icon: Users },
{ path: '/Notifications', label: '通知中心', icon: Bell, badge: true },
{ path: '/TrainingLibrary', label: '訓練目錄', icon: BookOpen },
{ path: '/ContactBook', label: '聯絡記錄', icon: MessageSquare },
{ path: '/TherapyDashboard', label: '學生進度儀表板', icon: TrendingUp },
{ path: '/AnnualReport', label: '年度報告', icon: FileText },
{ path: '/UserManagement', label: '用戶管理', icon: UserPlus, adminOnly: true },
{ path: '/AdminPermissions', label: '權限管理', icon: Shield, adminOnly: true },
{ path: '/SkillDimensions', label: '能力維度', icon: Award, adminOnly: true }];


export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { currentRole, userName, setRole, setUserName, setUserEmail } = useDemoUser();
  const { user: authUser, logout } = useAuth();
  const userId = authUser?.profile?.id;

  const realRole = normalizeAppRole(authUser?.role);
  const isRealAdmin = ADMIN_ROLES.includes(realRole);
  const isDemoAdmin = DEMO_ROLES.includes(realRole);
  const demoRoleSyncedRef = useRef(false);

  useEffect(() => {
    if (!authUser?.id) {
      demoRoleSyncedRef.current = false;
      return;
    }
    if (demoRoleSyncedRef.current) return;
    const r = normalizeAppRole(authUser.role);
    // In demo_admin mode, keep the manually switched demo role across page changes.
    if (!isDemoAdmin && ROLES.some((x) => x.value === r)) {
      setRole(r);
    }
    if (isDemoAdmin && !ROLES.some((x) => x.value === currentRole)) {
      setRole('class_teacher');
    }
    // Always sync the real email and name so any component using useDemoUser
    // (e.g. WatchlistDashboard owner_email) reflects the actual account.
    if (authUser.email) setUserEmail(authUser.email);
    if (authUser.full_name) setUserName(authUser.full_name);
    demoRoleSyncedRef.current = true;
  }, [authUser?.id, authUser?.role, authUser?.email, authUser?.full_name, currentRole, isDemoAdmin, setRole, setUserEmail, setUserName]);

  const { data: unreadNotifications = [] } = useQuery({
    queryKey: ['unread_notifications'],
    queryFn: () => UnreadNotification.list('-created_date'),
  });

  const unreadCount = unreadNotifications.length;

  const getNavBadge = (path) => {
    if (path === '/Notifications') return unreadCount;
    return 0;
  };

  return (
    <div className="h-screen flex overflow-hidden bg-background">
      {/* Mobile overlay */}
      {mobileOpen &&
      <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setMobileOpen(false)} />
      }

      {/* Sidebar */}
      <aside className={`
        fixed lg:static z-50 h-screen flex-shrink-0
        bg-sidebar text-sidebar-foreground
        transition-all duration-300 flex flex-col
        w-72 ${collapsed ? 'lg:w-16' : 'lg:w-64'}
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo */}
        <div className="p-4 border-b border-sidebar-border flex items-center gap-3">
          <div className={`flex items-center gap-2 ${collapsed ? 'lg:hidden' : ''}`}>
            <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center text-white font-bold text-sm">
              SEN
            </div>
            <span className="font-semibold text-sm">特教智匯 (SENsights)</span>
          </div>
          {collapsed && (
            <div className="w-8 h-8 rounded-lg bg-sidebar-primary items-center justify-center text-white font-bold text-xs mx-auto hidden lg:flex">
              S
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 py-3 space-y-1 px-2 overflow-y-auto">
          {navItems.filter(item => !item.adminOnly || ADMIN_ROLES.includes(currentRole) || currentRole === 'demo_admin').map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all
                  ${isActive ?
                'bg-sidebar-accent text-sidebar-primary font-medium' :
                'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'}
                `}>
                
                <item.icon className="w-5 h-5 flex-shrink-0" />
                <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
                {item.badge && getNavBadge(item.path) > 0 &&
                <Badge className={`ml-auto bg-destructive text-destructive-foreground text-xs px-1.5 py-0 ${collapsed ? 'lg:hidden' : ''}`}>
                    {getNavBadge(item.path)}
                  </Badge>
                }
              </Link>);

          })}
        </nav>

        {/* Collapse button */}
        <div className="hidden lg:flex p-3 border-t border-sidebar-border">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCollapsed(!collapsed)}
            className="w-full text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent">
            
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Demo mode banner */}
        {isDemoAdmin && (
          <div className="bg-amber-400 text-amber-900 text-[11px] sm:text-xs font-medium text-center py-1 px-3 flex-shrink-0 leading-tight">
            示範模式 — 您的資料完全獨立，不會與其他用戶共享
          </div>
        )}
        {/* Top bar */}
        <header className="h-14 border-b bg-card flex items-center justify-between px-3 sm:px-4 flex-shrink-0 z-30 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Button variant="ghost" size="icon" className="lg:hidden -ml-1 h-9 w-9" onClick={() => setMobileOpen(true)}>
              <Menu className="w-5 h-5" />
            </Button>
            <h2 className="text-sm font-medium text-muted-foreground hidden sm:block truncate">
              特教智匯 (SENsights)
            </h2>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            {/* Role Switcher -- for real admins and demo_admin */}
            {(isRealAdmin || isDemoAdmin) ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5 sm:gap-2 text-xs px-2 sm:px-3 max-w-[140px] sm:max-w-none">
                    <UserCircle className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">{ROLE_LABELS[currentRole] ?? currentRole}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                    切換角色（Demo模式）
                  </div>
                  <DropdownMenuSeparator />
                  {ROLES.filter(r => r.value !== 'demo_admin').map((role) => (
                    <DropdownMenuItem
                      key={role.value}
                      onSelect={() => setRole(role.value)}
                      className={currentRole === role.value ? 'bg-primary/10 text-primary' : ''}
                    >
                      {role.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground border rounded-md px-2 sm:px-3 py-1.5 max-w-[140px] sm:max-w-none">
                <UserCircle className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{ROLE_LABELS[realRole] || realRole}</span>
              </div>
            )}

            <Link to="/Notifications">
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="w-5 h-5" />
                {unreadCount > 0 &&
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-destructive rounded-full text-[10px] text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                }
              </Button>
            </Link>

            <Button variant="ghost" size="icon" onClick={() => logout()} title="登出">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Chatbot FAB */}
      {authUser?.profile?.can_use_ai !== false && <Chatbot />}
    </div>);

}