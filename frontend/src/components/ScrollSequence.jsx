import { useEffect, useRef, useState } from 'react';

const FRAME_COUNT = 40;
const frameSrc = (index) => `${import.meta.env.BASE_URL}frames/frame-${String(index + 1).padStart(3, '0')}.webp`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// ScrollSequence — maps scroll progress over a tall track to preloaded canvas frames
export default function ScrollSequence({ children }) {
  const trackRef = useRef(null);
  const canvasRef = useRef(null);
  const framesRef = useRef([]);
  const indexRef = useRef(-1);
  const rafRef = useRef(0);
  const visibleRef = useRef(true);
  const [loaded, setLoaded] = useState(0);
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return undefined;
    const onChange = (event) => setReduced(event.matches);
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    const canvas = canvasRef.current;
    if (!track || !canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return undefined;

    let cancelled = false;
    const frames = new Array(FRAME_COUNT);
    let ready = 0;

    const draw = (index) => {
      const image = frames[index];
      if (!image?.naturalWidth) return;
      const { width, height } = canvas;
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const w = image.naturalWidth * scale;
      const h = image.naturalHeight * scale;
      ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    };

    const update = () => {
      if (!visibleRef.current || reduced) return;
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(track.offsetHeight - window.innerHeight, 1);
      const progress = clamp(-rect.top / scrollable, 0, 1);
      const index = Math.min(FRAME_COUNT - 1, Math.floor(progress * FRAME_COUNT));
      if (index === indexRef.current) return;
      indexRef.current = index;
      draw(index);
    };

    const onScroll = () => {
      if (rafRef.current) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        update();
      });
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(track.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(window.innerHeight * ratio));
      indexRef.current = -1;
      onScroll();
    };

    for (let index = 0; index < FRAME_COUNT; index += 1) {
      const image = new Image();
      image.decoding = 'async';
      image.src = frameSrc(index);
      const done = () => {
        ready += 1;
        if (cancelled) return;
        setLoaded(ready);
        indexRef.current = -1;
        onScroll();
        if (reduced && index === 0) draw(0);
      };
      if (image.decode) image.decode().then(done, done);
      else image.onload = done;
      frames[index] = image;
    }
    framesRef.current = frames;

    const observer = new IntersectionObserver(([entry]) => {
      visibleRef.current = entry.isIntersecting;
      if (entry.isIntersecting) onScroll();
    });
    observer.observe(track);
    resize();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', resize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', resize);
      framesRef.current = [];
    };
  }, [reduced]);

  return (
    <section
      ref={trackRef}
      className="relative"
      style={{ height: reduced ? '100vh' : '400vh' }}
      aria-label="Resort aerial orbit"
    >
      <div className="sticky top-0 flex min-h-screen h-[100dvh] w-full items-center justify-center overflow-hidden">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block h-full w-full pointer-events-none"
          style={{ opacity: loaded ? 1 : 0, transition: 'opacity 400ms ease' }}
          aria-hidden="true"
        />
        {children}
      </div>
    </section>
  );
}
