import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "@/hooks/useAuth";
import { saveBlob } from "@/lib/api";
import { apiConnector } from "@/lib/apiConnector";
import { API_ROUTES } from "@/lib/apiRoutes";
import { formatPrice } from "@/lib/catalog";
import {
  adminGetAnalytics,
  type AnalyticsDashboard,
  type AnalyticsRangePreset,
} from "@/lib/commerce";
import { pageTransitionVariants } from "@/lib/motion";
import { EditorialButton } from "@/components/EditorialPrimitives";
import { RequireAdmin } from "@/components/auth/RequireAuth";

export const Route = createFileRoute("/admin-analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — gameofperfumes" },
      {
        name: "description",
        content: "Traffic, revenue, conversion funnel, and product love for the atelier.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminAnalyticsPageGuard,
});

function AdminAnalyticsPageGuard() {
  return (
    <RequireAdmin>
      <AdminAnalyticsPage />
    </RequireAdmin>
  );
}

const RANGES: Array<{ value: AnalyticsRangePreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

function KpiCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="border border-stone bg-canvas-alt p-5">
      <p className="mono-label text-ink/55">{label}</p>
      <p className="mt-2 font-display text-[30px] leading-none text-ink">{value}</p>
      {hint && <p className="mono-label mt-2 text-ink/45">{hint}</p>}
    </div>
  );
}

