import { NextRequest, NextResponse } from 'next/server';
import { authorize, nightbotUser } from '@/lib/http';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const costs = [
  10000, 15000, 20000, 25000, 30000, 35000,
  40000, 45000, 50000, 55000, 60000, 65000,
];

function normalizeName(name: string) {
  return name.trim().replace(/^@/, '').toLowerCase();
}

export async function GET(req: NextRequest) {
  if (!authorize(req)) {
    return new NextResponse('게임 인증 실패', { status: 401 });
  }

  const user = nightbotUser(req);

  if (!user || user.room !== 'main') {
    return new NextResponse('메인 채널에서만 사용할 수 있습니다.');
  }

  const admins = (process.env.NIGHTBOT_ADMIN_NAMES || '')
    .split(',')
    .map(normalizeName)
    .filter(Boolean);

  if (!admins.includes(normalizeName(user.displayName))) {
    return new NextResponse('관리자만 강화할 수 있습니다.');
  }

  const targetName = req.nextUrl.searchParams.get('target');
  const target = targetName
    ? normalizeName(targetName)
    : normalizeName(user.displayName);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const players = targetName
        ? await tx.fishPlayer.findMany({
            where: {
              displayName: { equals: `@${target}`, mode: 'insensitive' },
              NOT: [
                { playerKey: { startsWith: 'admin-test:' } },
                { playerKey: { startsWith: 'staff1:' } },
                { playerKey: { startsWith: 'staff2:' } },
                { playerKey: { startsWith: 'staff3:' } },
              ],
            },
            take: 2,
          })
        : await tx.fishPlayer.findMany({
            where: { playerKey: user.key },
            take: 1,
          });

      if (players.length === 0) {
        return '대상 시청자를 찾을 수 없습니다.';
      }

      if (players.length > 1) {
        return '동일한 닉네임이 여러 명입니다. 정확한 대상을 확인해 주세요.';
      }

      const player = players[0];

      if (player.legendaryRod < 1) {
        return '대상 시청자가 신화 낚싯대를 보유하고 있지 않습니다.';
      }

      const level = player.mythicRodLevel;

      if (level >= 12) {
        return '이미 신화 낚싯대 +12 최대 강화입니다.';
      }

      const now = new Date();
      const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
      const todayStart = new Date(Date.UTC(
        kst.getUTCFullYear(),
        kst.getUTCMonth(),
        kst.getUTCDate()
      ) - 9 * 60 * 60 * 1000);

      if (player.lastEnhancementAt && player.lastEnhancementAt >= todayStart) {
        return '오늘은 이미 강화했습니다. 내일 다시 시도해 주세요.';
      }

      const cost = costs[level];

      if (player.points < cost) {
        return `포인트 부족: ${cost.toLocaleString()}P 필요 / 현재 ${player.points.toLocaleString()}P`;
      }

      const nextLevel = level + 1;

      await tx.fishPlayer.update({
        where: { id: player.id },
        data: {
          points: { decrement: cost },
          mythicRodLevel: nextLevel,
          lastEnhancementAt: now,
        },
      });

      return `✨ ${player.displayName} 신화 낚싯대 강화 성공! +${nextLevel} / 비용 ${cost.toLocaleString()}P / 일반 ${30-nextLevel}% / 희귀 40% / 영웅 20% / 전설 ${10+nextLevel}%`;
    }, { isolationLevel: 'Serializable' });

    return new NextResponse(result, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  } catch (error) {
    console.error('강화 오류:', error);
    return new NextResponse('강화 처리 중 오류가 발생했습니다.');
  }
}
