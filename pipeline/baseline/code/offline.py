"""Linux only. Require network isolation during local model inference."""
import ctypes as C, errno, os, socket, runpy, sys
lib=C.CDLL("libseccomp.so.2")
lib.seccomp_init.restype=C.c_void_p
ctx=C.c_void_p(lib.seccomp_init(C.c_uint32(0x7fff0000))) # allow except as below
if not ctx: raise RuntimeError("no filter")
for name in [b"socket",b"connect",b"sendto",b"sendmsg",b"sendmmsg",b"bind",b"listen",b"accept",b"accept4"]:
    nr=lib.seccomp_syscall_resolve_name(name)
    if nr<0 or lib.seccomp_rule_add(ctx,0x50000|errno.EPERM,nr,0)!=0:
        raise RuntimeError("missing rule")
if lib.seccomp_load(ctx)!=0: raise RuntimeError("filter unavailable")
lib.seccomp_release(ctx)
try:
    socket.socket(socket.AF_INET,socket.SOCK_STREAM)
except PermissionError: print("Offline enforcement verified. No network sockets.",flush=True)
else: raise RuntimeError("network not blocked")
if len(sys.argv)>1:
    sys.argv=sys.argv[1:]
    runpy.run_path(sys.argv[0],run_name="__main__")
