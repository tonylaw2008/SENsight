# Part4  Case 42 視作完成 無需進一步理會

#  訓練類別 CRUD + 學科分科 + Profile Tab

> **狀態：部分完成（Profile / 權限 / 資料遷移已做；訓練庫動態分類 CRUD、學科分科尚未做）**  
> **頁面實例：** `http://localhost:5173/StudentProfile?id=…`、`TrainingLibrary`

---

## 1. 需求背景

目前學生 Profile（`StudentProfile`）Tab 列中，**「班主任訓練」** 為單一 Tab，對應權限鍵 `game_therapy`、訓練庫類型 `班主任訓練`、`students.game_therapy_goals` 等。

歷史演進：


| 階段                | 名稱                                       |
| ----------------- | ---------------------------------------- |
| 早期                | 遊戲訓練                                     |
| 2026-05 migration | 改為 **班主任訓練**（DB 欄位名 `game_therapy_*` 未改） |


校方新需求分兩部分：

**A. 學生 Profile Tab 重組**（§2 — **已實作**）  
**B. 訓練庫「可加減類別 / 學科分科」CRUD**（§2B — **待實作**）

---

## 2A. Profile Tab 調整（✅ 已完成摘要）

- 移除「班主任訓練」；ST 後新增：遊戲治療、情緒治療、行為治療、學科  
- Migration `20260611100000_case42_therapy_tabs.sql`  
- `therapyTypes.js`、`StudentProfile`、權限矩陣、相關報表頁已更新  
- 舊資料預設併入 **遊戲治療**；`?tab=game_therapy` → `play_therapy`

---

## 2B. 訓練庫類別 CRUD（⏳ 本 Case 剩餘工作）  
增刪改查 是不需要的,本來 學生 profile哪裡 本來就是 寫死的,不是從table記錄每一個tap name 的形式, 所以無需關註和修改.

Checklist：**可加減類別**（ST 訓練 / OT 訓練 / PT 訓練 / 遊戲治療 / 情緒治療 / 行為治療 / 學科等），**基於現有分類表增加 CRUD**，而非僅前端常數。

### 2B.1 頂層訓練類別（type）


| 需求       | 現況                                              | 目標                                           |
| -------- | ----------------------------------------------- | -------------------------------------------- |
| 新增/停用類別  | `TYPES` 硬編碼於 `therapyTypes.js`                  | DB 表 `training_categories` 或擴充設定表，Admin CRUD |
| 與權限聯動    | `role_permissions` 鍵硬編碼                         | 新增類別時自動產生 permission key（或手動映射）              |
| 與 RLS 聯動 | `can_edit_training_library(p_type)` 硬編碼 type 列表 | 改讀類別表或設定                                     |


**MVP 類別清單（不可刪除的核心）：** PT、OT、ST  
**可增減擴展類：** 遊戲治療、情緒治療、行為治療、學科、…  

### 2B.2 學科分科（category / sub-type）

Checklist 指定 **HK 科目 breakdown**（與現有 `constants.SUBJECTS` 不同，需更新）：


| 科目        |
| --------- |
| 中國語文      |
| 英國語文      |
| 數學        |
| 公民與社會發展科  |
| 視覺藝術      |
| 科技與生活     |
| 設計與應用科技   |
| 資訊及通訊科技   |
| 健康管理與社會關懷 |
| 體育        |
| 音樂        |


**實作選項（與 §5 Q2 呼應）：**

- **方案 A：** `type = '學科'`，`category = 上述科目之一`（訓練庫 Tab 仍為「學科」，內部分組）  
- **方案 B：** `type = '中國語文' | '數學' | …`（Tab 或二級篩選較細）

**建議：方案 A + 學科 Tab 內科目子篩選**，改動較小且符合「分科 breakdown」。

### 2B.3 Admin UI（TrainingLibrary）

- 「管理訓練類別」：新增/編輯/停用（不可刪除仍有 Item 的類別，或強制封存）  
- 「管理學科科目」：維護上表科目清單（CRUD）  
- 現有 Item CRUD **不變**，但 `type` / `category` 下拉改 **讀 DB**

---

## 2. Tab 列調整（`StudentProfile`）— 詳細規格（存檔）

**移除：**

- Tab：`班主任訓練`（`value="game_therapy"`）

**新增（緊接 ST 言語治療之後、社工之前，建議順序）：**


| 序   | Tab 顯示名稱 | 建議 `value`         | 說明                                        |
| --- | -------- | ------------------ | ----------------------------------------- |
| 1   | **遊戲治療** | `play_therapy`     | 原「遊戲／班主任訓練」中與遊戲治療相關目標                     |
| 2   | **情緒治療** | `emotion_therapy`  | 情緒辨識、調節、情緒相關訓練目標                          |
| 3   | **行為治療** | `behavior_therapy` | 課堂行為、規律、行為介入等（與下方「學業行為」Tab 職責不同，見 §5）     |
| 4   | **學科**   | `subjects`         | 學科訓練目標（中文、英文、數學等，對應 `constants.SUBJECTS`） |


**保留不變（本 Case 不修改名稱／順序，除非審查另有決議）：**

