import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const { description, columns } = await req.json();
  if (!description) return NextResponse.json({ error: 'No description' }, { status: 400 });

  const colNames = columns?.map((c: any) => c.name).join(', ') || 'Бэклог, В работе, Готово';

  const prompt = `Ты планировщик задач. На основе описания проекта создай конкретный список задач для Kanban доски.

Описание проекта: "${description}"

Доступные колонки: ${colNames}

Создай 4-8 конкретных задач. Каждую задачу пиши СТРОГО в таком формате (одна задача — одна строка):
[TASK title="Название задачи" column="Имя колонки" priority="low|medium|high" description="Краткое описание"]

Только теги задач, никакого другого текста.`;

  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 800,
        temperature: 0.6,
      }),
    });

    const data = await res.json();
    const reply = data.choices?.[0]?.message?.content || '';

    const tasks: { title: string; column: string; priority: string; description: string }[] = [];
    const regex = /\[TASK\s+title="([^"]+)"\s+column="([^"]+)"\s+priority="([^"]+)"\s+description="([^"]*)"\]/gi;
    let match;
    while ((match = regex.exec(reply)) !== null) {
      tasks.push({
        title: match[1],
        column: match[2],
        priority: match[3] as string,
        description: match[4],
      });
    }

    return NextResponse.json({ tasks });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
