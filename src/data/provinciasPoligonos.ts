/**
 * Polígonos oficiales ADM1 de alta resolución para las 31 provincias y el Distrito Nacional
 * de la República Dominicana (incluyendo islas adyacentes: Saona, Beata, Catalina, Alto Velo y Cayos).
 * Re-exporta la fuente oficial unificada desde provinciasGeoJSONOficial.ts.
 */
import {
  PROVINCIAS_OFICIALES_RD_GEOJSON,
  ProvinciaGeoJSONFeature,
  RDOficialGeoJSONCollection,
  topojsonToGeoJSON,
} from "./provinciasGeoJSONOficial";

export type ProvinciaPoligonoGeoJSON = ProvinciaGeoJSONFeature;
export type RDGeoJSONCollection = RDOficialGeoJSONCollection;

export const PROVINCIAS_GEOJSON_RD: RDGeoJSONCollection = PROVINCIAS_OFICIALES_RD_GEOJSON;
export { topojsonToGeoJSON };