總覽 · 個人資料 · 醫療記錄 · PT 物理治療 · OT 職業治療 · ST 言語治療 · 社工 · **學業行為** · 交通安全 · 里程碑 · 成長軌跡 · Chatbot（Case 61）

### 2.2 每個新 Tab 的功能（對齊現有 PT/OT/ST）

四個新 Tab **應复用現有 `TherapySection` 能力**（與 PT/OT/ST／原班主任訓練 Tab 一致）：

- **本月／整體訓練目標**（`students` 表對應文字欄位，可編輯）
- **訓練目標列表**（`student_goals`，按 `type` 篩選）
  - 新增目標、編輯、刪除、狀態（進行中／已達成等）
- **評分**（`student_goal_scores`，含 Case 51 的 `w5h1h` 若已啟用）
- **治療紀錄**（`therapy_records`，若該類型適用）
- 權限：依角色 **可檢視 / 可編輯**（與 Admin 權限矩陣一致）

**總覽 Tab** 的「訓練目標總覽」卡片應改為顯示 **7 類**（PT、OT、ST + 上述 4 類），不再顯示「班主任訓練」。

---

## 3. 與現有系統的對照

### 3.1 現況（實作前）


| 層級                      | 班主任訓練                    |
| ----------------------- | ------------------------ |
| Profile Tab             | `game_therapy` → 「班主任訓練」 |
| 權限鍵                     | `game_therapy`           |
| `students` 整體目標欄        | `game_therapy_goals`     |
| `student_goals.type`    | `'班主任訓練'`                |
| `training_library.type` | `'班主任訓練'`                |
| 可編輯角色（訓練庫）              | 班主任、校長、Admin 等           |


相關檔案（實作時需一併盤點）：

- `src/pages/StudentProfile.jsx`
- `src/pages/TrainingLibrary.jsx`
- `src/pages/StudentGoals.jsx`
- `src/pages/TherapyDashboard.jsx`
- `src/pages/AnnualReport.jsx`
- `src/components/students/TimelineView.jsx`
- `src/lib/constants.js`（`DATA_CATEGORIES`）
- `src/pages/AdminPermissions.jsx`
- `supabase` migrations / `seed.sql`

### 3.2 目標狀態（實作後）


| 新 Tab | 建議權限鍵              | 建議 `student_goals.type` | 建議 `students` 整體目標欄      |
| ----- | ------------------ | ----------------------- | ------------------------ |
| 遊戲治療  | `play_therapy`     | `遊戲治療`                  | `play_therapy_goals`     |
| 情緒治療  | `emotion_therapy`  | `情緒治療`                  | `emotion_therapy_goals`  |
| 行為治療  | `behavior_therapy` | `行為治療`                  | `behavior_therapy_goals` |
| 學科    | `subjects`         | `學科`（或按科目細分，見 §5）       | `subject_goals` 或 JSONB  |


> **命名原則：** UI 用繁中標籤；DB 權限鍵用英文 snake_case；`type` 字串與訓練庫一致。

---

## 4. 資料遷移（舊 → 新）

現有資料中 `type = '班主任訓練'` 出現在：

- `training_library`
- `student_goals`
- `student_goal_scores`
- `student_skill_ratings`（年度能力評估，若有）
- `students.game_therapy_goals`

**建議預設遷移策略（待審查確認）：**


| 資料                                                         | 建議                                |
| ---------------------------------------------------------- | --------------------------------- |
| `student_goals` / `scores` / `training_library` 全部 `班主任訓練` | **預設併入「遊戲治療」**（因歷史上曾名「遊戲訓練」）      |
| `students.game_therapy_goals`                              | 複製或搬移至 `play_therapy_goals`       |
| 訓練庫中 category 含「情緒」者                                       | 可選：第二階段腳本依 `category` 關鍵字拆至「情緒治療」 |
| 訓練庫中 category 含「行為／課堂」者                                    | 可選：拆至「行為治療」                       |


**需新增 migration：**

1. `students` 表新增三～四個 goals 欄位（或統一 `therapy_goals jsonb`——見 §5）
2. `role_permissions` 新增四個權限鍵預設矩陣
3. 更新 `can_edit_training_library()` 等 RLS 函數
4. `UPDATE … SET type = '遊戲治療' WHERE type = '班主任訓練'`（及相關表）
5. （可選）廢棄 `game_therapy_goals` 欄位或保留唯讀過渡

---

## 5. 待審查問題（實作前必須拍板）

### Q1：`學科` Tab 與現有 `學業行為` Tab 如何區分？


| Tab       | 現有內容                                                            | 建議職責                                          |
| --------- | --------------------------------------------------------------- | --------------------------------------------- |
| **學業行為**  | `academic_level`、`behavior_notes`、`seating_requirement` 等靜態檔案欄位 | **學業／行為概況**（非訓練目標 CRUD）                       |
| **學科**（新） | 無                                                               | **學科訓練目標 + 評分**（類 PT/OT，類型可為「學科」或細分「中文」「數學」…） |


若同意上表：**兩個 Tab 並存**，不合併。

