export type Session = {client:{id:string;name:string;email:string;phone:string|null;roles:string}};
export async function getSession():Promise<Session|null>{const r=await fetch('/api/auth/me',{cache:'no-store'});return r.ok?await r.json():null;}
