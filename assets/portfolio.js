const oldRoute = location.hash.match(/^#\/(?:films\/([\w-]+))?(?:\/?section\/([\w-]+))?$/);
if (oldRoute) {
  const [, film, section] = oldRoute;
  const films = ["pointing-to-bench","street-gaze","takoyaki-pov","xuan-ze"];
  if (!film || films.includes(film)) {
    const page = film ? film + '.html' : 'index.html';
    location.replace(page + (section ? '#' + section : ''));
  }
}

function initializePlayers(signal) {
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const fullFilms = Array.from(document.querySelectorAll('[data-full-film]'));

function keepOneAudio(active) {
  if (active.muted || active.volume === 0 || active.paused) return;
  for (const video of fullFilms) {
    if (video !== active && !video.muted && !video.paused) video.muted = true;
  }
}

const fullFilmObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting && !document.fullscreenElement && !document.webkitFullscreenElement && !target.webkitDisplayingFullscreen) {
        target.pause();
      }
    }
  })
  : null;
signal.addEventListener('abort', () => fullFilmObserver?.disconnect(), { once: true });

for (const video of fullFilms) {
  const error = video.closest('.screening, .clip-main, figure')?.querySelector('[data-video-error]');
  if (error) {
    video.addEventListener('error', () => { error.hidden = false; });
    video.addEventListener('loadedmetadata', () => { error.hidden = true; });
  }
  video.addEventListener('play', () => keepOneAudio(video));
  video.addEventListener('volumechange', () => keepOneAudio(video));
  fullFilmObserver?.observe(video);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    for (const video of fullFilms) video.pause();
  }
}, { signal });

for (const player of document.querySelectorAll('[data-inline-player]')) {
  const play = player.querySelector('[data-start-film]');
  const close = player.querySelector('[data-stop-film]');
  const film = player.querySelector('[data-full-film]');
  const preview = player.querySelector('[data-hover-preview]');
  let previewRequested = false;

  function showFirstFrame() {
    previewRequested = false;
    if (preview) {
      preview.pause();
      preview.classList.remove('is-playing');
    }
  }

  if (preview) {
    player.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || !film.hidden || previewRequested || reducedMotion.matches || document.hidden) return;
      previewRequested = true;
      if (!preview.hasAttribute('src')) preview.src = preview.dataset.src;
      if (preview.readyState >= HTMLMediaElement.HAVE_METADATA) preview.currentTime = 0;
      preview.play().catch(() => {
        // Keep showing the first frame if the browser blocks the preview.
      });
    });

    preview.addEventListener('playing', () => {
      if (previewRequested) preview.classList.add('is-playing');
    });
    preview.addEventListener('error', () => preview.classList.remove('is-playing'));
    player.addEventListener('pointerleave', showFirstFrame);
    player.addEventListener('pointercancel', showFirstFrame);
    document.addEventListener('visibilitychange', showFirstFrame, { signal });
    reducedMotion.addEventListener('change', showFirstFrame, { signal });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) showFirstFrame();
      });
      observer.observe(player);
      signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
  }

  play.addEventListener('click', () => {
    showFirstFrame();
    if (!film.hasAttribute('src') || film.error) film.src = film.dataset.filmSrc;
    film.hidden = false;
    play.hidden = true;
    close.hidden = false;
    film.muted = false;
    film.play().catch(() => {
      // The native controls remain available if another gesture is needed.
    });
    film.focus({ preventScroll: true });
  });

  close.addEventListener('click', () => {
    film.pause();
    film.hidden = true;
    close.hidden = true;
    play.hidden = false;
    play.focus({ preventScroll: true });
  });
}

const imageViewer = document.querySelector('[data-image-viewer]');
if (imageViewer && typeof imageViewer.showModal === 'function') {
  const image = imageViewer.querySelector('[data-viewer-image]');
  let opener;
  for (const link of document.querySelectorAll('[data-image-link]')) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      image.alt = link.querySelector('img').alt;
      image.src = link.href;
      imageViewer.showModal();
    });
  }
  imageViewer.addEventListener('click', event => {
    if (event.target === imageViewer) imageViewer.close();
  });
  imageViewer.addEventListener('close', () => {
    image.removeAttribute('src');
    opener?.focus({ preventScroll: true });
  });
}

}

initializePlayers(new AbortController().signal);
