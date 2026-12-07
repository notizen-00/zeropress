<script lang="ts">
  let { src }: { src: string } = $props();
</script>

<div class="zp-background-video">
  <video {src} muted loop playsinline preload="metadata" aria-hidden="true"></video>
  <button type="button" hidden>Play background video</button>
  {@html `<script>(function(){
    var layer=document.currentScript.parentElement,video=layer.querySelector('video'),button=layer.querySelector('button');
    var motion=matchMedia('(prefers-reduced-motion: reduce)');
    button.hidden=false;
    video.addEventListener('play',function(){button.textContent='Pause background video';});
    video.addEventListener('pause',function(){button.textContent='Play background video';});
    button.addEventListener('click',function(){if(video.paused)video.play().catch(function(){});else video.pause();});
    motion.addEventListener('change',function(event){if(event.matches)video.pause();});
    if(!motion.matches)video.play().catch(function(){});
  })();</script>`}
</div>

<style>
  .zp-background-video { display: contents; }
  video { position: absolute; inset: 0; z-index: -1; display: block; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
  button { position: absolute; z-index: 2; bottom: .5rem; right: .5rem; padding: .5rem .75rem; background: #10192c; color: white; border: 1px solid white; cursor: pointer; }
  button[hidden] { display: none; }
</style>
