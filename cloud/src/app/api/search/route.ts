import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q');
  if (!q) return NextResponse.json({ results: [] });

  try {
    const res = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`,
      { headers: { 'User-Agent': 'TeamCloud/1.0' }, next: { revalidate: 0 } }
    );
    const data = await res.json();

    const results: any[] = [];

    if (data.AbstractText) {
      results.push({
        title: data.Heading || q,
        snippet: data.AbstractText,
        url: data.AbstractURL || '',
        source: data.AbstractSource || 'DuckDuckGo',
        type: 'abstract',
      });
    }

    const related = (data.RelatedTopics || [])
      .filter((t: any) => t.Text && t.FirstURL)
      .slice(0, 6)
      .map((t: any) => ({
        title: t.Text?.split(' - ')[0]?.trim() || t.Text,
        snippet: t.Text || '',
        url: t.FirstURL || '',
        source: 'DuckDuckGo',
        type: 'related',
      }));

    return NextResponse.json({
      query: q,
      heading: data.Heading,
      answer: data.Answer || null,
      results: [...results, ...related],
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message, results: [] }, { status: 500 });
  }
}
