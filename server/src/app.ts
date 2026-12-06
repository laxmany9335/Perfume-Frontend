import cors, { type CorsOptions } from "cors";
import express, { type Express } from "express";
import { config } from "./config.js";
import { ensureAdminUser } from "./lib/auth.js";
import { ApiError, errorHandler } from "./lib/http.js";
import { requestLogger, securityHeaders } from "./middleware/security.js";
import { adminRouter } from "./routes/admin.js";
import { addressesRouter } from "./routes/addresses.js";
import { analyticsRouter } from "./routes/analytics.js";
import { authRouter } from "./routes/auth.js";
import { catalogRouter } from "./routes/catalog.js";
import { contentRouter } from "./routes/content.js";
import { invoicesRouter } from "./routes/invoices.js";
import { newsletterRouter } from "./routes/newsletter.js";
import { ordersRouter } from "./routes/orders.js";
import { paymentsRouter } from "./routes/payments.js";
import { reviewsRouter } from "./routes/reviews.js";
import { shippingRouter } from "./routes/shipping.js";
import { supportRouter } from "./routes/support.js";
import { surveyRouter } from "./routes/survey.js";

function corsOptions(): CorsOptions {
  return {
    credentials: true,
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (config.corsAllowAll || config.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    exposedHeaders: ["Retry-After", "Content-Disposition"],
    maxAge: 600,
  };
}

function isUploadPath(req: { url?: string | undefined }): boolean {
  return (req.url ?? "").startsWith("/api/admin/uploads");
}

// The Razorpay webhook must see the raw bytes to verify its HMAC signature,
// so it is excluded from the JSON body parser and parsed by the route itself.
function isRawBodyPath(req: { url?: string | undefined }): boolean {
  return (req.url ?? "").startsWith("/api/payment/webhook");
}

function isJsonRequest(req: { headers: Record<string, string | string[] | undefined> }): boolean {
  const header = req.headers["content-type"];
  const contentType = Array.isArray(header) ? header[0] : header;
  return (
    typeof contentType === "string" && contentType.toLowerCase().startsWith("application/json")
  );
}

export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  ensureAdminUser();

  app.use(securityHeaders);
  app.use(requestLogger);
  app.use(cors(corsOptions()));
  app.use(
    express.json({
      limit: "1mb",
      type: (req) => isJsonRequest(req) && !isUploadPath(req) && !isRawBodyPath(req),
    }),
  );

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", uptime: process.uptime() });
  });

  app.use("/api", catalogRouter);
  app.use("/api", contentRouter);
  app.use("/api", surveyRouter);
  app.use("/api", addressesRouter);
  app.use("/api", ordersRouter);
  app.use("/api", paymentsRouter);
  app.use("/api", shippingRouter);
  app.use("/api", invoicesRouter);
  app.use("/api", supportRouter);
  app.use("/api", analyticsRouter);
  app.use("/api", newsletterRouter);
  app.use("/api", authRouter);
  app.use("/api", reviewsRouter);
  app.use("/api", adminRouter);

  app.use((_req, _res, next) => {
    next(new ApiError(404, "Route not found", "not_found"));
  });

  app.use(errorHandler);
  return app;
}
