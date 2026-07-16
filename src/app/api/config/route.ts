import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  const state = global.__ftpState;
  return NextResponse.json({
    pollingIntervalMs: state?.pollingIntervalMs ?? 5000,
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { pollingIntervalMs } = body;

  if (typeof pollingIntervalMs !== 'number' || pollingIntervalMs < 1000) {
    return NextResponse.json(
      { error: 'pollingIntervalMs must be a number >= 1000' },
      { status: 400 }
    );
  }

  const state = global.__ftpState;
  if (state) {
    state.pollingIntervalMs = pollingIntervalMs;

    // Restart the timer with new interval
    if (state.pollingTimer) {
      clearTimeout(state.pollingTimer);
      state.pollingTimer = null;
    }
    const { startPolling } = await import('@/lib/pollingService');
    startPolling();
  }

  return NextResponse.json({ pollingIntervalMs });
}