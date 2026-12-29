import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorize, nightbotUser } from '@/lib/http';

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
    return new NextResponse('게임 인증에 실패했습니다.', { status: 401 });
  }

  const user = nightbotUser(req);

  if (!user || user.room !== 'main') {
    return new NextResponse('메인 채널에서만 강화할 수 있습니다.');
  }

  const admins = (process.env.NIGHTBOT_ADMIN_NAMES || '')
    .split(',')
    .map(normalizeName)
    .filter(Boolean);

  if (!admins.includes(normalizeName(user.displayName))) {
    return new NextResponse('관리자만 신화 낚싯대를 강화할 수 있습니다.');
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const player = await tx.fishPlayer.findUnique({
        where: { playerKey: user.key },
      });

      if (!player) {
        return { message: '플레이어 정보를 찾을 수 없습니다.' };
      }

      if (player.legendaryRod < 1) {
        return { message: '신화 낚싯대를 먼저 보유해야 합니다.' };
      }

      const setting = await tx.gameSetting.upsert({
        where: { room: 'main' },
        create: { room: 'main' },
        update: {},
      });

      const level = setting.mythicRodLevel;

      if (level >= 12) {
        return { message: '신화 낚싯대가 이미 최대 +12입니다.' };
      }

      const now = new Date();
      const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
      const todayStart = new Date(
        Date.UTC(
          kst.getUTCFullYear(),
          kst.getUTCMonth(),
          kst.getUTCDate(),
        ) - 9 * 60 * 60 * 1000,
      );

      if (
        setting.lastEnhancementAt &&
        setting.lastEnhancementAt >= todayStart
      ) {
        return { message: '오늘 강화는 이미 완료했습니다. 내일 다시 시도해 주세요.' };
      }

      const cost = costs[level];

      if (player.points < cost) {
        return {
          message: `포인트가 부족합니다. 필요: ${cost.toLocaleString()}P / 보유: ${player.points.toLocaleString()}P`,
        };
      }

      const nextLevel = level + 1;

      await tx.fishPlayer.update({
        where: { id: player.id },
        data: { points: { decrement: cost } },
      });

      await tx.gameSetting.update({
        where: { room: 'main' },
        data: {
          mythicRodLevel: nextLevel,
          lastEnhancementAt: now,
        },
      });

      return {
        message:
          `✨ 신화 낚싯대 강화 성공! +${nextLevel}\n` +
          `강화 비용: ${cost.toLocaleString()}P\n` +
          `남은 포인트: ${(player.points - cost).toLocaleString()}P\n` +
          `낚시 확률: 일반 ${30 - nextLevel}% / 희귀 40% / 영웅 20% / 전설 ${10 + nextLevel}%`,
      };
    }, { isolationLevel: 'Serializable' });

    return new NextResponse(result.message, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  } catch (error) {
    console.error('신화 낚싯대 강화 오류:', error);
    return new NextResponse('강화 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
  }
}
