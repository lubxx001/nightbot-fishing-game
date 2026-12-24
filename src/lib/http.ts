import { NextRequest, NextResponse } from 'next/server';
export function fail(message:string,status=400){ return NextResponse.json({message},{status}); }
export function authorize(req:NextRequest){
  const key=req.nextUrl.searchParams.get('key');
  return !!process.env.NIGHTBOT_API_KEY && key===process.env.NIGHTBOT_API_KEY;
}
export function nightbotUser(req:NextRequest){
  const raw=req.headers.get('nightbot-user');
  if(!raw) return null;
  const p=new URLSearchParams(raw.replace(/&amp;/g,'&'));
  const provider=p.get('provider') || 'unknown';
  const providerId=p.get('providerId');
  const displayName=p.get('displayName') || p.get('name');
  if(!providerId || !displayName) return null;
  return {key:`${provider}:${providerId}`,displayName:displayName.slice(0,60)};
}
export function ok(message:string){ return new NextResponse(message,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}}); }
