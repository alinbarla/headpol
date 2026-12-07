// Run: node --test lib/chat/photo.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error -- node needs the extension; the app imports this file without one
import { detectImageType, fitWithin, isPhotoPathFor, photoPath, typeFromPath } from "./photo.ts";

const pad = (head: number[], total = 24) => Uint8Array.from([...head, ...new Array(total - head.length).fill(0)]);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

test("detectImageType reads magic bytes", () => {
  assert.equal(detectImageType(pad([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(detectImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(detectImageType(Uint8Array.from([...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WEBP"), 0])), "image/webp");
});

test("detectImageType refuses everything else", () => {
  assert.equal(detectImageType(pad([])), null);
  assert.equal(detectImageType(Uint8Array.from(ascii("<svg xmlns='http://www.w3.org/2000/svg'/>"))), null);
  assert.equal(detectImageType(Uint8Array.from(ascii("GIF89a......................"))), null);
  assert.equal(detectImageType(Uint8Array.from(ascii("%PDF-1.7 ................."))), null);
  assert.equal(detectImageType(Uint8Array.from([...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WAVE"), 0])), null);
  assert.equal(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff])), null, "too short");
  assert.equal(detectImageType(new Uint8Array(0)), null);
});

const CHAT = "A".repeat(22);
const FILE = "123e4567-e89b-42d3-a456-426614174000";

test("photoPath builds one folder per chat", () => {
  assert.equal(photoPath(CHAT, FILE, "image/jpeg"), `${CHAT}/${FILE}.jpg`);
  assert.equal(photoPath(CHAT, FILE, "image/png"), `${CHAT}/${FILE}.png`);
  assert.equal(photoPath(CHAT, FILE, "image/webp"), `${CHAT}/${FILE}.webp`);
});

test("photoPath rejects traversal and bad ids", () => {
  assert.throws(() => photoPath("../x", FILE, "image/jpeg"));
  assert.throws(() => photoPath(CHAT, "../../etc/passwd", "image/jpeg"));
  assert.throws(() => photoPath(`${CHAT}/..`, FILE, "image/jpeg"));
});

test("isPhotoPathFor only accepts this chat's own files", () => {
  assert.equal(isPhotoPathFor(`${CHAT}/${FILE}.jpg`, CHAT), true);
  assert.equal(isPhotoPathFor(`${"B".repeat(22)}/${FILE}.jpg`, CHAT), false);
  assert.equal(isPhotoPathFor(`${CHAT}/../${FILE}.jpg`, CHAT), false);
  assert.equal(isPhotoPathFor(`${CHAT}/${FILE}.gif`, CHAT), false);
  assert.equal(isPhotoPathFor(`${CHAT}/${FILE}.jpg/extra`, CHAT), false);
  assert.equal(isPhotoPathFor(42, CHAT), false);
  assert.equal(isPhotoPathFor(null, CHAT), false);
});

test("typeFromPath", () => {
  assert.equal(typeFromPath(`${CHAT}/${FILE}.png`), "image/png");
  assert.equal(typeFromPath(`${CHAT}/${FILE}.webp`), "image/webp");
  assert.equal(typeFromPath(`${CHAT}/${FILE}.jpg`), "image/jpeg");
});

test("fitWithin scales the longest side to 1600 and never enlarges", () => {
  assert.deepEqual(fitWithin(4000, 3000), { width: 1600, height: 1200 });
  assert.deepEqual(fitWithin(3000, 4000), { width: 1200, height: 1600 });
  assert.deepEqual(fitWithin(800, 600), { width: 800, height: 600 });
  assert.deepEqual(fitWithin(1600, 1600), { width: 1600, height: 1600 });
  assert.deepEqual(fitWithin(10000, 1), { width: 1600, height: 1 });
  assert.deepEqual(fitWithin(0, 100), { width: 0, height: 0 });
  assert.deepEqual(fitWithin(4000, 3000, 1000), { width: 1000, height: 750 });
});
