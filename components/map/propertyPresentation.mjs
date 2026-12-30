import { changeNumberFormat } from "../../common/ChangeNumberFormat.js";

export const propertyUrl = (item, type) => typeof item.slug === "string" && item.slug.trim() && item.slug !== "null" ? `/property-for-${type}/${item.slug}` : null;
export const location = item => item.location_area?.title || item.location?.title || item.address;
export const configuration = item => item.property_bhks?.map(b => b?.title).filter(Boolean).join(", ") || item.property_type?.title;

export function price(item, type, full = false) {
  if (!Number.isFinite(Number(item.price)) || Number(item.price) <= 0) return "";
  const supplied = item.price_extra_text || "";
  const extra = type === "rent"
    ? (/month|monthly|\/mo\b|\bpm\b/i.test(supplied) ? supplied : ["/ month", supplied].filter(Boolean).join(" "))
    : supplied || (full ? "onwards" : "");
  return ["INR", changeNumberFormat(item.price), extra].filter(Boolean).join(" ");
}

export function hasCoordinates({ lat, lng }) {
  // Equal values mean one coordinate was entered in both fields; no location in India has them.
  return Number.isFinite(lat) && Number.isFinite(lng) && lat !== lng
    && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

export function area(item, type) {
  const field = type === "rent" ? "build_up_area" : "super_build_up_area";
  const ranges = [
    [item[field + "_min"], item[field + "_max"]],
    [item[field]],
    [item.super_build_up_area_min, item.super_build_up_area_max],
    [item.super_build_up_area],
    [item.plot_area_min, item.plot_area_max],
    [item.plot_area],
    [item.carpet_area_min, item.carpet_area_max],
    [item.carpet_area],
  ];
  for (const range of ranges) {
    const sizes = [...new Set(range.map(Number).filter(n => Number.isFinite(n) && n > 0))];
    if (sizes.length) return sizes.map(n => n.toLocaleString("en-IN")).join("–") + " sq ft";
  }
  return "";
}

export function propertyPlaces(items, type) {
  if (!Array.isArray(items)) return [];
  return items.filter(Boolean).map(item => ({
    id: item.id,
    type,
    slug: item.slug,
    name: item.title,
    address: item.address,
    lat: parseFloat(item.latitude),
    lng: parseFloat(item.longitude),
    image: item.cover_image?.url,
    price: price(item, type),
  })).filter(hasCoordinates);
}
