"""One Windows semaphore shared by all evaluation batches in this workspace."""
from contextlib import contextmanager
import ctypes
from ctypes import wintypes
import hashlib,json,os,sys,time
from pathlib import Path

WORK=Path(__file__).resolve().parent
NAME='Local\\CodexAIValidation-'+hashlib.sha256(str(WORK).casefold().encode()).hexdigest()[:20]


@contextmanager
def slot():
    kernel=ctypes.WinDLL('kernel32',use_last_error=True)
    kernel.CreateSemaphoreW.argtypes=[ctypes.c_void_p,wintypes.LONG,wintypes.LONG,wintypes.LPCWSTR]
    kernel.CreateSemaphoreW.restype=wintypes.HANDLE
    kernel.WaitForSingleObject.argtypes=[wintypes.HANDLE,wintypes.DWORD]
    kernel.ReleaseSemaphore.argtypes=[wintypes.HANDLE,wintypes.LONG,ctypes.c_void_p]
    kernel.CloseHandle.argtypes=[wintypes.HANDLE]
    handle=kernel.CreateSemaphoreW(None,3,3,NAME)
    if not handle:raise ctypes.WinError(ctypes.get_last_error())
    start=time.monotonic();acquired=False
    try:
        if kernel.WaitForSingleObject(handle,300000)!=0:raise TimeoutError('Global concurrency queue')
        acquired=True
        yield round(time.monotonic()-start,3)
    finally:
        if acquired:kernel.ReleaseSemaphore(handle,1,None)
        kernel.CloseHandle(handle)


if __name__=='__main__':
    with slot() as wait:
        start=time.time();time.sleep(.3);end=time.time()
    directory=WORK/'concurrency-proof';directory.mkdir(exist_ok=True)
    (directory/(str(os.getpid())+'.json')).write_text(json.dumps({'start':start,'end':end,'wait_seconds':wait}),encoding='utf-8')
