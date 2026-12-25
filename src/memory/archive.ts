import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable, type Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip, createGunzip } from 'node:zlib';
import { entryAllowed, isAbsolutePath, type Asset, type Entry, type Header } from './catalog.js';

const chunkSize = 48 * 1024;
const frameLimit = 128 * 1024;
const fileLimit = 250_000;

function line(record: object): string {
  return JSON.stringify(record) + '\n';
}

export async function writeArchive(header: Header, assets: Asset[], output: Writable) {
  if (assets.length > fileLimit) throw new Error('Too many files in this memory selection');
  async function* frames() {
    yield line(header);
    for (const { entry, source } of assets) {
      yield line({ file: entry });
      const chunks = Buffer.isBuffer(source) ? Readable.from((function* () {
        for (let offset = 0; offset < source.length; offset += chunkSize) yield source.subarray(offset, offset + chunkSize);
      })()) : createReadStream(source, { highWaterMark: chunkSize });
      for await (const chunk of chunks) yield line({ data: chunk.toString('base64') });
      yield line({ end: true });
    }
    yield line({ files: assets.length });
  }
  await pipeline(Readable.from(frames()), createGzip(), output);
}

async function* frames(input: AsyncIterable<Buffer>) {
  let remainder = Buffer.alloc(0);
  for await (const chunk of input) {
    let start = 0;
    for (let end = chunk.indexOf(10); end !== -1; end = chunk.indexOf(10, start)) {
      if (remainder.length + end - start > frameLimit) throw new Error('Memory bundle frame is too large');
      const frame = Buffer.concat([remainder, chunk.subarray(start, end)]);
      remainder = Buffer.alloc(0);
      let record;
      try { record = JSON.parse(frame.toString('utf8')); } catch { throw new Error('Invalid memory bundle frame'); }
      if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('Invalid memory bundle frame');
      yield record;
      start = end + 1;
    }
    remainder = Buffer.concat([remainder, chunk.subarray(start)]);
    if (remainder.length > frameLimit) throw new Error('Memory bundle frame is too large');
  }
  if (remainder.length) throw new Error('Incomplete memory bundle frame');
}

export async function unpackArchive(input: Readable, staging: string) {
  let header: Header | undefined;
  const files: Array<{ entry: Entry; source: string }> = [];
  const seen = new Set<string>();
  let completed = false;
  await pipeline(input, createGunzip(), async (source: AsyncIterable<Buffer>) => {
    let handle;
    try {
      for await (const record of frames(source)) {
        if (completed) throw new Error('Unexpected data after the memory bundle footer');
        if (!header) {
          if (record.format !== 'agent-hive-memory' || record.version !== 1 ||
              !['project', 'sessions', 'global', 'all'].includes(record.scope) ||
              (record.sourceCwd !== undefined && !isAbsolutePath(record.sourceCwd)) ||
              (record.sourceClaudeMemoryProject !== undefined && !isAbsolutePath(record.sourceClaudeMemoryProject)) ||
              (record.scope === 'project' && !record.sourceCwd)) {
            throw new Error('Unsupported memory bundle header');
          }
          const { format, version, scope, sourceCwd, sourceClaudeMemoryProject } = record;
          header = { format, version, scope, sourceCwd };
          if (sourceCwd === undefined) delete header.sourceCwd;
          if (sourceClaudeMemoryProject !== undefined) header.sourceClaudeMemoryProject = sourceClaudeMemoryProject;
        } else if (Object.keys(record).length !== 1) {
          throw new Error('Unexpected memory bundle frame');
        } else if (!handle && Object.hasOwn(record, 'file')) {
          const entry: Entry = record.file;
          if (files.length === fileLimit || !entryAllowed(entry) ||
              (entry.area === 'project' && header.scope !== 'project')) throw new Error('Invalid memory bundle file entry');
          const key = entry.area + ':' + entry.path;
          if (seen.has(key)) throw new Error('Duplicate memory bundle file entry');
          seen.add(key);
          const source = join(staging, String(files.length) + (entry.path.endsWith('.zst') ? '.zst' : ''));
          handle = await open(source, 'wx', 0o600);
          const { area, path, project } = entry;
          files.push({ entry: project === undefined ? { area, path } : { area, path, project }, source });
        } else if (handle && typeof record.data === 'string') {
          const data = Buffer.from(record.data, 'base64');
          if (data.length > chunkSize || data.toString('base64') !== record.data) throw new Error('Invalid memory bundle file data');
          await handle.writeFile(data);
        } else if (handle && record.end === true) {
          await handle.close();
          handle = undefined;
        } else if (!handle && Number.isSafeInteger(record.files) && record.files === files.length) {
          completed = true;
        } else {
          throw new Error('Unexpected memory bundle frame');
        }
      }
    } finally {
      await handle?.close();
    }
  });
  if (!header || !completed) throw new Error('Incomplete memory bundle');
  return { header, files };
}
