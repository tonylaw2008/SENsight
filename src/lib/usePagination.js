import { useState, useMemo } from 'react';

export default function usePagination(items, perPage = 10) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const safePage = Math.min(page, totalPages);

  const paged = useMemo(
    () => items.slice((safePage - 1) * perPage, safePage * perPage),
    [items, safePage, perPage],
  );

  const goTo = (p) => setPage(Math.max(1, Math.min(p, totalPages)));
  const reset = () => setPage(1);

  return { paged, page: safePage, totalPages, total: items.length, goTo, reset };
}
