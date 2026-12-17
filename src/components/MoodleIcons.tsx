import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { BannerKey } from '../types/moodle';
import bannerMates from '../assets/images/course_banner_mates_1797530055721.jpg';
import bannerLengua from '../assets/images/course_banner_lengua_1797530055249.jpg';
import bannerTecno from '../assets/images/course_banner_tecnologia_1797530056479.jpg';
import campusHero from '../assets/images/campus_hero_malaga_1797530056032.jpg';

export const CAMPUS_HERO_IMAGE = campusHero;

const BANNER_MAP: Record<BannerKey, string> = {
  mates: bannerMates,
  lengua: bannerLengua,
  tecnologia: bannerTecno,
  general: campusHero,
};

export function JuntaBrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="6" fill="#007932" />
        <path
          d="M18 7L27 12.5V14.5H9V12.5L18 7Z"
          fill="#FFFFFF"
        />
        <path
          d="M11 16.5H14V24.5H11V16.5ZM16.5 16.5H19.5V24.5H16.5V16.5ZM22 16.5H25V24.5H22V16.5Z"
          fill="#FFFFFF"
        />
        <rect x="8" y="26" width="20" height="2.5" rx="1" fill="#A7F3D0" />
      </svg>
      <span className="font-display font-bold tracking-tight text-[#1D2125] text-sm sm:text-base">
        {compact ? (
          <>
            AulaSur<span className="hidden sm:inline"> Málaga</span>
          </>
        ) : (
          'AulaSur · Moodle Centros Málaga'
        )}
      </span>
    </span>
  );
}

export function CourseBannerImage({
  bannerKey,
  alt,
  className = 'w-full h-36 object-cover',
}: {
  bannerKey: BannerKey;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = BANNER_MAP[bannerKey] || BANNER_MAP.general;

  if (failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-[#007932]/15 via-[#E8F5EE] to-slate-100 flex items-center justify-center`}
      >
        <BookOpen className="w-8 h-8 text-[#007932]" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
