import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { journalPostsQueryOptions } from "@/lib/catalog";
import { pageTransitionVariants, revealVariants, staggerContainerVariants } from "@/lib/motion";
import { EditorialImage } from "@/components/EditorialPrimitives";

function formatPostDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export const Route = createFileRoute("/journal/")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(journalPostsQueryOptions());
  },
  head: () => ({
    meta: [
      { title: "The Journal — OGOFF Fragrance" },
      {
        name: "description",
        content:
          "Stories from the OGOFF atelier: the ingredients we use, how our fragrances are made, and what goes into every small batch.",
      },
      { property: "og:title", content: "The Journal — OGOFF Fragrance" },
      {
        property: "og:description",
        content:
          "Stories from the OGOFF atelier: the ingredients we use, how our fragrances are made, and what goes into every small batch.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JournalIndexPage,
});

function JournalIndexPage() {
  const { data: posts } = useSuspenseQuery(journalPostsQueryOptions());

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="bg-canvas"
    >
      <section className="border-b border-stone py-16 lg:py-24">
        <div className="editorial-container">
          <p className="mono-label text-brass">The Journal</p>
          <h1 className="mt-4 font-display text-[30px] leading-tight text-ink lg:text-[36px]">
            Journal
          </h1>
          <p className="mt-4 max-w-xl text-[17px] leading-[1.6] text-ink/70">
            Stories from our Pune atelier — the ingredients we use, how our fragrances are made, and
            what goes into every small batch.
          </p>
        </div>
      </section>

      <section className="editorial-section bg-canvas-alt">
        <div className="editorial-container">
          <motion.div
            variants={staggerContainerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-3"
          >
            {posts.map((post) => (
              <motion.article
                key={post.id}
                variants={revealVariants}
                className="border border-transparent bg-canvas transition-colors duration-200 hover:border-stone"
              >
                <Link to="/journal/$slug" params={{ slug: post.slug }} className="block">
                  <EditorialImage imageKey={post.image_key} aspectClass="aspect-[3/2]" />
                  <div className="p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="mono-label text-brass">{post.category}</span>
                      <span className="mono-label text-ink/65">
                        {post.reading_time_minutes} min read
                      </span>
                    </div>
                    <h2 className="mt-3 font-display text-[26px] leading-snug text-ink">
                      {post.title}
                    </h2>
                    <p className="mt-3 text-[15px] leading-relaxed text-ink/65">{post.excerpt}</p>
                    <p className="mono-label mt-6 border-t border-stone pt-4 text-ink/65">
                      {post.coordinates} · {formatPostDate(post.published_date)}
                    </p>
                  </div>
                </Link>
              </motion.article>
            ))}
          </motion.div>
        </div>
      </section>
    </motion.div>
  );
}
