import { Router } from "express";
import { SITE_CONTENT } from "../data/siteContent.js";
import { asyncHandler } from "../lib/http.js";

export const contentRouter = Router();

contentRouter.get(
  "/site-content",
  asyncHandler((_req, res) => {
    res.json(SITE_CONTENT);
  }),
);
