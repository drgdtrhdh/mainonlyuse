const DUB_TERMS = ['dual audio', 'dub', 'dubbed', 'english dub', 'multi audio']

export default new class Nyaa {
  base = 'https://nyaa.si'

  isDub (title = '') {
    const t = title.toLowerCase()
    return DUB_TERMS.some(term => t.includes(term))
  }

  buildQuery (title, episode) {
    let q = title.replace(/[^\w\s\-]/g, ' ').trim()
    if (episode != null) q += ` ${String(episode).padStart(2, '0')}`
    q += ' dual audio' // always append to bias search results
    return q
  }

  parseSize (sizeStr = '') {
    const m = sizeStr.match(/([\d.]+)\s*(KiB|MiB|GiB|TiB)/i)
    if (!m) return 0
    const v = parseFloat(m[1])
    switch (m[2].toUpperCase()) {
      case 'KIB': return v * 1024
      case 'MIB': return v * 1024 ** 2
      case 'GIB': return v * 1024 ** 3
      case 'TIB': return v * 1024 ** 4
      default: return 0
    }
  }

  parseRSS (xml) {
    const results = []
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]

    for (const [, content] of items) {
      const title    = content.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/)?.[1]?.trim()
      const magnet   = content.match(/<nyaa:magnetUri><!\[CDATA\[(.*?)\]\]><\/nyaa:magnetUri>/)?.[1]
                    || content.match(/<link>(magnet:[^<]+)<\/link>/)?.[1]
      const hash     = magnet?.match(/btih:([a-fA-F0-9]{40})/i)?.[1]?.toLowerCase()
      const seeders  = parseInt(content.match(/<nyaa:seeders>(\d+)<\/nyaa:seeders>/)?.[1] || '0')
      const leechers = parseInt(content.match(/<nyaa:leechers>(\d+)<\/nyaa:leechers>/)?.[1] || '0')
      const downloads= parseInt(content.match(/<nyaa:downloads>(\d+)<\/nyaa:downloads>/)?.[1] || '0')
      const sizeStr  = content.match(/<nyaa:size>(.*?)<\/nyaa:size>/)?.[1] || ''
      const trusted  = content.match(/<nyaa:trusted>(.*?)<\/nyaa:trusted>/)?.[1] === 'Yes'
      const pubDate  = content.match(/<pubDate>(.*?)<\/pubDate>/)?.[1]

      if (!title || !magnet || !hash) continue
      if (!this.isDub(title)) continue // strict dub filter

      results.push({
        title,
        link: magnet,
        hash,
        seeders,
        leechers,
        downloads,
        size: this.parseSize(sizeStr),
        date: pubDate ? new Date(pubDate) : new Date(),
        verified: trusted,
        type: 'alt',
        accuracy: 'high'
      })
    }

    return results
  }

  async search (query) {
    const url = `${this.base}/?page=rss&c=1_2&f=0&q=${encodeURIComponent(query)}`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Nyaa responded ${res.status}`)
    return this.parseRSS(await res.text())
  }

  async single ({ titles, episode }) {
    if (!titles?.length) return []
    return this.search(this.buildQuery(titles[0], episode))
  }

  async batch ({ titles }) {
    if (!titles?.length) return []
    const results = await this.search(this.buildQuery(titles[0], undefined))
    return results.map(r => ({ ...r, type: 'batch' }))
  }

  async movie ({ titles }) {
    if (!titles?.length) return []
    return this.search(this.buildQuery(titles[0], undefined))
  }

  async test () {
    try {
      const res = await fetch(`${this.base}/?page=rss`)
      return res.ok
    } catch {
      return false
    }
  }
}()
