/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

/**
 * The shape of a VAT number (Partita IVA), the same rule as the backend's
 * VatNumbers: an Italian one, with or without "IT", has 11 digits and a
 * valid check digit (the Agenzia delle Entrate's Luhn scheme); a foreign one
 * is two letters and 2 to 13 letters or digits.
 */
export const VAT_NUMBER_INVALID =
  "Partita IVA non valida: una partita IVA italiana ha 11 cifre (es. IT01234567897), una estera inizia con la sigla del paese";

export const VAT_NUMBER_WRONG_CHECK_DIGIT =
  "Questa partita IVA non esiste: controlla di averla copiata giusta (l'ultima cifra non corrisponde alle altre)";

/** The last of an Italian VAT number's 11 digits checks the other ten (Luhn: every second digit doubled). */
function checkDigitMatches(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    let d = Number(digits[i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[10]);
}

/** Why a VAT number is refused, or null when it is well formed (blank is refused). */
export function vatNumberViolation(raw: string): string | null {
  const vat = raw.replace(/\s+/g, "").toUpperCase();
  if (vat === "") return VAT_NUMBER_INVALID;
  if (/^(IT)?\d+$/.test(vat)) {
    const digits = vat.startsWith("IT") ? vat.slice(2) : vat;
    if (digits.length !== 11 || /^0+$/.test(digits)) return VAT_NUMBER_INVALID;
    return checkDigitMatches(digits) ? null : VAT_NUMBER_WRONG_CHECK_DIGIT;
  }
  return /^[A-Z]{2}[A-Z0-9]{2,13}$/.test(vat) ? null : VAT_NUMBER_INVALID;
}

export function isValidVatNumber(raw: string): boolean {
  return vatNumberViolation(raw) === null;
}

/** An Italian CAP (country empty or IT) has five digits; abroad, any format. */
export const POSTAL_CODE_INVALID = "Il CAP italiano ha 5 cifre (es. 70043)";

export function isValidPostalCode(postalCode: string, country: string | undefined): boolean {
  const cap = postalCode.trim();
  if (cap === "") return true;
  const c = (country ?? "").trim().toUpperCase();
  return (c !== "" && c !== "IT") || /^\d{5}$/.test(cap);
}

/**
 * A VAT number as BCM compares it, the same rule as the backend
 * (CounterpartyService.vatKey): no spaces, upper case, "IT" dropped from an
 * Italian one, so "IT01234567890" and "0123 4567 890" are one company.
 * Null when blank.
 */
export function vatKey(raw: string | null | undefined): string | null {
  const normalized = (raw ?? "").replace(/\s+/g, "").toUpperCase();
  if (normalized === "") return null;
  return /^IT\d{11}$/.test(normalized) ? normalized.slice(2) : normalized;
}

/** A company name as compared for a "same name" warning: case, spaces and punctuation aside. */
export function nameKey(raw: string | null | undefined): string {
  return (raw ?? "").toLocaleLowerCase("it").replace(/[^\p{L}\p{N}]+/gu, "");
}
