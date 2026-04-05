const QUALITIES = ['1080', '720', '540', '480']
const DUB_TERMS = ['dual audio', 'dub', 'dubbed', 'english dub', 'multi audio']

export default new class AnimeTosho {
  url = atob('aHR0cHM6Ly9mZWVkLmFuaW1ldG9zaG8ub3JnL2pzb24=')

  buildQuery ({ resolution, exclusions = [] }) {
    // Require at least one dub keyword to appear in title
    const dubFilter = `("${DUB_TERMS.join('"|"')}")`
    const base = `&qx=1&q=${dubFilter}!("${exclusions.join('"|"') || ''}")`
    if (!resolution) return base
    const excl = QUALITIES.filter(q => q !== resolution)
    return base + `!(*${excl.join('*|*')}*)`
  }

  map (entries, batch = false) {
    return entries.map(entry => ({
      title: entry.title || entry.torrent_name,
      link: entry.magnet_uri,
      seeders: (entry.seeders || 0) >= 30000 ? 0 : entry.seeders || 0,
      leechers: (entry.leechers || 0) >= 30000 ? 0 : entry.leechers || 0,
      downloads: entry.torrent_downloaded_count || 0,
      hash: entry.info_hash,
      size: entry.total_size,
      accuracy: entry.anidb_fid ? 'high' : 'medium',
      type: batch ? 'batch' : undefined,
      date: new Date(entry.timestamp * 1000)
    }))
  }

  isDub (title = '') {
    const t = title.toLowerCase()
    return DUB_TERMS.some(term => t.includes(term))
  }

  async single ({ anidbEid, resolution, exclusions }) {
    if (!anidbEid) throw new Error('No anidbEid provided')
    const query = this.buildQuery({ resolution, exclusions })
    const res = await fetch(`${this.url}?eid=${anidbEid}${query}`)
    const data = await res.json()
    return data.length ? this.map(data).filter(r => this.isDub(r.title)) : []
  }

  async batch ({ anidbAid, resolution, episodeCount, exclusions }) {
    if (!anidbAid) throw new Error('No anidbAid provided')
    if (episodeCount == null) throw new Error('No episodeCount provided')
    const query = this.buildQuery({ resolution, exclusions })
    const res = await fetch(`${this.url}?order=size-d&aid=${anidbAid}${query}`)
    const data = (await res.json()).filter(e => e.num_files >= episodeCount)
    return data.length ? this.map(data, true).filter(r => this.isDub(r.title)) : []
  }

  async movie ({ anidbAid, resolution, exclusions }) {
    if (!anidbAid) throw new Error('No anidbAid provided')
    const query = this.buildQuery({ resolution, exclusions })
    const res = await fetch(`${this.url}?aid=${anidbAid}${query}`)
    const data = await res.json()
    return data.length ? this.map(data).filter(r => this.isDub(r.title)) : []
  }

  async test () {
    const res = await fetch(this.url)
    return res.ok
  }
}()
