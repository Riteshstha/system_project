#!/usr/bin/env python3
"""Private, single-command lab gateway; run ONLY on a separate compute VM."""
import hmac
import json
import os
import re
import selectors
import subprocess
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import terminal
import provision

DOCKER = '/usr/bin/docker'
REGISTRY = Path(os.environ.get('CLOUD_REGISTRY', '/etc/acme-compute/instances.json'))
TOKEN = os.environ.get('CLOUD_BROKER_TOKEN', '')
MAX_OUTPUT = 32768


def validate(data, config):
    h = data['HostConfig']
    if not data['State']['Running'] or h.get('Runtime') != 'runsc':
        raise ValueError('sandbox unavailable')
    if h.get('NetworkMode') != 'none' or h.get('Privileged') or not h.get('ReadonlyRootfs'):
        raise ValueError('unsafe isolation')
    if h.get('PidMode','') not in ('', 'private') or h.get('IpcMode') != 'private' or h.get('UTSMode','') not in ('', 'private') or h.get('CgroupnsMode') != 'private':
        raise ValueError('unsafe namespaces')
    if h.get('Binds') or h.get('Mounts') or h.get('VolumesFrom') or h.get('Devices') or h.get('DeviceRequests') or h.get('CapAdd') or h.get('PortBindings') or h.get('PublishAllPorts') or h.get('ExtraHosts'):
        raise ValueError('unsafe host access')
    if 'ALL' not in (h.get('CapDrop') or []) or 'no-new-privileges' not in [s.split(':')[0].split('=')[0] for s in h.get('SecurityOpt') or []]:
        raise ValueError('unsafe privileges')
    if any('unconfined' in s for s in h.get('SecurityOpt') or []):
        raise ValueError('unsafe security profile')
    if data['Config'].get('User') != '1000:1000' or data['Config'].get('WorkingDir') != '/workspace':
        raise ValueError('unsafe user')
    if any(m.get('Type') != 'tmpfs' or m.get('Destination') not in ('/tmp','/workspace') for m in data.get('Mounts', [])):
        raise ValueError('unexpected mounts')
    cpu, mem, workspace = (config[k] for k in ('cpuMillicores','memoryMiB','workspaceMiB'))
    if not all(type(v) is int for v in (cpu,mem,workspace)) or not (250<=cpu<=8000 and 128<=mem<=16384 and 16<=workspace<=2048):
        raise ValueError('invalid limits')
    if h.get('NanoCpus') != cpu*1000000 or h.get('Memory') != mem*1048576 or h.get('MemorySwap') != h.get('Memory') or not 1<=int(h.get('PidsLimit') or 0)<=64 or h.get('ShmSize',0)>16*1048576:
        raise ValueError('resource limit mismatch')
    if h.get('CpuQuota',0)>0 or h.get('CpuPeriod',0)>0 or h.get('CpusetCpus'):
        raise ValueError('unexpected CPU settings')
    tmpfs=h.get('Tmpfs') or {}
    if set(tmpfs)!= {'/tmp','/workspace'}:
        raise ValueError('unexpected workspace')
    for path, size in (('/tmp',16),('/workspace',workspace)):
        opts=set(tmpfs[path].split(','))
        if opts != {'rw','nosuid','nodev','noexec',f'size={size}m','uid=1000','gid=1000','mode=0700'}:
            raise ValueError('workspace limit mismatch')
    if data['Config'].get('Labels',{}).get('acme.cloud.lab')!='true':
        raise ValueError('not a lab instance')


