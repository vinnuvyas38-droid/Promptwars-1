import { describe, expect, it, vi } from 'vitest';
import { cn, formatTimeAgo, riskColor, sanitizeText } from '../lib/utils';
import { exportToCsv } from '../lib/exportCsv';
import { t } from '../i18n/translations';

describe('Client Utilities', () => {
  it('riskColor maps risk thresholds to emerald, amber, and rose', () => {
    expect(riskColor(15)).toBe('#10b981');
    expect(riskColor(45)).toBe('#f59e0b');
    expect(riskColor(80)).toBe('#f43f5e');
  });

  it('sanitizeText strips angle brackets and control characters', () => {
    expect(sanitizeText('  <script>alert(1)</script>\u0007hello  ')).toBe('scriptalert(1)/scripthello');
  });

  it('cn merges Tailwind classes cleanly', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });

  it('formatTimeAgo formats recent timestamps', () => {
    const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
    expect(formatTimeAgo(fiveMinsAgo)).toBe('5m ago');
  });

  it('t returns localized strings for en, hi, and kn', () => {
    expect(t('en', 'nav.orders')).toBe('Orders');
    expect(t('hi', 'nav.orders')).toBe('आदेश बोर्ड');
    expect(t('kn', 'nav.orders')).toBe('ಆರ್ಡರ್‌ಗಳು');
  });

  it('exportToCsv triggers a CSV file download', () => {
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    globalThis.URL.createObjectURL = createObjectURL;
    globalThis.URL.revokeObjectURL = revokeObjectURL;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    exportToCsv('test.csv', [{ id: 'ORD-1', note: 'hello, world' }]);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });
});

