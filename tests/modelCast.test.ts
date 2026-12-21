import { describe, expect, it } from "vitest";
import {
  INITIAL_CATEGORIES,
  MODEL_CAST_CATEGORY_SLUGS,
} from "@/lib/data/catalog";
import { localizedPath } from "@/lib/i18n/paths";

describe("Model, Brand Face & Cast section", () => {
  it("registers all three Model/Cast categories with unique slugs and SEO descriptions", () => {
    expect(MODEL_CAST_CATEGORY_SLUGS).toEqual([
      "model-ve-fotomodel",
      "marka-yuzu",
      "cast-ve-oyunculuk",
    ]);

    for (const slug of MODEL_CAST_CATEGORY_SLUGS) {
      const matches = INITIAL_CATEGORIES.filter((c) => c.slugTr === slug);
      expect(matches).toHaveLength(1);
      const cat = matches[0]!;
      expect(cat.seoDescriptionTr.length).toBeGreaterThanOrEqual(115);
      expect(cat.seoDescriptionEn.length).toBeGreaterThanOrEqual(115);
      expect(cat.isActive).toBe(true);
    }
  });

  it("maps bilingual routes cleanly via localizedPath", () => {
    expect(localizedPath("tr", "modelCast")).toBe("/tr/model-cast");
    expect(localizedPath("en", "modelCast")).toBe("/en/models-cast");
  });
});
