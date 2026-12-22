import { describe, expect, it } from 'vite-plus/test';
import { flipSign, parseField } from './units';

describe('parseField', () => {
  it('keeps empty apart from 0', () => {
    expect(parseField('', 'm')).toEqual({ state: 'empty' });
    expect(parseField('  ', 'deg')).toEqual({ state: 'empty' });
    expect(parseField('0', 'm')).toEqual({ state: 'ok', value: 0 });
  });

  it('reads a comma or a point', () => {
    expect(parseField('3,456', 'm')).toEqual({ state: 'ok', value: 3456 });
    expect(parseField('3.', 'm')).toEqual({ state: 'ok', value: 3000 });
    expect(parseField(',5', 'cm')).toEqual({ state: 'ok', value: 5 });
    expect(parseField('22,5', 'deg')).toEqual({ state: 'ok', value: 22.5 });
  });

  it('takes a minus sign only where it makes sense', () => {
    expect(parseField('-0,2', 'm', { negative: true })).toEqual({ state: 'ok', value: -200 });
    expect(parseField('-0,2', 'm')).toEqual({ state: 'invalid' });
    expect(parseField('-', 'm')).toEqual({ state: 'invalid' });
  });

  it('waits for the rest of a number', () => {
    expect(parseField('-', 'm', { negative: true })).toEqual({ state: 'partial' });
    expect(parseField(',', 'm')).toEqual({ state: 'partial' });
    expect(parseField('-.', 'm', { negative: true })).toEqual({ state: 'partial' });
  });

  it('refuses text and values out of range', () => {
    expect(parseField('3m', 'm')).toEqual({ state: 'invalid' });
    expect(parseField('1.2.3', 'm')).toEqual({ state: 'invalid' });
    expect(parseField('13', 'num', { min: 1, max: 12 })).toEqual({ state: 'invalid' });
    expect(parseField('4', 'm', { max: 3999 })).toEqual({ state: 'invalid' });
  });
});

describe('flipSign', () => {
  it('goes back and forth', () => {
    expect(flipSign('0.2')).toBe('-0.2');
    expect(flipSign('-0.2')).toBe('0.2');
    expect(flipSign('')).toBe('-');
    expect(flipSign('-')).toBe('');
  });
});
