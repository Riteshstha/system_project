"""Opt-in, single-writer provisioning for a dedicated disposable compute VM."""
import json
import os
import re
import subprocess
import tempfile
import time

PLANS = {'Basic': (250,256,64), 'Standard': (500,512,128), 'Premium': (1000,1024,256)}
OS_NAMES = {'Ubuntu':'ubuntu', 'Debian':'debian', 'Kali Linux':'kali'}
FIELDS = ('cpuMillicores','memoryMiB','workspaceMiB')

def enabled():
    return os.environ.get('CLOUD_AUTO_PROVISION') == 'true' and os.environ.get('CLOUD_DEDICATED_COMPUTE') == 'true'

def save_registry(path, entries):
    fd, tmp = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, 'w') as f:
            json.dump(entries, f); f.flush(); os.fsync(f.fileno())
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)

def inspect(docker, key):
    return json.loads(subprocess.check_output([docker,'inspect','--type','container',key],timeout=3))[0]

def request_config(p):
    osname, plan, days = p['os'], p['plan'], p['days']
    prefix = OS_NAMES[osname]
    if type(days) is not int or days not in (30,90,180,365): raise ValueError('duration')
    key = p['key']
    if not re.fullmatch(prefix+r'-[0-9a-f]{24}',key): raise ValueError('key')
    return prefix, key, dict(zip(FIELDS,PLANS[plan]))

def image_for(prefix):
    image = os.environ.get('CLOUD_IMAGE_'+prefix.upper(),'')
    # Only operator-loaded immutable local image IDs. Never pull on a request.
    if not re.fullmatch(r'sha256:[0-9a-f]{64}',image): raise ValueError('image not configured')
    return image

def run_args(docker, key, image, limits, expires):
    cpu,mem,workspace = (limits[f] for f in FIELDS)
    args=[docker,'run','-d','--pull=never','--name',key,'--hostname',key,'--label','acme.cloud.lab=true','--label','acme.cloud.key='+key,'--label','acme.cloud.managed=true','--label','acme.cloud.expires='+str(expires),'--runtime=runsc','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--ipc=private','--cgroupns=private','--user','1000:1000','--workdir','/workspace','--cpus',str(cpu/1000),'--memory',f'{mem}m','--memory-swap',f'{mem}m','--pids-limit=64','--shm-size=16m','--log-driver=none']
    for path,size in (('/tmp',16),('/workspace',workspace)):
        args += ['--tmpfs',f'{path}:rw,nosuid,nodev,noexec,size={size}m,uid=1000,gid=1000,mode=0700']
    return args+['--entrypoint','/bin/sleep',image,'infinity']

def provision(p, registry, docker, validate):
    if not enabled(): raise ValueError('provisioning disabled')
    prefix,key,limits=request_config(p)
    entries=json.loads(registry.read_text())
    image=image_for(prefix)
    existing=entries.get(key)
    if existing:
        if not existing.get('managed') or existing.get('retired') or existing.get('os')!=p['os'] or existing.get('days')!=p['days'] or any(existing.get(f)!=v for f,v in limits.items()) or existing['expires']<=time.time(): raise ValueError('conflicting allocation')
        data=inspect(docker,existing['id']); validate(data,existing)
        if data['Id']!=existing['id'] or data['Config']['Labels'].get('acme.cloud.key')!=key: raise ValueError('identity')
        return {'key':key,'expires':existing['expires']}
    # Conservative reservation budget; includes manual registry entries.
    live=[e for e in entries.values() if not e.get('retired')]
    if len(live)>=int(os.environ.get('CLOUD_MAX_INSTANCES','3')) or any(sum(e[f] for e in live)+limits[f]>int(os.environ.get(env,default)) for f,env,default in [('cpuMillicores','CLOUD_MAX_CPU_MILLICORES','2500'),('memoryMiB','CLOUD_MAX_MEMORY_MIB','3072')]): raise ValueError('capacity exhausted')
    expires=int(time.time())+p['days']*86400
    cid=None
    try:
        cid=subprocess.check_output(run_args(docker,key,image,limits,expires),timeout=25,text=True).strip()
        if not re.fullmatch('[0-9a-f]{64}',cid): raise ValueError('container ID')
        data=inspect(docker,cid); validate(data,limits)
        if data['Id']!=cid or data['Image']!=image or data['Config']['Labels'].get('acme.cloud.key')!=key: raise ValueError('identity')
        subprocess.check_call([docker,'exec','--user','1000:1000',cid,'/bin/sh','-c','name=$(id -un) && test -n "$name" && test "$name" != root && test -x /bin/bash && test -x /usr/bin/timeout'],timeout=3,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        entries[key]={**limits,'id':cid,'managed':True,'os':p['os'],'days':p['days'],'expires':expires}
        save_registry(registry,entries)
    except Exception:
        # Do not delete by name: a conflicting container may belong to someone else.
        if cid and re.fullmatch('[0-9a-f]{64}',cid):
            subprocess.run([docker,'rm','-f',cid],timeout=10,check=False,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        raise
    return {'key':key,'expires':expires}

def expire(registry,docker,close):
    entries=json.loads(registry.read_text()); changed=False
    for key,e in entries.items():
        if not e.get('managed') or e.get('retired') or e['expires']>time.time(): continue
        close(key)
        try:
            data=inspect(docker,e['id'])
            if data['Config']['Labels'].get('acme.cloud.key')!=key or data['Id']!=e['id']: continue
            subprocess.check_call([docker,'rm','-f',e['id']],timeout=10,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        except (OSError,subprocess.SubprocessError,ValueError,KeyError): continue
        e['retired']=True; changed=True
    if changed: save_registry(registry,entries)
