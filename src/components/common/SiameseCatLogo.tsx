// 秋米地图 v5.1 — 暹罗猫 Logo 组件
// 照搬初始版全身暹罗猫 SVG 样式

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
      {/* 背景圆 */}
      <circle cx="50" cy="50" r="48" fill="#FFE0C0" />
      {/* 身体 */}
      <ellipse cx="50" cy="72" rx="22" ry="18" fill="#FDF5E6" />
      {/* 头部 */}
      <ellipse cx="50" cy="42" rx="20" ry="17" fill="#FDF5E6" />
      {/* 左耳 */}
      <polygon points="33,34 36,18 44,28" fill="#8B5E3C" />
      {/* 右耳 */}
      <polygon points="67,34 64,18 56,28" fill="#8B5E3C" />
      {/* 左耳内 */}
      <polygon points="35,32 37,22 42,29" fill="#F5C2B0" />
      {/* 右耳内 */}
      <polygon points="65,32 63,22 58,29" fill="#F5C2B0" />
      {/* 面部面具 */}
      <ellipse cx="50" cy="45" rx="12" ry="9" fill="#8B5E3C" />
      {/* 左眼虹膜 */}
      <ellipse cx="44" cy="40" rx="5" ry="5.5" fill="#4DB6E8" />
      {/* 右眼虹膜 */}
      <ellipse cx="56" cy="40" rx="5" ry="5.5" fill="#4DB6E8" />
      {/* 左眼瞳孔 */}
      <ellipse cx="44" cy="40" rx="2.5" ry="3.5" fill="#1565C0" />
      {/* 右眼瞳孔 */}
      <ellipse cx="56" cy="40" rx="2.5" ry="3.5" fill="#1565C0" />
      {/* 左眼高光 */}
      <circle cx="46" cy="37.5" r="1.5" fill="#fff" opacity="0.8" />
      {/* 右眼高光 */}
      <circle cx="58" cy="37.5" r="1.5" fill="#fff" opacity="0.8" />
      {/* 鼻子 */}
      <polygon points="50,44 47,48 53,48" fill="#F5B8A0" />
      {/* 嘴巴 */}
      <path d="M47,48 Q50,52 53,48" fill="none" stroke="#6B3E2C" strokeWidth="0.8" />
      {/* 胡须 - 左上 */}
      <line x1="30" y1="43" x2="40" y2="45" stroke="#6B3E2C" strokeWidth="0.6" opacity="0.5" />
      {/* 胡须 - 左下 */}
      <line x1="30" y1="47" x2="40" y2="47" stroke="#6B3E2C" strokeWidth="0.6" opacity="0.5" />
      {/* 胡须 - 右上 */}
      <line x1="70" y1="43" x2="60" y2="45" stroke="#6B3E2C" strokeWidth="0.6" opacity="0.5" />
      {/* 胡须 - 右下 */}
      <line x1="70" y1="47" x2="60" y2="47" stroke="#6B3E2C" strokeWidth="0.6" opacity="0.5" />
      {/* 左爪 */}
      <ellipse cx="37" cy="84" rx="7" ry="5" fill="#8B5E3C" />
      {/* 右爪 */}
      <ellipse cx="63" cy="84" rx="7" ry="5" fill="#8B5E3C" />
      {/* 尾巴 */}
      <path
        d="M72,70 Q85,60 82,50 Q80,42 85,38"
        fill="none"
        stroke="#8B5E3C"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* 左脸颊 */}
      <ellipse cx="38" cy="46" rx="4" ry="2.5" fill="#F5C2B0" opacity="0.4" />
      {/* 右脸颊 */}
      <ellipse cx="62" cy="46" rx="4" ry="2.5" fill="#F5C2B0" opacity="0.4" />
    </svg>
  );
}
