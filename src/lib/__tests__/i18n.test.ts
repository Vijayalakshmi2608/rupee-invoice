import { describe, expect, it } from 'vitest';
import { en, ta, translate } from '../i18n';

const placeholders = (template: string): string[] =>
  [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe('i18n', () => {
  it('has a non-empty Tamil string for every English message', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(ta[key], key).toBeTruthy();
      expect(ta[key].trim().length, key).toBeGreaterThan(0);
    }
    expect(Object.keys(ta)).toHaveLength(Object.keys(en).length);
  });

  it('keeps the same interpolation placeholders in both languages', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(placeholders(ta[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it('has Tamil for every value-since-paid and volatility string', () => {
    const keys = [
      'value.eyebrow',
      'value.then',
      'value.now',
      'value.change',
      'value.cannot',
      'value.cannotBody',
      'value.sparklineAria',
      'value.infoOnly',
      'vol.title',
      'vol.moved',
      'vol.week',
      'vol.suggest',
      'vol.calm',
      'vol.unavailable',
      'vol.buffer',
      'vol.bufferHint',
      'vol.bufferPercent',
      'vol.bufferValue',
      'pay.billAmount',
      'pay.bufferLine',
      'pay.payTotal',
      'receipt.bufferLine',
      'receipt.quotedTotal',
    ] as const;

    for (const key of keys) {
      expect(ta[key], key).toBeTruthy();
      // A pure number format (“{percent}%”) has no words to translate.
      if (key !== 'vol.bufferPercent') {
        // Tamil text, not an English placeholder left behind.
        expect(/[\u0B80-\u0BFF]/.test(ta[key]), key).toBe(true);
      }
      expect(placeholders(ta[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it('interpolates variables and leaves unknown names untouched', () => {
    expect(translate('en', 'billing.due', { date: '1 Jan' })).toBe('Due 1 Jan');
    expect(translate('ta', 'billing.due', { date: '1 Jan' })).toBe('தேதி 1 Jan');
    expect(translate('en', 'billing.due')).toBe('Due {date}');
    expect(translate('ta', 'billing.due', { other: 1 })).toBe('தேதி {date}');
  });
});
