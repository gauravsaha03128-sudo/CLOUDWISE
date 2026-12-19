/** @type {import('next').NextConfig} */
module.exports = {
  // The hackathon asks for GET /health, so we expose it at /health as well as /api/health
  async rewrites() {
    return [{ source: "/health", destination: "/api/health" }];
  },
};
