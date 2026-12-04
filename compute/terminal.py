"""Bounded interactive PTY pilot. Only for trusted operator test accounts."""
import base64
import errno
import fcntl
import os
import pty
import select
import struct
import subprocess
import termios
import time

LEASE = 12
LIFETIME = 300
SESSIONS = {}


def close(key):
    s = SESSIONS.pop(key, None)
    if s is None:
        return
    os.close(s['fd'])
    if s['proc'].poll() is None:
        s['proc'].terminate()
        try:
            s['proc'].wait(timeout=.3)
        except subprocess.TimeoutExpired:
            s['proc'].kill()
            s['proc'].wait(timeout=1)


def reap():
    now = time.monotonic()
    for key, s in list(SESSIONS.items()):
        if now >= min(s['lease'], s['end']):
            close(key)


def resize(fd, rows, cols):
    if type(rows) is not int or type(cols) is not int or not 5 <= rows <= 120 or not 20 <= cols <= 300:
        raise ValueError('size')
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', rows, cols, 0, 0))


def exchange(key, cid, payload, docker):
    reap()
    owner = payload['owner']
    action = payload['terminal']
    if not isinstance(owner, str) or len(owner) != 64 or action not in ('open', 'poll', 'close'):
        raise ValueError('terminal request')
    s = SESSIONS.get(key)
    if s and (s['owner'] != owner or s['cid'] != cid):
        raise ValueError('terminal busy')
    if action == 'close':
        close(key)
        return {'closed': True, 'output': ''}
    data = base64.b64decode(payload.get('input', ''), validate=True)
    if len(data) > 2048:
        raise ValueError('input too long')
    if action == 'open':
        if s:
            close(key)
        master, slave = pty.openpty()
        try:
            resize(slave, payload['rows'], payload['cols'])
            proc = subprocess.Popen([docker, 'exec', '-it', '--user', '1000:1000', '--workdir', '/workspace', '-e', 'TERM=xterm-256color', '-e', 'HOME=/workspace', '-e', 'PS1=\\u@\\h:\\w\\$ ', cid, '/usr/bin/timeout', '--foreground', '--signal=KILL', '300s', '/bin/bash', '--noprofile', '--norc', '-i'], stdin=slave, stdout=slave, stderr=slave, start_new_session=True)
        except Exception:
            os.close(master)
            raise
        finally:
            os.close(slave)
        os.set_blocking(master, False)
        now = time.monotonic()
        s = SESSIONS[key] = {'fd': master, 'proc': proc, 'owner': owner, 'cid': cid, 'lease': now + LEASE, 'end': now + LIFETIME}
    if not s:
        return {'closed': True, 'output': ''}
    fd = s['fd']
    resize(fd, payload['rows'], payload['cols'])
    written = 0
    if data:
        try:
            written = os.write(fd, data)
        except BlockingIOError:
            pass
    out = bytearray()
    ended = False
    while len(out) < 16384 and select.select([fd], [], [], 0)[0]:
        try:
            chunk = os.read(fd, min(4096, 16384-len(out)))
        except OSError as e:
            if e.errno == errno.EIO:
                ended = True
                break
            raise
        if not chunk:
            ended = True
            break
        out.extend(chunk)
    s['lease'] = time.monotonic() + LEASE
    if ended or s['proc'].poll() is not None:
        close(key)
        ended = True
    return {'closed': ended, 'output': base64.b64encode(out).decode('ascii'), 'written': written}
