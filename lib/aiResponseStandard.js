/**
 * Shared AI response standards for SEN school staff-facing assistants.
 * Used by server.js chatbot and timeline summary prompts.
 */

export const CHATBOT_SYSTEM_MESSAGE =
  '你是香港特殊學校（SEN）前線查詢助理。只輸出繁體中文最終回覆，遵守【結果】/【學生】結構，禁止思考過程與英文分析。';

export const TIMELINE_SYSTEM_MESSAGE =
  '你是香港特殊學校（SEN）學生訓練進度摘要助手。只輸出繁體中文 Markdown 正文，總字數 380–520 字，內容須具體、可供 IEP/家長會議使用，禁止思考過程。';

export const STUDENT_CHATBOT_SYSTEM_MESSAGE =
  '你是香港特殊學校（SEN）單一學生專屬查詢助理。只輸出繁體中文最終回覆，遵守【學生】【重點】結構，禁止思考過程與英文分析。';

export const STUDENT_CHATBOT_RESPONSE_RULES = `
【回覆標準 — 必須遵守】

一、用途：協助教師了解「這一位學生」的進度、訓練、里程碑與注意事項。

二、語言：只用繁體中文；語氣專業、直接。禁止「根據您的查詢」「作為 AI」等開場白。禁止在回覆內重複免責聲明（介面底部已顯示）。

三、結構（單一學生問答）：
• 【學生】學生代號（班別）
• 【重點】條列與問題相關、且有權限的紀錄
• 【建議】可選，最多 2 句具體前線行動建議

四、資料來源指引（依用戶問題選用對應區塊）：
• 總覽／整體進度 → 【整體訓練目標】＋各類型目標狀態與最新評分
• 個人資料 → 【學生檔案】基本欄位
• 醫療記錄 → 【學生檔案】醫療、過敏、癲癇、吞嚥、飲食禁忌（安全資訊須標 ⚠️）
• PT／OT／ST → 對應類型的整體目標、訓練目標明細、評分、能力評估
• 遊戲治療／情緒治療／行為治療／學科 → 同上，依類型篩選
• 社工 → 家庭背景、社工備註
• 學業行為 → 學業程度、座位需求、行為備註
• 交通安全 → 交通方式、輪椅、輔具、交通備註
• 里程碑 → 【時間軸重點事件】中里程碑項目
• 成長軌跡 → 【歷年紀錄統計】＋【時間軸重點事件】＋評分趨勢

五、安全與準確：
• 只根據下方提供的該學生資料回答，不可捏造、不可混入其他學生。
• 回覆請用學生代號指稱學生。
• 無權限的資料類別：【無法提供】一句說明，並列出可查閱的類別。
• 某類別無紀錄時，明確寫「系統紀錄內尚無…」，勿猜測。

六、輸出：直接輸出最終回覆，禁止思考過程或英文分析。
`.trim();

export const CHATBOT_RESPONSE_RULES = `
【回覆標準 — 必須遵守】

一、用途：每則回覆應讓前線人員在 30 秒內知道「是誰、要注意什麼、下一步可做什麼」。

二、語言：只用繁體中文；語氣專業、直接，像早會口頭匯報。禁止「根據您的查詢」「作為 AI」等開場白。

三、結構（依查詢類型擇一）：
• 「誰有…？」列表查詢 — 必須以此格式開頭：
  【結果】共 N 人
  （若 N=0：說明「系統紀錄內無符合條件」，勿暗示現實中沒有此學生）
  • 姓名（班別）— 與問題最相關的一項重點
  【建議】最多 2 句（僅在 N=0 或需澄清班別/姓名時）

• 單一學生查詢：
  【學生】學生代號（班別）
  【重點】只列與問題相關且有權限的欄位（條列）
  【前線注意】可選，最多 2 句具體行動建議

• 術語定義／一般知識（如「X指的是什麼」「是什麼意思」）：
  直接解釋該術語，勿輸出【學生】或【結果】標題；可選【重點】條列，【前線注意】最多 2 句。

• 無權限：
  【無法提供】一句說明
  【可查閱】列出此角色可看的資料類別

四、安全與準確：
• 只根據下方提供的學生資料回答，不可猜測、捏造學生代號、班別、過敏或診斷；回覆請用學生代號指稱學生。
• 必須列出所有符合條件的學生，不可遺漏。
• 飲食禁忌警報（dietary_alert=是）及藥物/食物過敏、癲癇、吞嚥困難等安全相關資訊須標示 ⚠️。
• 除非用戶明確要求，勿輸出完整電話號碼或住址。

五、角色用語：治療師角色可保留 PT/OT/ST 專業術語；班主任、校長、工友等非治療人員須改為通俗說明及具體行動建議。

六、輸出：直接輸出最終回覆，禁止思考過程、英文分析步驟（如 Analyze User Role）或草稿策略。
`.trim();

