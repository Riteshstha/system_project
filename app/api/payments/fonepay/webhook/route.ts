import {NextResponse} from 'next/server';
export async function POST(){return NextResponse.json({error:'Fonepay is not configured or supported'},{status:501});}
