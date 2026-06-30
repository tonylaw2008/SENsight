# Part4  Case 41  訓練目標多語言切換

> **狀態：需求草案，待審查**  
> **頁面：** `TrainingLibrary`（訓練目標資料庫）、相關 Item 編輯 Dialog  
> **依賴：** 無（可與 Case 42 並行；Import/Export 語言欄在 Case 46/47 對接）

---

## 1. 需求背景

校方希望訓練目標資料庫的 **每個 Item** 同時支援 **繁體中文** 與 **英文**（日後可擴展其他語言），方便：

- 中文學校日常以繁中操作；
- 個別治療師、報告或家長溝通時可切換英文瀏覽；
- 與 Case 46/47 的 Import/Export「語言標記」欄位一致。

**會議結論（覆蓋原 Checklist「優先英文」）：**

> **預設顯示語言 = 繁體中文**（SEN 學校以中文為主）

---

## 2. 功能需求

### 2.1 資料模型（`training_library` 擴充）

**不採用** 中英平行欄位（`stage_en`、`title_en` 等）。若每增一種語言就要加一組 `*_xx` 欄位，無法擴展。

改為 **一列 = 一種語言版本**，以常數欄 `language_code` 區分：

| 欄位 | 說明 |
|------|------|
| `language_code` | Postgres ENUM 常量，僅允許 **`zh-HK`**（繁體中文）、**`en-US`**（英文）；預設 `zh-HK` |
| `stage` | 該語言的發展階段名稱 |
| `category` | 該語言的子分類 |
| `title` | 該語言的標題 |
| `description` | 該語言的描述 |
| `method` | 該語言的訓練方法 |
| `type`、`stage_order` 等 | 與現有相同，兩語言列通常一致 |

**邏輯 Item 與唯一索引（待實作）：**

- 同一訓練目標的 zh-HK / en-US 為 **兩列**，以共用 **`item_id`**（邏輯 Item ID）關聯。
- **唯一索引**：**`(item_id, language_code)`** — 同一邏輯 Item 每種語言至多一列。
- 前端切換「繁體 / English」時，以 **`item_id` + `language_code`** 查詢並顯示對應列。

> 註：此設計與標準 i18n key 方案不同，目的為應付校內中/英老師分別維護內容；日後新增語言只需加列，無需新增欄位。

**缺漏語言時：**

- 若僅存在 `zh-HK` 列、無 `en-US` 列：切換英文時顯示「（未提供英文）」或 fallback 繁中（待拍板）。
- `type` Tab 顯示名稱可沿用 Case 42 類別表；本 Case 聚焦 **Item 內容** 雙語。

**Migration 現況：**

- 已新增 `language_code`（`supabase/migrations/20260613100000_training_library_language_code.sql`）。
- 既有 seed 資料預設為 `zh-HK`。
- `item_id` 分組與 `(item_id, language_code)` 唯一索引 — 後續 migration。

### 2.2 UI：語言切換按鈕

- 在 **訓練目標資料庫** 頁面頂部（或 Tab 列旁）提供切換：
  - `中文` | `English`（或圖示 + 文字）
- **預設：中文**
- 切換後 **列表、階段摺疊、Item 詳情、編輯表單** 顯示當前 `language_code` 對應列的內容。
- 編輯 Dialog：可 **Tab（中文 / English）** 分別編輯；儲存時寫入 **兩列**（`zh-HK` 與 `en-US` 各一筆，共用 `item_id`）。

### 2.3 權限與範圍

- 與現有 `can_edit_training_library(type)` 一致；僅能編輯有權限之 `type`。
- **StudentProfile** 指派目標時：顯示語言跟隨 **TrainingLibrary 頁面語言設定** 或 **使用者偏好**（待拍板；建議全域 preference 存 localStorage / user profile）。

### 2.4 不在本 Case

- Excel Import/Export 格式（Case 46、47）
- 媒體檔案多語言檔名（Case 43、44）
- 自動機器翻譯（非需求）

---

## 3. 與現有系統對照


| 項目                                      | 現況              | 目標                          |
| --------------------------------------- | --------------- | --------------------------- |
| DB                                      | 單語列，無語言標記       | `language_code` 列模型 + `item_id` |
| TrainingLibrary UI                      | 單語              | 中/英切換                       |
| StudentGoals / Profile 引用 library title | 繁中              | 跟隨語言設定                      |


---

## 4. 驗收標準

1. 訓練庫頁面有 **明顯的中/英切換控制**，預設 **繁中**（`zh-HK`）。
2. 切換後 Item **title / description / method / stage / category** 顯示對應 `language_code` 列內容。
3. 新增、編輯 Item 可 **分別保存** 中文與英文（兩列，非平行欄）。
4. 英文列缺漏時行為符合 §2.1 拍板結果（fallback 或提示）。
5. 現有僅繁中之 seed 資料 **不受破壞**（`language_code` 預設 `zh-HK`）。

---

## 5. 待審查問題

- [ ] 英文列缺漏時：**fallback 繁中** / **顯示空白提示**？
- [ ] 語言 preference：**僅 TrainingLibrary** / **全站訓練目標相關頁**？
- [ ] `item_id` 生成策略：UUID / 匯入 `item_key` / 由首筆 `zh-HK` 列 id 擔任？

**審查通過後再實作。**