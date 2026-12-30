import assert from "node:assert/strict";
import test from "node:test";
import { area, configuration, hasCoordinates, price, propertyUrl, propertyPlaces } from "../components/map/propertyPresentation.mjs";

test("uses the existing INR sale price formatting and monthly rental units", () => {
  assert.equal(price({ price: 8900000 }, "sale", true), "INR 89 Lakhs onwards");
  assert.equal(price({ price: "11500000" }, "sale"), "INR 1.15 Cr");
  assert.equal(price({ price: 50000 }, "rent"), "INR 50000 / month");
  assert.equal(price({ price: 50000, price_extra_text: "Negotiable" }, "rent"), "INR 50000 / month Negotiable");
  assert.equal(price({ price: null }, "rent"), "");
});

test("chooses property-type-specific areas, including partial and scalar legacy fields", () => {
  const item = { build_up_area_min: "900", build_up_area_max: 1200, super_build_up_area_min: 1200, super_build_up_area_max: 1600 };
  assert.equal(area(item, "rent"), "900–1,200 sq ft");
  assert.equal(area(item, "sale"), "1,200–1,600 sq ft");
  assert.equal(area({ build_up_area: 750 }, "rent"), "750 sq ft");
  assert.equal(area({ super_build_up_area_max: 1200 }, "sale"), "1,200 sq ft");
  assert.equal(area({ plot_area_min: 1200, plot_area_max: 1200 }, "sale"), "1,200 sq ft");
  assert.equal(area({ build_up_area_min: null, build_up_area_max: "0" }, "rent"), "");
});

test("omits missing configuration and invalid routes or map coordinates", () => {
  assert.equal(configuration({ property_bhks: [null, { title: "2 BHK" }] }), "2 BHK");
  assert.equal(configuration({ property_bhks: [], property_type: { title: "Villas" } }), "Villas");
  assert.equal(propertyUrl({ slug: "listing" }, "rent"), "/property-for-rent/listing");
  assert.equal(propertyUrl({ slug: null }, "rent"), null);
  assert.equal(propertyUrl({ slug: "null" }, "sale"), null);
  assert.equal(hasCoordinates({ lat: 13, lng: 77 }), true);
  assert.equal(hasCoordinates({ lat: NaN, lng: 77 }), false);
  assert.equal(hasCoordinates({ lat: 91, lng: 77 }), false);
  assert.equal(hasCoordinates({ lat: 13.312, lng: 13.312 }), false);
});

test("empty and missing location results remain safe and valid records retain IDs", () => {
  assert.deepEqual(propertyPlaces([], "rent"), []);
  assert.deepEqual(propertyPlaces(false, "sale"), []);
  assert.deepEqual(propertyPlaces([{ id: 1, latitude: null, longitude: 77 }], "rent"), []);
  assert.deepEqual(propertyPlaces([{ id: 2, latitude: "13", longitude: "77", price: 50000, slug: "listing" }], "rent")
    .map(({ id, price, lat, lng, slug }) => ({ id, price, lat, lng, slug })),
    [{ id: 2, price: "INR 50000 / month", lat: 13, lng: 77, slug: "listing" }]);
});
