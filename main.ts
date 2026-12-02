// Calico kitten, mid-pounce on a cream knitted blanket — entry for the
// Cutest Kitten Picture Showdown (make.fun, program/v1).
//
// The picture was generated once with an image model and ships in this
// repository as entry.png. This program does no drawing at run time: it
// reads the shipped file, verifies it is a whole JPEG inside the
// scorer's limits (at most 1 MiB, at most 1024 px on a side), and writes
// the exact same bytes to <output>/entry.png. Because nothing is
// generated or re-encoded here, every run produces identical output.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Node 22+, standard library only; no dependencies to install.)
// Build note: the shipped picture is never re-encoded — a byte copy is
// the whole program, so the scorer sees exactly the approved image.

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAX_BYTES = 1048576; // 1 MiB
const MAX_SIDE = 1024; // px

function outputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
}

function fail(reason: string): never {
  throw new Error(`entry.png rejected: ${reason}`);
}

// A valid entry is a complete JPEG: SOI marker (FF D8) first, EOI marker
// (FF D9) last, and a Start Of Frame segment whose height and width fit
// the 1024x1024 cap. The frame size is read straight from the SOF
// segment (big-endian uint16 height, then width).
function validateJpeg(bytes: Buffer): { width: number; height: number } {
  if (bytes.length > MAX_BYTES) {
    fail(`is ${bytes.length} bytes, over the 1 MiB limit`);
  }
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    fail("does not start with the JPEG SOI marker");
  }
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    fail("is missing its JPEG EOI marker, so it is truncated");
  }
  let offset = 2;
  while (offset + 9 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      fail("has a broken segment marker");
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd9) {
      break;
    }
    // Standalone markers carry no length field.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segmentLength = bytes.readUInt16BE(offset + 2);
    const isFrame =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isFrame) {
      const height = bytes.readUInt16BE(offset + 5);
      const width = bytes.readUInt16BE(offset + 7);
      if (width > MAX_SIDE || height > MAX_SIDE) {
        fail(`is ${width}x${height}, over the 1024x1024 limit`);
      }
      return { width, height };
    }
    offset += 2 + segmentLength;
  }
  fail("has no Start Of Frame segment, so no size could be read");
}

const source = new URL("./entry.png", import.meta.url);
const shippedSize = statSync(source).size;
const picture = readFileSync(source);
const { width, height } = validateJpeg(picture);

const dir = outputDir();
mkdirSync(dir, { recursive: true });
const target = join(dir, "entry.png");
writeFileSync(target, picture);

console.log(
  `entry.png OK: ${shippedSize} bytes, ${width}x${height} JPEG -> ${target}`,
);
