# Part4  Case 48  學生 Profile 顯示帶媒體的訓練目標

> **狀態：需求草案，待審查**  
> **頁面：** `StudentProfile` — PT / OT / ST（及 Case 42 延伸 Tab：遊戲/情緒/行為/學科）  
> **依賴：** Case 43、44（媒體可連結）；Case 42（Tab 已存在）

---

## 1. 需求背景

教師在學生個人檔案指派或檢視訓練目標時，需能看到該目標在 **訓練庫 Item** 上掛載的 **媒體資源連結**（影片、四格漫畫、教案等），以便課堂執行。

Checklist 原文疑問：

> 確定是不是彈出 Details 下面顯示列表？

本文件列出 **UI 方案** 供審查拍板。

---

## 2. 功能需求

### 2.1 資料來源

- `student_goals.training_item_id` → `training_library.id` → `training_library_media`
- 若目標為 **自訂**（無 `training_item_id`）→ **無媒體區** 或顯示「無關聯訓練庫項目」。

### 2.2 顯示範圍

至少涵蓋 Tab：

- PT 物理治療、OT 職業治療、ST 言語治療  
- （建議一併）遊戲治療、情緒治療、行為治療、學科  

與 `TherapySection` 目標列表同一權限（`canAccess` / `canEditCategory`）。

### 2.3 UI 方案（待選一）

| 方案 | 描述 | 優點 | 缺點 |
|------|------|------|------|
| **A. 行內展開** | 每個 goal 列下方折疊「📎 媒體 (2)」展開 hyperlink 列表 | 不需額外彈窗 | 列表長時較擠 |
| **B. Details 彈窗** | 點 goal 標題或「詳情」→ Dialog：上方 goal 摘要，下方媒體列表 + 連結 | 資訊集中、符合 Checklist 描述 | 多一次點擊 |
| **C. 側權 Sheet** | 同 Case 61 Chatbot，右側滑出 Details | 不遮擋主 Tab | 實作稍重 |

**建議預設：方案 B（Details Dialog）**，與「彈出 Details 下面顯示列表」一致。

### 2.4 媒體列行為

- 每行：icon（依 mime）+ 顯示名稱 + **hyperlink**  
- 點擊 → Case 44 行為（新分頁 / OS 開啟）  
- 語言：跟隨 Case 41 使用者語言 preference 顯示媒體 `title` / `title_en`

### 2.5 「新增目標」Dialog

- 從訓練庫選 Item 時，可 **預覽** 該 Item 媒體數量（小 badge），完整列表在指派後於 goal Details 查看。

---

## 3. 不在本 Case

- 在 Profile **直接上傳** 媒體（應回 TrainingLibrary Upload Media）
- 修改訓練庫 Item 文字（去 TrainingLibrary 編輯）

---

## 4. 驗收標準

1. 學生 PT Tab 中，已指派且關聯 training_library 的 goal，可看到 **≥1 個可點媒體連結**。
2. 點擊連結可 **開啟/播放/下載** 對應檔案。
3. 無媒體的 goal **不顯示** 空媒體區或顯示「無附件」。
4. 無權限 Tab **整段不顯示**（與現有一致）。
5. UI 方案經 Tony **確認後** 實作並在 UAT 簽收。

---

## 5. 待審查問題

- [ ] UI 方案：**A 行內 / B Dialog / C Sheet**？（建議 B）  
- [ ] 是否需在 **總覽 Tab** 摘要卡片顯示「含影片目標數」？  
- [ ] 延伸 Tab（遊戲/情緒/行為/學科）是否 **同一 Case 一併驗收**？（建議是）

**審查通過後再實作。**
