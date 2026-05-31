import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';

const DB_PATH = 'D:\\team-cloud-workspace\\db.json';

function readDb() {
  try { return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8')); } catch { return {}; }
}
function writeDb(data: any) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

async function aiSummarize(titles: string[]): Promise<string | null> {
  if (!process.env.DEEPSEEK_API_KEY) return null;
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{
          role: 'user',
          content: `Ты AI-аналитик технологических новостей. Вот топовые новости:\n\n${titles.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nНапиши дайджест на русском (3-4 предложения): что важно, какие тренды, что интересно команде разработчиков.`,
        }],
        max_tokens: 400,
        temperature: 0.7,
      }),
    });
    const data = await res.json();
    return data.choices?.[0]?.message?.content || null;
  } catch { return null; }
}

export async function GET() {
  const db = readDb();
  return NextResponse.json({ news: db.ai_news || [] });
}

export async function POST() {
  const db = readDb();

  try {
    // Fetch Hacker News top stories
    const idsRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
    const ids: number[] = await idsRes.json();

    const top15 = ids.slice(0, 15);
    const stories = await Promise.all(
      top15.map(id =>
        fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then(r => r.json()).catch(() => null)
      )
    );

    const valid = stories.filter(Boolean);

    // Also search DuckDuckGo for AI news
    let ddgResults: any[] = [];
    try {
      const ddgRes = await fetch(
        `https://api.duckduckgo.com/?q=AI+news+2025&format=json&no_html=1`,
        { headers: { 'User-Agent': 'TeamCloud/1.0' } }
      );
      const ddgData = await ddgRes.json();
      ddgResults = (ddgData.RelatedTopics || [])
        .filter((t: any) => t.Text && t.FirstURL)
        .slice(0, 4)
        .map((t: any) => ({
          id: `ddg-${Date.now()}-${Math.random()}`,
          title: t.Text.split(' - ')[0]?.trim() || t.Text,
          url: t.FirstURL,
          source: 'DuckDuckGo',
          score: 0,
          comments: 0,
          category: 'ai',
        }));
    } catch { /* silently skip */ }

    const hnItems = valid.slice(0, 10).map((s: any) => ({
      id: String(s.id),
      title: s.title || '',
      url: s.url || `https://news.ycombinator.com/item?id=${s.id}`,
      source: s.url ? (() => { try { return new URL(s.url).hostname; } catch { return 'HN'; } })() : 'Hacker News',
      score: s.score || 0,
      comments: s.descendants || 0,
      category: /ai|llm|gpt|claude|deepseek|ml|neural|openai|anthropic|agent/i.test(s.title || '') ? 'ai' : 'tech',
    }));

    const allItems = [...ddgResults, ...hnItems];
    const aiSummary = await aiSummarize(allItems.map(i => i.title).slice(0, 8));

    const entry = {
      id: Date.now().toString(),
      fetched_at: new Date().toISOString(),
      items: allItems,
      ai_summary: aiSummary,
    };

    if (!db.ai_news) db.ai_news = [];
    db.ai_news.unshift(entry);
    db.ai_news = db.ai_news.slice(0, 30);
    writeDb(db);

    return NextResponse.json({ success: true, entry });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json();
  const db = readDb();
  if (db.ai_news) db.ai_news = db.ai_news.filter((n: any) => n.id !== id);
  writeDb(db);
  return NextResponse.json({ success: true });
}
