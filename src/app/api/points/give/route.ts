import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { nightbotUser } from '@/lib/http';

export const dynamic = 'force-dynamic';

function normalizeName(name: string) {
  return name.trim().replace(/^@/, '').toLowerCase();
}

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get('key');

  if (!process.env.NIGHTBOT_API_KEY || key !== process.env.NIGHTBOT_API_KEY) {
    return new NextResponse('게임 인증에 실패했습니다.', { status: 401 });
  }

  const user = nightbotUser(req);

  if (!user) {
    return new NextResponse('관리자 또는 채널 정보를 확인할 수 없습니다.');
  }

  const adminEnvName =
    user.room === 'main'
      ? 'NIGHTBOT_ADMIN_NAMES'
      : `NIGHTBOT_ADMIN_NAMES_${user.room.toUpperCase()}`;

  const admins = (process.env[adminEnvName] || '')
    .split(',')
    .map(normalizeName)
    .filter(Boolean);

  if (!admins.includes(normalizeName(user.displayName))) {
    return new NextResponse('관리자만 포인트를 지급할 수 있습니다.');
  }

  const target = req.nextUrl.searchParams.get('target')?.trim().slice(0, 30);
  const amount = Number(req.nextUrl.searchParams.get('amount'));

  if (!target) {
    return new NextResponse('사용법: !지급 닉네임 금액');
  }

  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) {
    return new NextResponse('지급 포인트는 1~1,000,000 사이의 정수로 입력해 주세요.');
  }

  const normalizedTarget = normalizeName(target);

  if (!normalizedTarget) {
    return new NextResponse('올바른 닉네임을 입력해 주세요.');
  }

  try {
    const players = await prisma.fishPlayer.findMany({
      where: {
        playerKey: {
          startsWith:
            user.room === 'main'
              ? 'youtube:'
              : `${user.room}:youtube:`,
        },
        displayName: {
          equals: `@${normalizedTarget}`,
          mode: 'insensitive',
        },
      },
    });

    if (players.length === 0) {
      return new NextResponse(
        '해당 시청자의 실제 게임 계정을 찾을 수 없습니다. 먼저 !낚시를 사용해야 합니다.'
      );
    }

    if (players.length > 1) {
      return new NextResponse('동일 닉네임 계정이 여러 개 발견되어 지급을 중단했습니다.');
    }

    const player = players[0];

    const updated = await prisma.fishPlayer.update({
      where: { id: player.id },
      data: { points: { increment: amount } },
    });

    return new NextResponse(
      `🎁 ${player.displayName}님에게 ${amount.toLocaleString()}P 지급 완료! 현재 잔액 ${updated.points.toLocaleString()}P`
    );
  } catch (error) {
    console.error('포인트 지급 오류:', error);
    return new NextResponse('포인트 지급 중 오류가 발생했습니다.', {
      status: 500,
    });
  }
}
