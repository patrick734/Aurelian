import type { Property } from "./protocol";

/**
 * Example listings for the Properties page: what a listing will look like once the fund owns
 * buildings. They are NOT properties of the fund. The photos are stock photos (see
 * public/photos/CREDITS.md) and every figure is made up for illustration; none is a forecast.
 * They are never read from the chain and never feed into any total on the site.
 */
export type ExampleListing = {
  name: string;
  kind: Property["kind"];
  summary: string;
  photo: string;
  valuation: number; // USD
  netYield: number; // fraction, annual
  occupancy: number; // 0..1
  tenants: string;
};

export const EXAMPLE_LISTINGS: ExampleListing[] = [
  {
    name: "City apartments",
    kind: "Residential",
    summary: "Mid-rise block of 42 rental apartments",
    photo: "/photos/examples/apartments.jpg",
    valuation: 8_400_000,
    netYield: 0.052,
    occupancy: 0.95,
    tenants: "42 households",
  },
  {
    name: "Glass office",
    kind: "Commercial",
    summary: "Six-floor office building, several tenants",
    photo: "/photos/examples/office.jpg",
    valuation: 14_600_000,
    netYield: 0.063,
    occupancy: 0.88,
    tenants: "7 companies",
  },
  {
    name: "Logistics warehouse",
    kind: "Industrial",
    summary: "Single-tenant distribution warehouse on a long lease",
    photo: "/photos/examples/warehouse.jpg",
    valuation: 9_800_000,
    netYield: 0.069,
    occupancy: 1,
    tenants: "1 logistics company",
  },
  {
    name: "Coastal villa",
    kind: "Residential",
    summary: "Holiday rental villa with pool, let by the week",
    photo: "/photos/examples/villa.jpg",
    valuation: 2_300_000,
    netYield: 0.046,
    occupancy: 0.72,
    tenants: "Short stays, seasonal",
  },
];
