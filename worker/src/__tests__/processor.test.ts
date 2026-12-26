import { describe, expect, it } from 'vitest';
import { buildTelegramMessage, computeEtaMinutes, escapeHtml, formatRupiah } from '../processor';

describe('ETA rule', () => {
  it('uses the longest prep time when the kitchen is empty', () => {
    expect(computeEtaMinutes(10, 0)).toBe(10);
    expect(computeEtaMinutes(3, 0)).toBe(5); // never below 5 minutes
  });

  it('adds 2 minutes per order still ahead and clamps at 45', () => {
    expect(computeEtaMinutes(10, 1)).toBe(12);
    expect(computeEtaMinutes(10, 3)).toBe(16);
    expect(computeEtaMinutes(12, 5)).toBe(22);
    expect(computeEtaMinutes(40, 10)).toBe(45); // capped
    expect(computeEtaMinutes(10, -4)).toBe(10); // negative input is ignored
  });
});

describe('notification formatting', () => {
  it('formats Rupiah amounts with thousand separators', () => {
    expect(formatRupiah(18000)).toBe('Rp 18.000');
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000');
    expect(formatRupiah(0)).toBe('Rp 0');
  });

  it('escapes HTML so customer names cannot break Telegram markup', () => {
    expect(escapeHtml('<b>Alya & Co</b>')).toBe('&lt;b&gt;Alya &amp; Co&lt;/b&gt;');
  });

  it('builds an HTML Telegram alert with items, total, ETA and escaped note', () => {
    const text = buildTelegramMessage({
      orderCode: 'K5-7Q2M',
      customerName: 'Alya <Putri>',
      orderType: 'pickup',
      note: 'Less spicy & no onions',
      total: 43000,
      etaMinutes: 12,
      items: [
        { name: 'Mie Aceh Daging', quantity: 2 },
        { name: 'Es Teh Tarik', quantity: 1 },
      ],
    });
    expect(text).toContain('<b>New order K5-7Q2M</b>');
    expect(text).toContain('Alya &lt;Putri&gt; · Pickup');
    expect(text).toContain('• 2× Mie Aceh Daging');
    expect(text).toContain('• 1× Es Teh Tarik');
    expect(text).toContain('Total: <b>Rp 43.000</b>');
    expect(text).toContain('Estimated ready in <b>12 min</b>');
    expect(text).toContain('Note: Less spicy &amp; no onions');
  });

  it('omits the note line when there is no note and truncates very long messages', () => {
    const base = buildTelegramMessage({
      orderCode: 'K5-9XK4',
      customerName: 'Rizky',
      orderType: 'dine_in',
      note: '   ',
      total: 20000,
      etaMinutes: 12,
      items: [{ name: 'Ayam Tangkap', quantity: 1 }],
    });
    expect(base).not.toContain('Note:');
    expect(base).toContain('Dine-in');

    const long = buildTelegramMessage(
      {
        orderCode: 'K5-3HTR',
        customerName: 'Long Note',
        orderType: 'pickup',
        note: 'x'.repeat(500),
        total: 10000,
        etaMinutes: 8,
        items: [{ name: 'Kentang Goreng', quantity: 1 }],
      },
      120
    );
    expect(long.length).toBeLessThanOrEqual(120);
    expect(long.endsWith('…')).toBe(true);
  });
});
