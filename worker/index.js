// The build supplies the public files and both HTML versions in this module.
export default {
  fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, {status: 405, headers:{Allow: 'GET, HEAD'}});
    }
    const {pathname} = new URL(request.url);
    const headers = new Headers({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'geolocation=(), microphone=(), camera=()'
    });
    let body;
    if (pathname === '/' || pathname === '/index.html') {
      // Use edge country metadata only. Never collect or forward an IP address.
      const country = request.cf?.country || request.headers.get('CF-IPCountry');
      const known = country && /^[A-Z]{2}$/.test(country) && country !== 'XX';
      const language = known ? (country === 'TR' ? 'tr' : 'en') : '';
      body = pages[language];
      if (language) headers.set('Content-Language',language);
      headers.set('Cache-Control','private, no-store');
      headers.set('Content-Type','text/html; charset=utf-8');
    } else {
      const asset = files[pathname];
      if (!asset) return new Response('404', {status:404});
      headers.set('Content-Type',asset.mime);
      headers.set('Cache-Control','private, max-age=0, must-revalidate');
      headers.set('ETag',asset.etag);
      if (request.headers.get('If-None-Match') === asset.etag) {
        return new Response(null,{status:304,headers});
      }
      if (request.method === 'GET') {
        const data = atob(asset.content);
        const bytes = new Uint8Array(data.length);
        for (let i = 0; i < bytes.length; i++) bytes[i] = data.charCodeAt(i);
        body = bytes;
      }
    }
    return new Response(request.method === 'HEAD' ? null : body,{headers});
  }
};
