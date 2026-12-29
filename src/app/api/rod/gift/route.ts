
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { nightbotUser } from '@/lib/http';

export const dynamic = 'force-dynamic';

function normalizeName(name: string) {
  return name.trim().replace(/^@/, '').toLowerCase();
}

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get('key');

  if (
    !process.env.NIGHTBOT_API_KEY ||
    key !== process.env.NIGHTBOT_API_KEY
  ) {
    return new NextResponse('게임 인증에 실패했습니다.', {
      status: 401,
    });
  }

  const user = nightbotUser(req);

  if (!user) {
    console.log('관리자 인증 진단:', {
      result: 'nightbotUser 없음',
      room: req.nextUrl.searchParams.get('room') || 'main',
    });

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

  const currentName = normalizeName(user.displayName);

  if (!admins.includes(currentName)) {
    console.log('관리자 인증 실패 진단:', {
      room: user.room,
      adminEnvName,
      displayName: user.displayName,
      normalizedName: currentName,
      registeredAdmins: admins,
    });

    return new NextResponse('관리자만 낚싯대를 선물할 수 있습니다.');
  }

  const target = req.nextUrl.searchParams
    .get('target')
    ?.trim()
    .slice(0, 30);

  const rarity = req.nextUrl.searchParams.get('rarity');

  if (!target) {
    return new NextResponse('선물받을 시청자 닉네임을 입력해 주세요.');
  }

  if (!['normal', 'rare', 'hero', 'legendary'].includes(rarity || '')) {
    return new NextResponse('잘못된 낚싯대 등급입니다.');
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
          equals: target,
          mode: 'insensitive',
        },
      },
    });

    if (players.length === 0) {
      return new NextResponse(
        '해당 시청자는 아직 게임 기록이 없습니다. 먼저 !낚시를 사용해야 선물할 수 있습니다.'
      );
    }

    if (players.length > 1) {
      return new NextResponse(
        '같은 닉네임을 사용하는 계정이 여러 개라 선물할 수 없습니다.'
      );
    }

    const player = players[0];

    const rodCount =
      rarity === 'normal' ? player.normalRod :
      rarity === 'rare' ? player.rareRod :
      rarity === 'hero' ? player.heroRod :
      player.legendaryRod;

    if (rodCount >= 1) {
      const rodNames: Record<string, string> = {
        normal: '일반',
        rare: '희귀',
        hero: '영웅',
        legendary: '신화',
      };

      return new NextResponse(
        `❌ ${player.displayName}님은 이미 ${rodNames[rarity!]} 낚싯대를 보유하고 있습니다. 동일 장비는 1개만 선물할 수 있습니다.`
      );
    }

    const updated = await prisma.fishPlayer.update({
      where: { id: player.id },
      data:
        rarity === 'normal'
          ? { normalRod: { increment: 1 } }
          : rarity === 'rare'
            ? { rareRod: { increment: 1 } }
            : rarity === 'hero'
              ? { heroRod: { increment: 1 } }
              : { legendaryRod: { increment: 1 } },
    });

    const rodNames: Record<string, string> = {
      normal: '일반',
      rare: '희귀',
      hero: '영웅',
      legendary: '신화',
    };

    const rodEmojis: Record<string, string> = {
      normal: '⚪',
      rare: '🔵',
      hero: '🟣',
      legendary: '🟡',
    };

    const rodCounts: Record<string, number> = {
      normal: updated.normalRod,
      rare: updated.rareRod,
      hero: updated.heroRod,
      legendary: updated.legendaryRod,
    };

    return new NextResponse(
      `🎁 ${player.displayName}님에게 ${rodEmojis[rarity!]} ${rodNames[rarity!]} 낚싯대 1개를 선물했습니다! 현재 보유: ${rodCounts[rarity!]}개`
    );
  } catch (error) {
    console.error('낚싯대 선물 오류:', error);

    return new NextResponse('낚싯대 선물 중 오류가 발생했습니다.', {
      status: 500,
    });
  }
}
