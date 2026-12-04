/** @type {import('next').NextConfig} */

const nextConfig = {
  // Next 16 writes an AGENTS.md telling coding agents to read Next's docs and
  // follow upgrade reminders. The workshop's context lives in the CLAUDE.md
  // files, so keep Next from adding its own instructions.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  redirects: async () => {
    return [
      {
        // The console has no landing page of its own; the overview is home.
        // Temporary rather than permanent, so a browser never caches a stale
        // destination if this ever moves again.
        source: "/",
        destination: "/overview",
        permanent: false,
      },
    ]
  },
}

export default nextConfig
