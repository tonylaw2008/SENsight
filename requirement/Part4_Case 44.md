# Part4  Case 44  媒體儲存、顯示與開啟

> **狀態：需求草案，待審查**  
> **依賴：** Case 43（媒體表與 FK）

---

## 1. 需求背景

媒體上傳後必須能 **可靠儲存**、在系統內 **可見**，並以 **hyperlink** 讓使用者點擊後由 **作業系統預設程式** 開啟（瀏覽器播放 mp4、開 PDF、用 Excel 開 xlsx 等）。

---

## 2. 功能需求

### 2.1 儲存（Supabase Storage）

- **Bucket：** 沿用 `documents` 或新建 `training-media`（待審查；建議專用 bucket 便於 RLS）。
- **Path 建議：** `{demo_tenant_id|public}/{training_library_id}/{uuid}_{safe_filename}`
- 上傳成功後寫入 `training_library_media.storage_path`。
- 刪除媒體時 **同步刪除 Storage 物件**。

### 2.2 存取 URL

- 使用 **signed URL** 或 **public URL**（依 bucket 設定；正式環境建議 signed + 過期時間）。
- 連結在 **新分頁** 開啟（`target="_blank"` + `rel="noopener"`）。

### 2.3 顯示方式

| 媒體類型 | 列表 UI | 點擊行為 |
|----------|---------|----------|
| mp4 | 影片 icon + 檔名 | 新分頁播放或下載 |
| jpg/png | 縮圖（可選）+ 檔名 | 新分頁顯示大圖 |
| doc/xls/pdf | 文件 icon + 檔名 | OS/瀏覽器下載或開啟 |

**不要求** 站內完整 Doc/Excel 預覽器（MVP）；若 mp4 可選 inline `<video>` 預覽為加分項。

### 2.4 錯誤處理

- 上傳失敗：明確錯誤（格式不符、超大、無權限）。
- 連結失效：顯示「檔案不存在，請重新上傳」。

---

## 3. 驗收標準

1. 上傳 mp4、jpg、doc、xlsx 各一，**DB + Storage 均有** 且可再次取得 URL。
2. 訓練庫 Item 媒體列表每項為 **可點擊 hyperlink**。
3. 點擊後檔案 **可開啟或下載**（實機 Windows 測試）。
4. 刪除媒體後連結 **失效**，Storage 無孤兒檔（或排程清理）。

---

## 4. 待審查問題

- [ ] Bucket：`documents` 共用 vs `training-media` 獨立？
- [ ] Signed URL 有效期限（建議 1 小時，列表頁自動刷新）？
- [ ] mp4 是否必須 **頁內嵌播放器** 還是僅外链？

**審查通過後再實作。**