function Breakdown({
  title,
  rows,
  emptyText,
}: {
  title: string;
  rows: Array<{ name: string; count: number }>;
  emptyText: string;
}) {
  return (
    <div className="border border-stone bg-canvas p-5">
      <p className="mono-label text-brass">{title}</p>
      {rows.length === 0 ? (
        <p className="mono-label mt-4 text-ink/45">{emptyText}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((row) => (
            <li key={row.name} className="flex items-center justify-between gap-3">
              <span className="truncate text-[14px] text-ink/75">{row.name}</span>
              <span className="mono-label text-ink">{row.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Dashboard({ data }: { data: AnalyticsDashboard }) {
  const { traffic, productLove, kpis, series } = data;
  const chartData = series.map((point) => ({
    ...point,
    revenue: Math.round(point.revenueCents / 100),
  }));
  const funnelSteps = [
    { label: "Product views", value: productLove.funnel.views },
    { label: "Added to cart", value: productLove.funnel.cartAdds },
    { label: "Checkout started", value: productLove.funnel.checkouts },
    { label: "Orders placed", value: productLove.funnel.purchases },
  ];
  const funnelMax = Math.max(1, ...funnelSteps.map((step) => step.value));

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          label="Revenue"
          value={formatPrice(kpis.revenueCents)}
          hint="Excluding cancelled"
        />
        <KpiCard
          label="Average Order"
          value={formatPrice(kpis.averageOrderValueCents)}
          hint={`${kpis.orders.inRange} orders in range`}
        />
        <KpiCard
          label="Visitors"
          value={String(traffic.uniqueVisitors)}
          hint={`${traffic.pageViews} page views`}
        />
        <KpiCard
          label="Repeat Rate"
          value={`${kpis.repeatPurchaseRate}%`}
          hint={`${kpis.newCustomers} new · ${kpis.returningCustomers} returning`}
        />
        <KpiCard
          label="Cart Abandonment"
          value={`${kpis.cartAbandonmentRate}%`}
          hint={`Bounce ${traffic.bounceRate}%`}
        />
        <KpiCard
          label="Lifetime Value"
          value={formatPrice(kpis.customerLifetimeValueCents)}
          hint="Per customer"
        />
        <KpiCard
          label="Orders Today"
          value={String(kpis.orders.today)}
          hint={`${kpis.orders.week} this week`}
        />
        <KpiCard
          label="Realtime"
          value={String(traffic.realtimeVisitors)}
          hint="Visitors in last 5 min"
        />
      </div>

      <div className="border border-stone bg-canvas-alt p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="mono-label text-brass">Revenue & Traffic</p>
          <p className="mono-label text-ink/45">Daily · revenue in rupees</p>
        </div>
        <div className="mt-6 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#d8d2c4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "#5c5c52" }}
                tickFormatter={(value: string) => value.slice(5)}
                axisLine={{ stroke: "#d8d2c4" }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: "#5c5c52" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: "#8a7442" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "#fffdf8",
                  border: "1px solid #d8d2c4",
                  borderRadius: 2,
                  fontSize: 12,
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="pageViews"
                name="Page views"
                fill="#d8d2c4"
                barSize={12}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="revenue"
                name="Revenue (₹)"
                stroke="#3f4a32"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Breakdown title="Devices" rows={traffic.devices} emptyText="No device data yet." />
        <Breakdown title="Sources" rows={traffic.sources} emptyText="No referrer data yet." />
        <Breakdown
          title="Top Pages"
          rows={traffic.topPaths.map((row) => ({ name: row.name, count: row.count }))}
          emptyText="No page views yet."
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="border border-stone bg-canvas p-6">
          <p className="mono-label text-brass">Conversion Funnel</p>
          <div className="mt-5 space-y-4">
            {funnelSteps.map((step) => (
              <div key={step.label}>
                <div className="flex items-center justify-between">
                  <span className="mono-label text-ink/65">{step.label}</span>
                  <span className="mono-label text-ink">{step.value}</span>
                </div>
                <div className="mt-1 h-2 w-full bg-stone/60">
                  <div
                    className="h-full bg-olive"
                    style={{ width: `${Math.round((step.value / funnelMax) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-stone bg-canvas p-6">
          <p className="mono-label text-brass">Review Sentiment</p>
          <div className="mt-5 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { name: "Positive", value: productLove.sentiment.positive },
                  { name: "Neutral", value: productLove.sentiment.neutral },
                  { name: "Negative", value: productLove.sentiment.negative },
                ]}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke="#d8d2c4" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#5c5c52" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11, fill: "#5c5c52" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: "#fffdf8",
                    border: "1px solid #d8d2c4",
                    borderRadius: 2,
                    fontSize: 12,
                  }}
                  formatter={(value) => `${Number(value)}%`}
                />
                <Bar dataKey="value" fill="#8a7442" barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mono-label mt-2 text-ink/45">
            Based on {productLove.sentiment.totalReviews} approved reviews in range.
          </p>
        </div>
      </div>

      <div className="border border-stone bg-canvas-alt p-6">
        <p className="mono-label text-brass">Product Love</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <thead>
              <tr className="border-b border-stone">
                <th className="mono-label py-2 pr-4 text-ink/55">Product</th>
                <th className="mono-label py-2 pr-4 text-ink/55">Views</th>
                <th className="mono-label py-2 pr-4 text-ink/55">Cart Adds</th>
                <th className="mono-label py-2 pr-4 text-ink/55">Purchases</th>
                <th className="mono-label py-2 pr-4 text-ink/55">CVR</th>
                <th className="mono-label py-2 text-ink/55">Love</th>
              </tr>
            </thead>
            <tbody>
              {productLove.top.length === 0 ? (
                <tr>
                  <td colSpan={6} className="mono-label py-4 text-ink/45">
                    No product activity in this range yet.
                  </td>
                </tr>
              ) : (
                productLove.top.map((product) => (
                  <tr key={product.slug} className="border-b border-stone/60">
                    <td className="py-3 pr-4 font-display text-[17px] text-ink">{product.name}</td>
                    <td className="mono-label py-3 pr-4 text-ink/70">{product.views}</td>
                    <td className="mono-label py-3 pr-4 text-ink/70">{product.cartAdds}</td>
                    <td className="mono-label py-3 pr-4 text-ink/70">{product.purchases}</td>
                    <td className="mono-label py-3 pr-4 text-ink/70">{product.conversionRate}%</td>
                    <td className="mono-label py-3 text-brass">{product.loveScore}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="border border-stone bg-canvas p-6">
          <p className="mono-label text-brass">Best Sellers</p>
          <ul className="mt-4 divide-y divide-stone">
            {productLove.bestSellers.length === 0 ? (
              <li className="mono-label py-3 text-ink/45">No sales in this range yet.</li>
            ) : (
              productLove.bestSellers.map((product) => (
                <li key={product.slug} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-display text-[18px] text-ink">{product.name}</p>
                    <p className="mono-label text-ink/50">{product.purchases} units</p>
                  </div>
                  <span className="mono-label text-brass">
                    {product.avgRating > 0
                      ? `${product.avgRating}★`
                      : `${product.cartAdds} cart adds`}
                  </span>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="border border-stone bg-canvas p-6">
          <p className="mono-label text-brass">Low Converting</p>
          <ul className="mt-4 divide-y divide-stone">
            {productLove.lowConverting.length === 0 ? (
              <li className="mono-label py-3 text-ink/45">
                Every viewed product has converted — or not enough views yet.
              </li>
            ) : (
              productLove.lowConverting.map((product) => (
                <li key={product.slug} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-display text-[18px] text-ink">{product.name}</p>
                    <p className="mono-label text-ink/50">{product.views} views</p>
                  </div>
                  <span className="mono-label text-ink/60">0 purchases</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}

function AdminAnalyticsPage() {
  const { user, isReady, isAdmin } = useAuth();
  const [preset, setPreset] = useState<AnalyticsRangePreset>("30d");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const analyticsQuery = useQuery({
    queryKey: ["admin", "analytics", preset],
    queryFn: () => adminGetAnalytics({ range: preset }),
    enabled: isAdmin,
  });

  async function handleExport() {
    setExporting(true);
    setExportError("");
    try {
      const blob = await apiConnector.blob(API_ROUTES.admin.analytics, {
        range: preset,
        format: "csv",
      });
      saveBlob(blob, `analytics-${preset}.csv`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Could not export analytics.");
    } finally {
      setExporting(false);
    }
  }

  if (!isReady) {
    return (
      <div className="editorial-section bg-canvas">
        <div className="editorial-container">
          <p className="mono-label text-ink/60">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="editorial-section bg-canvas">
        <div className="editorial-container max-w-xl">
          <p className="mono-label text-brass">Restricted</p>
          <h1 className="mt-4 font-display text-[40px] text-ink">Analytics</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-ink/70">
            {user
              ? "This account does not have administrator access."
              : "Sign in with an administrator account to view analytics."}
          </p>
          <Link
            to="/account"
            className="mt-6 inline-flex h-12 items-center justify-center rounded-[2px] bg-olive px-8 font-mono text-[12px] uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-ink"
          >
            {user ? "Switch Account" : "Sign In"}
          </Link>
        </div>
      </div>
    );
  }

  const data = analyticsQuery.data;

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="editorial-section bg-canvas"
    >
      <div className="editorial-container">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mono-label text-brass">Atelier Telemetry</p>
            <h1 className="mt-4 font-display text-[44px] leading-[1.05] text-ink lg:text-[60px]">
              Analytics
            </h1>
          </div>
          <Link to="/admin" className="brass-underline-link mono-label">
            ← Back to Admin Studio
          </Link>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-stone py-4">
          <div className="flex flex-wrap gap-2">
            {RANGES.map((range) => (
              <button
                key={range.value}
                type="button"
                onClick={() => setPreset(range.value)}
                className={`mono-label rounded-[2px] px-4 py-2 transition-colors duration-200 ${
                  preset === range.value
                    ? "bg-olive text-canvas"
                    : "border border-stone text-ink/75 hover:border-ink"
                }`}
              >
                {range.label}
              </button>
            ))}
          </div>
          <EditorialButton variant="secondary" onClick={handleExport} disabled={exporting}>
            {exporting ? "Preparing CSV..." : "Export CSV"}
          </EditorialButton>
        </div>

        {exportError && (
          <p role="alert" className="mono-label mt-4 text-ink">
            {exportError}
          </p>
        )}

        <div className="mt-8">
          {analyticsQuery.isLoading ? (
            <p className="mono-label text-ink/60">Reading telemetry...</p>
          ) : analyticsQuery.isError ? (
            <p className="mono-label text-ink">
              {analyticsQuery.error instanceof Error
                ? analyticsQuery.error.message
                : "Could not load analytics."}
            </p>
          ) : data ? (
            <Dashboard data={data} />
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}
