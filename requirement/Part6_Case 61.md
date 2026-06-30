# Part6  Case 61  學生 Chatbot

需求背景: 提供給老師 (一般是user表的,包括校長與Admin) , 通過專用的chatblot工具, 獲得AI輔助以及獨有的學生資料,目前學生的資料主要集中在 student這個表,

應用之前隱私計劃規則(脫敏方案)

學生Details 頁面實例 : http://localhost:5173/StudentProfile?id=a0000000-0000-0000-0000-000000000005

**UI 入口（學生 Details 頁）：**

在 Tab 列（總覽、個人資料、醫療記錄、PT 物理治療、OT 職業治療、ST 言語治療、班主任訓練、社工、學業行為、交通安全、里程碑、成長軌跡）**最後面**加一個按鈕：

- 圖示：`icon-chat`（圖示 和 文字 Chatbot）
- Tooltip：`當前學生 Chatbot`
- 點擊後彈出該學生專屬 Chatbot 對話面板（全 Tab 可見、不依賴「成長軌跡」Tab）
- 對話記錄可保存；每則 AI 回覆及面板底部顯示免責聲明

學生Chatbot 本質上是基於 database的  students 表格的資料.

學生Chatbot 能自動載入該學生完整歷史資料（個人資料）

個人基本資料 精簡顯示幾項,例如:
學生編號 SEN-2526-005	  國籍 華語 	就學狀態 在學
性別 男					班別 4B班 	 	

其他數據的索引查詢,基於當前的學生id進行.例如 訓練目標、評分、Milestone 等等, 涉及統計,分析等等.







