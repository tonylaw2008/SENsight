/**
 * Server-side context assembly for per-student chatbot (Case 61).
 */

import {
  attachAiAliases,
  formatRedactedStudentContext,
  maskPhonesInText,
  redactText,
} from './piiRedaction.js';
import { canAccessGoalType } from './studentAccess.js';

const CONTEXT_MAX_CHARS = 14000;

function yearFromDate(d) {
  if (!d) return null;
  return String(d).slice(0, 4);
}

function appendSection(parts, title, lines) {
  if (!lines?.length) return;
  parts.push(`\n【${title}】`);
  parts.push(...lines);
}

function buildTimelineEvents({ scores = [], milestones = [], skillRatings = [] }) {
  const events = [];

  for (const s of scores) {
    if (s.score !== 5 || !s.score_date) continue;
    events.push({
      kind: 'achievement',
      date: s.score_date,
      year: yearFromDate(s.score_date),
      type: s.type,
      title: `達成目標：${s.title}`,
      content: s.note || '獲得最高評分',
      score: 100,
    });
  }

  for (const m of milestones) {
    if (!m.achieved_date) continue;
    events.push({
      kind: 'milestone',
      date: m.achieved_date,
      year: yearFromDate(m.achieved_date),
      type: m.category || '里程碑',
      title: m.title,
      content: m.description || m.evidence_notes || '',
      score: null,
    });
  }

  const ratingsByDateType = {};
  for (const r of skillRatings) {
    if (r.dimension === '整體評語') continue;
    const key = `${r.rated_date}-${r.type}`;
    if (!ratingsByDateType[key]) ratingsByDateType[key] = { ...r, dims: [] };
    ratingsByDateType[key].dims.push({ dimension: r.dimension, score: r.score });
  }
  const overallComments = {};
  for (const r of skillRatings) {
    if (r.dimension === '整體評語' && r.comment) {
      overallComments[`${r.rated_date}-${r.type}`] = r.comment;
    }
  }
  for (const [key, group] of Object.entries(ratingsByDateType)) {
    const avgScore = Math.round((group.dims.reduce((a, d) => a + d.score, 0) / group.dims.length) * 10) / 10;
    const oc = overallComments[key];
    events.push({
      kind: 'skill_rating',
      date: group.rated_date,
      year: yearFromDate(group.rated_date),
      type: group.type,
      title: `${group.type} 年度能力評估`,
      content: `${group.dims.length} 個維度 · 評分者：${group.rated_by || '—'}${oc ? ` · 評語：${oc}` : ''}`,
      score: avgScore,
      dims: group.dims,
    });
  }

  events.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  return events;
}

function formatW5h1hNote(w5h1h) {
  if (!w5h1h || typeof w5h1h !== 'object') return '';
  const bits = [
    w5h1h.who && `何人：${w5h1h.who}`,
    w5h1h.what && `何事：${w5h1h.what}`,
    w5h1h.when && `何時：${w5h1h.when}`,
    w5h1h.where && `何地：${w5h1h.where}`,
    w5h1h.why && `原因：${w5h1h.why}`,
    w5h1h.how && `如何：${w5h1h.how}`,
  ].filter(Boolean);
  return bits.length ? `（5W1H：${bits.join('；')}）` : '';
}

export async function fetchStudentChatData(adminClient, studentId) {
  const [goalsRes, scoresRes, milestonesRes, ratingsRes] = await Promise.all([
    adminClient
      .from('student_goals')
      .select('id, type, stage, category, title, custom_note, assigned_date, start_date, target_date, status')
      .eq('student_id', studentId)
      .order('assigned_date', { ascending: false })
      .limit(80),
    adminClient
      .from('student_goal_scores')
      .select('id, type, title, score, score_date, note, scored_by, w5h1h')
      .eq('student_id', studentId)
      .order('score_date', { ascending: false })
      .limit(120),
    adminClient
      .from('milestones')
      .select('id, title, description, category, achieved_date, evidence_notes, w5h1h')
      .eq('student_id', studentId)
      .order('achieved_date', { ascending: false })
      .limit(80),
    adminClient
      .from('student_skill_ratings')
      .select('id, type, dimension, score, comment, rated_date, rated_by, w5h1h')
      .eq('student_id', studentId)
      .order('rated_date', { ascending: false })
      .limit(200),
  ]);

  return {
    goals: goalsRes.data || [],
    scores: scoresRes.data || [],
    milestones: milestonesRes.data || [],
    skillRatings: ratingsRes.data || [],
  };
}

