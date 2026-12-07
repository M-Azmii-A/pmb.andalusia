import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion, type HTMLMotionProps } from 'motion/react';

gsap.registerPlugin(ScrollTrigger);

interface WordRevealHeadingProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'h4';
  className?: string;
  id?: string;
  stagger?: number;
  delay?: number;
  duration?: number;
}

export function WordRevealHeading({
  text,
  as = 'h2',
  className = '',
  id,
  stagger = 0.045,
  delay = 0.02,
  duration = 0.55,
}: WordRevealHeadingProps) {
  const containerRef = useRef<HTMLHeadingElement | null>(null);
  const words = text.trim().length > 0 ? text.trim().split(/\s+/) : [];

  useEffect(() => {
    const el = containerRef.current;
    if (!el || words.length === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const wordNodes = el.querySelectorAll<HTMLElement>('[data-word]');
    if (wordNodes.length === 0) return;

    if (prefersReduced) {
      gsap.set(wordNodes, { yPercent: 0, opacity: 1, clearProps: 'transform' });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        wordNodes,
        {
          yPercent: 105,
          opacity: 0,
        },
        {
          yPercent: 0,
          opacity: 1,
          duration,
          stagger,
          delay,
          ease: 'power3.out',
          clearProps: 'transform,willChange',
          scrollTrigger: {
            trigger: el,
            start: 'top 95%',
            once: true,
          },
        }
      );
    }, containerRef);

    return () => {
      ctx.revert();
    };
  }, [text, stagger, delay, duration, words.length]);

  const Tag = as;

  return (
    <Tag ref={containerRef} id={id} className={className} aria-label={text}>
      {words.map((word, idx) => (
        <span key={`${idx}-${word}`}>
          <span className="inline-block overflow-hidden align-bottom leading-[1.18]">
            <span
              data-word
              aria-hidden="true"
              className="inline-block will-change-transform"
            >
              {word}
            </span>
          </span>
          {idx < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </Tag>
  );
}

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

interface MotionCardBaseProps {
  children: ReactNode;
  index?: number;
  delay?: number;
  hoverLift?: boolean;
  className?: string;
}

export function MotionCard({
  children,
  index = 0,
  delay,
  hoverLift = false,
  className = '',
  ...rest
}: MotionCardBaseProps & Omit<HTMLMotionProps<'div'>, 'children'>) {
  const computedDelay =
    delay !== undefined ? delay : Math.min(index * 0.035, 0.22);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: 0.24,
        delay: computedDelay,
        ease: EASE_OUT_EXPO,
      }}
      whileHover={
        hoverLift
          ? {
              y: -1,
              transition: { duration: 0.14, ease: 'easeOut' },
            }
          : undefined
      }
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function MotionSection({
  children,
  index = 0,
  delay,
  hoverLift = false,
  className = '',
  ...rest
}: MotionCardBaseProps & Omit<HTMLMotionProps<'section'>, 'children'>) {
  const computedDelay =
    delay !== undefined ? delay : Math.min(index * 0.04, 0.24);

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: 0.26,
        delay: computedDelay,
        ease: EASE_OUT_EXPO,
      }}
      whileHover={
        hoverLift
          ? {
              y: -1,
              transition: { duration: 0.14, ease: 'easeOut' },
            }
          : undefined
      }
      className={className}
      {...rest}
    >
      {children}
    </motion.section>
  );
}

export function MotionButtonCard({
  children,
  index = 0,
  delay,
  hoverLift = true,
  className = '',
  ...rest
}: MotionCardBaseProps & Omit<HTMLMotionProps<'button'>, 'children'>) {
  const computedDelay =
    delay !== undefined ? delay : Math.min(index * 0.03, 0.2);

  return (
    <motion.button
      initial={{ opacity: 0, y: 6 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: 0.22,
        delay: computedDelay,
        ease: EASE_OUT_EXPO,
      }}
      whileHover={
        hoverLift
          ? {
              y: -1,
              transition: { duration: 0.14, ease: 'easeOut' },
            }
          : undefined
      }
      whileTap={{
        scale: 0.992,
        transition: { duration: 0.08 },
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.button>
  );
}
