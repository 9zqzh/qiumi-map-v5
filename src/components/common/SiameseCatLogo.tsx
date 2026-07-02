// 秋米地图 v5.1 — 暹罗猫 Logo 组件
// 手绘风格暹罗猫头像 SVG

interface SiameseCatLogoProps {
  size?: number;
  className?: string;
}

export function SiameseCatLogo({ size = 56, className = '' }: SiameseCatLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      className={`animate-cat-wink ${className || ''}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* 左耳 */}
      <path d="M10 8 L16 2 L20 14 Z" fill="#8B6B4A" stroke="#5C4A30" strokeWidth="0.8" />
      <path d="M12 9 L16 5 L18 12 Z" fill="#D4A574" />
      {/* 右耳 */}
      <path d="M46 8 L40 2 L36 14 Z" fill="#8B6B4A" stroke="#5C4A30" strokeWidth="0.8" />
      <path d="M44 9 L40 5 L38 12 Z" fill="#D4A574" />
      {/* 头部 */}
      <ellipse cx="28" cy="30" rx="20" ry="18" fill="#F5E6D3" stroke="#5C4A30" strokeWidth="1.2" />
      {/* 面部色块 - 左 */}
      <path d="M14 24 Q12 30 16 38 Q20 36 18 28 Z" fill="#8B6B4A" opacity="0.7" />
      {/* 面部色块 - 右 */}
      <path d="M42 24 Q44 30 40 38 Q36 36 38 28 Z" fill="#8B6B4A" opacity="0.7" />
      {/* 左眼 */}
      <ellipse cx="21" cy="28" rx="3.5" ry="4.5" fill="#5A8EBE" />
      <ellipse cx="21" cy="28" rx="1.5" ry="3" fill="#2C2416" />
      <ellipse cx="20.5" cy="26.5" rx="0.8" ry="0.8" fill="#FFFFFF" />
      {/* 右眼 */}
      <ellipse cx="35" cy="28" rx="3.5" ry="4.5" fill="#5A8EBE" />
      <ellipse cx="35" cy="28" rx="1.5" ry="3" fill="#2C2416" />
      <ellipse cx="34.5" cy="26.5" rx="0.8" ry="0.8" fill="#FFFFFF" />
      {/* 鼻子 */}
      <path d="M26 35 L28 37 L30 35 Z" fill="#D45252" />
      {/* 嘴巴 */}
      <path d="M28 37 Q26 39 24 38" stroke="#5C4A30" strokeWidth="0.8" fill="none" strokeLinecap="round" />
      <path d="M28 37 Q30 39 32 38" stroke="#5C4A30" strokeWidth="0.8" fill="none" strokeLinecap="round" />
      {/* 胡须 - 左 */}
      <line x1="14" y1="34" x2="8" y2="33" stroke="#5C4A30" strokeWidth="0.5" strokeLinecap="round" />
      <line x1="14" y1="36" x2="8" y2="37" stroke="#5C4A30" strokeWidth="0.5" strokeLinecap="round" />
      {/* 胡须 - 右 */}
      <line x1="42" y1="34" x2="48" y2="33" stroke="#5C4A30" strokeWidth="0.5" strokeLinecap="round" />
      <line x1="42" y1="36" x2="48" y2="37" stroke="#5C4A30" strokeWidth="0.5" strokeLinecap="round" />
    </svg>
  );
}
