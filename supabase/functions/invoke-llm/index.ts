import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Invalid authentication' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { prompt, response_json_schema } = await req.json();
    const apiKey = Deno.env.get('OPENAI_API_KEY');
    const model = Deno.env.get('OPENAI_MODEL') || 'gpt-4.1-mini';
    const baseUrl = Deno.env.get('OPENAI_BASE_URL') || 'https://api.openai.com/v1';

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: 'OPENAI_API_KEY is not configured.',
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    const requestBody: Record<string, unknown> = {
      model,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      reasoning_effort: 'none',
      stream: false,
    };

    if (response_json_schema) {
      requestBody.response_format = {
        type: 'json_schema',
        json_schema: {
          name: 'structured_response',
          schema: response_json_schema,
        },
      };
    }

    const started = Date.now();
    console.log('[AI-API] request', JSON.stringify({
      ts: new Date().toISOString(),
      label: 'edge_invoke_llm',
      model,
      userId: user.id,
      promptLength: String(prompt || '').length,
      promptPreview: String(prompt || '').slice(0, 500),
      hasJsonSchema: Boolean(response_json_schema),
    }));

    const upstreamResponse = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!upstreamResponse.ok) {
      const errorText = await upstreamResponse.text();
      console.error('[AI-API] error', JSON.stringify({
        label: 'edge_invoke_llm',
        status: upstreamResponse.status,
        durationMs: Date.now() - started,
        error: errorText.slice(0, 1000),
      }));
      throw new Error(errorText);
    }

    const payload = await upstreamResponse.json();
    let content = payload.choices?.[0]?.message?.content ?? '';
    content = content
      .replace(/<think[\s\S]*?<\/think>/gi, '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim();

    console.log('[AI-API] response', JSON.stringify({
      label: 'edge_invoke_llm',
      status: upstreamResponse.status,
      durationMs: Date.now() - started,
      usage: payload.usage ?? null,
      contentLength: content.length,
    }));

    const result = response_json_schema ? JSON.parse(content) : content;

    return new Response(JSON.stringify({ result }), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
