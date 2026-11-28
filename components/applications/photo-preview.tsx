"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export function PhotoPreview({ file, className = "h-36 w-full rounded-xl object-cover", alt = "Geselecteerde autofoto" }: { file: File; className?: string; alt?: string }) {
  const [preview, setPreview] = useState<{ file: File; url: string; failed: boolean } | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    const image = new window.Image();
    let current = true;
    image.onload = () => { if (current) setPreview({ file, url: objectUrl, failed: false }); };
    image.onerror = () => { if (current) setPreview({ file, url: objectUrl, failed: true }); };
    image.src = objectUrl;
    return () => {
      current = false;
      image.onload = null;
      image.onerror = null;
      image.src = "";
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  if (!preview || preview.file !== file) return <span className="text-xs text-slate-600" role="status">Foto laden…</span>;
  if (preview.failed) return <span className="text-xs font-semibold text-red-700" role="alert">Het fotovoorbeeld kon niet worden geladen. Kies de foto opnieuw.</span>;
  return <Image src={preview.url} alt={alt} width={480} height={320} unoptimized className={className} onError={() => setPreview({ ...preview, failed: true })} />;
}
