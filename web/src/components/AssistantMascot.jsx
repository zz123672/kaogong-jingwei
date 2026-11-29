import { useEffect, useRef } from 'react';
import greetMp4 from '../assets/mascot/greet.mp4';
import greetWebm from '../assets/mascot/greet.webm';
import greetStill from '../assets/mascot/greet-still.webp';
import moodThink from '../assets/mascot/mood-think.webp';
import moodLoading from '../assets/mascot/mood-loading.webp';
import moodError from '../assets/mascot/mood-error.webp';

const MOODS = { think: moodThink, loading: moodLoading, error: moodError };

const REDUCE =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 画布比例（471×560），与原吉祥物占位一致 */
const ASPECT = 471 / 560;

/** 跟随鼠标幅度：位移 px / 转角 deg */
const FOLLOW = { x: 7, y: 4, rotX: 4, rotY: 6, radius: 320 };

/** 视频时间轴（秒）：0–1.33 抬起，1.33–5.04 挥手，5.04–6.42 放下（倒放段） */
const T_REST_END = 0.15;
const T_LOWER_START = 5.04;

/**
 * 智能体「经纬」：形象与挥手动效直接取自参考视频（greet.mp4，纯白底 + darken 混合）。
 * 鼠标移入时播放挥手，移出时若手在高位则跳到"放下"段自然落回。
 * mood 传 think / loading / error 时换成对应表情整图。
 */
export default function AssistantMascot({ height = 260, mood = 'happy' }) {
  const boxRef = useRef(null);
  const tiltRef = useRef(null);
  const videoRef = useRef(null);
  const hovering = useRef(false);

  const happy = mood === 'happy';

  const play = () => {
    const v = videoRef.current;
    if (!v) return;
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  };

  const handleEnter = () => {
    if (!happy || REDUCE) return;
    hovering.current = true;
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    play();
  };

  const handleLeave = () => {
    if (!happy || REDUCE) return;
    hovering.current = false;
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime;
    if (t < T_REST_END) {
      // 还在起点，直接归位，无跳变
      v.pause();
      v.currentTime = 0;
    } else if (t < T_LOWER_START) {
      // 手在高位：跳到"放下"段起点，让手臂自然落下
      v.currentTime = T_LOWER_START;
      play();
    }
    // 已在放下段：让它播完，由 onEnded 归位
  };

  const handleEnded = () => {
    const v = videoRef.current;
    if (!v) return;
    if (hovering.current && !REDUCE) {
      v.currentTime = 0;
      play();
    } else {
      v.pause();
      v.currentTime = 0;
    }
  };

  /* 鼠标跟随：轻微位移 + 3D 倾斜（注意不能加在混合同级的祖先上） */
  useEffect(() => {
    if (REDUCE) return () => {};
    const box = boxRef.current;
    const tilt = tiltRef.current;
    if (!box || !tilt) return () => {};

    const cur = { x: 0, y: 0 };
    const dst = { x: 0, y: 0 };
    let raf = 0;

    const draw = () => {
      cur.x += (dst.x - cur.x) * 0.11;
      cur.y += (dst.y - cur.y) * 0.11;
      if (Math.abs(dst.x - cur.x) < 0.001 && Math.abs(dst.y - cur.y) < 0.001) {
        cur.x = dst.x;
        cur.y = dst.y;
      }
      tilt.style.transform =
        `translate3d(${(cur.x * FOLLOW.x).toFixed(2)}px, ${(cur.y * FOLLOW.y).toFixed(2)}px, 0) ` +
        `rotateX(${(-cur.y * FOLLOW.rotX).toFixed(2)}deg) ` +
        `rotateY(${(-cur.x * FOLLOW.rotY).toFixed(2)}deg)`;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const track = (e) => {
      const r = box.getBoundingClientRect();
      if (!r.width) return;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.26;
      dst.x = Math.max(-1, Math.min(1, (e.clientX - cx) / FOLLOW.radius));
      dst.y = Math.max(-1, Math.min(1, (e.clientY - cy) / FOLLOW.radius));
    };
    const reset = () => {
      dst.x = 0;
      dst.y = 0;
    };

    window.addEventListener('pointermove', track, { passive: true });
    document.addEventListener('mouseleave', reset);
    window.addEventListener('blur', reset);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', track);
      document.removeEventListener('mouseleave', reset);
      window.removeEventListener('blur', reset);
    };
  }, []);

  return (
    <span
      ref={boxRef}
      className={`relative block select-none ${happy ? 'mascot-blend' : ''}`}
      style={{ width: Math.round(height * ASPECT), height, perspective: '800px' }}
      onPointerEnter={handleEnter}
      onPointerLeave={handleLeave}
      role="img"
      aria-label="公考经纬智能体「经纬」"
    >
      <span className="mascot-float absolute inset-0 block">
        <span ref={tiltRef} className="absolute inset-0 block" style={{ willChange: 'transform' }}>
          {happy ? (
            <video
              ref={videoRef}
              className="pointer-events-none absolute left-1/2 top-0 h-full w-auto -translate-x-1/2"
              poster={greetStill}
              muted
              playsInline
              preload="auto"
              onEnded={handleEnded}
            >
              <source src={greetWebm} type="video/webm" />
              <source src={greetMp4} type="video/mp4" />
            </video>
          ) : (
            <img
              src={MOODS[mood] || moodThink}
              alt=""
              className="mascot-layer"
              draggable={false}
            />
          )}
        </span>
      </span>
    </span>
  );
}
