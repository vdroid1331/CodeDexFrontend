import type { WorkspaceFiles } from "codedex-shared/contracts";

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});

function checksum(bytes: Uint8Array) {
  let sum = 0xffffffff;
  for (const byte of bytes) sum = (sum >>> 8) ^ TABLE[(sum ^ byte) & 0xff];
  return (sum ^ 0xffffffff) >>> 0;
}

/** Numbers of two or four bytes, the smallest byte first. */
function toBytes(...numbers: [value: number, size: 2 | 4][]) {
  const view = new DataView(new ArrayBuffer(numbers.reduce((sum, [, size]) => sum + size, 0)));
  let at = 0;
  for (const [value, size] of numbers) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
}

const VERSION = 20;
const UTF8 = 0x800; // names of files are in UTF-8

/** A ZIP that isn't compressed, which every computer can open. Text is small enough for that. */
export default function toZip(files: WorkspaceFiles, now = new Date()) {
  const encoder = new TextEncoder();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  let at = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = encoder.encode(path);
    const content = encoder.encode(text);
    // The same in front of the file, and in the list at the end
    const facts = toBytes([VERSION, 2], [UTF8, 2], [0, 2], [time, 2], [date, 2], [checksum(content), 4], [content.length, 4], [content.length, 4], [name.length, 2], [0, 2]);
    const before = [toBytes([0x04034b50, 4]), facts, name, content];
    list.push(toBytes([0x02014b50, 4], [VERSION, 2]), facts, toBytes([0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name);
    parts.push(...before);
    at += before.reduce((sum, { length }) => sum + length, 0);
  }
  const count = Object.keys(files).length;
  const size = list.reduce((sum, { length }) => sum + length, 0);
  return new Blob([...parts, ...list, toBytes([0x06054b50, 4], [0, 2], [0, 2], [count, 2], [count, 2], [size, 4], [at, 4], [0, 2])], { type: "application/zip" });
}
