import { useEffect, useState } from "react";
import GridRevealImage from "@/components/ui/GridRevealImage";

interface LifePhoto {
  src: string;
  width: number;
  height: number;
}

const PHOTOS: LifePhoto[] = [
  {
    src: "/images/Kirian-pics/50688775391_s_whatsapp_net-3A89D3F018856B54D08B.jpg",
    width: 978,
    height: 1414,
  },
  {
    src: "/images/Kirian-pics/50688775391_s_whatsapp_net-4A6AD08866D1DDBD798B.jpg",
    width: 1647,
    height: 2726,
  },
  {
    src: "/images/Kirian-pics/50688775391_s_whatsapp_net-4A7CD66C52EAB4BE3FF5.jpg",
    width: 853,
    height: 1280,
  },
];

export default function LifePhotosNote({ active }: { active: boolean }) {
  // Fetch personal photos only once the user first interacts with "life",
  // letting GridRevealImage animate its mosaic skeleton whenever loading misses
  // the instant cache window and render crisply at 2x thereafter.
  const [shouldLoad, setShouldLoad] = useState(active);

  useEffect(() => {
    if (active) setShouldLoad(true);
  }, [active]);

  return (
    <span className="life-photos" aria-hidden="true">
      {PHOTOS.map((photo) => (
        <span key={photo.src} className="life-photo">
          {shouldLoad && (
            <GridRevealImage
              src={photo.src}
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
