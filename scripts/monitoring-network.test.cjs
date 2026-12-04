const {test}=require('node:test');
const assert=require('node:assert/strict');
const {publicIPv4,probe}=require('./monitoring-network.cjs');
test('public IPv4 address filtering',()=>{
 for(const ip of ['127.0.0.1','10.0.0.1','172.16.0.1','192.168.1.1','169.254.169.254','100.64.1.1','0.0.0.0','224.0.0.1','192.0.2.1','198.18.0.1','203.0.113.1','::1'])assert.equal(publicIPv4(ip),false,ip);
 for(const ip of ['8.8.8.8','1.1.1.1','93.184.216.34'])assert.equal(publicIPv4(ip),true,ip);
});
test('rejects unsafe monitoring URLs without network requests',async()=>{
 for(const url of ['http://127.0.0.1','http://169.254.169.254','http://2130706433','http://user:pass@8.8.8.8','http://8.8.8.8:2375','file:///etc/passwd','http://[::1]'])assert.deepEqual(await probe(url),{availability:'UNKNOWN',sslStatus:'UNAVAILABLE'},url);
});
