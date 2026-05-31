import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const VAULT = process.env.OBSIDIAN_VAULT_PATH || 'D:\\obsidian\\Serv\\Serv';
const UPLOADS_DIR = 'D:\\team-cloud-workspace\\uploads';

function safePath(rel: string) {
  const resolved = path.resolve(VAULT, rel.replace(/^\/+/, ''));
  if (!resolved.startsWith(path.resolve(VAULT))) throw new Error('Path escape');
  return resolved;
}

function listDir(rel: string) {
  const abs = safePath(rel);
  return fs.readdirSync(abs, { withFileTypes: true })
    .filter(e => !e.name.startsWith('.'))
    .map(e => ({
      name: e.name,
      isDir: e.isDirectory(),
      path: (rel ? rel + '/' : '') + e.name,
      ext: path.extname(e.name).toLowerCase()
    }))
    .sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name, 'ru');
    });
}

function scanAllItems(dir: string = ''): { id: string; name: string; isDir: boolean; ext: string; parent: string }[] {
  const results: { id: string; name: string; isDir: boolean; ext: string; parent: string }[] = [];
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(safePath(dir), { withFileTypes: true }); } catch { return []; }
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const rel = dir ? dir + '/' + e.name : e.name;
    const ext = path.extname(e.name).toLowerCase();
    results.push({ id: rel, name: e.isDirectory() ? e.name : path.basename(e.name, ext), isDir: e.isDirectory(), ext, parent: dir });
    if (e.isDirectory()) results.push(...scanAllItems(rel));
  }
  return results;
}

function buildGraph() {
  const all = scanAllItems();
  const nodes = all.map(({ id, name, isDir, ext }) => ({ id, name, isDir, ext }));

  const linksSet = new Set<string>();
  const links: { source: string; target: string; type: 'folder' | 'wiki' }[] = [];

  const addLink = (a: string, b: string, type: 'folder' | 'wiki') => {
    const key = [a, b].sort().join('→');
    if (!linksSet.has(key)) { linksSet.add(key); links.push({ source: a, target: b, type }); }
  };

  // folder → child connections
  for (const item of all) {
    if (item.parent) addLink(item.parent, item.id, 'folder');
  }

  // wikilink connections between .md files
  const mdNodes = all.filter(n => !n.isDir && n.ext === '.md');
  const nameMap = new Map<string, string>();
  for (const n of mdNodes) nameMap.set(n.name.toLowerCase(), n.id);

  for (const node of mdNodes) {
    let content = '';
    try { content = fs.readFileSync(safePath(node.id), 'utf-8'); } catch { continue; }
    const matches = content.match(/\[\[([^\]]+)\]\]/g) ?? [];
    for (const m of matches) {
      const raw = m.slice(2, -2).split('|')[0].trim();
      const targetId = nameMap.get(raw.toLowerCase());
      if (targetId && targetId !== node.id) addLink(node.id, targetId, 'wiki');
    }
  }

  return { nodes, links };
}

function searchVault(query: string, dir: string = ''): any[] {
  const results: any[] = [];
  const abs = safePath(dir);
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(abs, { withFileTypes: true }); } catch { return []; }

  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const rel = dir ? dir + '/' + e.name : e.name;
    if (e.isDirectory()) {
      results.push(...searchVault(query, rel));
    } else if (['.md', '.txt'].includes(path.extname(e.name).toLowerCase())) {
      try {
        const content = fs.readFileSync(safePath(rel), 'utf-8');
        const q = query.toLowerCase();
        if (e.name.toLowerCase().includes(q) || content.toLowerCase().includes(q)) {
          const matchLine = content.split('\n').find(l => l.toLowerCase().includes(q))?.trim().slice(0, 120) ?? '';
          results.push({ path: rel, name: e.name, matchLine });
        }
      } catch {}
    }
  }
  return results;
}

export async function GET(req: NextRequest) {
  if (!fs.existsSync(VAULT)) {
    return NextResponse.json({ error: 'Obsidian vault not available on this server' }, { status: 503 });
  }

  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action') ?? 'list';
  const rel = searchParams.get('path') ?? '';
  const query = searchParams.get('q') ?? '';

  try {
    if (action === 'list') {
      return NextResponse.json({ items: listDir(rel) });
    }
    if (action === 'read') {
      const content = fs.readFileSync(safePath(rel), 'utf-8');
      return NextResponse.json({ content });
    }
    if (action === 'search') {
      return NextResponse.json({ results: searchVault(query) });
    }
    if (action === 'graph') {
      return NextResponse.json({ graph: buildGraph() });
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!fs.existsSync(VAULT)) {
    return NextResponse.json({ error: 'Obsidian vault not available on this server' }, { status: 503 });
  }

  try {
    const ct = req.headers.get('content-type') ?? '';

    if (ct.includes('multipart/form-data')) {
      const form = await req.formData();
      const action = form.get('action') as string;

      if (action === 'upload') {
        const file = form.get('file') as File;
        const dir = (form.get('dir') as string) ?? '';
        const destDir = safePath(dir);
        if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
        const buf = Buffer.from(await file.arrayBuffer());
        const dest = path.join(destDir, file.name);
        fs.writeFileSync(dest, buf);
        return NextResponse.json({ success: true, path: (dir ? dir + '/' : '') + file.name });
      }

      if (action === 'mkdir') {
        const dirPath = form.get('path') as string;
        fs.mkdirSync(safePath(dirPath), { recursive: true });
        return NextResponse.json({ success: true });
      }

      if (action === 'save') {
        const filePath = form.get('path') as string;
        const content = form.get('content') as string;
        const abs = safePath(filePath);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, content, 'utf-8');
        return NextResponse.json({ success: true });
      }

      if (action === 'sync-upload') {
        const storagePath = form.get('storagePath') as string;
        const fileName = path.basename(storagePath);
        const srcPath = path.join(UPLOADS_DIR, storagePath.replace(/\//g, path.sep));
        const destDir = path.join(path.resolve(VAULT), 'Attachments');
        if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
        fs.copyFileSync(srcPath, path.join(destDir, fileName));
        return NextResponse.json({ success: true });
      }

      if (action === 'delete') {
        const filePath = form.get('path') as string;
        const abs = safePath(filePath);
        if (fs.statSync(abs).isDirectory()) {
          fs.rmSync(abs, { recursive: true });
        } else {
          fs.unlinkSync(abs);
        }
        return NextResponse.json({ success: true });
      }
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
