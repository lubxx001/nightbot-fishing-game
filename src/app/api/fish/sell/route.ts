import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorize, nightbotUser, ok } from '@/lib/http';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 if(!authorize(req)) return ok('게임 인증에 실패했습니다.'); const user=nightbotUser(req); if(!user)return ok('시청자 정보를 확인할 수 없습니다.');
 try {const p=await prisma.fishPlayer.findUnique({where:{playerKey:user.key}});if(!p)return ok(`${user.displayName}님, 판매할 물고기가 없습니다.`);
 const result=await prisma.$transaction(async tx=>{const items=await tx.fishCatch.findMany({where:{playerId:p.id,soldAt:null}});if(!items.length)return null;const total=items.reduce((a,b)=>a+b.sellPrice,0);await tx.fishCatch.updateMany({where:{playerId:p.id,soldAt:null},data:{soldAt:new Date()}});const updated=await tx.fishPlayer.update({where:{id:p.id},data:{points:{increment:total}}});return {count:items.length,total,balance:updated.points};});
 return ok(result?`💰 ${user.displayName}님, 물고기 ${result.count}마리 판매 완료! +${result.total}P / 잔액 ${result.balance}P`:`${user.displayName}님, 판매할 물고기가 없습니다. 먼저 !낚시를 해보세요.`);
 }catch(e){console.error(e);return ok('판매 중 오류가 발생했습니다.');}}
