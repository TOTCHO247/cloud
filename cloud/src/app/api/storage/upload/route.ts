import { NextRequest, NextResponse } from 'next/server';
import fs, { createWriteStream } from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

const UPLOADS_DIR = 'D:\\team-cloud-workspace\\uploads';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const storagePath = url.searchParams.get('path');

    if (!storagePath) {
      return NextResponse.json({ data: null, error: { message: 'path query param is required' } }, { status: 400 });
    }
    if (!req.body) {
      return NextResponse.json({ data: null, error: { message: 'Empty request body' } }, { status: 400 });
    }

    const destPath = path.join(UPLOADS_DIR, storagePath.replace(/\//g, path.sep));
    const destDir = path.dirname(destPath);

    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    // Stream req.body directly to disk — no buffering, works for any file size
    const readable = Readable.fromWeb(req.body as any);
    const writable = createWriteStream(destPath);
    await pipeline(readable, writable);

    // Auto-sync copy to Obsidian vault Attachments/
    try {
      const VAULT = process.env.OBSIDIAN_VAULT_PATH || 'D:\\obsidian\\Serv\\Serv';
      const attachDir = path.join(VAULT, 'Attachments');
      if (!fs.existsSync(attachDir)) fs.mkdirSync(attachDir, { recursive: true });
      fs.copyFileSync(destPath, path.join(attachDir, path.basename(storagePath)));
    } catch (_e) {
      // Obsidian sync is optional
    }

    return NextResponse.json({ data: { path: storagePath }, error: null });
  } catch (error: any) {
    console.error('Storage upload error:', error);
    return NextResponse.json(
      { data: null, error: { message: error.message || 'Storage write failed' } },
      { status: 500 }
    );
  }
}
