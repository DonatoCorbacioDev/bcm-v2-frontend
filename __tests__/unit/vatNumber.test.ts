import {
  VAT_NUMBER_INVALID,
  VAT_NUMBER_WRONG_CHECK_DIGIT,
  isValidPostalCode,
  isValidVatNumber,
  nameKey,
  vatKey,
  vatNumberViolation,
} from '@/lib/vatNumber';

describe('vatNumberViolation', () => {
  it('refuses a blank VAT number', () => {
    expect(vatNumberViolation('   ')).toBe(VAT_NUMBER_INVALID);
  });

  it('checks an Italian one: 11 digits, not all zeros, the last matching the others', () => {
    expect(vatNumberViolation('IT 0123 4567 897')).toBeNull();
    expect(vatNumberViolation('01234567890')).toBe(VAT_NUMBER_WRONG_CHECK_DIGIT);
    expect(vatNumberViolation('0123456789')).toBe(VAT_NUMBER_INVALID);
    expect(vatNumberViolation('00000000000')).toBe(VAT_NUMBER_INVALID);
  });

  it('takes a foreign one by its shape: two letters, then 2 to 13 letters or digits', () => {
    expect(vatNumberViolation('de123456789')).toBeNull();
    expect(vatNumberViolation('D1')).toBe(VAT_NUMBER_INVALID);
  });

  it('isValidVatNumber is the same rule as a yes or no', () => {
    expect(isValidVatNumber('IT01234567897')).toBe(true);
    expect(isValidVatNumber('IT01234567890')).toBe(false);
  });
});

describe('isValidPostalCode', () => {
  it('asks five digits in Italy (no country is Italy), anything abroad, nothing when empty', () => {
    expect(isValidPostalCode('', 'IT')).toBe(true);
    expect(isValidPostalCode('70043', undefined)).toBe(true);
    expect(isValidPostalCode('7004', ' it ')).toBe(false);
    expect(isValidPostalCode('SW1A 1AA', 'GB')).toBe(true);
  });
});

describe('vatKey and nameKey', () => {
  it('compare companies as the backend does', () => {
    expect(vatKey('IT 01234567897')).toBe('01234567897');
    expect(vatKey('de123456789')).toBe('DE123456789');
    expect(vatKey(null)).toBeNull();
    expect(nameKey('Rossi S.r.l.')).toBe(nameKey('ROSSI srl'));
    expect(nameKey(undefined)).toBe('');
  });
});