### Q2：`學科` 的 `type` 要一個字串還是按科目拆分？

- **方案 A：** 統一 `type = '學科'`，科目放在 `category` 或 `title` 前綴  
- **方案 B：** `type = '中文' | '英文' | …`（與 `SUBJECTS` 常數一致）

建議：**方案 B** 利於篩選與報表，但訓練庫 Tab 會較多；**方案 A** 實作較快。

### Q3：四個新 Tab 是否都需要 `therapy_records` 區塊？

- PT/OT/ST 有治療紀錄；原「班主任訓練」亦有。  
- 建議：**遊戲治療、情緒治療、行為治療** 保留紀錄區；**學科** 可僅目標+評分（或僅「學習紀錄」簡化版）——待校方確認。

### Q4：權限誰可編輯哪個 Tab？


| Tab  | 建議預設可編輯角色             |
| ---- | --------------------- |
| 遊戲治療 | 班主任、科主任、校長、Admin      |
| 情緒治療 | 社工、班主任、校長、Admin       |
| 行為治療 | 班主任、社工、校長、Admin       |
| 學科   | 學科教師、班主任、科主任、校長、Admin |


（與 `AdminPermissions` 矩陣一併調整。）

### Q5：獨立頁 `StudentGoals.jsx`、儀表板、年度報告是否同步？

本 Case **至少**涵蓋 `StudentProfile`；**建議一併**更新：

- `TrainingLibrary` 類型 Tab
- `StudentGoals` 類型篩選
- `TimelineView` / `AnnualReport` / `TherapyDashboard` 圖例與類型列表

否則會出現「Profile 已拆四類、其他頁仍顯示班主任訓練」不一致。

### Q6：`game_therapy` 權限鍵是否廢除？

建議：**廢除 UI 與新邏輯中的 `game_therapy`**，以四個新鍵取代；migration 將舊權限 `[1,1]` 映射到新鍵（例如原 `game_therapy` 使用者預設擁有四類檢視，編輯權按 Q4 細分）。

---

## 6. 不在本 Case 範圍（除非審查納入）

- Case 41：多語言欄位與 UI 切換  
- Case 43–48：媒體、Import/Export  
- Case 51 / 61：已實作，本 Case 僅沿用

---

## 7. 驗收標準（Checklist）

### 7A Profile（✅ 已完成）

1. `StudentProfile` Tab 列 **不再出現「班主任訓練」**。
2. Tab 列依序：**遊戲治療、情緒治療、行為治療、學科**（ST 之後）。
3. 四 Tab 具 TherapySection 能力；總覽含新四類。
4. 舊「班主任訓練」資料可於遊戲治療查閱。
5. 權限、TrainingLibrary type 字串、deep link 重定向。

### 7B 訓練庫 CRUD（⏳ 待完成）

1. Admin 可 **新增** 自訂訓練類別（在核心 PT/OT/ST 之外）。
2. Admin 可維護 **學科科目清單**（§2B.2 十一科）。
3. `TrainingLibrary` 的 type/category 下拉 **來自 DB**，非純前端常數。
4. 新增類別後，**AdminPermissions** 可配置對應檢視/編輯（或自動產生預設）。
5. Import/Export（Case 46/47）使用的 type 值與 DB **一致**。

---

## 8. 建議實作順序（審查通過後）


| 階段  | 內容                                                  | 預估      |
| --- | --------------------------------------------------- | ------- |
| 1   | DB migration：新欄位、新權限鍵、`type` 資料搬移                   | 0.5～1 天 |
| 2   | `constants` + `AdminPermissions` + RLS              | 0.5 天   |
| 3   | `StudentProfile` Tab + 四個 `TherapySection`          | 1 天     |
| 4   | `TrainingLibrary` / `StudentGoals` 類型更新             | 0.5～1 天 |
| 5   | `TimelineView`、`AnnualReport`、`TherapyDashboard` 圖例 | 0.5 天   |
| 6   | `seed.sql` 更新 + 回歸測試                                | 0.5 天   |


**合計：約 3～4 工作天**（視 Q2/Q3 決策而定）。

---

## 9. 審查確認項（請 Tony 勾選或批注）

- [ ] Tab 順序：ST → **遊戲治療 → 情緒治療 → 行為治療 → 學科** → 社工 → …  
- [ ] 舊「班主任訓練」資料預設併入 **遊戲治療**  
- [ ] **學科** 與 **學業行為** 兩 Tab 並存（職責如 §5 Q1）  
- [ ] **學科 type**：方案 A（單一「學科」） / 方案 B（按科目）  
- [ ] 是否同步改 `StudentGoals`、`TrainingLibrary`、報表頁  
- [ ] 四類預設編輯角色（§5 Q4）是否同意  

**審查通過後**再進入 Agent 模式實作。

---

## 10. 附錄：Tab 列示意（審查用）

```
總覽 | 個人資料 | 醫療記錄 | PT | OT | ST | 遊戲治療 | 情緒治療 | 行為治療 | 學科 | 社工 | 學業行為 | 交通安全 | 里程碑 | 成長軌跡 | [Chatbot]
```

~~班主任訓練~~（移除）