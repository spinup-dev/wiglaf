import { readJson } from '../domain/answer.ts';
import type { Answered, Asked } from '../domain/ports.ts';

type Ready = { url: string; method: string; headers: Record<string, string>; body: Blob | string | null };
const readyOf = (address: string, { method, path, headers = {}, body }: Asked): Ready => {
  const url = new URL(path, address).href;
  if (body === undefined || body instanceof Blob) return { url, method, headers: { ...headers }, body: body ?? null };
  return { url, method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) };
};

/** fetch() can't say how much is out, so a file whose progress is shown goes the older way. */
const askWithProgress = ({ url, method, headers, body }: Ready, progress: (share: number) => void): Promise<Answered> =>
  new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    request.withCredentials = true;
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = ({ loaded, total }) => {
      if (total > 0) progress(loaded / total);
    };
    request.onload = () => resolve({ status: request.status, body: readJson(request.responseText) ?? null });
    request.onerror = () => reject(new TypeError('no connection'));
    request.onabort = request.onerror;
    request.send(body);
  });

export const askOver =
  (address: string) =>
  async (asked: Asked): Promise<Answered> => {
    const ready = readyOf(address, asked);
    if (asked.progress) return askWithProgress(ready, asked.progress);
    const { url, ...rest } = ready;
    const response = await fetch(url, { ...rest, credentials: 'include', cache: 'no-store' });
    return { status: response.status, body: readJson(await response.text()) ?? null };
  };
