import { NextRequest, NextResponse } from 'next/server';
import fs, { createReadStream } from 'fs';
import path from 'path';
import { Readable } from 'stream';

const UPLOADS_DIR = 'D:\\team-cloud-workspace\\uploads';

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.gif': return 'image/gif';
    case '.svg': return 'image/svg+xml';
    case '.webp': return 'image/webp';
    case '.pdf': return 'application/pdf';
    case '.txt': return 'text/plain';
    case '.html': return 'text/html';
    case '.css': return 'text/css';
    case '.js': return 'application/javascript';
    case '.json': return 'application/json';
    case '.mp4': return 'video/mp4';
    case '.webm': return 'video/webm';
    case '.mov': return 'video/quicktime';
    case '.avi': return 'video/x-msvideo';
    case '.mkv': return 'video/x-matroska';
    case '.flv': return 'video/x-flv';
    case '.wmv': return 'video/x-ms-wmv';
    case '.m4v': return 'video/mp4';
    case '.3gp': return 'video/3gpp';
    case '.mp3': return 'audio/mpeg';
    case '.wav': return 'audio/wav';
    case '.ogg': return 'audio/ogg';
    case '.m4a': return 'audio/mp4';
    case '.flac': return 'audio/flac';
    case '.aac': return 'audio/aac';
    case '.zip': return 'application/zip';
    case '.rar': return 'application/x-rar-compressed';
    case '.7z': return 'application/x-7z-compressed';
    case '.tar': return 'application/x-tar';
    case '.gz': return 'application/gzip';
    case '.doc': return 'application/msword';
    case '.docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case '.xls': return 'application/vnd.ms-excel';
    case '.xlsx': return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case '.ppt': return 'application/vnd.ms-powerpoint';
    case '.pptx': return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    default: return 'application/octet-stream';
  }
}

interface RouteParams {
  params: Promise<{ path: string[] }>;
}

export async function GET(_req: NextRequest, { params }: RouteParams) {
  try {
    const { path: pathSegments } = await params;

    if (!pathSegments || pathSegments.length === 0) {
      return new NextResponse('Path is required', { status: 400 });
    }

    const relativePath = pathSegments.join(path.sep);
    const absolutePath = path.resolve(path.join(UPLOADS_DIR, relativePath));

    if (!absolutePath.startsWith(path.resolve(UPLOADS_DIR))) {
      return new NextResponse('Access denied', { status: 403 });
    }

    if (!fs.existsSync(absolutePath) || fs.statSync(absolutePath).isDirectory()) {
      return new NextResponse('File not found', { status: 404 });
    }

    const stat = fs.statSync(absolutePath);
    const mimeType = getMimeType(absolutePath);
    const isVideo = mimeType.startsWith('video/') || mimeType.startsWith('audio/');

    // For video/audio — support Range requests so the browser can seek
    const rangeHeader = _req.headers.get('range');
    if (isVideo && rangeHeader) {
      const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
      const start = parseInt(startStr, 10);
      const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
      const chunkSize = end - start + 1;

      const nodeStream = createReadStream(absolutePath, { start, end });
      const webStream = Readable.toWeb(nodeStream) as ReadableStream;

      return new NextResponse(webStream, {
        status: 206,
        headers: {
          'Content-Type': mimeType,
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunkSize),
        },
      });
    }

    // For other files — stream the whole file without loading into memory
    const nodeStream = createReadStream(absolutePath);
    const webStream = Readable.toWeb(nodeStream) as ReadableStream;

    return new NextResponse(webStream, {
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(stat.size),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error: any) {
    console.error('API storage file read error:', error);
    return new NextResponse('Failed to read file', { status: 500 });
  }
}
