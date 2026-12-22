import { describe, it, expect, vi, beforeEach } from 'vitest';
const { handleUpdate } = require('../../../bot/handler');
const { notifyChatActivity } = require('../../../utils/telegram');
const ProdukModel = require('../../../models/produkModel');

describe('bot/handler.js & utils/telegram.js', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.TELEGRAM_BOT_TOKEN = 'test-token';
    process.env.TELEGRAM_CHAT_ID = '999';
  });

  it('membalas command /start dengan daftar command yang tersedia', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 1 } }),
    });

    await handleUpdate({ message: { text: '/start', chat: { id: 123 } } });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.chat_id).toBe('123');
    expect(body.text).toContain('/katalog');
  });

  it('menolak command /katalog dari non-admin', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 2 } }),
    });

    await handleUpdate({ message: { text: '/katalog', chat: { id: 123 } } });

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.text).toContain('Akses ditolak');
  });

  it('mengirim daftar katalog untuk admin', async () => {
    vi.spyOn(ProdukModel, 'getAll').mockResolvedValue([{ nama: 'Modul Zakat', stok: 10 }]);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 3 } }),
    });

    await handleUpdate({ message: { text: '/katalog', chat: { id: 999 } } });

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.text).toContain('Modul Zakat');
  });

  it('notifyChatActivity mengembalikan false jika TELEGRAM_CHAT_ID belum diset', async () => {
    delete process.env.TELEGRAM_CHAT_ID;
    expect(await notifyChatActivity()).toBe(false);
  });
});
