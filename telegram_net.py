"""telegram_net.py — устойчивый транспорт Telegram API для aiogram (по образцу Hermes).

Повторяет схему plugins/platforms/telegram/telegram_network.py из Hermes Agent:

1. Кастомный aiohttp-resolver: для api.telegram.org сначала отдаёт известные
   рабочие IPv4-литералы (seed-IP), затем A-записи, найденные через DoH
   (Google + Cloudflare DNS-over-HTTPS), и лишь в конце — системный резолвер.
2. Host и TLS SNI остаются api.telegram.org (aiohttp берёт server_hostname из URL),
   а TCP-соединение идёт напрямую к IP-литералу — классический обход
   отравленного/чёрнодырочного DNS.
3. Коннектор aiohttp сам перебирает адреса по очереди: при ClientConnectorError /
   ConnectTimeout переходит к следующему IP (цикл `while addr_infos` в
   TCPConnector._create_direct_connection).
4. socket_factory включает TCP keepalive (30s idle / 10s interval / 3 probe):
   на Windows без него полуоткрытый long-poll сокет может висеть вечно
   (у Hermes это issue #87057).
5. family=AF_INET — IPv6-адреса исключаются полностью: чёрнодырочный AAAA
   не сможет подвесить соединение (у Hermes issue #87015).

Использование:
    from telegram_net import ResilientSession
    bot = Bot(token=BOT_TOKEN, session=ResilientSession())
"""

from __future__ import annotations

import json
import logging
import socket
import time
from typing import Any

import aiohttp
from aiogram.client.session.aiohttp import AiohttpSession
from aiohttp.resolver import ThreadedResolver

try:
    from aiohttp.abc import ResolveResult
except ImportError:  # старые aiohttp
    ResolveResult = dict  # type: ignore[misc,assignment]

logger = logging.getLogger(__name__)

API_HOST = "api.telegram.org"

# Последние рубежи: официальные IP Bot API (подсеть 149.154.160.0/20).
# Те же seed-IP, что использует Hermes.
SEED_IPS: list[str] = ["149.154.166.110", "149.154.167.220"]

# DoH-провайдеры: discovers Telegram API IPs когда системный резолвер
# недостоверен. Ограничены по времени, чтобы не задерживать connect().
_DOH_TIMEOUT = 4.0
_DOH_MAX_BODY = 64 * 1024
_DOH_PROVIDERS: list[tuple[str, dict[str, str]]] = [
    ("https://dns.google/resolve?name=api.telegram.org&type=A", {}),
    ("https://cloudflare-dns.com/dns-query?name=api.telegram.org&type=A", {"Accept": "application/dns-json"}),
]
_DOH_TTL_S = 300.0


# ---------------------------------------------------------------------------
# TCP keepalive
# ---------------------------------------------------------------------------

_KEEPALIVE_IDLE_S = 30
_KEEPALIVE_INTERVAL_S = 10
_KEEPALIVE_COUNT = 3


def keepalive_socket_factory(addr_info: tuple[Any, ...]) -> socket.socket:
    """SocketFactoryType для aiohttp TCPConnector: сокет + TCP keepalive.

    Windows: SIO_KEEPALIVE_VALS (onoff, time_ms, interval_ms).
    POSIX:   TCP_KEEPIDLE / TCP_KEEPINTVL / TCP_KEEPCNT.
    """
    family, type_, proto = addr_info[0], addr_info[1], addr_info[2]
    sock = socket.socket(family=family, type=type_, proto=proto)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)

    if hasattr(socket, "SIO_KEEPALIVE_VALS"):  # Windows
        try:
            sock.ioctl(
                socket.SIO_KEEPALIVE_VALS,
                (1, _KEEPALIVE_IDLE_S * 1000, _KEEPALIVE_INTERVAL_S * 1000),
            )
        except OSError:
            pass
    for name, value in (
        ("TCP_KEEPIDLE", _KEEPALIVE_IDLE_S),
        ("TCP_KEEPINTVL", _KEEPALIVE_INTERVAL_S),
        ("TCP_KEEPCNT", _KEEPALIVE_COUNT),
    ):
        opt = getattr(socket, name, None)
        if opt is not None:
            try:
                sock.setsockopt(socket.IPPROTO_TCP, opt, value)
            except OSError:
                pass
    return sock


