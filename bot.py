"""bot.py — Telegram-бот, открывающий мини-приложение игры «Королевства».

Секреты — в .env рядом с этим файлом:
    BOT_TOKEN=*** от @BotFather
    MINI_APP_URL=https://... HTTPS URL мини-приложения

Запуск: python bot.py
"""

import asyncio
import logging
import os
from pathlib import Path

from aiogram import Bot, Dispatcher
from aiogram.filters import Command, CommandStart
from aiogram.types import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    Message,
    ReplyKeyboardMarkup,
    WebAppInfo,
)

from telegram_net import ResilientSession

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)


def load_env():
    """Мини-парсер .env без внешних зависимостей."""
    env_path = Path(__file__).parent / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())


load_env()
BOT_TOKEN = os.environ.get("BOT_TOKEN", "")
MINI_APP_URL = os.environ.get("MINI_APP_URL", "https://example.com")

GAME_TITLE = "⚔️ Королевства"
GAME_DESC = (
    "MMO-стратегия в духе «Третьего Мира»:\n"
    "строй королевство, добывай ресурсы, нанимай генералов,\n"
    "захватывай оазисы и чужие замки, торгуй на рынке\n"
    "и участвуй в экспедициях за артефактами."
)


def play_button() -> ReplyKeyboardMarkup:
    """Большая кнопка «Играть» (открывает Mini App)."""
    return ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text="🎮 Играть", web_app=WebAppInfo(url=MINI_APP_URL))]],
        resize_keyboard=True,
    )


def play_inline() -> InlineKeyboardMarkup:
    """Инлайн-кнопка для сообщений."""
    return InlineKeyboardMarkup(
        inline_keyboard=[[InlineKeyboardButton(text="🎮 Играть", web_app=WebAppInfo(url=MINI_APP_URL))]]
    )


dp = Dispatcher()


@dp.message(CommandStart())
async def cmd_start(message: Message):
    await message.answer(
        f"{GAME_TITLE} — {GAME_DESC}\n\nЖми «🎮 Играть», чтобы открыть игру.",
        reply_markup=play_button(),
    )


@dp.message(Command("help"))
async def cmd_help(message: Message):
    await message.answer(
        f"{GAME_TITLE}\n\n"
        "Команды:\n"
        "/start — главное меню с кнопкой игры\n"
        "/play — открыть игру\n"
        "/help — эта справка\n\n"
        "Игра сохраняется автоматически (localStorage + Telegram CloudStorage)."
    )


@dp.message(Command("play"))
async def cmd_play(message: Message):
    await message.answer(
        f"{GAME_TITLE} — погнали!",
        reply_markup=play_button(),
    )


async def main():
    if not BOT_TOKEN or BOT_TOKEN.startswith("ВСТАВЬ"):
        raise SystemExit("BOT_TOKEN не задан. Впиши токен в .env.")
    bot = Bot(token=BOT_TOKEN, session=ResilientSession())
    me = await bot.get_me()
    print(f"Бот @{me.username} запущен. Mini App: {MINI_APP_URL}")
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
