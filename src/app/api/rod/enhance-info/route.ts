import { NextRequest, NextResponse } from 'next/server';
import { authorize, nightbotUser } from '@/lib/http';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!authorize(req)) {
    return new NextResponse('게임 인증 실패', { status: 401 });
  }

  const user = nightbotUser(req);

  if (!user) {
    return new NextResponse('사용자 정보를 확인할 수 없습니다.');
  }

  const player = await prisma.fishPlayer.findFirst({
    where: { playerKey: user.key },
  });

  if (!player) {
    return new NextResponse('아직 낚시 기록이 없습니다. 먼저 !낚시를 이용해 주세요.');
  }

  const level = Math.max(0, Math.min(12, player.mythicRodLevel ?? 0));

  return new NextResponse(
    `✨ ${player.displayName} 신화장비 +${level} | 전설 확률 ${10 + level}% | 보유 포인트 ${player.points.toLocaleString()}P`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
  );
}
