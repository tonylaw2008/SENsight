import React, { useState } from 'react';
import { Bell, AlertTriangle, Info, CheckCircle, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Notification, NotificationRead } from '@/api/entities';
import usePagination from '@/lib/usePagination';
import PaginationBar from '@/components/ui/PaginationBar';
import { useAuth } from '@/lib/AuthContext';

const TYPE_CONFIG = {
  urgent: { icon: AlertTriangle, label: '緊急', bg: 'bg-red-50 border-red-200', iconColor: 'text-red-600', badge: 'bg-red-600 text-white' },
  conflict: { icon: AlertTriangle, label: '衝突', bg: 'bg-amber-50 border-amber-200', iconColor: 'text-amber-600', badge: 'bg-amber-500 text-white' },
  warning: { icon: AlertTriangle, label: '警告', bg: 'bg-yellow-50 border-yellow-200', iconColor: 'text-yellow-600', badge: 'bg-yellow-500 text-white' },
  info: { icon: Info, label: '資訊', bg: 'bg-blue-50 border-blue-200', iconColor: 'text-blue-600', badge: 'bg-blue-500 text-white' },
};

export default function Notifications() {
  const [filter, setFilter] = useState('all');
  const { user } = useAuth();
  const userId = user?.profile?.id;
  const qc = useQueryClient();

  const { data: allNotifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => Notification.list('-created_date'),
  });

  const { data: notificationReads = [] } = useQuery({
    queryKey: ['notification_reads', userId],
    queryFn: () => NotificationRead.filter({ user_id: userId }),
    enabled: !!userId,
  });

  const readIds = notificationReads.map(r => r.notification_id);

  const markReadMutation = useMutation({
    mutationFn: (id) => NotificationRead.create({ notification_id: id, user_id: userId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notification_reads'] });
      qc.invalidateQueries({ queryKey: ['unread_notifications'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => {
      const unreadIds = allNotifications.filter(n => !readIds.includes(n.id)).map(n => n.id);
      if (unreadIds.length === 0) return Promise.resolve();
      return NotificationRead.bulkCreate(
        unreadIds.map(id => ({ notification_id: id, user_id: userId }))
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notification_reads'] });
      qc.invalidateQueries({ queryKey: ['unread_notifications'] });
    },
  });

  const filteredAll = filter === 'all' ? allNotifications : allNotifications.filter(n => n.type === filter);
  const unreadCount = allNotifications.filter(n => !readIds.includes(n.id)).length;
  const { paged: filtered, page, totalPages, total, goTo } = usePagination(filteredAll, 10);

  const markRead = (id) => markReadMutation.mutate(id);
  const markAllRead = () => markAllReadMutation.mutate();

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleString('zh-HK', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">通知中心</h1>
            {unreadCount > 0 && <p className="text-sm text-muted-foreground">{unreadCount} 則未讀</p>}
          </div>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead}>全部標為已讀</Button>
        )}
      </div>

      

      <div className="space-y-3">
        {filtered.map(n => {
          const config = TYPE_CONFIG[n.type] || TYPE_CONFIG.info;
          const isRead = readIds.includes(n.id);
          return (
            <div
              key={n.id}
              className={`border rounded-xl p-4 ${config.bg} ${!isRead ? 'ring-1 ring-primary/20' : 'opacity-75'} transition-all`}
            >
              <div className="flex items-start gap-3">
                <config.icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${config.iconColor}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <p className="font-semibold text-sm">{n.title}</p>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Badge className={`text-[10px] ${config.badge}`}>{config.label}</Badge>
                      {!isRead && <div className="w-2 h-2 bg-primary rounded-full" />}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{n.message}</p>
                  <div className="flex items-center gap-3 mt-2 flex-wrap">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatDate(n.created_date)}
                    </span>
                    {n.student_id && (
                      <Link to={`/StudentProfile?id=${n.student_id}`}>
                        <Button size="sm" variant="outline" className="h-6 text-xs">查看學生檔案</Button>
                      </Link>
                    )}
                    {!isRead && (
                      <button onClick={() => markRead(n.id)} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" /> 標為已讀
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <PaginationBar page={page} totalPages={totalPages} total={total} onPageChange={goTo} noun="則通知" />
    </div>
  );
}
