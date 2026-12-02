export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const range = request.headers.get('Range');
    const isImmutableMedia = url.pathname.startsWith('/assets/img/') ||
      url.pathname.startsWith('/assets/fonts/') ||
      url.pathname.startsWith('/assets/audio/');
    const cc = isImmutableMedia
      ? 'public, max-age=86400'
      : (url.pathname.startsWith('/assets/') ? 'public, max-age=3600' : 'public, max-age=60');

    // 对带 Range 的媒体请求（尤其 iOS Safari / 移动端 <audio>）返回标准 206 Partial Content
    if (range && (request.method === 'GET' || request.method === 'HEAD')) {
      const cacheKey = new Request(url.origin + url.pathname, { method: 'GET' });
      const cache = caches.default;
      let res = await cache.match(cacheKey);
      if (!res) {
        const assetRes = await env.ASSETS.fetch(new Request(url.origin + url.pathname, { method: 'GET' }));
        if (!assetRes.ok) return assetRes;
        const headers = new Headers(assetRes.headers);
        headers.set('Accept-Ranges', 'bytes');
        headers.set('Cache-Control', cc);
        res = new Response(assetRes.body, { status: 200, headers });
        ctx.waitUntil(cache.put(cacheKey, res.clone()));
      }

      const buf = await res.arrayBuffer();
      const total = buf.byteLength;
      const m = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
      if (!m) {
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
      }
      let start = m[1] === '' ? Math.max(0, total - Number(m[2])) : Number(m[1]);
      let end = m[2] === '' ? total - 1 : Math.min(total - 1, Number(m[2]));
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
      }
      const chunk = buf.slice(start, end + 1);
      const outHeaders = new Headers(res.headers);
      outHeaders.set('Accept-Ranges', 'bytes');
      outHeaders.set('Content-Range', `bytes ${start}-${end}/${total}`);
      outHeaders.set('Content-Length', String(chunk.byteLength));
      outHeaders.set('Cache-Control', cc);
      return new Response(request.method === 'HEAD' ? null : chunk, { status: 206, headers: outHeaders });
    }

    const res = await env.ASSETS.fetch(request);
    if (!res.ok) return res;
    const headers = new Headers(res.headers);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Cache-Control', cc);
    return new Response(res.body, { status: res.status, headers });
  }
};