def run_command(cid, command):
    # No host shell; the untrusted command is a single argv element inside the sandbox.
    args=[DOCKER,'exec','--user','1000:1000','--workdir','/workspace',cid,'/usr/bin/timeout','--signal=KILL','8s','/bin/sh','-c',command]
    with subprocess.Popen(args,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.STDOUT) as proc:
        deadline=time.monotonic()+10
        output=bytearray(); truncated=False
        with selectors.DefaultSelector() as sel:
            sel.register(proc.stdout,selectors.EVENT_READ)
            while time.monotonic()<deadline:
                if not sel.select(max(0,deadline-time.monotonic())): break
                chunk=os.read(proc.stdout.fileno(),8192)
                if not chunk: break
                room=MAX_OUTPUT-len(output)
                output.extend(chunk[:room]); truncated |= len(chunk)>room
        if proc.poll() is None:
            try: proc.wait(timeout=max(0.01,deadline-time.monotonic()))
            except subprocess.TimeoutExpired: proc.kill(); proc.wait(); truncated=True
        text=output.decode('utf-8','replace')
        if truncated: text+='\n[output truncated or gateway deadline reached]'
        return {'output':text,'exitCode':proc.returncode}


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup(); self.connection.settimeout(5)
    def log_message(self, *_): pass
    def reply(self, status, data):
        content=json.dumps(data).encode(); self.send_response(status); self.send_header('Content-Type','application/json'); self.send_header('Cache-Control','no-store'); self.send_header('Content-Length',str(len(content))); self.end_headers(); self.wfile.write(content)
    def do_POST(self):
        if self.path!='/command' or not hmac.compare_digest(self.headers.get('Authorization',''), 'Bearer '+TOKEN):
            return self.reply(403,{'error':'Forbidden'})
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 1<=size<=8192: raise ValueError('size')
            payload=json.loads(self.rfile.read(size)); key=payload['key']; command=payload.get('command')
            if payload.get('operation') == 'provision':
                return self.reply(200,provision.provision(payload,REGISTRY,DOCKER,validate))
            interactive='terminal' in payload
            if not isinstance(key,str) or not re.fullmatch(r'[a-z0-9][a-z0-9-]{7,63}',key) or (not interactive and (not isinstance(command,str) or not 1<=len(command)<=2048 or '\x00' in command)): raise ValueError('input')
            entry=json.loads(REGISTRY.read_text())[key]; cid=entry['id']
            if entry.get('managed') and (entry.get('retired') or entry['expires']<=time.time() or not provision.enabled()): raise ValueError('managed instance unavailable')
            if not re.fullmatch('[0-9a-f]{64}',cid) or any(payload[k]!=entry[k] for k in ('cpuMillicores','memoryMiB','workspaceMiB')): raise ValueError('registry')
            data=json.loads(subprocess.check_output([DOCKER,'inspect','--type','container',cid],timeout=2))[0]
            if data['Id']!=cid or data['Config'].get('Labels',{}).get('acme.cloud.key')!=key: raise ValueError('identity')
            validate(data,entry)
            if interactive:
                if key != os.environ.get('CLOUD_TERMINAL_TEST_INSTANCE') and not (entry.get('managed') and provision.enabled()):
                    raise ValueError('interactive pilot disabled')
                result=terminal.exchange(key,cid,payload,DOCKER)
            else:
                result=run_command(cid,command)
        except (ValueError,KeyError,TypeError,OSError,subprocess.SubprocessError,IndexError):
            return self.reply(409,{'error':'Instance unavailable or policy check failed'})
        return self.reply(200,result)


class LabServer(HTTPServer):
    last_expiry = 0
    def service_actions(self):
        terminal.reap()
        if time.monotonic()-self.last_expiry >= 30:
            self.last_expiry=time.monotonic()
            try: provision.expire(REGISTRY,DOCKER,terminal.close)
            except (OSError,ValueError,KeyError,TypeError,subprocess.SubprocessError): pass


if __name__=='__main__':
    if len(TOKEN)<32: raise SystemExit('Set a strong CLOUD_BROKER_TOKEN')
    # TLS must be terminated by a dedicated reverse proxy with firewall restrictions.
    LabServer(('127.0.0.1',8765),Handler).serve_forever()
