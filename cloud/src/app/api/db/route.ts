import { NextRequest, NextResponse } from 'next/server';
import { queryTable, insertIntoTable, updateInTable, deleteFromTable, LocalDbSchema } from '@/lib/db/localDb';
import { WebSocket } from 'ws';

function broadcastDbChange(table: string, eventType: string, data: any) {
  try {
    const ws = new WebSocket('ws://127.0.0.1:3001');
    ws.onopen = () => {
      const items = Array.isArray(data) ? data : [data];
      if (items.length === 0) {
        ws.close();
        return;
      }
      const firstItem = items[0];
      const workspaceId = firstItem?.workspace_id || 'workspace-1';

      ws.send(JSON.stringify({
        action: 'broadcast',
        room: `db-changes-${workspaceId}`,
        payload: {
          event: 'postgres_changes',
          table,
          eventType,
          new: eventType !== 'DELETE' ? firstItem : undefined,
          old: eventType === 'DELETE' ? firstItem : undefined
        }
      }));

      setTimeout(() => {
        try { ws.close(); } catch (_e) {}
      }, 50);
    };
    ws.onerror = () => {};
  } catch (_e) {}
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, table, filters, record, updates } = body;

    if (!table) {
      return NextResponse.json({ data: null, error: { message: 'Table is required' } }, { status: 400 });
    }

    let result: any = null;

    switch (action) {
      case 'select':
        result = queryTable(table as keyof LocalDbSchema, filters);
        break;
      case 'insert':
        result = insertIntoTable(table as keyof LocalDbSchema, record);
        broadcastDbChange(table, 'INSERT', result);
        break;
      case 'update':
        result = updateInTable(table as keyof LocalDbSchema, filters, updates);
        broadcastDbChange(table, 'UPDATE', result);
        break;
      case 'delete':
        result = deleteFromTable(table as keyof LocalDbSchema, filters);
        broadcastDbChange(table, 'DELETE', result);
        break;
      default:
        return NextResponse.json({ data: null, error: { message: `Invalid action: ${action}` } }, { status: 400 });
    }

    return NextResponse.json({ data: result, error: null });
  } catch (error: any) {
    console.error('API local database error:', error);
    return NextResponse.json({ data: null, error: { message: error.message || 'Unknown database error' } }, { status: 500 });
  }
}
