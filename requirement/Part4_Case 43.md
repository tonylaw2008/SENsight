# Part4  Case 43  訓練目標 Item 媒體附件

> **狀態：需求草案，待審查**  
> **頁面：** `TrainingLibrary` Item 編輯、未來「Upload Media」專區（Case 45）  
> **依賴：** Case 42 類別體系穩定（Item 必須掛在明確 `training_library.id` 上）

---

## 1. 需求背景

每個訓練目標 Item 除文字外，需附加 **多個教學媒體**，例如：

- **mp4** 示範影片  
- **jpg / png** 四格漫畫、步驟圖  
- **doc / docx / pdf** 教案  
- **xls / xlsx** 紀錄表

媒體與 Item 為 **一對多** 關係；同一 Item 可同時有多種格式。僅限上述的格式.

---

## 2. 功能需求

### 2.1 資料模型（建議）

新增表 `training_library_media`（名稱待審查）：


| 欄位                 | 說明                                                            |
| ------------------ | ------------------------------------------------------------- |
| `id`               | uuid PK                                                       |
| `training_item_id` | FK → `training_library.id` ON DELETE CASCADE                  |
| `file_name`        | 原始檔名                                                          |
| `storage_path`     | Supabase Storage 路徑                                           |
| `mime_type`        | 如 `video/mp4`                                                 |
| `file_size`        | bytes（可選）                                                     |
| `media_kind`       | 可選枚舉：`video` / `image` / `document` / `spreadsheet` / `other` |
| `title`            | 顯示用標題（可選，繁中）                                                  |
| `title_en`         | 可選（與 Case 41 對齊）                                              |
| `sort_order`       | 列表排序                                                          |
| `uploaded_by`      | user id                                                       |
| `created_date`     | timestamptz                                                   |


### 2.2 支援副檔名（最低）


| 類型  | 副檔名                     |
| --- | ----------------------- |
| 影片  | `.mp4`（可選擴 `.webm`）     |
| 圖片  | `.jpg`, `.jpeg`, `.png` |
| 文件  | `.doc`, `.docx`, `.pdf` |
| 試算表 | `.xls`, `.xlsx`         |


**單檔大小上限、總數上限** — 待 Tony 確認（建議先 50MB/檔、每 Item 20 個）。

### 2.3 CRUD

- **新增**：選擇 Item → 上傳一或多檔（Case 45 獨立 UI 或 Item 編輯內入口，見 Case 45）。
- **列表**：Item 詳情下顯示已掛媒體清單（檔名、類型、大小、上傳時間）。
- **刪除**：有權限者可刪除關聯（Storage 物件一併刪除）。
- **排序**：可選拖曳調序（非 MVP 可固定 `created_date`）。

### 2.4 權限（RLS）

- 檢視：能檢視該 `type` 訓練庫的使用者（與 `training_library_select` 對齊）。
- 上傳/刪除：能 `can_edit_training_library(type)` 的角色。

### 2.5 Tenant 隔離

- 與 `training_library.demo_tenant_id` 規則一致；demo_admin 沙盒資料不可見於正式 tenant。

---

## 3. 與現有系統對照


| 項目                   | 現況                            | 目標                       |
| -------------------- | ----------------------------- | ------------------------ |
| 媒體表                  | 無                             | `training_library_media` |
| Storage              | `documents` bucket 有通用 upload | 訓練目標專用 path 規則（Case 44）  |
| TrainingLibrary Item | 純文字                           | 顯示媒體數量 badge             |


---

## 4. 不在本 Case

- 檔案實際上傳 UX、播放器、hyperlink 行為（**Case 44**）
- Import/Export 媒體欄（Case 47 僅 **URL/檔名參考**）
- 學生 Profile 展示（**Case 48**）

---

## 5. 驗收標準

1. 一個 Item 可關聯 **≥2 個不同格式** 媒體並正確存 DB。
2. 刪除 Item 時媒體記錄 **級聯清除**（Storage 由 Case 44 保證）。
3. 無權限角色 **無法** 上傳/刪除他人 tenant 媒體。
4. 訓練庫 Item 列表/編輯可見 **媒體附件數量** 或簡短列表。

---

## 6. 待審查問題

- [ ] 單檔 / 單 Item 數量與大小上限？
- [ ] 是否需媒體 **繁中/英文標題**（與 Case 41 連動）？
- [ ] 四格漫畫：一張 jpg 還是四張分開上傳？（建議：一張或多張皆可）

**審查通過後再實作。**