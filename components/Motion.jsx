import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';

// Scroll motion for the public pages. Everything here runs only when the visitor
// has not asked for reduced motion; otherwise the page stays exactly as rendered.
const MOTION = '(prefers-reduced-motion: no-preference)';
let ready = false;

function setup() {
  if (ready || typeof window === 'undefined') return;
  ready = true;
  gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);
  // Posts, projects and categories arrive after the first paint and push sections down;
  // re-measure the triggers whenever the page height changes.
  let timer;
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => ScrollTrigger.refresh(), 150); })
    .observe(document.body);
}

// A heading whose lines rise into place, one after another, as it scrolls into view.
// The key remounts the element when its text changes, so React never edits split markup.
export function RevealHeading({ as: Tag = 'h2', children, ...props }) {
  const ref = useRef(null);
  setup();
  useGSAP(() => {
    const element = ref.current;
    const media = gsap.matchMedia();
    media.add(MOTION, () => {
      SplitText.create(element, {
        type: 'lines', mask: 'lines', linesClass: 'reveal-line', autoSplit: true,
        onSplit(self) {
          element.dataset.split = '';
          return gsap.from(self.lines, {
            yPercent: 105, duration: 0.9, ease: 'expo.out', stagger: 0.09,
            scrollTrigger: { trigger: element, start: 'top 90%', once: true },
          });
        },
      });
    });
    return () => media.revert();
  }, { scope: ref, dependencies: [String(children)], revertOnUpdate: true });
  return <Tag key={String(children)} ref={ref} data-reveal="" {...props}>{children}</Tag>;
}

// Moves every [data-parallax] element inside the returned ref across its own scroll range.
// The value is the distance in pixels: positive runs ahead of the page, negative lags behind it.
// [data-walk] elements travel sideways instead, by that fraction of their parent's width.
export function useParallax() {
  const scope = useRef(null);
  setup();
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add(MOTION, () => {
      const scrub = { start: 'top bottom', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true };
      gsap.utils.toArray('[data-parallax]', scope.current).forEach(element => {
        const distance = Number(element.dataset.parallax) || 0;
        gsap.fromTo(element, { y: distance }, { y: -distance, ease: 'none', scrollTrigger: { ...scrub, trigger: element } });
      });
      gsap.utils.toArray('[data-walk]', scope.current).forEach(element => {
        const distance = () => (Number(element.dataset.walk) || 0) * element.parentElement.offsetWidth;
        gsap.fromTo(element, { x: () => -distance() }, { x: distance, ease: 'none', scrollTrigger: { ...scrub, trigger: element.parentElement } });
      });
    });
    return () => media.revert();
  }, { scope });
  return scope;
}
