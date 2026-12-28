import { fetchRentProperties, fetchSaleProperties } from "@services/APIs/common.service";

const fetchProperties = type => type === "rent" ? fetchRentProperties : fetchSaleProperties;

export async function fetchMapProperties(type, filters, isActive) {
  const records = new Map();
  let pageCount = 1;

  for (let page = 1; page <= pageCount && isActive(); page++) {
    const response = await fetchProperties(type)({
      ...filters,
      populate: "cover_image",
      "pagination[pageSize]": 100,
      "pagination[page]": page,
      sort: "id:asc",
    });
    const pagination = response?.meta?.pagination;
    if (!Array.isArray(response?.data) || pagination?.page !== page ||
        !Number.isInteger(pagination.pageCount)) {
      throw new Error("Could not load map results");
    }
    pageCount = pagination.pageCount;
    response.data.forEach(item => records.set(item.id, item));
  }

  return [...records.values()];
}

export async function fetchMapPropertyDetails(type, id) {
  const response = await fetchProperties(type)({
    "filters[id][$eq]": id,
    populate: "cover_image,images,amenities,brochure,developer,property_type,location,location_area,property_bhks",
  });
  return response?.data?.[0];
}
