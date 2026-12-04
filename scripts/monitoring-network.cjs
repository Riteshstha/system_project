const dns = require('node:dns').promises;
const http = require('node:http');
const https = require('node:https');
const tls = require('node:tls');
const net = require('node:net');
// Public IPv4 only. Reject special-use networks and pin the resolved address
// to prevent DNS rebinding. Never follow redirects or send URL credentials.
function publicIPv4(ip) {
  if (net.isIP(ip) !== 4) return false;
  const [a,b,c] = ip.split('.').map(Number);
  return !(a===0 || a===10 || a===127 || a>=224 ||
    (a===100 && b>=64 && b<=127) || (a===169 && b===254) ||
    (a===172 && b>=16 && b<=31) || (a===192 && (b===168 || b===0 || b===2 || (b===88 && c===99))) ||
    (a===198 && (b===18 || b===19 || (b===51 && c===100))) ||
    (a===203 && b===0 && c===113));
}
// Local routing is opt-in, exact-host allowlisted by the server operator,
// and only used for a uniquely matched Docker workload.
function localAllowed(u, matched, allowlist) {
  const host=u.hostname.toLowerCase().replace(/\.$/,'');
  return matched===true && !net.isIP(host) && !u.port &&
    allowlist.split(',').some(x=>x.trim().toLowerCase()===host);
}
async function target(raw, matched=false) {
  const u = new URL(raw);
  if (!['http:','https:'].includes(u.protocol) || u.username || u.password || (u.port && !['80','443'].includes(u.port))) throw Error('unsupported URL');
  const host = u.hostname.replace(/\.$/,'');
  if(localAllowed(u, matched, process.env.MONITOR_LOCAL_DOMAINS||'')) {
    const {address:ip}=await dns.lookup('host.docker.internal',{family:4});
    if(!/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(ip)) throw Error('invalid local gateway');
    return {u,host,ip};
  }
  const addresses = net.isIP(host) ? [host] : await dns.resolve4(host);
  if (!addresses.length || addresses.some(ip=>!publicIPv4(ip))) throw Error('non-public address');
  return {u,host,ip:addresses[0]};
}
function httpProbe({u,host,ip}) {
  return new Promise(resolve=>{
    const start=Date.now();
    const client=u.protocol==='https:'?https:http;
    const req=client.request({hostname:ip,port:u.port|| (u.protocol==='https:'?443:80),path:u.pathname+u.search,method:'GET',headers:{Host:u.host,'User-Agent':'Acme-Monitor/1.0'},servername:net.isIP(host)?undefined:host,checkServerIdentity:(_name,cert)=>tls.checkServerIdentity(host,cert),agent:false},res=>{
      const code=res.statusCode; resolve({availability:code>=200&&code<400?'UP':'DOWN',httpStatus:code,responseMs:Date.now()-start}); res.destroy();
    });
    const timer=setTimeout(()=>req.destroy(Error('timeout')),8000);
    req.on('close',()=>clearTimeout(timer));
    req.on('error',()=>resolve({availability:'DOWN'})); req.end();
  });
}
function sslProbe({u,host,ip}) {
  if(u.protocol!=='https:') return Promise.resolve({sslStatus:'NOT_HTTPS'});
  return new Promise(resolve=>{
    const socket=tls.connect({host:ip,port:Number(u.port||443),servername:net.isIP(host)?undefined:host,rejectUnauthorized:false,checkServerIdentity:(_name,cert)=>tls.checkServerIdentity(host,cert)},()=>{
      const cert=socket.getPeerCertificate(); const expiry=new Date(cert.valid_to);
      const valid=socket.authorized && !tls.checkServerIdentity(host,cert);
      resolve({sslStatus:valid?'VALID':'INVALID',sslExpiry:Number.isFinite(expiry.getTime())?expiry:null}); socket.destroy();
    });
    const timer=setTimeout(()=>socket.destroy(Error('timeout')),8000);
    socket.on('close',()=>clearTimeout(timer)); socket.on('error',()=>resolve({sslStatus:'UNAVAILABLE'}));
  });
}
async function probe(raw, matched=false) {
  let probeScope='PUBLIC';
  try {
    const u=new URL(raw);
    if(localAllowed(u,matched,process.env.MONITOR_LOCAL_DOMAINS||''))probeScope='LOCAL';
    const t=await target(raw,matched); const [web,ssl]=await Promise.all([httpProbe(t),sslProbe(t)]);return {...web,...ssl,probeScope};}
  catch {return {availability:'UNKNOWN',sslStatus:'UNAVAILABLE',probeScope};}
}
module.exports={publicIPv4,probe,localAllowed};
