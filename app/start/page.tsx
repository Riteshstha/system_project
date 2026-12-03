import {redirect} from 'next/navigation';
export default function NewOrder({searchParams}: {searchParams: Record<string,string|string[]|undefined>}) { const q=new URLSearchParams(); for(const key of ['plan','cycle']) {const value=searchParams[key];if(typeof value==='string')q.set(key,value);} redirect('/order'+(q.size?'?'+q.toString():'')); }
