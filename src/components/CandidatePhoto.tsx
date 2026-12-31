export function CandidatePhoto({ image, name, className = "" }: { image: string; name: string; className?: string }) {
  if (!image) return null;
  // ຮູບຖືກຫຍໍ້ແລ້ວ ແລະ ເກັບຢູ່ CDN: ບໍ່ຕ້ອງຜ່ານ next/image
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/api/images/${image}`} alt={name} className={`shrink-0 rounded-xl bg-white object-cover ${className}`} />;
}
