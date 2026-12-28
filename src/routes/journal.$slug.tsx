import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { journalPostBySlugQueryOptions } from "@/lib/catalog";
import { pageTransitionVariants } from "@/lib/motion";
import { EditorialImage } from "@/components/EditorialPrimitives";

function formatPostDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export const Route = createFileRoute("/journal/$slug")({
  loader: async ({ context, params }) => {
    const post = await context.queryClient.ensureQueryData(
      journalPostBySlugQueryOptions(params.slug),
    );
    if (!post) throw notFound();
    return post;
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Story Not Found — OGOFF Fragrance" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    return {
      meta: [
        { title: `${loaderData.title} — OGOFF Fragrance Journal` },
        { name: "description", content: loaderData.excerpt },
        { property: "og:title", content: `${loaderData.title} — OGOFF Fragrance Journal` },
        { property: "og:description", content: loaderData.excerpt },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: JournalPostPage,
});

function JournalPostPage() {
  const { slug } = Route.useParams();
  const { data: post } = useSuspenseQuery(journalPostBySlugQueryOptions(slug));

  if (!post) return null;

  return (
    <motion.article
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="editorial-section bg-canvas"
    >
      {/* 720px reading column */}
      <div className="mx-auto max-w-[720px] px-5">
        <Link to="/journal" className="brass-underline-link mono-label">
          ← Back to the Journal
        </Link>

        <header className="mt-10 border-b border-stone pb-8">
          <div className="flex flex-wrap items-center gap-4">
            <span className="mono-label text-brass">{post.category}</span>
            <span className="mono-label text-ink/65">{formatPostDate(post.published_date)}</span>
            <span className="mono-label text-ink/65">
              {post.reading_time_minutes} min read
            </span>
          </div>

          <h1 className="mt-5 font-display text-[26px] leading-tight text-ink lg:text-[32px]">
            {post.title}
          </h1>

          <p className="mt-4 text-[17px] leading-[1.6] text-ink/70">{post.subtitle}</p>

          <p className="mono-label mt-6 text-brass">{post.coordinates}</p>
        </header>

        <div className="my-10">
          <EditorialImage imageKey={post.image_key} aspectClass="aspect-[3/2]" priority />
        </div>

        <div className="space-y-7 text-[17px] leading-[1.8] text-ink/85">
          {post.body_paragraphs.slice(0, 2).map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}

          <blockquote className="my-10 border-y border-brass py-8 font-display text-[26px] font-light italic leading-[1.35] text-ink">
            “{post.pull_quote}”
          </blockquote>

          {post.body_paragraphs.slice(2).map((paragraph, idx) => (
            <p key={`tail-${idx}`}>{paragraph}</p>
          ))}
        </div>

        <footer className="mt-16 flex flex-col gap-4 border-t border-stone pt-8 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Link to="/journal" className="brass-underline-link mono-label">
            ← All stories
          </Link>
          <Link to="/atlas" className="brass-underline-link mono-label">
            Shop all fragrances →
          </Link>
        </footer>
      </div>
    </motion.article>
  );
}
