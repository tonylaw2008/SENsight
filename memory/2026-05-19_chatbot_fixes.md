# 2026-05-19 Chatbot fixes (history, demo role, errors)

## Fixes applied

1. **demo_admin impersonation**: `server.js` allows `demo_admin` (and school admins) to use `impersonate_role` when the value is a valid staff role.
2. **Conversation memory**: Client sends `history` + `conversationSummary`; server injects `【先前對話摘要】` / `【近期對話】` into chatbot and filter-extraction prompts.
3. **>10 messages**: When the UI window overflows, dropped messages are summarized via `action: 'chat_summarize'`; summary is merged and kept for later turns.
4. **List advice stream errors**: `streamListThenAdvice` now emits SSE `{ error }` instead of silent `[DONE]`.
5. **Empty bot reply**: Shows fallback text after stream ends if content is empty.
6. **Server validation**: `payload.userMsg` required, max 100 chars (`CHAT_USER_MSG_MAX`).
7. **Cleanup**: Removed unused `ROLE_ACCESS` from Chatbot; SSE tail buffer flushed in `integrations.js`.

## API

- `POST /api/llm` with `action: 'chat_summarize'`, `payload: { messages, priorSummary }` → `{ result: string }`.
- Chatbot `payload`: `{ userMsg, impersonate_role?, history?, conversationSummary? }`.
