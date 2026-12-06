import { Router } from "express";
import { JOURNAL_POSTS, WORN_QUOTES } from "../data/seed.js";
import { asyncHandler, notFound } from "../lib/http.js";
import { store } from "../lib/store.js";
import { territoryQuerySchema } from "../lib/validation.js";

export const catalogRouter = Router();

catalogRouter.get(
  "/territories",
  asyncHandler((req, res) => {
    const { terrain } = territoryQuerySchema.parse(req.query);
    const products = store.listProducts(false);
    const filtered = terrain
      ? products.filter((territory) => territory.terrain_type === terrain)
      : products;
    res.json(filtered);
  }),
);

catalogRouter.get(
  "/territories/:slug",
  asyncHandler((req, res) => {
    const slug = req.params.slug ?? "";
    const territory = store.findProductBySlug(slug);
    if (!territory || territory.is_active === false) {
      throw notFound(`No territory with slug "${slug}"`);
    }
    res.json(territory);
  }),
);

catalogRouter.get(
  "/journal",
  asyncHandler((_req, res) => {
    const sorted = [...JOURNAL_POSTS].sort((a, b) => a.sort_order - b.sort_order);
    res.json(sorted);
  }),
);

catalogRouter.get(
  "/journal/:slug",
  asyncHandler((req, res) => {
    const post = JOURNAL_POSTS.find((entry) => entry.slug === req.params.slug);
    if (!post) throw notFound(`No journal post with slug "${req.params.slug}"`);
    res.json(post);
  }),
);

catalogRouter.get(
  "/worn-quotes",
  asyncHandler((_req, res) => {
    const sorted = [...WORN_QUOTES].sort((a, b) => a.sort_order - b.sort_order);
    res.json(sorted);
  }),
);
