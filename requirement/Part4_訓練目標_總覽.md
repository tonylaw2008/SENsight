# Part 4：訓練目標 — 總覽

> **狀態：需求整理中（Part 5 / Part 6 已基本完成，Part 4 待逐 Case 實作）**  
> **主要頁面：** `TrainingLibrary`（訓練目標資料庫）、`StudentProfile`（各治療 Tab 指派目標）

---

## 1. Part 4 五大主題（Checklist 摘要）


| #   | 主題                     | 說明                                                  |
| --- | ---------------------- | --------------------------------------------------- |
| 1   | **分科拆分、可增減類別**         | PT / OT / ST / 遊戲治療 / 情緒治療 / 行為治療 / 學科等；學科再細分 HK 科目 |
| 2   | **多語言**                | 訓練目標 Item 支援繁中 + 英文（可擴展）；UI 一鍵切換顯示語言                |
| 3   | **Media 支援**           | 每個 Item 可掛多個媒體（mp4、jpg、doc、xlsx 等）                  |
| 4   | **Import / Upload 分離** | 「批量匯入訓練目標」與「上傳媒體檔案」為兩個獨立界面                          |
| 5   | **Export 含語言**         | 匯出 Excel/CSV 含中/英欄位及媒體參考                            |


---

## 2. Case 對照表


| Case   | 名稱                    | 需求文件                                     | 依賴          | 現況                     |
| ------ | --------------------- | ---------------------------------------- | ----------- | ---------------------- |
| **41** | 訓練目標多語言切換             | [Part4_Case 41.md](./Part4_Case%2041.md) | —           | 未開始                    |
| **42** | 訓練類別 CRUD + 學科分科      | [Part4_Case 42.md](./Part4_Case%2042.md) | —           | **已經完成**（Profile Tab ） |
| **43** | Item 媒體附件（資料模型）       | [Part4_Case 43.md](./Part4_Case%2043.md) | 42（類別穩定後較佳） | 未開始                    |
| **44** | 媒體儲存、顯示、開啟            | [Part4_Case 44.md](./Part4_Case%2044.md) | 43          | 未開始                    |
| **45** | Import / Upload 分離 UI | [Part4_Case 45.md](./Part4_Case%2045.md) | 43、44       | 未開始                    |
| **46** | 批量 Import + 語言標記      | [Part4_Case 46.md](./Part4_Case%2046.md) | 41、45       | 未開始                    |
| **47** | Export（含語言 + Media）   | [Part4_Case 47.md](./Part4_Case%2047.md) | 41、43       | 未開始                    |
| **48** | 學生 Profile 顯示媒體連結     | [Part4_Case 48.md](./Part4_Case%2048.md) | 43、44       | 未開始                    |


---

## 3. 建議實作順序

```
42（補完動態分類 CRUD + 學科分科）
  → 41（多語言欄位 + UI 切換）
  → 43（媒體表 + 關聯）
  → 44（Storage + 播放／開啟）
  → 45（兩個獨立入口）
  → 46 / 47（Import / Export，可並行）
  → 48（學生端展示，收尾）
```

**說明：** Case 42 的 Profile Tab 已落地，但 **訓練庫「可加減類別」** 仍屬 Case 42 未完成部分，應在 41 之前或與 41 並行補完。

---

## 4. 現有系統基線（實作前必讀）

### 4.1 資料表 `training_library`（現況）


| 欄位                                 | 說明                                                       |
| ---------------------------------- | -------------------------------------------------------- |
| `type`                             | 文字：`PT` / `OT` / `ST` / `遊戲治療` / …（**硬編碼 Tab**，非 DB 動態表） |
| `stage` / `stage_order`            | 發展階段                                                     |
| `category`                         | 子分類（自由文字）                                                |
| `title` / `description` / `method` | **僅繁中單語**                                                |
| —                                  | **無** 英文欄位、**無** 媒體關聯                                    |


### 4.2 相關頁面

- `src/pages/TrainingLibrary.jsx` — 訓練庫 CRUD（依 `type` Tab 篩選）
- `src/pages/StudentProfile.jsx` — 各 Tab 指派 `student_goals`、評分
- `src/lib/therapyTypes.js` — Case 42 四類 Tab 設定（前端常數）
- Supabase Storage — 已有 `documents` bucket（`uploadFile` in `integrations.js`），**尚未**用於訓練目標 Item

### 4.3 已完成（Part 5 / Part 6，Part 4 可沿用）

- **Case 51**：評分 / 里程碑 / 能力評估之 5W1H（新 Tab 已沿用）
- **Case 61**：學生 Chatbot（可讀取訓練目標摘要，媒體連結完成後可擴充）

---

## 5. 跨 Case 待拍板事項（總表）


| #   | 問題                                  | 影響 Case | 建議預設                                             |
| --- | ----------------------------------- | ------- | ------------------------------------------------ |
| Q1  | 多語言 **預設顯示語言**                      | 41      | **繁體中文**（SEN 中文學校；會議結論覆蓋原「優先英文」）                 |
| Q2  | 學科 `type`：單一「學科」vs 按科目拆分            | 42      | Case 42 文檔方案 B；科目清單見 Case 42 §3                  |
| Q3  | 類別 CRUD：Admin 專用 vs 科主任可增           | 42      | Admin + 校長可增減；治療師僅編輯所屬類別 Item                    |
| Q4  | 媒體：Supabase Storage path 規則         | 43、44   | `{tenant}/training-library/{item_id}/{filename}` |
| Q5  | Import 範本由誰提供                       | 46      | **Tony 提供** Excel 範本；系統提供下載空白範本                  |
| Q6  | 學生 Profile 媒體 UI：彈窗 Details vs 行內列表 | 48      | 待確認（Case 48 §5）                                  |


---

## 6. 不在 Part 4 範圍

- Part 3 報表 / Saved Views / Query Builder（Case 31+）
- Part 5 5W1H 表單邏輯變更（除非 Import 需寫入 w5h1h）
- Part 6 Chatbot prompt 大改（媒體完成後可選加「訓練資源連結」提示）

---

## 7. 驗收總覽（Part 4 全完成時）

1. 訓練庫可 **動態管理** 訓練類別（含學科子科目），不限死 PT/OT/ST 七類常數。
2. 每個 Item 可填 **繁中 + 英文**，UI **按鈕切換** 瀏覽語言，**預設繁中**。
3. 每個 Item 可掛 **多個媒體**；上傳後可 **hyperlink 開啟**（OS 預設程式）。
4. **Import 訓練目標** 與 **Upload Media** 為 **兩個獨立** 清晰入口。
5. Import 支援 **批量 + 語言欄**；Export 產出含 **中文 | 英文 | Media** 欄位之 Excel/CSV。
6. 學生 Profile 的 PT/OT/ST（及延伸類別）Tab 可看到 **帶媒體的訓練目標** 連結。

---

## 8. 文件索引

- [Part4_Case 41.md](./Part4_Case%2041.md) — 多語言切換
- [Part4_Case 42.md](./Part4_Case%2042.md) — 類別與學科分科（含 Profile Tab，部分已完成）
- [Part4_Case 43.md](./Part4_Case%2043.md) — 媒體附件模型
- [Part4_Case 44.md](./Part4_Case%2044.md) — 媒體儲存與開啟
- [Part4_Case 45.md](./Part4_Case%2045.md) — Import / Upload UI 分離
- [Part4_Case 46.md](./Part4_Case%2046.md) — 批量 Import + 語言
- [Part4_Case 47.md](./Part4_Case%2047.md) — Export
- [Part4_Case 48.md](./Part4_Case%2048.md) — 學生 Profile 媒體展示

