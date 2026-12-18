from fastapi import APIRouter
import psutil
import socket

router = APIRouter()

@router.get("/interfaces")
def list_interfaces():
    addrs = psutil.net_if_addrs()
    stats = psutil.net_if_stats()
    items = []
    for name, addr_list in addrs.items():
        st = stats.get(name)
        items.append({
            "name": name,
            "is_up": bool(st.isup) if st else False,
            "speed_mbps": st.speed if st else None,
            "mtu": st.mtu if st else None,
            "addresses": [
                {
                    "family": "ipv4" if a.family == socket.AF_INET else "ipv6" if a.family == socket.AF_INET6 else str(a.family),
                    "address": a.address,
                    "netmask": a.netmask,
                } for a in addr_list
            ]
        })
    return {"interfaces": items}
