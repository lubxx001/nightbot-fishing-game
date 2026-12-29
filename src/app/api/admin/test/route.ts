
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { fish, rollFish, RodRarity } from '@/lib/fish';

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

    const displayName = String(body.displayName || '테스트유저')
      .trim()
      .slice(0, 30);

    if (!displayName) {
      return NextResponse.json(
        { message: '유저 이름을 입력해 주세요.' },
        { status: 400 }
      );
    }

    // 채널 구분
    const room = String(body.room || 'main');
    const allowedRooms = ['main', 'staff1', 'staff2', 'staff3'];

    if (!allowedRooms.includes(room)) {
      return NextResponse.json(
        { message: '잘못된 채널입니다.' },
        { status: 400 }
      );
    }

    // 채널별 테스트 계정 생성
    const playerKey = `admin-test:${room}:${displayName.toLowerCase()}`;

    const allowedActions = [
      'catch',
      'sell',
      'me',
      'collection',
      'leaderboard',
      'reset',
      'addPoints',
      'addRealPoints',
      'searchPlayers',
      'subtractPoints',
      'rodNormal',
      'rodRare',
      'rodHero',
      'rodLegendary',
    ];

    if (!allowedActions.includes(action)) {
      return NextResponse.json(
        { message: '잘못된 요청입니다.' },
        { status: 400 }
      );
    }

    // 전체 랭킹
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

    // 테스트 유저 초기화
    if (action === 'reset') {
      const result = await prisma.fishPlayer.deleteMany({
        where: { playerKey },
      });

      return NextResponse.json({
        message: result.count
          ? `${displayName}님의 ${room} 채널 테스트 데이터와 낚시 기록을 초기화했습니다.`
          : '초기화할 테스트 데이터가 없습니다.',
      });
    }

    // 포인트 지급 및 차감
    if (action === 'addPoints' || action === 'subtractPoints') {
      const amount = Number(body.amount);

      if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) {
        return NextResponse.json(
          { message: '포인트는 1~1,000,000 사이의 정수로 입력해 주세요.' },
          { status: 400 }
        );
      }

      const player = await prisma.fishPlayer.upsert({
        where: { playerKey },
        create: { playerKey, displayName },
        update: { displayName },
      });

      const updated = await prisma.$transaction(async (tx) => {
        const current = await tx.fishPlayer.findUnique({
          where: { id: player.id },
        });

        if (!current) {
          throw new Error('플레이어를 찾을 수 없습니다.');
        }

        if (action === 'subtractPoints' && current.points < amount) {
          return null;
        }

        return tx.fishPlayer.update({
          where: { id: player.id },
          data: {
            points: {
              [action === 'addPoints' ? 'increment' : 'decrement']: amount,
            },
          },
        });
      });

      if (!updated) {
        return NextResponse.json({
          message: '포인트가 부족해 차감할 수 없습니다.',
        });
      }

      return NextResponse.json({
        message: `${displayName}님 ${amount}P ${
          action === 'addPoints' ? '지급' : '차감'
        } 완료! 현재 잔액 ${updated.points}P`,
      });
    }

    // 실제 메인 채널 계정 닉네임 검색
    if (action === 'searchPlayers') {
      const players = await prisma.fishPlayer.findMany({
        where: {
          displayName: {
            contains: displayName,
            mode: 'insensitive',
          },
          NOT: [
            { playerKey: { startsWith: 'staff1:' } },
            { playerKey: { startsWith: 'staff2:' } },
            { playerKey: { startsWith: 'staff3:' } },
            { playerKey: { startsWith: 'admin-test:' } },
          ],
        },
        select: {
          displayName: true,
          points: true,
        },
        take: 20,
      });

      return NextResponse.json({
        message: players.length
          ? players.map(p => `${p.displayName} | ${p.points}P`).join('\\n')
          : '일치하는 계정을 찾지 못했습니다.',
      });
    }

    // 실제 메인 채널 유튜브 계정에 테스트 포인트 지급
    if (action === 'addRealPoints') {
      if (displayName.trim().replace(/^@/, '').toLowerCase() !== 'lubxx') {
        return NextResponse.json(
          { message: 'LUBXX 계정만 지급할 수 있습니다.' },
          { status: 403 }
        );
      }

      const candidates = await prisma.fishPlayer.findMany({
        where: {
          displayName: { contains: 'LUBXX', mode: 'insensitive' },
          NOT: [
            { playerKey: { startsWith: 'staff1:' } },
            { playerKey: { startsWith: 'staff2:' } },
            { playerKey: { startsWith: 'staff3:' } },
            { playerKey: { startsWith: 'admin-test:' } },
          ],
        },
        take: 50,
      });

      const players = candidates.filter(
        p => p.displayName.trim().replace(/^@/, '').toLowerCase() === 'lubxx'
      );

      if (players.length === 0) {
        return NextResponse.json({
          message: '실제 LUBXX 계정의 낚시 기록이 없습니다. 먼저 라이브 채팅에서 !낚시를 입력해 주세요.',
        });
      }

      if (players.length > 1) {
        return NextResponse.json({
          message: 'LUBXX 계정이 여러 개 발견되어 지급을 중단했습니다.',
        });
      }

      const updated = await prisma.fishPlayer.update({
        where: { id: players[0].id },
        data: { points: { increment: 10000 } },
      });

      return NextResponse.json({
        message: `실제 LUBXX 계정에 10,000P 지급 완료! 현재 잔액 ${updated.points}P`,
      });
    }

    // 플레이어 조회 또는 생성
    const player = await prisma.fishPlayer.upsert({
      where: { playerKey },
      create: { playerKey, displayName },
      update: { displayName },
    });

    // 낚싯대 지급
    if (
      action === 'rodNormal' ||
      action === 'rodRare' ||
      action === 'rodHero' ||
      action === 'rodLegendary'
    ) {
      const updated = await prisma.fishPlayer.update({
        where: { id: player.id },
        data:
          action === 'rodNormal'
            ? { normalRod: { increment: 1 } }
            : action === 'rodRare'
              ? { rareRod: { increment: 1 } }
              : action === 'rodHero'
                ? { heroRod: { increment: 1 } }
                : { legendaryRod: { increment: 1 } },
      });

      const rodName =
        action === 'rodNormal'
          ? '일반'
          : action === 'rodRare'
            ? '희귀'
            : action === 'rodHero'
              ? '영웅'
              : '전설';

      return NextResponse.json({
        message: `${displayName}님에게 ${rodName} 낚싯대 1개 지급 완료!\n\n보유 현황\n일반 ${updated.normalRod}개 | 희귀 ${updated.rareRod}개 | 영웅 ${updated.heroRod}개 | 전설 ${updated.legendaryRod}개`,
      });
    }

    // 낚시하기: 쿨타임 2분
    if (action === 'catch') {
      const now = new Date();
      const wait = 120000;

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

        if (!fresh) return null;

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

        // 낚싯대 등급별 확률 적용
        const caught = rollFish(rod);

        await tx.fishPlayer.update({
          where: { id: player.id },
          data: {
            lastFishingAt: now,
            displayName,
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
        return NextResponse.json({
          message: '낚시 대기시간이 적용됐습니다.',
        });
      }

      const rodNames: Record<RodRarity, string> = {
        normal: '일반',
        rare: '희귀',
        hero: '영웅',
        legendary: '전설',
      };

      return NextResponse.json({
        message: `${result.caught.rarity} ${result.caught.name} 획득! 판매 가격 ${result.caught.price}P\n사용 낚싯대: ${rodNames[result.rod]} 낚싯대 (2분 후 다시 낚시 가능)`,
      });
    }

    // 물고기 판매
    if (action === 'sell') {
      const result = await prisma.$transaction(async (tx) => {
        const items = await tx.fishCatch.findMany({
          where: {
            playerId: player.id,
            soldAt: null,
          },
        });

        if (!items.length) return null;

        const total = items.reduce(
          (sum, item) => sum + item.sellPrice,
          0
        );

        await tx.fishCatch.updateMany({
          where: {
            playerId: player.id,
            soldAt: null,
          },
          data: { soldAt: new Date() },
        });

        const updated = await tx.fishPlayer.update({
          where: { id: player.id },
          data: { points: { increment: total } },
        });

        return {
          count: items.length,
          total,
          balance: updated.points,
        };
      });

      return NextResponse.json({
        message: result
          ? `${result.count}마리 판매 완료! +${result.total}P / 잔액 ${result.balance}P`
          : '판매할 물고기가 없습니다.',
      });
    }

    // 내 정보 및 낚싯대 현황
    if (action === 'me') {
      const p = await prisma.fishPlayer.findUnique({
        where: { playerKey },
        include: {
          catches: {
            where: { soldAt: null },
          },
        },
      });

      const counts = new Map<string, number>();

      for (const c of p?.catches || []) {
        counts.set(
          c.fishName,
          (counts.get(c.fishName) || 0) + 1
        );
      }

      const list = [...counts]
        .map(([name, count]) => `${name} ${count}마리`)
        .join(', ') || '없음';

      const normalRod = p?.normalRod ?? 1;
      const rareRod = p?.rareRod ?? 0;
      const heroRod = p?.heroRod ?? 0;
      const legendaryRod = p?.legendaryRod ?? 0;

      const equipped =
        legendaryRod > 0
          ? '전설'
          : heroRod > 0
            ? '영웅'
            : rareRod > 0
              ? '희귀'
              : '일반';

      return NextResponse.json({
        message:
          `포인트 ${p?.points ?? 0}P | 보관 물고기 ${p?.catches.length ?? 0}마리 | ${list}\n\n` +
          `🎣 낚싯대 보유 현황\n` +
          `일반 ${normalRod}개 | 희귀 ${rareRod}개 | 영웅 ${heroRod}개 | 전설 ${legendaryRod}개\n\n` +
          `현재 자동 장착: ${equipped} 낚싯대`,
      });
    }

    // 도감
    if (action === 'collection') {
      const p = await prisma.fishPlayer.findUnique({
        where: { playerKey },
        include: { catches: true },
      });

      const owned = new Set(
        (p?.catches || []).map((c) => c.fishId)
      );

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

  return NextResponse.json({
    message: '알 수 없는 요청입니다.',
  });
}
