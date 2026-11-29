import { useEffect, useId, useState } from 'react';

const REDUCE =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 造型取色：与站点主色同族；唯一的高饱和点是屏幕字与胸前灯条 */
const NAVY = '#1b3c60';
const FLUOR = '#31ded8';
const WARN = '#fbbf24';

/**
 * 智能体「经纬」——按设定稿（学士帽机器人）重绘的矢量版。
 * 识别特征：学士帽 + 深蓝圆角显示器头 + 屏幕脸 + 白色机甲身体 + 胸前发光条。
 *
 * mood: happy（默认）| think | loading | error
 *   首页用 happy；think / loading / error 留给问答区的等待、加载与失败态。
 *
 * 动效一律「定时器改属性」，不用 CSS animation / SMIL：
 * 父元素带 CSS 动画时，软件渲染路径下整个 SVG 不会进入光栅化（截图全白）；
 * SMIL 在 headless 下首帧也会被延迟。改属性是普通 DOM 变更，稳定。
 */
export default function AssistantAvatar({ size = 134, mood = 'happy' }) {
  const uid = useId().replace(/:/g, '');
  const [blink, setBlink] = useState(false);
  const [talk, setTalk] = useState(false);
  const [sway, setSway] = useState(1);
  const [spin, setSpin] = useState(0);

  useEffect(() => {
    if (REDUCE) return () => {};
    let t;
    const blinkTimer = setInterval(() => {
      setBlink(true);
      t = setTimeout(() => setBlink(false), 130);
    }, 5200);
    const talkTimer = setInterval(() => setTalk((v) => !v), 680);
    const swayTimer = setInterval(() => setSway((v) => (v + 1) % 3), 1700);
    const spinTimer =
      mood === 'loading' ? setInterval(() => setSpin((v) => (v + 1) % 12), 90) : null;
    return () => {
      clearInterval(blinkTimer);
      clearTimeout(t);
      clearInterval(talkTimer);
      clearInterval(swayTimer);
      if (spinTimer) clearInterval(spinTimer);
    };
  }, [mood]);

  const g = (n) => `url(#${uid}-${n})`;
  const talking = mood === 'happy' && talk;
  const eyeL = 'M64 85 Q64 71 76 71 Q88 71 88 85';
  const eyeR = 'M112 85 Q112 71 124 71 Q136 71 136 85';

  /* ---- 屏幕脸：四种状态 ---- */
  let face;
  if (mood === 'error') {
    face = (
      <g filter={g('glow')}>
        <g stroke={WARN} strokeWidth="5.4" strokeLinecap="round">
          <path d="M66 76 L84 88" />
          <path d="M84 76 L66 88" />
          <path d="M116 76 L134 88" />
          <path d="M134 76 L116 88" />
        </g>
        <path d="M93 98 H107" stroke={WARN} strokeWidth="4.4" strokeLinecap="round" />
        <path
          d="M129 60 l8.4 14.6 h-16.8 z"
          fill="#0a1626"
          stroke={WARN}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M129 65.5 v4.4" stroke={WARN} strokeWidth="2" strokeLinecap="round" />
        <circle cx="129" cy="72.4" r="1.2" fill={WARN} />
      </g>
    );
  } else if (mood === 'loading') {
    face = (
      <g filter={g('glow')}>
        <g transform={`rotate(${spin * 30} 100 86)`}>
          <circle
            cx="100"
            cy="86"
            r="19"
            fill="none"
            stroke={FLUOR}
            strokeWidth="5.6"
            strokeLinecap="round"
            strokeDasharray="72 48"
          />
        </g>
        <circle cx="68" cy="86" r="2.4" fill={FLUOR} opacity="0.6" />
        <circle cx="132" cy="86" r="2.4" fill={FLUOR} opacity="0.6" />
      </g>
    );
  } else if (mood === 'think') {
    face = (
      <g filter={g('glow')}>
        <path
          d={eyeL}
          fill="none"
          stroke={FLUOR}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="112" cy="77" r="2.6" fill={FLUOR} />
        <circle cx="120" cy="77" r="2.6" fill={FLUOR} />
        <circle cx="128" cy="77" r="2.6" fill={FLUOR} />
        <circle cx="136" cy="77" r="2.6" fill={FLUOR} opacity="0.4" />
        <path d="M110 90 H132" stroke={FLUOR} strokeWidth="4.2" strokeLinecap="round" opacity="0.75" />
        <path d="M94 100 H106" stroke={FLUOR} strokeWidth="4.2" strokeLinecap="round" opacity="0.75" />
      </g>
    );
  } else {
    face = (
      <g filter={g('glow')}>
        {blink ? (
          <g stroke={FLUOR} strokeWidth="5.6" strokeLinecap="round">
            <path d="M66 78 H86" />
            <path d="M114 78 H134" />
          </g>
        ) : (
          <g fill="none" stroke={FLUOR} strokeWidth="6" strokeLinecap="round">
            <path d={eyeL} />
            <path d={eyeR} />
          </g>
        )}
        <path
          d={talking ? 'M92 94 Q92 102 100 102 Q108 102 108 94' : 'M93 95 Q93 100 100 100 Q107 100 107 95'}
          fill="none"
          stroke={FLUOR}
          strokeWidth="3.8"
          strokeLinecap="round"
        />
      </g>
    );
  }

  return (
    <svg
      width={size}
      height={(size * 250) / 200}
      viewBox="0 0 200 250"
      role="img"
      aria-label="公考经纬智能体形象"
      style={{ display: 'block', overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={`${uid}-shell`} x1="0.12" y1="0" x2="0.88" y2="1">
          <stop offset="0" stopColor="#4079b3" />
          <stop offset="0.5" stopColor="#244c7d" />
          <stop offset="1" stopColor="#0f2539" />
        </linearGradient>
        <linearGradient id={`${uid}-screen`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#10253d" />
          <stop offset="1" stopColor="#040b15" />
        </linearGradient>
        {/* 机身白：左侧近白、右侧压到冷灰，避免在浅灰底上糊成一片 */}
        <linearGradient id={`${uid}-limb`} x1="0" y1="0" x2="1" y2="0.15">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.48" stopColor="#f0f5fb" />
          <stop offset="1" stopColor="#c3d3e4" />
        </linearGradient>
        <linearGradient id={`${uid}-cap`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#2e5f92" />
          <stop offset="1" stopColor="#0c1f31" />
        </linearGradient>
        <linearGradient id={`${uid}-bezel`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#eef4fa" />
          <stop offset="1" stopColor="#dbe6f2" />
        </linearGradient>
        <radialGradient id={`${uid}-sheen`} cx="0.5" cy="0" r="0.9">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}-glow`} x="-70%" y="-70%" width="240%" height="240%">
          <feGaussianBlur stdDeviation="1.7" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* 统一的一圈柔边，把白色机件从浅灰底上"拎"出来 */}
        <filter id={`${uid}-soft`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow
            dx="0"
            dy="0.7"
            stdDeviation="0.9"
            floodColor="#1a3652"
            floodOpacity="0.5"
          />
        </filter>
      </defs>

      {/* 地面投影 */}
      <ellipse cx="100" cy="242" rx="52" ry="6" fill="#10243c" opacity="0.09" />

      <g filter={g('soft')}>
        {/* 腿：大腿-膝关节-小腿-靴 */}
        <rect x="79" y="168" width="20" height="27" rx="10" fill={g('limb')} />
        <ellipse cx="89" cy="194" rx="8" ry="5.5" fill={NAVY} />
        <rect x="80" y="193" width="18" height="33" rx="9" fill={g('limb')} />
        <rect x="69" y="222" width="30" height="17" rx="8.5" fill={NAVY} />

        <rect x="101" y="168" width="20" height="27" rx="10" fill={g('limb')} />
        <ellipse cx="111" cy="194" rx="8" ry="5.5" fill={NAVY} />
        <rect x="102" y="193" width="18" height="33" rx="9" fill={g('limb')} />
        <rect x="101" y="222" width="30" height="17" rx="8.5" fill={NAVY} />

        {/* 髋 + 胸甲 */}
        <rect x="84" y="160" width="32" height="20" rx="9" fill={NAVY} />
        <rect x="73" y="122" width="54" height="48" rx="16" fill={g('limb')} />
        <rect x="86" y="142" width="28" height="4.4" rx="2.2" fill={FLUOR} filter={g('glow')} />

        {/* 手臂：肩球与上臂同轴，画在胸甲之后，让肩压住胸甲边缘 */}
        <circle cx="70" cy="137" r="8" fill={NAVY} />
        <g transform="rotate(-6 70 137)">
          <rect x="61" y="137" width="18" height="30" rx="8.5" fill={g('limb')} />
          <circle cx="70" cy="166" r="5" fill={NAVY} />
          <rect x="62" y="165" width="17" height="27" rx="8" fill={g('limb')} />
          <circle cx="71" cy="192" r="7.5" fill={NAVY} />
        </g>

        <circle cx="130" cy="137" r="8" fill={NAVY} />
        <g transform="rotate(6 130 137)">
          <rect x="121" y="137" width="18" height="30" rx="8.5" fill={g('limb')} />
          <circle cx="130" cy="166" r="5" fill={NAVY} />
          <rect x="121" y="165" width="17" height="27" rx="8" fill={g('limb')} />
          <circle cx="129" cy="192" r="7.5" fill={NAVY} />
        </g>

        {/* 帽箍 → 侧耳 → 头壳 → 屏幕，帽箍最后不遮屏幕（下沿 50 = 屏幕框顶 51） */}
        <rect x="78" y="24" width="44" height="26" rx="7" fill={g('cap')} />
        <rect x="30" y="76" width="15" height="23" rx="7" fill={g('cap')} />
        <rect x="152" y="76" width="15" height="23" rx="7" fill={g('cap')} />

        <rect x="44" y="39" width="112" height="93" rx="22" fill={g('shell')} />
        <path
          d="M49 96 Q44 60 74 44"
          fill="none"
          stroke="#82b2e2"
          strokeWidth="2.6"
          strokeLinecap="round"
          opacity="0.26"
        />
        <rect x="50" y="51" width="100" height="69" rx="16" fill={g('bezel')} />
        <rect x="54" y="55" width="92" height="61" rx="13" fill={g('screen')} />
        {/* 屏幕顶部一层极淡反光，给平面加一点玻璃感 */}
        <rect x="54" y="55" width="92" height="61" rx="13" fill={g('sheen')} />

        {/* 学士帽帽板：菱形，压住头壳上沿 */}
        <path
          d="M100 2 L164 21 L100 40 L36 21 Z"
          fill={g('cap')}
          stroke={g('cap')}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M100 8 L150 21"
          stroke="#5489c0"
          strokeWidth="1.5"
          opacity="0.5"
          strokeLinecap="round"
        />

        {/* 流苏：三帧轻摆，垂在头壳外侧 */}
        <g transform={`rotate(${[-5, 0, 5][sway]} 163 21)`}>
          <path
            d="M163 21 C 172 38, 172 58, 169 74"
            fill="none"
            stroke="#b7c8db"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="169" cy="76" r="2.6" fill="#cfdcea" />
          <g stroke="#c4d3e3" strokeWidth="1.9" strokeLinecap="round">
            <path d="M169 79 L165 94" />
            <path d="M169 79 L169 95" />
            <path d="M169 79 L174 93" />
          </g>
        </g>
      </g>

      {face}
    </svg>
  );
}
