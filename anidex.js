const DUB_TERMS = ['dual audio', 'dub', 'dubbed', 'english dub', 'multi audio']

export default new class AniDex {
  base = 'https://anidex.info'

  isDub (title = '') {
    const t = title.toLowerCase()
    return DUB_TERMS.some(term => t.includes(term))
  }

  parseSize (sizeStr = '') {
    const m = sizeStr.match(/([\d.]+)\s*(B|KiB|MiB|GiB)/i)
    if (!m) return 0
    const v = parseFloat(m[1])
    switch (m[2].toUpperCase()) {
      case 'B':   return v
      case 'KIB': return v * 1024
      case 'MIB': return v * 1024 ** 2
      case 'GIB': return v * 1024 ** 3
      default:    return 0
    }
  }

  map (items) {
    return items
      .filter(item => this.isDub(item.title))
      .map(item => {
        const magnet = item.magnet_uri || `magnet:?xt=urn:btih:${item.info_hash}`
        return {
          title: item.title,
          link: magnet,
          hash: item.info_hash?.toLowerCase(),
          seeders: item.seeders || 0,
          leechers: item.leechers || 0,
          downloads: item.file_count || 0,
          size: item.file_size || 0,
          date: item.date_uploaded ? new Date(item.date_uploaded) : new Date(),
          verified: !!item.is_trusted,
          type: 'alt',
          accuracy: 'high'
        }
      })
  }

  parseRSS (xml) {
    const results = []
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]

    for (const [, content] of items) {
      const title   = content.match(/<title>(.*?)<\/title>/)?.[1]?.trim()
      const magnet  = content.match(/<link>(magnet:[^<]+)<\/link>/)?.[1]
                   || content.match(/href="(magnet:[^"]+)"/)?.[1]
      const hash    = magnet?.match(/btih:([a-fA-F0-9]{40})/i)?.[1]?.toLowerCase()
      const pubDate = content.match(/<pubDate>(.*?)<\/pubDate>/)?.[1]

      if (!title || !magnet || !hash) continue
      if (!this.isDub(title)) continue

      results.push({
        title,
        link: magnet,
        hash,
        seeders: 0,
        leechers: 0,
        downloads: 0,
        size: 0,
        date: pubDate ? new Date(pubDate) : new Date(),
        verified: false,
        type: 'alt',
        accuracy: 'high'
      })
    }
    return results
  }

  async search (query) {
    const apiRes = await fetch(`${this.base}/api/?q=${encodeURIComponent(query)}&id=1&lang=1&page=1`)
    if (apiRes.ok) {
      const data = await apiRes.json()
      if (Array.isArray(data)) return this.map(data)
    }
    // Fallback to RSS
    const rssRes = await fetch(`${this.base}/?page=rss&s=${encodeURIComponent(query)}&id=1,2,3&lang_id=1`)
    if (!rssRes.ok) return []
    return this.parseRSS(await rssRes.text())
  }

  async single ({ titles, episode }) {
    if (!titles?.length) return []
    const q = titles[0] + ' dual audio' + (episode != null ? ` ${String(episode).padStart(2, '0')}` : '')
    return this.search(q)
  }

  async batch ({ titles }) {
    if (!titles?.length) return []
    const results = await this.search(titles[0] + ' dual audio')
    return results.map(r => ({ ...r, type: 'batch' }))
  }

  async movie ({ titles }) {
    if (!titles?.length) return []
    return this.search(titles[0] + ' dual audio')
  }

  async test () {
    try {
      const res = await fetch(this.base)
      return res.ok
    } catch {
      return false
    }
  }
}()
