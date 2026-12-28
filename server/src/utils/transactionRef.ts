import crypto from "crypto";

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const REF_RANDOM_LENGTH = 8;

/**
 * Generates a unique, human-readable transaction reference with the SAHBA prefix.
 * Example: SAHBA-261228-7K9M4P2X
 */
export function generateTransactionRef(date: Date = new Date()): string {
  const yy = String(date.getUTCFullYear()).slice(-2);
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");

  let suffix = "";
  for (let i = 0; i < REF_RANDOM_LENGTH; i++) {
    suffix += REF_ALPHABET[crypto.randomInt(0, REF_ALPHABET.length)];
  }

  return `SAHBA-${yy}${mm}${dd}-${suffix}`;
}