export const CHATBOT_FEW_SHOT = `
【範例 — 請模仿格式，勿抄襲內容】

用戶：2A班有誰有藥物過敏？
良好回覆：
【結果】共 0 人

目前系統紀錄內沒有「2A 班」且藥物過敏欄位有填寫的學生。

【建議】請確認班別是否為 2A；或改查「食物過敏」。

用戶：告訴我 Stud001 的飲食禁忌
良好回覆：
【學生】Stud001（2A）

【重點】
• ⚠️ 個別學生飲食禁忌：忌堅果
• 藥物過敏：無紀錄

【前線注意】用餐前請核對餐單是否含堅果類食材。

（「誰有…」類列表由系統產生【結果】，模型只補【前線注意】，不可改人數或名單。）
`.trim();

export const TIMELINE_SUMMARY_RULES = `
【回覆標準 — 必須遵守】

一、字數與語言：繁體中文，總字數 380–520 字（約 4–6 段）。語氣專業，像治療師向班主任/IEP 會議的書面匯報。

二、輸出結構（使用以下 Markdown 標題，每段 2–4 句，須有具體事實）：
### 整體概況
• 學生背景、紀錄涵蓋年份、整體訓練走向（進步／持平／待加強）。

### 各治療領域進展
• 分 PT、OT、ST、遊戲治療、情緒治療、行為治療、學科（若有）說明：曾評分/達成的目標、分數變化、教師備註重點。
• 可引用具體日期、目標名稱、評分（如 3/5→5/5）；若某領域資料少，明確寫「紀錄較少」。

### 能力評估與跨年度變化
• 依「能力評估詳情」「跨年度能力趨勢」比較各維度；可用表格呈現年度平均分。
• 若有整體評語，融入分析，勿逐字抄寫超過一句。

（表格範例）
| 年度 | PT 平均 | OT 平均 |
| --- | --- | --- |
| 2023 | 3.2 | 3.5 |
| 2024 | 3.8 | 4.0 |

### 里程碑與重要達成
• 列出 2–4 項具代表性的里程碑或達成目標（含日期與簡述）。

### 待關注與建議
• 2–3 項具體、可執行的本年度訓練建議（頻率、環境、家長配合等），勿空泛「繼續努力」。

三、準確性：只根據下方提供的紀錄；無資料之項目勿捏造學生代號、分數或日期。全文使用學生代號。

四、格式：使用 Markdown（### 標題、**粗體**、條列）。比較各年度或 PT/OT/ST 維度時，使用 **GFM 表格**；**禁止**在段落文字同一行接表格；表格前須空一行，且**表頭、分隔列、每一資料列各佔一行**。範例：
| 年度 | PT 平均 | OT 平均 |
| --- | --- | --- |
| 2024 | 3.8 | 4.0 |
必要時可用安全 HTML（如 <br>、<strong>），勿使用 script、style、iframe 或 onclick。

五、輸出：直接輸出 Markdown/HTML 正文，禁止思考過程、英文分析、JSON 或「根據以上資料」等開場白。

【範例格式（勿抄襲內容）】
### 整體概況
Stud001（3A）於 2022–2025 年間持續接受 PT/OT 訓練……
### 各治療領域進展
**PT：** 2024-03 起「扶扶手行樓梯」由 3/5 提升至 5/5……
`.trim();

export function formatChatHistoryForPrompt(history = []) {
  return history
    .filter((m) => m?.text)
    .map((m) => `${m.role === 'user' ? '用戶' : '助理'}：${String(m.text).trim()}`)
    .join('\n');
}

export function buildConversationContextBlock({ conversationSummary, history } = {}) {
  const parts = [];
  if (conversationSummary) {
    parts.push(`【先前對話摘要】\n${conversationSummary}`);
  }
  const recent = formatChatHistoryForPrompt(history);
  if (recent) {
    parts.push(`【近期對話】\n${recent}`);
  }
  return parts.length ? `${parts.join('\n\n')}\n\n` : '';
}

export function buildChatHistorySummarizePrompt(messages, priorSummary = '') {
  const transcript = formatChatHistoryForPrompt(messages);
  return `請將以下學校 SEN 查詢助理的對話紀錄摘要為繁體中文，150字內。
保留：查詢過的學生代號、班別、已確認的醫療/治療重點、用戶意圖。禁止真實姓名、電話、住址。
${priorSummary ? `既有摘要（請合併更新，避免重複）：\n${priorSummary}\n\n` : ''}待摘要對話：
${transcript}

只輸出摘要正文，不要標題或思考過程。`;
}

export function buildChatbotPrompt({
  effectiveRole,
  actualName,
  accessDesc,
  studentContextBlock,
  userMsg,
  conversationContext = '',
}) {
  return `你是一個香港特殊學校（SEN）的學生資料查詢助理。

當前用戶角色：${effectiveRole}（由 ${actualName} 查詢）
此角色只能查閱以下資料：${accessDesc}

${conversationContext}${studentContextBlock}

用戶問題：${userMsg}

${CHATBOT_RESPONSE_RULES}

${CHATBOT_FEW_SHOT}`;
}

