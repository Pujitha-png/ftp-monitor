import { NextResponse } from 'next/server';
import { getFtpManager } from '@/lib/ftpClient';

export async function GET() {
  const manager = getFtpManager();
  const isConnected = await manager.checkConnected();

  return NextResponse.json({
    status: 'ok',
    ftpConnection: isConnected ? 'connected' : 'disconnected',
  });
}