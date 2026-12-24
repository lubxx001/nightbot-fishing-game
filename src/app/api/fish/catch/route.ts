
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorize, nightbotUser, ok } from '@/lib/http';
import { rollFish } from '@/lib/fish';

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

      if (
        fresh?.lastFishingAt &&
        now.getTime() - fresh.lastFishingAt.getTime() < wait
      ) {
        return null;
      }

      await tx.fishPlayer.update({
        where: { id: player.id },
        data: {
          lastFishingAt: now,
          displayName: user.displayName,
        },
      });

      const caught = rollFish();

      await tx.fishCatch.create({
        data: {
          playerId: player.id,
          fishId: caught.id,
          fishName: caught.name,
          rarity: caught.rarity,
          sellPrice: caught.price,
        },
      });

      return caught;
    }, { isolationLevel: 'Serializable' });

    if (!result) {
      return ok(`🎣 ${user.displayName}님, 낚시 대기시간이 적용됐습니다. 잠시 후 다시 시도해 주세요.`);
    }

    const emoji =
      result.rarity === '전설' ? '🌟' :
      result.rarity === '영웅' ? '💎' :
      result.rarity === '희귀' ? '🐠' : '🐟';

    return ok(
      `${emoji} ${user.displayName}님, ${result.rarity} ${result.name} 획득! 판매 가격 ${result.price}P. !내정보로 확인하세요. (2분 후 다시 낚시 가능)`
    );
  } catch (e) {
    console.error(e);
    return ok('낚시 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
  }
}
