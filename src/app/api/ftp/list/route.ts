import { NextRequest, NextResponse } from 'next/server';
import { getFtpManager } from '@/lib/ftpClient';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const path = searchParams.get('path') || '/';

  try {
    const manager = getFtpManager();
    const files = await manager.listRecursive(path);
    return NextResponse.json({ files });
  } catch (err: unknown) {
    console.error('[API /ftp/list]', err);
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json(
      { error: 'Failed to list directory', details: message },
      { status: 500 }
    );
  }
}