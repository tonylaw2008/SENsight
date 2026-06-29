# AI 隱私脫敏 — Outbound 別名與審計 Log

**Date:** 2026-06-05

---

## 目的

傳入外部 LLM API 前脫敏學生／教職員 PII，回傳前端前還原真名；並以 log 驗證 outbound 內容符合隱私要求。

---

## 新增檔案

| 檔案 | 職責 |
|------|------|
| `lib/piiRedaction.js` | 別名映射、`redactText`、`rehydrateForClient`、結構化學生 context |
| `lib/piiAuditLog.js` | 隱私審計 log → `logs/pii-audit.log` |
| `lib/llmApiLog.js` | AI API 呼叫 log → `logs/ai-api.log` |
| `supabase/migrations/20260604000000_ai_public_id.sql` | DB 別名欄位 `ai_public_id` |

## 主要修改

| 檔案 | 變更 |
|------|------|
| `server.js` | 三條 AI 路徑串接脫敏／還原；`logPiiAudit` 11 處；列表查詢分流（用戶看真名、LLM 看別名） |
| `.env` | `LLM_LOG_VERBOSE=true`（測試用，production 應關閉） |

---

## 資料庫

### 新增欄位（僅 2 個）

- `students.ai_public_id` → `Stud001`…（**每個 tenant 內**編號）
- `users.ai_public_id` → `Teac001`…

### Migration 注意

- 初版 unique index 僅 `(ai_public_id)`，多 tenant 會重複 `Stud001` → **23505 錯誤**。
- 已修正為 composite index：
  `(coalesce(demo_tenant_id::text, 'real'), ai_public_id)`。
- **遠端需手動在 Supabase SQL Editor 執行**；不會因 `npm run dev` 自動套用。
- 2026-06-08 驗證：遠端曾缺欄位；套用 migration 後需跑 backfill UPDATE。

---

## 核心流程

```
fetchTenantStudents (tenant 隔離)
  → buildAliasMaps (真實 ↔ Stud### / Teac###)
  → redactText / formatRedactedStudentContext (outbound)
  → callChatCompletions (外部 LLM)
  → rehydrateForClient (inbound 還原給前端)
```

### `buildAliasMaps` 呼叫時機

1. `chat_summarize` — 全 tenant 學生 + 當前教職員
2. `chatbot` — 同上 → `piiMaps`（outbound 脫敏）
3. `setRehydrateScope` — 縮小學生範圍 → `scopedPiiMaps`（inbound 還原，防錯還原）
4. `timeline_summary` — 單一學生

### 列表查詢雙軌（chatbot）

- `buildDeterministicListResult` → **真名** → 直接回傳用戶
- `buildRedactedListResult` → **別名** → 送 LLM 的 `chatbot_list_advice`

---

## Log 與驗證

| Log 檔 | 環境變數 | 內容 |
|--------|----------|------|
| `logs/pii-audit.log` | `PII_AUDIT_LOG=false` 關閉 | `userMsgOriginal` / `userMsgRedacted`、`outboundPrompt`、`rawFromLlm` / `deliveredToClient` |
| `logs/ai-api.log` | `LLM_LOG_TO_FILE=false` 關閉 | 預設只記 message 長度；`LLM_LOG_VERBOSE=true` 時記 `messagesFull`（已脫敏 prompt） |

### `logPiiAudit` 位置（全在 `server.js`）

- `outbound`: chat_summarize、chatbot（userMsg）、chatbot_extract_filters、chatbot（prompt）、timeline_summary、chatbot_list_advice
- `scope`: chatbot matchedStudents（**含真名**，僅伺服器審計）
- `inbound`: 串流 completion、chat_summarize、chatbot_list_advice、通用 completion

---

## 別名規則（`piiRedaction.js`）

- 優先 `ai_public_id`；否則 `student_code` / UUID fallback
- 可還原：`name_zh`、`name_en`、教職員 `full_name`
- 只脫敏不還原：`student_code`、父母名、緊急聯絡、email
- 電話／電郵：`maskPhonesInText` regex 遮蔽
- `date_of_birth` → 年齡段（不傳精確生日）

---

## 已知缺口

1. **timeline** `rated_by` / `scored_by` — 僅當前登入者在 alias map，其他職員真名可能進 LLM
2. **`drug_allergy` / `food_allergy`** — medical context 原值外傳
3. **審計 log 本身含明文 PII** — `userMsgOriginal`、`matchedStudents`；勿上傳、production 考慮關閉或限制存取
4. **`ai_public_id` 未部署時** — fallback 別名仍可用，但穩定性較差

---

## 環境變數

```bash
LLM_LOG_VERBOSE=true      # 測試：ai-api.log 記完整 messagesFull
PII_AUDIT_LOG=false       # 關閉 pii-audit
LLM_LOG_TO_FILE=false     # 關閉 ai-api 寫檔
PII_AUDIT_LOG_FILE=...    # 自訂 pii-audit 路徑
LLM_LOG_FILE=...          # 自訂 ai-api 路徑
```

---

## 驗證步驟

1. 遠端確認欄位：`SELECT ai_public_id FROM students LIMIT 3;`
2. Chatbot 發含學生姓名查詢
3. 查 `logs/pii-audit.log`：`outbound` 應為 `Stud###`，`inbound` `deliveredToClient` 可還原真名
4. 查 `logs/ai-api.log`：`request` 事件 `messagesFull`（verbose 開啟時）

---

## Note

- 前端 `Chatbot.jsx`、`TimelineView.jsx` **不做脫敏**；一律在 `server.js` 處理。
- `memory/` 此前無 6 月紀錄；本檔補登此次隱私改動。
