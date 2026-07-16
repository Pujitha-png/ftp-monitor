import { NextRequest, NextResponse } from 'next/server';
import { getFtpManager } from '@/lib/ftpClient';
import mime from 'mime-types';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const path = searchParams.get('path');

  if (!path) {
    return NextResponse.json({ error: 'path is required' }, { status: 400 });
  }

  try {
    const manager = getFtpManager();
    const buffer = await manager.downloadToBuffer(path);

    const mimeType = mime.lookup(path) || 'application/octet-stream';

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(buffer.length),
      },
    });
  } catch (err: unknown) {
    console.error('[API /ftp/preview]', err);
    const message = err instanceof Error ? err.message : 'Unknown error';
    if (
      message.includes('550') ||
      message.includes('not found') ||
      message.includes('No such')
    ) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    return NextResponse.json(
      { error: 'Failed to fetch file', details: message },
      { status: 500 }
    );
  }
}