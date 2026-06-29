import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function PaginationBar({ page, totalPages, total, onPageChange, noun = '項' }) {
  if (totalPages <= 1) return null;

  const pages = [];
  const range = 2;
  for (let i = Math.max(1, page - range); i <= Math.min(totalPages, page + range); i++) {
    pages.push(i);
  }

  return (
    <div className="flex items-center justify-between gap-4 pt-3 flex-wrap">
      <p className="text-xs text-muted-foreground">
        共 {total} {noun}，第 {page}/{totalPages} 頁
      </p>
      <div className="flex items-center gap-1">
        <Button size="icon" variant="ghost" className="h-7 w-7" disabled={page <= 1} onClick={() => onPageChange(1)}>
          <ChevronsLeft className="w-3.5 h-3.5" />
        </Button>
        <Button size="icon" variant="ghost" className="h-7 w-7" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="w-3.5 h-3.5" />
        </Button>
        {pages[0] > 1 && <span className="text-xs text-muted-foreground px-1">...</span>}
        {pages.map(p => (
          <Button
            key={p}
            size="icon"
            variant={p === page ? 'default' : 'ghost'}
            className="h-7 w-7 text-xs"
            onClick={() => onPageChange(p)}
          >
            {p}
          </Button>
        ))}
        {pages[pages.length - 1] < totalPages && <span className="text-xs text-muted-foreground px-1">...</span>}
        <Button size="icon" variant="ghost" className="h-7 w-7" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
        <Button size="icon" variant="ghost" className="h-7 w-7" disabled={page >= totalPages} onClick={() => onPageChange(totalPages)}>
          <ChevronsRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
