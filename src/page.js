// MAIN world: the only part that needs YouTube's own player API (quality).
(() => {
  const want = () => document.documentElement.getAttribute('ytdc-quality');
  let last = '';
  function apply() {
    const q = want();
    const p = document.getElementById('movie_player');
    if (!q || !p || typeof p.getAvailableQualityLevels !== 'function') return;
    const levels = p.getAvailableQualityLevels();
    if (!levels.length) return;
    // Pick the requested level, or the closest one below it.
    const order = ['tiny', 'small', 'medium', 'large', 'hd720', 'hd1080', 'hd1440', 'hd2160', 'hd2880', 'highres'];
    let pick = q === 'highres' ? levels[0] : levels.find(l => order.indexOf(l) <= order.indexOf(q) && l !== 'auto') || levels[levels.length - 2] || levels[0];
    const key = (p.getVideoData?.().video_id || '') + pick;
    if (key === last && p.getPlaybackQuality?.() === pick) return;
    last = key;
    p.setPlaybackQualityRange?.(pick, pick);
    p.setPlaybackQuality?.(pick);
  }
  document.addEventListener('yt-navigate-finish', () => setTimeout(apply, 300));
  document.addEventListener('loadeddata', apply, true);
  document.addEventListener('playing', apply, true);
  new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ['ytdc-quality'] });
})();
