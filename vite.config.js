export default {
  plugins: [
    {
      name: 'sdk',
      enforce: 'pre',
      resolveId(id) {
        if (id === '@streamscope/player') return { id: '/sdk/player.js', external: true }
      },
    },
  ],
  build: { copyPublicDir: false },
}
