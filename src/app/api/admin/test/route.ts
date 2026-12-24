
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { fish, rollFish } from '@/lib/fish';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const key = req.headers.get('x-admin-key');

  if (!process.env.ADMIN_TEST_KEY || key !== process.env.ADMIN_TEST_KEY) {
    return NextResponse.json(
      { message: '관리자 인증에 실패했습니다.' },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const action = body.action;
    const displayName = String(body.displayName || '테스트 유저').slice(0, 30);
    const playerKey = `admin-test:${displayName.toLowerCase()}`;

    if (!['catch', 'sell', 'me', 'collection', 'leaderboard'].includes(action)) {
      return NextResponse.json({ message: '잘못된 요청입니다.' }, { status: 400 });
    }

    if (action === 'leaderboard') {
      const rows = await prisma.fishPlayer.findMany({
        orderBy: [{ points: 'desc' }, { displayName: 'asc' }],
        take: 5,
      });

      return NextResponse.json({
        message: rows.length
          ? rows.map((p, i) => `${i + 1}위 ${p.displayName} ${p.points}P`).join('\n')
          : '아직 랭킹이 없습니다.',
      });
    }

    const player = await prisma.fishPlayer.upsert({
      where: { playerKey },
      create: { playerKey, displayName },
      update: { displayName },
    });

    if (action === 'catch') {
      const now = new Date();
      const wait = 300000;

      if (player.lastFishingAt) {
        const remain = wait - (now.getTime() - player.lastFishingAt.getTime());

        if (remain > 0) {
          const m = Math.floor(remain / 60000);
          const s = Math.ceil((remain % 60000) / 1000);

          return NextResponse.json({
            message: `다음 낚시까지 ${m}분 ${s}초 남았습니다.`,
          });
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

        const caught = rollFish();

        await tx.fishPlayer.update({
          where: { id: player.id },
          data: { lastFishingAt: now, displayName },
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

        return caught;
      }, { isolationLevel: 'Serializable' });

      if (!result) {
        return NextResponse.json({ message: '낚시 대기시간이 적용됐습니다.' });
      }

      return NextResponse.json({
        message: `${result.rarity} ${result.name} 획득! 판매 가격 ${result.price}P`,
      });
    }

    if (action === 'sell') {
      const result = await prisma.$transaction(async (tx) => {
        const items = await tx.fishCatch.findMany({
          where: { playerId: player.id, soldAt: null },
        });

        if (!items.length) return null;

        const total = items.reduce((sum, item) => sum + item.sellPrice, 0);

        await tx.fishCatch.updateMany({
          where: { playerId: player.id, soldAt: null },
          data: { soldAt: new Date() },
        });

        const updated = await tx.fishPlayer.update({
          where: { id: player.id },
          data: { points: { increment: total } },
        });

        return { count: items.length, total, balance: updated.points };
      });

      return NextResponse.json({
        message: result
          ? `${result.count}마리 판매 완료! +${result.total}P / 잔액 ${result.balance}P`
          : '판매할 물고기가 없습니다.',
      });
    }

    if (action === 'me') {
      const p = await prisma.fishPlayer.findUnique({
        where: { playerKey },
        include: { catches: { where: { soldAt: null } } },
      });

      const counts = new Map<string, number>();
      for (const c of p?.catches || []) {
        counts.set(c.fishName, (counts.get(c.fishName) || 0) + 1);
      }

      const list = [...counts]
        .map(([name, count]) => `${name} ${count}마리`)
        .join(', ') || '없음';

      return NextResponse.json({
        message: `포인트 ${p?.points ?? 0}P | 보관 물고기 ${p?.catches.length ?? 0}마리 | ${list}`,
      });
    }

    if (action === 'collection') {
      const p = await prisma.fishPlayer.findUnique({
        where: { playerKey },
        include: { catches: true },
      });

      const owned = new Set((p?.catches || []).map((c) => c.fishId));
      const byRarity = ['일반', '희귀', '영웅', '전설'].map((rarity) => {
        const all = fish.filter((f) => f.rarity === rarity).length;
        const count = fish.filter(
          (f) => f.rarity === rarity && owned.has(f.id)
        ).length;
        return `${rarity} ${count}/${all}`;
      });

      return NextResponse.json({
        message: `도감 ${owned.size}/50종 | ${byRarity.join(' | ')}`,
      });
    }
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { message: '테스트 처리 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ message: '알 수 없는 요청입니다.' });
}
