
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorize, nightbotUser, ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!authorize(req)) return ok('인증 실패');

  const u = nightbotUser(req);
  if (!u) return ok('시청자 정보를 확인할 수 없습니다.');

  const p = await prisma.fishPlayer.findUnique({
    where: { playerKey: u.key },
    include: {
      catches: {
        where: { soldAt: null },
      },
    },
  });

  if (!p) {
    return ok(`${u.displayName}님은 아직 낚시 기록이 없습니다.`);
  }

  const counts = new Map<string, number>();

  for (const c of p.catches) {
    counts.set(
      c.fishName,
      (counts.get(c.fishName) || 0) + 1
    );
  }

  const list =
    [...counts]
      .map(([name, count]) => `${name} ${count}마리`)
      .join(', ') || '없음';

  const normalRod = p.normalRod ?? 1;
  const rareRod = p.rareRod ?? 0;
  const heroRod = p.heroRod ?? 0;
  const legendaryRod = p.legendaryRod ?? 0;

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

  const sellCount = p.catches.length;

  const sellPoints = p.catches.reduce(
    (total, fish) => total + fish.sellPrice,
    0
  );

  const message =
    `🎒 ${u.displayName}\n` +
    `💰 현재 보유 포인트: ${p.points}P\n` +
    `🎣 장착 낚싯대: ${equipped}\n` +
    `🐟 판매 가능 물고기: ${sellCount}마리\n` +
    `💵 판매 예정 포인트: ${sellPoints}P\n` +
    `📦 보관 목록: ${list}`;

  return ok(message.slice(0, 390));
}
