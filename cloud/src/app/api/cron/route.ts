import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function nextRunTime(schedule: string): string {
  const now = new Date();
  switch (schedule) {
    case 'hourly':
      now.setHours(now.getHours() + 1, 0, 0, 0);
      break;
    case 'daily':
      now.setDate(now.getDate() + 1);
      now.setHours(9, 0, 0, 0);
      break;
    case 'weekly':
      now.setDate(now.getDate() + 7);
      now.setHours(9, 0, 0, 0);
      break;
    case 'monthly':
      now.setMonth(now.getMonth() + 1);
      now.setDate(1);
      now.setHours(9, 0, 0, 0);
      break;
    default:
      now.setMinutes(now.getMinutes() + 30);
  }
  return now.toISOString();
}

async function runAgentTask(prompt: string): Promise<string> {
  if (!process.env.DEEPSEEK_API_KEY) return 'API ключ не настроен';
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: 'Ты — автономный AI агент TeamCloud. Выполняй задачу кратко и чётко. Отвечай на русском.' },
          { role: 'user', content: prompt },
        ],
        max_tokens: 1000,
        temperature: 0.7,
      }),
    });
    const data = await res.json();
    return data.choices?.[0]?.message?.content || 'Нет ответа';
  } catch (e: any) {
    return `Ошибка: ${e.message}`;
  }
}

export async function GET(req: NextRequest) {
  const workspaceId = req.nextUrl.searchParams.get('workspaceId');
  try {
    const supabase = await createClient();
    let query = supabase.from('cron_jobs').select('*').order('created_at', { ascending: false });
    if (workspaceId) query = query.eq('workspace_id', workspaceId);
    const { data: jobs, error } = await query;
    if (error) throw error;
    return NextResponse.json({ jobs: jobs || [] });
  } catch {
    return NextResponse.json({ jobs: [] });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { action } = body;

  try {
    const supabase = await createClient();

    if (action === 'create') {
      const { name, description, prompt, schedule, workspaceId, userId } = body;
      const job = {
        id: uid(),
        name, description, prompt, schedule,
        workspace_id: workspaceId,
        created_by: userId,
        enabled: true,
        last_run: null,
        last_result: null,
        next_run: nextRunTime(schedule),
        created_at: new Date().toISOString(),
        run_count: 0,
      };
      const { data, error } = await supabase.from('cron_jobs').insert(job).select().single();
      if (error) throw error;
      return NextResponse.json({ job: data });
    }

    if (action === 'run') {
      const { jobId } = body;
      const { data: job, error: fetchErr } = await supabase.from('cron_jobs').select('*').eq('id', jobId).single();
      if (fetchErr || !job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });

      const result = await runAgentTask(job.prompt);
      const updates = {
        last_run: new Date().toISOString(),
        last_result: result,
        next_run: nextRunTime(job.schedule),
        run_count: (job.run_count || 0) + 1,
      };
      const { data: updated } = await supabase.from('cron_jobs').update(updates).eq('id', jobId).select().single();

      await supabase.from('agent_tasks').insert({
        id: uid(),
        job_id: jobId,
        job_name: job.name,
        prompt: job.prompt,
        result,
        ran_at: new Date().toISOString(),
        workspace_id: job.workspace_id,
      });

      return NextResponse.json({ result, job: updated || { ...job, ...updates } });
    }

    if (action === 'toggle') {
      const { jobId } = body;
      const { data: job, error } = await supabase.from('cron_jobs').select('enabled').eq('id', jobId).single();
      if (error || !job) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      const { data: updated } = await supabase.from('cron_jobs').update({ enabled: !job.enabled }).eq('id', jobId).select().single();
      return NextResponse.json({ job: updated });
    }

    if (action === 'delete') {
      const { jobId } = body;
      await supabase.from('cron_jobs').delete().eq('id', jobId);
      return NextResponse.json({ success: true });
    }

    if (action === 'tasks') {
      const { workspaceId } = body;
      let query = supabase.from('agent_tasks').select('*').order('ran_at', { ascending: false }).limit(20);
      if (workspaceId) query = query.eq('workspace_id', workspaceId);
      const { data: tasks } = await query;
      return NextResponse.json({ tasks: tasks || [] });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Server error' }, { status: 500 });
  }
}
