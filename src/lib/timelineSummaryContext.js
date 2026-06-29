/**
 * Builds rich context for AI timeline progress summaries.
 */

function yearFromDate(d) {
  if (!d) return null;
  return String(d).slice(0, 4);
}

function appendSection(parts, title, lines) {
  if (!lines?.length) return;
  parts.push(`\n【${title}】`);
  parts.push(...lines);
}

export function buildTimelineSummaryContext({
  student,
  events = [],
  scores = [],
  skillRatings = [],
  radarYears = [],
}) {
  const parts = [];

  if (student) {
    const meta = [
      `姓名：${student.name_zh || '—'}`,
      `班別：${student.class_name || '—'}班`,
      student.disability_types?.length
        ? `障礙類型：${student.disability_types.join('、')}`
        : null,
    ].filter(Boolean);
    appendSection(parts, '學生基本資料', meta);

    const goals = [
      student.pt_goals ? `PT 目標：${student.pt_goals}` : null,
      student.ot_goals ? `OT 目標：${student.ot_goals}` : null,
      student.st_goals ? `ST 目標：${student.st_goals}` : null,
    ].filter(Boolean);
    if (goals.length) appendSection(parts, '現行治療目標', goals);
  }

  const yearMap = new Map();
  const bump = (year, key) => {
    if (!year) return;
    if (!yearMap.has(year)) {
      yearMap.set(year, { achievements: 0, milestones: 0, skillRatings: 0, goalScores: 0 });
    }
    yearMap.get(year)[key] += 1;
  };

  for (const e of events) {
    const y = e.year || yearFromDate(e.date);
    if (e.kind === 'achievement') bump(y, 'achievements');
    else if (e.kind === 'milestone') bump(y, 'milestones');
    else if (e.kind === 'skill_rating') bump(y, 'skillRatings');
  }
  for (const s of scores) bump(yearFromDate(s.score_date), 'goalScores');

  if (yearMap.size > 0) {
    const statLines = [...yearMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([y, st]) => {
        const bits = [];
        if (st.goalScores) bits.push(`目標評分 ${st.goalScores} 筆`);
        if (st.achievements) bits.push(`達成目標 ${st.achievements} 項`);
        if (st.milestones) bits.push(`里程碑 ${st.milestones} 項`);
        if (st.skillRatings) bits.push(`能力評估 ${st.skillRatings} 次`);
        return `${y} 年：${bits.join(' · ') || '尚無紀錄'}`;
      });
    appendSection(parts, '歷年紀錄統計', statLines);
  }

  const timelineLines = [...events]
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .map((e) => {
      const scoreBit = e.score !== null && e.score !== undefined ? ` · 評分/達成度：${e.score}` : '';
      const dimsBit = e.dims?.length
        ? ` · 維度：${e.dims.map((d) => `${d.dimension} ${d.score}/5`).join('、')}`
        : '';
      return `[${e.date}] ${e.type} · ${e.title}${e.content ? ` — ${e.content}` : ''}${scoreBit}${dimsBit}`;
    });
  appendSection(parts, '時間軸重點事件', timelineLines);

  const scoreLines = [...scores]
    .sort((a, b) => (a.score_date || '').localeCompare(b.score_date || ''))
    .map((s) => {
      const note = s.note ? ` — 備註：${s.note}` : '';
      const by = s.scored_by ? ` · 評分者：${s.scored_by}` : '';
      return `[${s.score_date}] ${s.type || '—'} · ${s.title || '訓練目標'}：${s.score}/5${note}${by}`;
    });
  appendSection(parts, '目標評分紀錄', scoreLines);

  const ratingGroups = {};
  for (const r of skillRatings) {
    const key = `${r.rated_date}-${r.type}`;
    if (!ratingGroups[key]) {
      ratingGroups[key] = { date: r.rated_date, type: r.type, rated_by: r.rated_by, dims: [], overall: null };
    }
    if (r.dimension === '整體評語') {
      ratingGroups[key].overall = r.comment;
    } else {
      ratingGroups[key].dims.push(r);
    }
  }

  const ratingLines = Object.values(ratingGroups)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .map((g) => {
      const dimText = g.dims
        .map((d) => `${d.dimension} ${d.score}/5${d.comment ? `（${d.comment}）` : ''}`)
        .join('；');
      const avg = g.dims.length
        ? (g.dims.reduce((a, d) => a + d.score, 0) / g.dims.length).toFixed(1)
        : null;
      const overall = g.overall ? ` · 整體評語：${g.overall}` : '';
      return `[${g.date}] ${g.type} · 平均 ${avg}/5 · ${dimText}${overall}${g.rated_by ? ` · 評分：${g.rated_by}` : ''}`;
    });
  appendSection(parts, '能力評估詳情', ratingLines);

  if (radarYears?.length >= 2 && skillRatings.length > 0) {
    const types = [...new Set(skillRatings.map((r) => r.type).filter(Boolean))];
    const trendLines = [];
    for (const type of types) {
      for (const y of radarYears) {
        const vals = skillRatings.filter(
          (r) => r.type === type && r.rated_date?.startsWith(y) && r.dimension !== '整體評語' && typeof r.score === 'number',
        );
        if (!vals.length) continue;
        const avg = (vals.reduce((a, r) => a + r.score, 0) / vals.length).toFixed(1);
        trendLines.push(`${type} ${y} 年平均：${avg}/5（${vals.length} 個維度評分）`);
      }
    }
    appendSection(parts, '跨年度能力趨勢', trendLines);
  }

  return parts.join('\n').trim() || '（尚無訓練紀錄）';
}
