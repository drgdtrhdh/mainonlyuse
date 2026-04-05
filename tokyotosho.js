const DUB_TERMS = ['dual audio', 'dub', 'dubbed', 'english dub', 'multi audio']

export default new class TokyoTosho {
  base = 'https://www.tokyotosho.info/rss.php'

  isDub (title = '') {
    const t = title.toLowerCase()
    return DUB_TERMS.some(term => t.includes(term))
  }

  parseSize (sizeStr = '') {
    const m = sizeStr.match(/([\d.]+)\s*(KiB|MiB|GiB|KB|MB|GB)/i)
    if (!m) return 0
    const v = parseFloat(m[1])
    switch (m[2].toUpperCase()) {
      case 'KIB': case 'KB': return v * 1024
      case 'MIB': case 'MB': return v * 1024 ** 2
      case 'GIB': case 'GB': return v * 1024 ** 3
      default: return 0
    }
  }

  parseRSS (text) {
    const results = []
    const items = [...text.matchAll(/<item>([\s\S]*?)<\/item>/g)]

    for (const [, content] of items) {
      const title   = content.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/)?.[1]?.trim()
      const desc    = content.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/)?.[1] || ''
      const pubDate = content.match(/<pubDate>(.*?)<\/pubDate>/)?.[1]

      const magnetMatch = desc.match(/magnet:\?xt=urn:btih:([a-zA-Z0-9]{40})([^\s"<]*)/)
      if (!magnetMatch || !title) continue
      if (!this.isDub(title)) continue // dub filter

      const magnet = magnetMatch[0]
      const hash   = magnetMatch[1].toLowerCase()
      const size   = this.parseSize(desc.match(/Size:\s*([\d.]+ (?:KiB|MiB|GiB|KB|MB|GB))/i)?.[1] || '')

      results.push({
        title,
        link: magnet,
        hash,
        seeders: 0,
        leechers: 0,
        downloads: 0,
        size,
        date: pubDate ? new Date(pubDate) : new Date(),
        verified: false,
        type: 'alt',
        accuracy: 'medium'
      })
    }

    return results
  }

  async single ({ titles, episode }) {
    if (!titles?.length) return []
    const query = titles[0] + ' dual audio' + (episode != null ? ` ${episode}` : '')
    const res = await fetch(`${this.base}?terms=${encodeURIComponent(query)}&type=1`)
    if (!res.ok) return []
    return this.parseRSS(await res.text())
  }

  batch = this.single
  movie = this.single

  async test () {
    try {
      const res = await fetch(this.base)
      return res.ok
    } catch {
      return false
    }
  }
}()
