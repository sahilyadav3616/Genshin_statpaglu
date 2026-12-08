import { NextResponse } from 'next/server';
import { buildProfile } from '../../../../lib/enka';

export const dynamic = 'force-dynamic';
const cache = new Map();
const pending = new Map();
async function lookup(uid) {
  const cached=cache.get(uid);
  if(cached && Date.now()-cached.at<60000)return cached.data;
  if(!pending.has(uid)){
    if(pending.size>=12)throw Object.assign(new Error('Server busy'),{status:503});
    pending.set(uid,buildProfile(uid).finally(()=>pending.delete(uid)));
  }
  const data=await pending.get(uid);cache.delete(uid);cache.set(uid,{at:Date.now(),data});
  while(cache.size>200)cache.delete(cache.keys().next().value);
  return data;
}

export async function GET(_request, { params }) {
  const uid = String((await params).uid || '');
  if (!/^\d{8,10}$/.test(uid)) {
    return NextResponse.json({ error: 'Invalid Genshin UID.' }, { status: 400 });
  }
  try {
    const data = await lookup(uid);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store' }
    });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || 'Could not reach Enka.network.' },
      { status: Number(error?.status) || 502 }
    );
  }
}