# ---------------------------------------------------------------------------
# DoH-обнаружение IP
# ---------------------------------------------------------------------------

async def _doh_fetch(url: str, headers: dict[str, str]) -> list[str]:
    """Один DoH-запрос: вернуть IPv4-адреса из A-записей (или [])."""
    timeout = aiohttp.ClientTimeout(total=_DOH_TIMEOUT)
    async with aiohttp.ClientSession(timeout=timeout) as session:
        async with session.get(url, headers=headers) as resp:
            if resp.status != 200:
                return []
            body = await resp.text()
            if len(body) > _DOH_MAX_BODY:
                return []
            try:
                data = json.loads(body)
            except ValueError:
                return []
    answers = data.get("Answer") or []
    return [
        a["data"]
        for a in answers
        if a.get("type") == 1  # A-запись
        and isinstance(a.get("data"), str)
        and ":" not in a["data"]
    ]


# ---------------------------------------------------------------------------
# Резолвер
# ---------------------------------------------------------------------------

class TelegramResolver:
    """AbstractResolver: seed-IP → DoH → системный резолвер (IPv4 только)."""

    def __init__(self) -> None:
        self._system = ThreadedResolver()
        self._doh_ips: list[str] = []
        self._doh_until: float = 0.0

    async def _refresh_doh(self) -> list[str]:
        now = time.monotonic()
        if now < self._doh_until:
            return self._doh_ips
        ips: list[str] = []
        for url, headers in _DOH_PROVIDERS:
            try:
                ips.extend(await _doh_fetch(url, headers))
            except Exception as exc:  # DoH может быть заблокирован — это не фатально
                logger.info("[telegram_net] DoH %s failed: %r", url.split("/")[2], exc)
        # дедупликация с сохранением порядка
        seen: set[str] = set()
        self._doh_ips = [ip for ip in ips if not (ip in seen or seen.add(ip))]
        self._doh_until = now + _DOH_TTL_S
        logger.info("[telegram_net] DoH discovered %d IP(s): %s", len(self._doh_ips), self._doh_ips)
        return self._doh_ips

    async def resolve(
        self,
        host: str,
        port: int = 0,
        family: socket.AddressFamily = socket.AF_INET,
    ) -> list[ResolveResult]:
        if host != API_HOST:
            # Любой другой хост — обычным системным резолвером.
            return await self._system.resolve(host, port, family)

        ips: list[str] = list(SEED_IPS)
        ips.extend(await self._refresh_doh())

        # Системный резолвер — последним (может отдавать чёрнодырочные адреса).
        try:
            records = await self._system.resolve(host, port, family)
            ips.extend(r["host"] for r in records if ":" not in str(r["host"]))
        except OSError as exc:
            logger.info("[telegram_net] system resolver failed: %r", exc)

        seen: set[str] = set()
        ordered = [ip for ip in ips if ip and not (ip in seen or seen.add(ip))]
        return [
            ResolveResult(
                hostname=host,
                host=ip,
                port=port,
                family=socket.AF_INET,
                proto=socket.IPPROTO_TCP,
                flags=0,
            )
            for ip in ordered
        ]

    async def close(self) -> None:
        await self._system.close()


# ---------------------------------------------------------------------------
# Сессия aiogram
# ---------------------------------------------------------------------------

class ResilientSession(AiohttpSession):
    """AiohttpSession с Hermes-схемой подключения к Telegram API.

    Отличия от дефолта:
      - resolver: seed-IP → DoH → системный (IPv4-литералы первыми);
      - socket_factory: TCP keepalive 30/10/3;
      - family=AF_INET (никакого IPv6);
      - ttl_dns_cache=300 (свежее переобнаружение IP).
    """

    def __init__(self, **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self._connector_init["resolver"] = TelegramResolver()
        self._connector_init["socket_factory"] = keepalive_socket_factory
        self._connector_init["family"] = socket.AF_INET
        self._connector_init["ttl_dns_cache"] = 300