// 秋米地图 v5.1 — 暹罗猫 Logo 组件
// 精细手绘风格暹罗猫头像 SVG（渐变+多层细节）

interface SiameseCatLogoProps {
  size?: number;
  className?: string;
}

export function SiameseCatLogo({ size = 56, className = '' }: SiameseCatLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`animate-cat-wink ${className || ''}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* 面部渐变 — 中心暖白到边缘微暗 */}
        <radialGradient id="catFaceGrad" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FBF0DE" />
          <stop offset="55%" stopColor="#F2DCBE" />
          <stop offset="100%" stopColor="#E0C8A8" />
        </radialGradient>
        {/* 耳部外耳渐变 — 深棕 */}
        <linearGradient id="catEarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#7A5638" />
          <stop offset="100%" stopColor="#5A4028" />
        </linearGradient>
        {/* 耳内渐变 — 浅粉棕 */}
        <linearGradient id="catEarInnerGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E8B890" />
          <stop offset="100%" stopColor="#D0A070" />
        </linearGradient>
        {/* 暹罗猫面部面具 — 鼻吻部深色区域 */}
        <radialGradient id="catMaskGrad" cx="50%" cy="60%" r="32%">
          <stop offset="0%" stopColor="#6B4A28" stopOpacity="0.45" />
          <stop offset="70%" stopColor="#6B4A28" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#6B4A28" stopOpacity="0" />
        </radialGradient>
        {/* 眼睛渐变 — 蓝色深邃 */}
        <radialGradient id="catEyeGrad" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#B0D8EE" />
          <stop offset="45%" stopColor="#6AABCE" />
          <stop offset="100%" stopColor="#2E6E9E" />
        </radialGradient>
        {/* 鼻子渐变 */}
        <linearGradient id="catNoseGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E88080" />
          <stop offset="100%" stopColor="#C04040" />
        </linearGradient>
        {/* 头部柔光 */}
        <radialGradient id="catCheekGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F0C0B0" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#F0C0B0" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* === 耳朵 === */}
      {/* 左耳 — 外耳 */}
      <path
        d="M22 32 Q16 14 24 8 Q28 10 30 16 Q33 24 33 32 Z"
        fill="url(#catEarGrad)"
        stroke="#4A3220"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* 左耳 — 内耳 */}
      <path
        d="M25 28 Q22 16 26 12 Q28 14 29 19 Q30 24 29 28 Z"
        fill="url(#catEarInnerGrad)"
        opacity="0.88"
      />

      {/* 右耳 — 外耳 */}
      <path
        d="M78 32 Q84 14 76 8 Q72 10 70 16 Q67 24 67 32 Z"
        fill="url(#catEarGrad)"
        stroke="#4A3220"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* 右耳 — 内耳 */}
      <path
        d="M75 28 Q78 16 74 12 Q72 14 71 19 Q70 24 71 28 Z"
        fill="url(#catEarInnerGrad)"
        opacity="0.88"
      />

      {/* === 头部 === */}
      {/* 主头部形状 — 更自然的圆润轮廓带微颊毛 */}
      <path
        d="M20 46 Q18 34 25 25 Q34 16 50 16 Q66 16 75 25 Q82 34 80 46 Q80 62 72 70 Q62 78 50 78 Q38 78 28 70 Q20 62 20 46 Z"
        fill="url(#catFaceGrad)"
        stroke="#4A3220"
        strokeWidth="1.4"
      />

      {/* 颊毛细节 */}
      <path
        d="M20 50 Q16 54 18 60 Q20 58 22 54 Z"
        fill="#E8D0B8"
        opacity="0.6"
      />
      <path
        d="M80 50 Q84 54 82 60 Q80 58 78 54 Z"
        fill="#E8D0B8"
        opacity="0.6"
      />

      {/* 暹罗猫面部面具（鼻吻部深色渐变） */}
      <ellipse cx="50" cy="58" rx="24" ry="18" fill="url(#catMaskGrad)" />

      {/* 面颊柔光 */}
      <ellipse cx="34" cy="56" rx="8" ry="6" fill="url(#catCheekGlow)" />
      <ellipse cx="66" cy="56" rx="8" ry="6" fill="url(#catCheekGlow)" />

      {/* === 眼睛 === */}
      {/* 左眼 — 杏仁形 */}
      <path
        d="M28 46 Q34 41 40 46 Q34 52 28 46 Z"
        fill="url(#catEyeGrad)"
        stroke="#2A5070"
        strokeWidth="0.6"
      />
      {/* 左眼 — 瞳孔 */}
      <ellipse cx="34" cy="46" rx="2.2" ry="3.8" fill="#1A1A1A" />
      {/* 左眼 — 大高光 */}
      <circle cx="32.5" cy="44" r="1.3" fill="#FFFFFF" opacity="0.95" />
      {/* 左眼 — 小高光 */}
      <circle cx="35.5" cy="47.5" r="0.6" fill="#FFFFFF" opacity="0.7" />

      {/* 右眼 — 杏仁形 */}
      <path
        d="M60 46 Q66 41 72 46 Q66 52 60 46 Z"
        fill="url(#catEyeGrad)"
        stroke="#2A5070"
        strokeWidth="0.6"
      />
      {/* 右眼 — 瞳孔 */}
      <ellipse cx="66" cy="46" rx="2.2" ry="3.8" fill="#1A1A1A" />
      {/* 右眼 — 大高光 */}
      <circle cx="64.5" cy="44" r="1.3" fill="#FFFFFF" opacity="0.95" />
      {/* 右眼 — 小高光 */}
      <circle cx="67.5" cy="47.5" r="0.6" fill="#FFFFFF" opacity="0.7" />

      {/* === 鼻子 === */}
      <path
        d="M46 58 Q50 55 54 58 L50 62 Z"
        fill="url(#catNoseGrad)"
        stroke="#8A2828"
        strokeWidth="0.5"
        strokeLinejoin="round"
      />

      {/* === 嘴巴 === */}
      <path
        d="M50 62 Q50 65 46 67"
        stroke="#4A3220"
        strokeWidth="0.9"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M50 62 Q50 65 54 67"
        stroke="#4A3220"
        strokeWidth="0.9"
        fill="none"
        strokeLinecap="round"
      />

      {/* === 胡须 === */}
      {/* 左侧 — 上 */}
      <path
        d="M28 57 Q18 54 10 55"
        stroke="#5A4A38"
        strokeWidth="0.7"
        fill="none"
        strokeLinecap="round"
        opacity="0.75"
      />
      {/* 左侧 — 中 */}
      <path
        d="M28 61 Q18 61 8 63"
        stroke="#5A4A38"
        strokeWidth="0.7"
        fill="none"
        strokeLinecap="round"
        opacity="0.75"
      />
      {/* 左侧 — 下 */}
      <path
        d="M28 65 Q20 67 12 70"
        stroke="#5A4A38"
        strokeWidth="0.6"
        fill="none"
        strokeLinecap="round"
        opacity="0.65"
      />

      {/* 右侧 — 上 */}
      <path
        d="M72 57 Q82 54 90 55"
        stroke="#5A4A38"
        strokeWidth="0.7"
        fill="none"
        strokeLinecap="round"
        opacity="0.75"
      />
      {/* 右侧 — 中 */}
      <path
        d="M72 61 Q82 61 92 63"
        stroke="#5A4A38"
        strokeWidth="0.7"
        fill="none"
        strokeLinecap="round"
        opacity="0.75"
      />
      {/* 右侧 — 下 */}
      <path
        d="M72 65 Q80 67 88 70"
        stroke="#5A4A38"
        strokeWidth="0.6"
        fill="none"
        strokeLinecap="round"
        opacity="0.65"
      />
    </svg>
  );
}
