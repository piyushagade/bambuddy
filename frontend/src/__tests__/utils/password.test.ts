import { describe, it, expect } from 'vitest';
import { checkPasswordComplexity } from '../../utils/password';

describe('checkPasswordComplexity', () => {
  it('rejects passwords shorter than 8 characters', () => {
    expect(checkPasswordComplexity('Ab1!def')).toBe('tooShort');
    expect(checkPasswordComplexity('')).toBe('tooShort');
  });

  it('accepts any password with at least 8 characters', () => {
    expect(checkPasswordComplexity('abcdefgh')).toBeNull();
    expect(checkPasswordComplexity('12345678')).toBeNull();
    expect(checkPasswordComplexity('Aa1!aaaa')).toBeNull();
    expect(checkPasswordComplexity('Aa1!Aa1!Aa1!')).toBeNull();
  });
});
