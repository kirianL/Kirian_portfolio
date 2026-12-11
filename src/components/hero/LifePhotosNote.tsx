import { useState } from "react";
import GridRevealImage from "@/components/ui/GridRevealImage";

interface LifePhoto {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
}

const PHOTOS: LifePhoto[] = [
  {
    src: "/images/about/graduacion-2026.webp",
    srcSet:
      "/images/about/graduacion-2026-480.webp 480w, /images/about/graduacion-2026-960.webp 960w, /images/about/graduacion-2026.webp 978w",
    width: 978,
    height: 1414,
  },
  {
    src: "/images/about/limon-banderas.webp",
    srcSet:
      "/images/about/limon-banderas-480.webp 480w, /images/about/limon-banderas-960.webp 960w, /images/about/limon-banderas.webp 1647w",
    width: 1647,
    height: 2726,
  },
  {
    src: "/images/about/perro.webp",
    srcSet: "/images/about/perro-480.webp 480w, /images/about/perro.webp 853w",
    width: 853,
    height: 1280,
  },
];

export default function LifePhotosNote({ active }: { active: boolean }) {
  // Fetch personal photos only once the user first interacts with "life",
  // letting GridRevealImage animate its mosaic skeleton whenever loading misses
  // the instant cache window and render crisply at 2x thereafter.
  const [shouldLoad, setShouldLoad] = useState(active);
  if (active && !shouldLoad) {
    setShouldLoad(true);
  }

  return (
    <span className="life-photos" aria-hidden="true">
      {PHOTOS.map((photo) => (
        <span key={photo.src} className="life-photo">
          {shouldLoad && (
            <GridRevealImage
              src={photo.src}
              srcSet={photo.srcSet}
              sizes="(max-width: 639px) 78px, 124px"
              aspect={photo.width / photo.height}
              className="life-photo__media"
              fetchPriority="high"
              minDpr={2}
            />
          )}
        </span>
      ))}
    </span>
  );
}
