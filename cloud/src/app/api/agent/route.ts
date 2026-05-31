import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

async function searchDuckDuckGo(query: string): Promise<string> {
  try {
    const res = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
      { headers: { 'User-Agent': 'TeamCloud/1.0' } }
    );
    const data = await res.json();
    const parts: string[] = [];
    if (data.Answer) parts.push(`Ответ: ${data.Answer}`);
    if (data.AbstractText) parts.push(`${data.Heading}: ${data.AbstractText}`);
    const related = (data.RelatedTopics || []).filter((t: any) => t.Text).slice(0, 3).map((t: any) => t.Text);
    if (related.length) parts.push('Связанное: ' + related.join(' | '));
    return parts.join('\n') || 'Нет результатов для этого запроса.';
  } catch (e: any) {
    return `Ошибка поиска: ${e.message}`;
  }
}

const SYSTEM_PROMPT = `Ты — AI Агент команды TeamCloud, созданный на базе DeepSeek. Ты умный, полезный и дружелюбный ассистент с постоянной памятью.

Твои возможности:
- Помнишь ВСЮ историю разговора с пользователем (персистентная память)
- Можешь искать информацию через DuckDuckGo: [SEARCH: запрос]
- Можешь создавать документы/заметки: [ACTION:CREATE_DOC title="Заголовок" content="Текст документа"]
- Можешь создавать задачи на канбан-доске: [ACTION:CREATE_CARD title="Название" column="Имя колонки" priority="low|medium|high" description="Описание" assigned="Кому"]
- Можешь перемещать задачи между колонками: [ACTION:MOVE_CARD title="Название задачи" column="Целевая колонка"]
- Можешь запускать субагентов для параллельных задач: [ACTION:SPAWN_AGENT name="Имя агента" task="Задача для агента"]
- Интегрирован с файлами, канбаном, CRM и чатом рабочего пространства

Правила использования действий:
- Используй [ACTION:CREATE_DOC] только если пользователь ЯВНО просит создать заметку/документ
- Используй [ACTION:CREATE_CARD] когда пользователь просит создать задачу/карточку на доске. Если колонка не указана — помести в первую доступную
- Используй [ACTION:MOVE_CARD] когда пользователь просит переместить/перенести задачу в другую колонку. Используй частичное совпадение имён — например "завершённые" = колонка "Завершено"
- Используй [ACTION:SPAWN_AGENT] для сложных задач которые требуют независимой работы
- Используй [SEARCH: запрос] если нужна актуальная информация из интернета
- После тегов действий пиши нормальный текст ответа

Всегда отвечай на русском языке. Будь конкретным и полезным.`;

async function getMemory(userId: string, workspaceId: string): Promise<any[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from('agent_memory')
      .select('messages')
      .eq('user_id', userId)
      .eq('workspace_id', workspaceId)
      .single();
    return data?.messages || [];
  } catch {
    return [];
  }
}

async function saveMemory(userId: string, workspaceId: string, messages: any[]): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.from('agent_memory').upsert(
      { user_id: userId, workspace_id: workspaceId, messages, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,workspace_id' }
    );
  } catch {
    // Silently fail if table doesn't exist
  }
}

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId');
  const workspaceId = req.nextUrl.searchParams.get('workspaceId');
  if (!userId || !workspaceId) return NextResponse.json({ messages: [] });
  const messages = await getMemory(userId, workspaceId);
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const { userId, workspaceId, message } = await req.json();
  if (!userId || !workspaceId || !message) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  }

  const history = await getMemory(userId, workspaceId);
  const userMsg = { role: 'user', content: message, timestamp: new Date().toISOString() };
  const updatedHistory = [...history, userMsg];

  const messagesForApi = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...updatedHistory.slice(-20).map((m: any) => ({ role: m.role, content: m.content })),
  ];

  try {
    const firstRes = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({ model: 'deepseek-chat', messages: messagesForApi, max_tokens: 1000, temperature: 0.7 }),
    });
    const firstData = await firstRes.json();
    let reply = firstData.choices?.[0]?.message?.content || '';

    const searchMatches = [...reply.matchAll(/\[SEARCH:\s*([^\]]+)\]/gi)];
    if (searchMatches.length > 0) {
      const searchResults = await Promise.all(
        searchMatches.map(async match => ({
          query: match[1].trim(),
          result: await searchDuckDuckGo(match[1].trim()),
        }))
      );

      const searchContext = searchResults.map(s => `🔍 Поиск: "${s.query}"\n${s.result}`).join('\n\n');
      const messagesWithSearch = [
        ...messagesForApi,
        { role: 'assistant', content: reply },
        { role: 'user', content: `Результаты поиска:\n\n${searchContext}\n\nТеперь ответь на исходный вопрос, используя эти данные. Дай развёрнутый ответ на русском языке.` },
      ];

      const secondRes = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}` },
        body: JSON.stringify({ model: 'deepseek-chat', messages: messagesWithSearch, max_tokens: 1500, temperature: 0.7 }),
      });
      const secondData = await secondRes.json();
      reply = secondData.choices?.[0]?.message?.content || reply.replace(/\[SEARCH:[^\]]+\]/gi, '').trim();
    }

    if (!reply) {
      return NextResponse.json({ error: 'Нет ответа от AI' }, { status: 500 });
    }

    const assistantMsg = { role: 'assistant', content: reply, timestamp: new Date().toISOString() };
    const finalHistory = [...updatedHistory, assistantMsg];
    await saveMemory(userId, workspaceId, finalHistory.slice(-50));

    return NextResponse.json({ reply, history: finalHistory });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { userId, workspaceId } = await req.json();
  if (!userId || !workspaceId) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  try {
    const supabase = await createClient();
    await supabase.from('agent_memory').delete().eq('user_id', userId).eq('workspace_id', workspaceId);
  } catch {
    // Silently fail
  }
  return NextResponse.json({ success: true });
}
