/* =====================================================================================
   IDS-AI · The Living Knowledge Fabric — playback controller (no dependencies, ~2 KB)
   - plays the 32 s intro once, then the seamless 24 s loop forever (switch on the next frame)
   - pauses video when the hero is off-screen or the tab is hidden (CPU/GPU back to idle)
   - prefers-reduced-motion: no video is loaded; the approved still is shown
   - 720p on small screens, Save-Data, or devices with <= 4 GB memory / <= 4 cores
   - one video decoder at a time: the loop is loaded 6 s before the intro ends
   Usage: <section class="kn-hero" data-kn-media="media/"> … <div class="kn-art">…</div> … </section>
          <script src="component/kn-hero.js" defer></script>
   ===================================================================================== */
(function () {
  function init(hero) {
    var art = hero.querySelector('.kn-art');
    if (!art) return;
    var intro = art.querySelector('.kn-intro'), loop = art.querySelector('.kn-loop');
    var base = hero.getAttribute('data-kn-media') || 'media/';
    var root = document.documentElement;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { root.classList.add('kn-idle'); return; }
    var weak = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    var small = window.matchMedia('(max-width: 1080px)').matches || (navigator.connection && navigator.connection.saveData) || weak;
    var res = small ? '720' : '1080';
    intro.src = base + 'hero-intro-' + res + '.mp4';
    loop.preload = 'none';
    var active = intro, inView = true, loopReady = false;
    function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    function prepLoop() { if (loopReady) return; loopReady = true; loop.src = base + 'hero-loop-' + res + '.mp4'; loop.preload = 'auto'; loop.load(); }
    intro.addEventListener('timeupdate', function () { if (intro.duration && intro.duration - intro.currentTime < 6) prepLoop(); });
    intro.addEventListener('ended', function () {
      prepLoop(); loop.currentTime = 0; art.classList.add('is-looping'); active = loop; update();
      setTimeout(function () { intro.pause(); intro.removeAttribute('src'); intro.load(); intro.style.display = 'none'; }, 600);
    });
    function update() {
      var run = inView && !document.hidden;
      root.classList.toggle('kn-idle', !run);
      if (run) play(active); else active.pause();
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { inView = e[0].isIntersecting; update(); }, { threshold: 0 }).observe(hero);
    document.addEventListener('visibilitychange', update);
    update();
  }
  function boot() { Array.prototype.forEach.call(document.querySelectorAll('.kn-hero'), init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
