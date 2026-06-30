# Part4  Case 47  Export 訓練目標（含語言 + Media 標記）

> **狀態：需求草案，待審查**  
> **頁面：** `TrainingLibrary` —「Export」按鈕（與 Import 對稱）  
> **依賴：** Case 41（`language_code` 多語言列模型）、Case 43（媒體表）、Case 46（Import 範本格式）

---

## 1. 需求背景

需將訓練目標資料庫 **匯出為 Excel**，供校方備份、編輯、再 Import（Case 46）。

當前版本 **優先 Excel Export**，暫不考慮 CSV。

匯出內容須包含：

- **語言標記：** 以 `language_code` 欄位標示每列為繁體中文或英文（**非** `title` / `title_en` 並列欄）
- **Media 標記：** 每個邏輯 Item 關聯媒體的 **檔名、path 列表**（非嵌入二進位）

---

## 2. 資料模型（與 Case 41 / 46 對齊）

`training_library` **不採用** `stage_en`、`title_en` 等中英平行欄位。

改為 **一列 = 一種語言版本**：

| 概念 | 說明 |
|------|------|
| 邏輯 Item | 同一訓練目標的 zh-HK 與 en-US 為 **兩列**，以共用 `item_id`（或匯出/匯入用的 `item_key`）關聯 |
| `language_code` | 常量：`zh-HK`（繁體中文）\| `en-US`（英文）；僅此兩種 |
| 文字欄位 | 每列僅一套：`stage`、`category`、`title`、`description`、`method`（內容已是該語言文案） |
| **唯一索引** | **`(item_id, language_code)`** — 同一邏輯 Item 每種語言至多一列 |

前端切換「繁體 / English」時，以 **`item_id` + `language_code`** 查詢對應列並顯示。

> 註：此設計與標準 i18n key 方案不同，目的為應付校內中/英老師分別維護內容；日後新增語言只需加列，無需新增 `title_xx` 欄位。

---

## 3. 功能需求

### 3.1 匯出範圍

- 可選：**當前 type Tab** / **全部 type** / **勾選 Items**（MVP 至少「當前 type」+「全部」）。
- 尊重權限：僅匯出使用者 **可檢視** 的 type。

### 3.2 匯出欄位（與 Case 46 Import 範本 **完全對稱**）

工作表 **「匯入資料」** 橫向欄位（第 1 列表頭）；**每一資料列 = 一條 DB 記錄 = 一種語言**：

| 匯出欄 | 必填 | 說明 |
|--------|------|------|
| `item_key` | 選填 | 邏輯 Item 分組鍵；匯出時寫入 `item_id`（或穩定業務鍵），供 Import 合併雙語列 |
| `type` | ✓ | PT / OT / ST / 遊戲治療 / 情緒治療 / 行為治療 / 學科 |
| `stage` | ✓ | 該語言的發展階段名稱 |
| `stage_order` | | 整數，預設 1 |
| `category` | | 子分類（學科時填科目） |
| `title` | ✓ | 該語言的標題 |
| `description` | | 該語言的描述 |
| `method` | | 該語言的訓練方法 |
| `language_code` | ✓ | `zh-HK` 或 `en-US` |
| `media_files` | | 聚合該邏輯 Item 的檔名：`file1.mp4; file2.jpg` |
| `media_paths` | 可選 | 聚合 storage path（建議匯出；Import 不讀 signed URL） |

**明確不包含：**

- `stage_en`、`title_en`、`description_en` 等並列英文字段
- `title_zh | title_en` 雙欄表頭
- 媒體二進位本體

**雙語 Item 匯出範例（兩列）：**

| item_key | type | stage | … | title | language_code |
|----------|------|-------|---|-------|---------------|
| `pt-001` | PT | 第一階段：體能及基礎能力 | … | 肌力及耐力 | `zh-HK` |
| `pt-001` | PT | Stage 1: Fitness and foundational skills | … | Strength and endurance | `en-US` |

### 3.3 UI 入口

- 位置：`TrainingLibrary` 頁，與「批量導入」「導入模版」並列 → **[Export]**（或「匯出」）。
- 匯出前可選範圍（當前 type / 全部）及是否含 `media_paths`。

### 3.4 格式

- **Excel (.xlsx)** 優先；含「匯出資料」「說明」工作表（說明可簡述 `language_code` 與 `item_key` 用法）。
- CSV 為 Phase 2。

### 3.5 不包含

- 媒體檔案本體打包（zip）— **Phase 2**。
- `media_urls` signed URL 作為主要匯出欄（會過期）；若需參考可選匯出，**Import 以 path + 檔名為準**。

---

## 4. 驗收標準

1. 匯出檔可於 Excel 開啟；**每列含正確 `language_code`**，文字欄位為該語言內容（無中英並列欄）。
2. 同一邏輯 Item 的 zh-HK / en-US **各一列**，共用相同 `item_key`。
3. 有媒體的 Item，`media_files`（及可選 `media_paths`）列出 **所有附件**。
4. 匯出 → 人工修改 → 再 Import（Case 46）**可 round-trip**（在重複策略允許下；欄位與官方範本一致）。
5. 無權限 type **不出現** 在匯出結果。

---

## 5. 待審查問題

- [ ] `item_key` 匯出值：使用 DB `item_id` UUID，或人類可讀 slug（如 `PT-S1-肌力及耐力`）？
- [ ] `media_paths` 是否 MVP 必匯，或僅 `media_files` 檔名即可？
- [ ] 檔名慣例：`訓練目標_YYYYMMDD_type.xlsx`？
- [ ] DB migration：`training_library` 由 `*_en` 欄位遷移至 `(item_id, language_code)` 列模型的時程（與 Case 41 一併拍板）。

**審查通過後再實作。**
