/** Such as "1048576", "1,048,576", "10,00,000" or "-2.5". Null if it is none. */
export default function parseNumber(text: string): number | null {
  const plain = text.trim().replace(/−/g, "-");
  const isGrouped = /^[-+]?\d{1,3}(,\d{2,3})*,\d{3}(\.\d+)?$/.test(plain);
  const value = isGrouped ? plain.replace(/,/g, "") : plain;
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(value) && Number.isFinite(Number(value)) ? Number(value) : null;
}
