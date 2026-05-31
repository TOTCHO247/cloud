import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DB_DIR = 'D:\\team-cloud-workspace';
const DB_FILE = path.join(DB_DIR, 'db.json');

// Interface definition for local DB tables
export interface LocalDbSchema {
  profiles: any[];
  workspaces: any[];
  workspace_members: any[];
  folders: any[];
  files: any[];
  documents: any[];
  comments: any[];
  notifications: any[];
  activity_logs: any[];
  messages: any[];
  kanban_columns: any[];
  kanban_cards: any[];
  clients: any[];
}

const DEFAULT_DB: LocalDbSchema = {
  profiles: [],
  workspaces: [],
  workspace_members: [],
  folders: [],
  files: [],
  documents: [],
  comments: [],
  notifications: [],
  activity_logs: [],
  messages: [],
  kanban_columns: [],
  kanban_cards: [],
  clients: []
};

// Ensures the database directory and file exist, initializes if needed
export function initDb(): LocalDbSchema {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
    return DEFAULT_DB;
  }

  try {
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    
    // Purge mock users if they exist in the persistent DB file
    const beforeLength = parsed.profiles?.length || 0;
    parsed.profiles = (parsed.profiles || []).filter((p: any) => p.id !== 'user-id-1' && p.id !== 'user-id-2');
    parsed.workspace_members = (parsed.workspace_members || []).filter((m: any) => m.user_id !== 'user-id-1' && m.user_id !== 'user-id-2');
    parsed.folders = (parsed.folders || []).filter((f: any) => f.created_by !== 'user-id-1' && f.created_by !== 'user-id-2');
    parsed.files = (parsed.files || []).filter((f: any) => f.created_by !== 'user-id-1' && f.created_by !== 'user-id-2');
    parsed.documents = (parsed.documents || []).filter((d: any) => d.created_by !== 'user-id-1' && d.created_by !== 'user-id-2');
    parsed.comments = (parsed.comments || []).filter((c: any) => c.user_id !== 'user-id-1' && c.user_id !== 'user-id-2');
    parsed.messages = (parsed.messages || []).filter((m: any) => m.sender_id !== 'user-id-1' && m.sender_id !== 'user-id-2');
    parsed.activity_logs = (parsed.activity_logs || []).filter((a: any) => a.user_id !== 'user-id-1' && a.user_id !== 'user-id-2');

    let changed = beforeLength !== (parsed.profiles?.length || 0);
    for (const key of Object.keys(DEFAULT_DB)) {
      if (!parsed[key]) {
        parsed[key] = [];
        changed = true;
      }
    }
    if (changed) {
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
    }
    return parsed;
  } catch (e) {
    console.error('Failed to parse local database. Recreating with defaults.', e);
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
    return DEFAULT_DB;
  }
}

export function readDb(): LocalDbSchema {
  return initDb();
}

export function writeDb(db: LocalDbSchema): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

export function queryTable(table: keyof LocalDbSchema, filters?: Record<string, any>): any[] {
  const db = readDb();
  let items = db[table] || [];

  if (filters) {
    items = items.filter(item => {
      for (const [key, value] of Object.entries(filters)) {
        if (item[key] !== value) return false;
      }
      return true;
    });
  }

  return items;
}

export function insertIntoTable(table: keyof LocalDbSchema, record: any): any {
  const db = readDb();
  const newRecord = {
    id: record.id || crypto.randomUUID(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...record
  };

  db[table].push(newRecord);
  
  // Custom handles for workspaces (automatically add creator to members)
  if (table === 'workspaces') {
    const workspaceId = newRecord.id;
    const ownerId = newRecord.owner_id;
    if (ownerId) {
      const isMemberExists = db.workspace_members.some(
        m => m.workspace_id === workspaceId && m.user_id === ownerId
      );
      if (!isMemberExists) {
        db.workspace_members.push({
          id: crypto.randomUUID(),
          workspace_id: workspaceId,
          user_id: ownerId,
          role: 'owner',
          joined_at: new Date().toISOString()
        });
      }
    }
  }

  writeDb(db);
  return newRecord;
}

export function updateInTable(table: keyof LocalDbSchema, filters: Record<string, any>, updates: any): any[] {
  const db = readDb();
  const items = db[table] || [];
  const updatedItems: any[] = [];

  const newItems = items.map(item => {
    let match = true;
    for (const [key, value] of Object.entries(filters)) {
      if (item[key] !== value) {
        match = false;
        break;
      }
    }

    if (match) {
      const updated = {
        ...item,
        ...updates,
        updated_at: new Date().toISOString()
      };
      updatedItems.push(updated);
      return updated;
    }
    return item;
  });

  db[table] = newItems;
  writeDb(db);
  return updatedItems;
}

export function deleteFromTable(table: keyof LocalDbSchema, filters: Record<string, any>): any[] {
  const db = readDb();
  const items = db[table] || [];
  const keptItems: any[] = [];
  const deletedItems: any[] = [];

  items.forEach(item => {
    let match = true;
    for (const [key, value] of Object.entries(filters)) {
      if (item[key] !== value) {
        match = false;
        break;
      }
    }

    if (match) {
      deletedItems.push(item);
    } else {
      keptItems.push(item);
    }
  });

  db[table] = keptItems;

  // Custom handles for folder deletes (cascade delete subfolders/files/docs in it)
  if (table === 'folders' && deletedItems.length > 0) {
    const deletedIds = deletedItems.map(d => d.id);
    db.folders = db.folders.filter(f => !deletedIds.includes(f.parent_id));
    db.files = db.files.filter(f => !deletedIds.includes(f.folder_id));
    db.documents = db.documents.filter(d => !deletedIds.includes(d.folder_id));
  }

  writeDb(db);
  return deletedItems;
}
