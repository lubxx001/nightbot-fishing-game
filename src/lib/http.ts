
import { NextRequest, NextResponse } from 'next/server';

export function fail(message: string, status = 400) {
  return NextResponse.json({ message }, { status });
}

export function authorize(req: NextRequest) {
  const key = req.nextUrl.searchParams.get('key');
  return !!process.env.NIGHTBOT_API_KEY && key === process.env.NIGHTBOT_API_KEY;
}

export function nightbotUser(req: NextRequest) {
  const raw = req.headers.get('nightbot-user');

  if (!raw) return null;

  const p = new URLSearchParams(raw.replace(/&amp;/g, '&'));
  const provider = p.get('provider') || 'unknown';
  const providerId = p.get('providerId');
  const displayName = p.get('displayName') || p.get('name');

  if (!providerId || !displayName) return null;

  // 채널 구분값 확인
  const requestedRoom = req.nextUrl.searchParams.get('room') || 'main';

  const allowedRooms = ['main', 'staff1', 'staff2', 'staff3'];

  if (!allowedRooms.includes(requestedRoom)) {
    return null;
  }

  // 기존 내 채널 데이터는 그대로 유지
  const baseKey = `${provider}:${providerId}`;

  // 직원 채널은 별도의 유저 데이터로 저장
  const playerKey =
    requestedRoom === 'main'
      ? baseKey
      : `${requestedRoom}:${baseKey}`;

  return {
    key: playerKey,
    displayName: displayName.slice(0, 60),
    room: requestedRoom,
  };
}

export function ok(message: string) {
  return new NextResponse(message, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
