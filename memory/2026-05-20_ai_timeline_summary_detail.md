# AI 進度摘要 — 更詳細輸出

**Date:** 2026-05-20

## Change
- `lib/aiResponseStandard.js`: 字數由 150 字提升至 **380–520 字**；輸出改為 5 段 Markdown（整體概況、各治療領域、能力評估趨勢、里程碑、建議）。
- `src/lib/timelineSummaryContext.js`: 新增豐富 context（學生資料、現行目標、歷年統計、完整目標評分、分組能力評估、跨年度趨勢）。
- `TimelineView.jsx`: 生成摘要時使用新 context builder。
- `server.js`: `timeline_summary` 使用 `max_tokens: 1400`、`temperature: 0.35`。

## Markdown 顯示（2026-05-20 更新）
- `src/components/ui/RichMarkdown.jsx`：`remark-gfm`（表格）、`rehype-raw` + `rehype-sanitize`（安全 HTML）。
- 用於 `TimelineView` AI 摘要、`Chatbot` 一般回覆。

## Note
已儲存的舊 `ai_timeline_summary` 不會自動更新；需點「重新生成摘要」才會套用新格式。