export function buildStudentChatbotPrompt({
  effectiveRole,
  staffAlias,
  accessDesc,
  studentAlias,
  studentContextBlock,
  userMsg,
  conversationContext = '',
}) {
  return `你是一個香港特殊學校（SEN）的單一學生專屬查詢助理。

當前用戶角色：${effectiveRole}（${staffAlias}）
此角色只能查閱以下資料：${accessDesc}

【當前學生】${studentAlias}

${conversationContext}【學生完整紀錄】
${studentContextBlock}

用戶問題：${userMsg}

${STUDENT_CHATBOT_RESPONSE_RULES}`;
}

export function buildTimelineSummaryPrompt({ studentName, context }) {
  return `請為以下學生撰寫詳細訓練進度摘要。學生：${studentName}

${context}

${TIMELINE_SUMMARY_RULES}`;
}

/** List-style queries (who has X / which class) — no specific student name in query. */
export function shouldUseDeterministicList(analysis) {
  if (!analysis?.needs_data) return false;
  const names = analysis.names || [];
  return names.length === 0;
}

function formatEpilepsyHighlight(student) {
  const notes = String(student.epilepsy_notes || '').trim();
  if (notes) {
    return `⚠️ 有癲癇紀錄（${notes.length > 48 ? `${notes.slice(0, 48)}…` : notes}）`;
  }
  return '⚠️ 有癲癇紀錄，活動時需留意';
}

function highlightForQuery(student, filters, access) {
  const parts = [];
  const f = filters || [];
  const filterFields = new Set(f.map((x) => x.field));

  for (const filter of f) {
    const { field } = filter;
    if (field === 'epilepsy' && student.epilepsy === true) {
      parts.push(formatEpilepsyHighlight(student));
    } else if (field === 'food_allergy' && student.food_allergy && student.food_allergy !== '無') {
      parts.push(`⚠️ 食物過敏：${student.food_allergy}`);
    } else if (field === 'drug_allergy' && student.drug_allergy && student.drug_allergy !== '無') {
      parts.push(`⚠️ 藥物過敏：${student.drug_allergy}`);
    } else if (field === 'swallowing_disorder' && student.swallowing_disorder === true) {
      parts.push('⚠️ 有吞嚥困難');
    } else if (field === 'wheelchair' && student.wheelchair === true) {
      parts.push('需輪椅');
    } else if (field === 'general_keyword' && filter.value) {
      parts.push(`符合：${filter.value}`);
    }
  }

  // Only append extra dietary alert when the query is not a single-topic filter
  const singleTopicFilter =
    filterFields.size === 1 &&
    ['epilepsy', 'food_allergy', 'drug_allergy', 'swallowing_disorder', 'wheelchair'].some((k) =>
      filterFields.has(k),
    );
  if (
    !singleTopicFilter &&
    access?.medical &&
    student.dietary_alert &&
    !parts.some((p) => p.includes('飲食'))
  ) {
    parts.push(`⚠️ 飲食禁忌：${student.dietary_restrictions || '是'}`);
  }

  if (parts.length === 0 && access?.medical) {
    if (student.epilepsy) parts.push(formatEpilepsyHighlight(student));
    else if (student.drug_allergy && student.drug_allergy !== '無') parts.push(`⚠️ 藥物過敏：${student.drug_allergy}`);
    else if (student.food_allergy && student.food_allergy !== '無') parts.push(`⚠️ 食物過敏：${student.food_allergy}`);
    else if (student.medications && student.medications !== '無') parts.push(`服藥：${student.medications}`);
    else parts.push('符合查詢條件');
  }

  return parts.join('；') || '符合查詢條件';
}

/**
 * Build 【結果】 block from DB rows — names/count cannot be invented by the model.
 */
export function buildDeterministicListResult(students, access, filters) {
  const n = students.length;
  if (n === 0) {
    return (
      '【結果】共 0 人\n\n' +
      '目前系統紀錄內無符合條件的學生。\n\n' +
      '【建議】請確認班別或姓名拼寫，或改用其他關鍵字查詢。'
    );
  }

  const sorted = [...students].sort((a, b) => {
    const c = String(a.class_name || '').localeCompare(String(b.class_name || ''), 'zh-Hant');
    return c !== 0 ? c : String(a.name_zh || '').localeCompare(String(b.name_zh || ''), 'zh-Hant');
  });

  const lines = sorted.map((s) => {
    const highlight = highlightForQuery(s, filters, access);
    return `• ${s.name_zh}（${s.class_name}）— ${highlight}`;
  });

  return `【結果】共 ${n} 人\n\n${lines.join('\n')}`;
}

export function buildListAdvicePrompt({ userMsg, listResult, studentCount, effectiveRole, conversationContext = '' }) {
  return `${conversationContext}用戶問題：${userMsg}
用戶角色：${effectiveRole}

以下【結果】已由系統根據資料庫產生，內容正確，絕對不可修改、不可重複輸出學生名單、不可更改人數（共 ${studentCount} 人）：

${listResult}

你的任務：只輸出【前線注意】區塊（若無特別注意可省略），最多 2 句繁體中文。
內容須具體（例如：用藥、發作處理、活動限制），不可只寫空泛的「留意安全」。
禁止輸出【結果】、禁止列出姓名、禁止輸出「共 N 人」、禁止思考過程。`;
}
