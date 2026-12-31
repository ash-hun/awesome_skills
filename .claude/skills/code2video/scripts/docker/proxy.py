"""The only way out of the model container: HTTPS tunnels (CONNECT) to the hosts named on the command line, port 443.

    proxy.py HOST [HOST ...]       listens on 0.0.0.0:3128; one log line per request, never any content
"""
import socket
import sys
import threading

ALLOW = {h.lower() for h in sys.argv[1:]}


def pump(a, b):
    try:
        while data := a.recv(65536):
            b.sendall(data)
    except OSError:
        pass
    finally:
        for s in (a, b):
            try:
                s.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass


def serve(c):
    up = None
    try:
        c.settimeout(30)
        head = b''
        while b'\r\n\r\n' not in head:
            part = c.recv(4096)
            if not part or len(head) > 65536:
                return
            head += part
        head, rest = head.split(b'\r\n\r\n', 1)
        method, target = head.split(b'\r\n', 1)[0].decode('latin-1').split()[:2]
        host, _, port = target.rpartition(':')
        if method != 'CONNECT' or host.lower() not in ALLOW or port != '443':
            print('DENY ', method, target[:120] if method == 'CONNECT' else target.split('?')[0][:120], flush=True)
            c.sendall(b'HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')
            return
        up = socket.create_connection((host, 443), 20)
        print('ALLOW', target, flush=True)
        c.sendall(b'HTTP/1.1 200 Connection established\r\n\r\n')
        if rest:
            up.sendall(rest)
        c.settimeout(None)
        up.settimeout(None)
        t = threading.Thread(target=pump, args=(up, c), daemon=True)
        t.start()
        pump(c, up)
        t.join()
    except (OSError, ValueError) as e:
        print('ERROR', type(e).__name__, flush=True)
    finally:
        for s in (c, up):
            if s:
                s.close()


srv = socket.create_server(('0.0.0.0', 3128), backlog=128)
print('proxy ready:', ' '.join(sorted(ALLOW)), flush=True)
while True:
    threading.Thread(target=serve, args=(srv.accept()[0],), daemon=True).start()
