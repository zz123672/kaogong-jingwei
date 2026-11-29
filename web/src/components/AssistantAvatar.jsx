import { useEffect, useState } from 'react';

/**
 * 智能体形象「经纬」：参照 WorkBuddy 客户端 ID 的视觉语言——
 * 单一圆角几何主体 + 单向渐变 + 白色竖直胶囊眼 + 无描边大留白。
 * 唯一区别是给它加了一张会开合的嘴（原形象无嘴）。
 *
 * 眨眼与说话用定时器改属性，而不是 CSS/SMIL 动画：实测父元素带 CSS 动画时，
 * 软件渲染路径下整个 SVG 不会被绘制（截图全白）；改属性是普通 DOM 变更，稳定。
 */
const REDUCE =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function AssistantAvatar({ size = 124 }) {
  const [talking, setTalking] = useState(false);
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    if (REDUCE) return () => {};
    const talk = setInterval(() => setTalking((v) => !v), 640);
    let closeTimer;
    const cycle = setInterval(() => {
      setBlink(true);
      closeTimer = setTimeout(() => setBlink(false), 130);
    }, 5200);
    return () => {
      clearInterval(talk);
      clearInterval(cycle);
      clearTimeout(closeTimer);
    };
  }, []);

  const eyeH = blink ? 3 : 23;
  const eyeY = blink ? 51 : 42;
  const mouthH = talking ? 14 : 6;
  const mouthY = talking ? 73 : 77.5;

  return (
    <div>
      <svg
        width={size}
        height={(size * 150) / 128}
        viewBox="0 0 128 150"
        role="img"
        aria-label="公考经纬智能体形象"
      >
        <defs>
          <linearGradient id="gkHead" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3a6d9d" />
            <stop offset="0.55" stopColor="#24507c" />
            <stop offset="1" stopColor="#17324e" />
          </linearGradient>
        </defs>

        {/* 肩：深一档，让头从浅灰底上浮出来 */}
        <rect x="18" y="102" width="92" height="46" rx="22" fill="#142638" />
        {/* 头 */}
        <rect x="14" y="7" width="100" height="99" rx="35" fill="url(#gkHead)" />
        {/* 眼：竖直胶囊，与 WorkBuddy 一致 */}
        <rect x="45" y={eyeY} width="11" height={eyeH} rx="5.5" fill="#fff" />
        <rect x="72" y={eyeY} width="11" height={eyeH} rx="5.5" fill="#fff" />
        {/* 嘴：高度在 6↔13 之间切换，看起来在说话 */}
        <rect x="50" y={mouthY} width="28" height={mouthH} rx={mouthH / 2} fill="#fff" />
      </svg>
    </div>
  );
}
