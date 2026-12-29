
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorize, nightbotUser, ok } from '@/lib/http';
import { rollFish, RodRarity } from '@/lib/fish';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!authorize(req)) {
    return ok('게임 인증에 실패했습니다. 관리자에게 문의해 주세요.');
  }

  const user = nightbotUser(req);

  if (!user) {
    return ok('시청자 정보를 읽지 못했습니다. Nightbot이 채팅에 참여했는지 확인해 주세요.');
  }

  try {
    const player = await prisma.fishPlayer.upsert({
      where: { playerKey: user.key },
      create: {
        playerKey: user.key,
        displayName: user.displayName,
      },
      update: { displayName: user.displayName },
    });

    const now = new Date();
    const wait = 120000;

    if (player.lastFishingAt) {
      const remain = wait - (now.getTime() - player.lastFishingAt.getTime());

      if (remain > 0) {
        const m = Math.floor(remain / 60000);
        const s = Math.ceil((remain % 60000) / 1000);

        return ok(`🎣 ${user.displayName}님, 다음 낚시까지 ${m}분 ${s}초 남았습니다.`);
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const fresh = await tx.fishPlayer.findUnique({
        where: { id: player.id },
      });

      if (!fresh) {
        return null;
      }

      if (
        fresh.lastFishingAt &&
        now.getTime() - fresh.lastFishingAt.getTime() < wait
      ) {
        return null;
      }

      // 가장 높은 등급의 낚싯대 자동 선택
      const rod: RodRarity =
        fresh.legendaryRod > 0 ? 'legendary' :
        fresh.heroRod > 0 ? 'hero' :
        fresh.rareRod > 0 ? 'rare' :
        'normal';

      // 선택한 낚싯대의 확률로 물고기 획득
      const setting = await tx.gameSetting.findUnique({
      where: { room: user.room },
    });

    const caught = rollFish(rod, setting?.mythicRodLevel ?? 0);

      await tx.fishPlayer.update({
        where: { id: player.id },
        data: {
          lastFishingAt: now,
          displayName: user.displayName,
        },
      });

      await tx.fishCatch.create({
        data: {
          playerId: player.id,
          fishId: caught.id,
          fishName: caught.name,
          rarity: caught.rarity,
          sellPrice: caught.price,
        },
      });

      return { caught, rod };
    }, { isolationLevel: 'Serializable' });

    if (!result) {
      return ok(`🎣 ${user.displayName}님, 낚시 대기시간이 적용됐습니다. 잠시 후 다시 시도해 주세요.`);
    }

    const { caught, rod } = result;

    // 낚싯대 표시 이름
    const rodNames: Record<RodRarity, string> = {
      normal: '일반',
      rare: '희귀',
      hero: '영웅',
      legendary: '신화',
    };

    // 물고기 등급별 컬러 이모지
    const rarityEmoji: Record<string, string> = {
      일반: '⚪',
      희귀: '🔵',
      영웅: '🟣',
      전설: '🔴',
    };

    const emoji = rarityEmoji[caught.rarity] || '🐟';

    return ok(
      `${user.displayName}님 ${emoji} ${caught.rarity} ${caught.name} 획득! 판매가격 ${caught.price}P\n🎣 장비 : ${rodNames[rod]} (쿨타임 120초)`
    );
  } catch (e) {
    console.error(e);
    return ok('낚시 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
  }
}
