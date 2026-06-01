const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  app.use(
    '/api/anthropic',
    createProxyMiddleware({
      target: 'https://api.anthropic.com',
      changeOrigin: true,
      pathRewrite: { '^/api/anthropic': '' },
      on: {
        proxyReq: (proxyReq) => {
          proxyReq.setHeader('x-api-key', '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');
          proxyReq.setHeader('anthropic-version', '2023-06-01');
          proxyReq.setHeader('content-type', 'application/json');
        }
      }
    })
  );
};