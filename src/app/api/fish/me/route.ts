
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorize, nightbotUser, ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!authorize(req)) {
    return ok('인증 실패');
  }

  const u = nightbotUser(req);

  if (!u) {
    return ok('시청자 정보를 확인할 수 없습니다.');
  }

  const p = await prisma.fishPlayer.findUnique({
    where: {
      playerKey: u.key,
    },
    include: {
      catches: {
        where: {
          soldAt: null,
        },
      },
    },
  });

  if (!p) {
    return ok(`${u.displayName}님은 아직 낚시 기록이 없습니다.`);
  }

  // 물고기 등급별 이모지
  const rarityEmoji: Record<string, string> = {
    일반: '⚪',
    희귀: '🔵',
    영웅: '🟣',
    전설: '🔴',
    normal: '⚪',
    rare: '🔵',
    hero: '🟣',
    legendary: '🔴',
  };

  // 물고기 이름별 수량 및 등급 집계
  const counts = new Map<
    string,
    {
      count: number;
      rarity: string;
    }
  >();

  for (const fish of p.catches) {
    const existing = counts.get(fish.fishName);

    if (existing) {
      existing.count += 1;
    } else {
      counts.set(fish.fishName, {
        count: 1,
        rarity: fish.rarity,
      });
    }
  }

  const list =
    [...counts]
      .map(([name, data]) => {
        const emoji = rarityEmoji[data.rarity] || '🐟';
        return `${emoji}${name} ${data.count}마리`;
      })
      .join(', ') || '없음';

  // 낚싯대 보유량
  const normalRod = p.normalRod ?? 1;
  const rareRod = p.rareRod ?? 0;
  const heroRod = p.heroRod ?? 0;
  const legendaryRod = p.legendaryRod ?? 0;

  // 가장 높은 등급 자동 장착
  let equipped = '낚싯대 없음';

  if (legendaryRod > 0) {
    equipped = `전설 낚싯대 ${legendaryRod}개`;
  } else if (heroRod > 0) {
    equipped = `영웅 낚싯대 ${heroRod}개`;
  } else if (rareRod > 0) {
    equipped = `희귀 낚싯대 ${rareRod}개`;
  } else if (normalRod > 0) {
    equipped = `일반 낚싯대 ${normalRod}개`;
  }

  // 판매 가능 물고기 및 판매 예정 포인트
  const sellCount = p.catches.length;

  const sellPoints = p.catches.reduce(
    (total, fish) => total + fish.sellPrice,
    0
  );

  // 최종 응답
  const message =
    `🎒 ${u.displayName}\n` +
    `💰 현재 보유 포인트: ${p.points}P\n` +
    `🎣 장착 낚싯대: ${equipped}\n` +
    `🐟 판매 가능 물고기: ${sellCount}마리\n` +
    `💵 판매 예정 포인트: ${sellPoints}P\n` +
    `📦 보관 목록: ${list}`;

  return ok(message.slice(0, 390));
}
