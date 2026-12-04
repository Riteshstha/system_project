import unittest
from copy import deepcopy
from broker import validate

CONFIG=dict(cpuMillicores=1000,memoryMiB=512,workspaceMiB=128)
BASE={'State':{'Running':True},'HostConfig':{'Runtime':'runsc','NetworkMode':'none','ReadonlyRootfs':True,'PidMode':'','UTSMode':'','IpcMode':'private','CgroupnsMode':'private','CapDrop':['ALL'],'SecurityOpt':['no-new-privileges:true'],'NanoCpus':1000000000,'Memory':536870912,'MemorySwap':536870912,'PidsLimit':64,'ShmSize':16777216,'Tmpfs':{p:f'rw,nosuid,nodev,noexec,size={s}m,uid=1000,gid=1000,mode=0700' for p,s in [('/tmp',16),('/workspace',128)]}},'Config':{'User':'1000:1000','WorkingDir':'/workspace','Labels':{'acme.cloud.lab':'true'}}}
class Policy(unittest.TestCase):
    def test_good(self): validate(BASE,CONFIG)
    def test_unsafe(self):
        for key,value in [('Runtime','runc'),('NetworkMode','host'),('Privileged',True),('Binds',['/:/host']),('CapAdd',['SYS_ADMIN']),('MemorySwap',-1),('PidsLimit',0),('SecurityOpt',[]),('PidMode','host'),('Tmpfs',{}),('ReadonlyRootfs',False)]:
            with self.subTest(key=key):
                x=deepcopy(BASE);x['HostConfig'][key]=value
                with self.assertRaises(ValueError): validate(x,CONFIG)
    def test_user(self):
        x=deepcopy(BASE);x['Config']['User']='0'
        with self.assertRaises(ValueError): validate(x,CONFIG)
if __name__=='__main__': unittest.main()