export function buildStudentChatContextText({
  student,
  access,
  maps,
  goals = [],
  scores = [],
  milestones = [],
  skillRatings = [],
}) {
  const parts = [];
  const [scoped] = attachAiAliases([student], maps);
  const alias = scoped._aiAlias;

  const filteredGoals = goals.filter((g) => canAccessGoalType(access, g.type));
  const filteredScores = scores.filter((s) => canAccessGoalType(access, s.type));
  const filteredRatings = skillRatings.filter((r) => canAccessGoalType(access, r.type));

  appendSection(parts, '資料類別對照（學生檔案分頁）', [
    '總覽／個人基本資料 → 【學生檔案】',
    '醫療記錄 → 【學生檔案】醫療相關欄位',
    'PT／OT／ST／遊戲治療／情緒治療／行為治療／學科 → 【整體訓練目標】＋【訓練目標明細】＋【目標評分紀錄】＋【能力評估詳情】（依類型）',
    '社工 → 【學生檔案】家庭與社工',
    '學業行為 → 【學生檔案】學業與行為',
    '交通安全 → 【學生檔案】交通與安全',
    '里程碑 → 【時間軸重點事件】中 kind=milestone',
    '成長軌跡 → 【時間軸重點事件】＋【歷年紀錄統計】＋評分／能力評估',
    '回答時只引用下方已提供且用戶有權限的區塊；無資料請明確說明「系統紀錄內尚無相關資料」。',
  ]);

  appendSection(parts, '學生檔案（依角色權限）', [
    formatRedactedStudentContext(access, scoped, maps),
  ]);

  const overallGoalLines = [];
  if (access.pt && scoped.pt_goals) overallGoalLines.push(`PT 整體目標：${scoped.pt_goals}`);
  if (access.ot && scoped.ot_goals) overallGoalLines.push(`OT 整體目標：${scoped.ot_goals}`);
  if (access.st && scoped.st_goals) overallGoalLines.push(`ST 整體目標：${scoped.st_goals}`);
  if (access.play_therapy || access.game_therapy) {
    const v = scoped.play_therapy_goals || scoped.game_therapy_goals;
    if (v) overallGoalLines.push(`遊戲治療整體目標：${v}`);
  }
  if (access.emotion_therapy && scoped.emotion_therapy_goals) {
    overallGoalLines.push(`情緒治療整體目標：${scoped.emotion_therapy_goals}`);
  }
  if (access.behavior_therapy && scoped.behavior_therapy_goals) {
    overallGoalLines.push(`行為治療整體目標：${scoped.behavior_therapy_goals}`);
  }
  if (access.subjects && scoped.subject_goals) {
    overallGoalLines.push(`學科整體目標：${scoped.subject_goals}`);
  }
  appendSection(parts, '整體訓練目標（總覽摘要）', overallGoalLines);

  const goalLines = filteredGoals.slice(0, 40).map((g) => {
    const dates = [g.start_date, g.target_date].filter(Boolean).join(' → ');
    return `[${g.type || '—'}] ${g.title || '訓練目標'} · 階段：${g.stage || '—'} · 狀態：${g.status || '—'}${dates ? ` · ${dates}` : ''}${g.custom_note ? ` · 備註：${g.custom_note}` : ''}`;
  });
  appendSection(parts, '訓練目標明細', goalLines);

  if (access.learning || filteredScores.length || filteredRatings.length) {
    const events = buildTimelineEvents({
      scores: filteredScores,
      milestones: access.learning ? milestones : [],
      skillRatings: filteredRatings,
    });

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
    for (const s of filteredScores) bump(yearFromDate(s.score_date), 'goalScores');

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
      appendSection(parts, '歷年紀錄統計（成長軌跡）', statLines);
    }

    const timelineLines = [...events]
      .slice(-60)
      .map((e) => {
        const scoreBit = e.score !== null && e.score !== undefined ? ` · 評分/達成度：${e.score}` : '';
        const dimsBit = e.dims?.length
          ? ` · 維度：${e.dims.map((d) => `${d.dimension} ${d.score}/5`).join('、')}`
          : '';
        return `[${e.date}] ${e.type} · ${e.title}${e.content ? ` — ${e.content}` : ''}${scoreBit}${dimsBit}`;
      });
    appendSection(parts, '時間軸重點事件（里程碑／達成／能力評估）', timelineLines);

    const scoreLines = [...filteredScores]
      .slice(0, 50)
      .sort((a, b) => (a.score_date || '').localeCompare(b.score_date || ''))
      .map((s) => {
        const note = s.note ? ` — 備註：${s.note}` : '';
        const w5 = formatW5h1hNote(s.w5h1h);
        const by = s.scored_by ? ` · 評分者：${s.scored_by}` : '';
        return `[${s.score_date}] ${s.type || '—'} · ${s.title || '訓練目標'}：${s.score}/5${note}${w5}${by}`;
      });
    appendSection(parts, '目標評分紀錄', scoreLines);

    const ratingGroups = {};
    for (const r of filteredRatings) {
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
      .slice(-20)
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
  }

  let text = parts.join('\n').trim() || '（尚無可提供的學生紀錄）';
  text = maskPhonesInText(redactText(text, maps));

  if (text.length > CONTEXT_MAX_CHARS) {
    text = `${text.slice(0, CONTEXT_MAX_CHARS)}\n…（資料已截斷，請針對近期紀錄提問）`;
  }

  return { contextText: text, studentAlias: alias };
}

export const STUDENT_CHAT_DISCLAIMER =
  process.env.STUDENT_CHAT_DISCLAIMER ||
  '本回覆由 AI 根據系統紀錄生成，僅供參考，最終判斷須由專業人員作出。';

export function stripStudentChatDisclaimer(text, disclaimer = STUDENT_CHAT_DISCLAIMER) {
  if (!text?.trim()) return text || '';
  let out = text;
  for (const f of [disclaimer, '本回覆由 AI 根據系統紀錄生成', '僅供參考，最終判斷須由專業人員作出。']) {
    if (f) out = out.split(f).join('');
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}
