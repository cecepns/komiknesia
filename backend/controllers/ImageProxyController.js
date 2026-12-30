/* eslint-disable no-undef */
/* eslint-env node */
const axios = require('axios');

async function proxy(req, res) {
  const rawUrl = req.query.url;
  if (!rawUrl || typeof rawUrl !== 'string') {
    return res.status(400).json({ error: 'Missing url query parameter' });
  }

  let targetUrl;
  try {
    targetUrl = decodeURIComponent(rawUrl);
  } catch {
    targetUrl = rawUrl;
  }

  if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
    return res.status(400).json({ error: 'Invalid url protocol' });
  }

  try {
    const response = await axios.get(targetUrl, {
      responseType: 'arraybuffer',
      timeout: 20000,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });

    res.set('Content-Type', response.headers['content-type'] || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400');
    return res.send(Buffer.from(response.data));
  } catch (err) {
    console.warn('Image proxy error:', err.message);
    const status = err.response?.status;
    return res
      .status(status && status >= 400 ? status : 502)
      .json({ error: 'Upstream error', message: err.message });
  }
}

module.exports = { proxy };
