# Memory: Calling Local LM Studio

Date: 2026-05-06

## Question
How can I call local LM Studio from this project?

## Answer
LM Studio provides an OpenAI-compatible API. To use it in this project:

1.  **Start LM Studio Server**:
    *   Load a model in LM Studio.
    *   Go to the **Local Server** tab.
    *   Click **Start Server** (default port is 1234).

2.  **Update Environment Variables**:
    Modify the `.env` file to point to the local instance:
    ```bash
    OPENAI_API_KEY=lm-studio
    OPENAI_MODEL=local-model
    OPENAI_BASE_URL=http://localhost:1234/v1
    ```

3.  **Code Integration**:
    The `server.js` file already uses `process.env.OPENAI_BASE_URL` and `process.env.OPENAI_API_KEY`. It will automatically route requests to LM Studio if these variables are set.

## Considerations
*   **Edge Functions**: Supabase Edge Functions run in the cloud and cannot access `localhost`. To use LM Studio with Edge Functions, use a tunnel (e.g., ngrok) to expose the local port and update the `OPENAI_BASE_URL` in Supabase secrets.
*   **Model Name**: LM Studio typically uses the currently loaded model regardless of the `OPENAI_MODEL` parameter.
