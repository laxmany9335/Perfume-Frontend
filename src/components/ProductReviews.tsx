import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import {
  fetchProductReviews,
  submitProductReview,
  type Review,
  type ReviewInput,
} from "@/lib/commerce";
import { errorMessage } from "@/lib/errors";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";

function Stars({ rating, className = "" }: { rating: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((value) => (
        <span key={value} className={value <= Math.round(rating) ? "text-brass" : "text-ink/20"}>
          ★
        </span>
      ))}
    </span>
  );
}

function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return value;
  }
}

function ReviewRow({ review }: { review: Review }) {
  return (
    <li className="border-b border-stone py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Stars rating={review.rating} />
          <span className="mono-label text-ink/55">{formatDate(review.createdAt)}</span>
        </div>
        <span className="mono-label text-ink/45">{review.authorName}</span>
      </div>
      <p className="mt-2 font-display text-[22px] leading-tight text-ink">{review.title}</p>
      <p className="mt-2 text-[15px] leading-relaxed text-ink/70">{review.body}</p>
    </li>
  );
}

export function ProductReviews({ slug, productName }: { slug: string; productName: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["reviews", slug],
    queryFn: () => fetchProductReviews(slug),
  });

  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const summary = data?.summary;
  const reviews = data?.reviews ?? [];

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    if (title.trim().length < 2) {
      setFormError("Add a short title.");
      return;
    }
    if (body.trim().length < 10) {
      setFormError("Share at least a sentence.");
      return;
    }
    if (!user) {
      if (authorName.trim().length < 2) {
        setFormError("Add your name or sign in.");
        return;
      }
      if (!email.trim().includes("@")) {
        setFormError("Add a valid email or sign in.");
        return;
      }
    }

    const payload: ReviewInput = {
      rating,
      title: title.trim(),
      body: body.trim(),
    };
    if (!user) {
      payload.authorName = authorName.trim();
      payload.email = email.trim();
    }

    setSubmitting(true);
    try {
      await submitProductReview(slug, payload);
      setTitle("");
      setBody("");
      setSubmitted(true);
      await queryClient.invalidateQueries({ queryKey: ["reviews", slug] });
    } catch (err) {
      setFormError(errorMessage(err, "Could not publish your review."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="editorial-section bg-canvas-alt">
      <div className="editorial-container">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone pb-6">
          <div>
            <p className="mono-label text-brass">Customer Reviews</p>
            <h2 className="mt-3 font-display text-[26px] text-ink lg:text-[32px]">
              Reviews of {productName}
            </h2>
          </div>
          <div className="text-left sm:text-right">
            {(summary?.totalReviews ?? 0) === 0 ? (
              <p className="mono-label text-ink/55">No ratings yet</p>
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-display text-[34px] leading-none text-ink">
                  {summary ? summary.averageRating.toFixed(1) : "—"}
                </span>
                <div>
                  <Stars rating={summary?.averageRating ?? 0} className="text-[18px]" />
                  <p className="mono-label mt-1 text-ink/55">
                    {summary?.totalReviews ?? 0} review
                    {(summary?.totalReviews ?? 0) === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {isLoading ? (
              <p className="mono-label text-ink/60">Loading reviews...</p>
            ) : isError ? (
              <p className="mono-label text-ink/60">
                {errorMessage(error, "Could not load reviews.")}
              </p>
            ) : reviews.length === 0 ? (
              <div className="border border-stone bg-canvas p-8">
                <p className="font-display text-[24px] text-ink">No reviews yet.</p>
                <p className="mt-2 text-[15px] text-ink/65">
                  Be the first to describe how {productName} wears on skin.
                </p>
              </div>
            ) : (
              <ul>
                {reviews.map((review) => (
                  <ReviewRow key={review.id} review={review} />
                ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-5">
            <form onSubmit={handleSubmit} noValidate className="border border-stone bg-canvas p-6">
              <p className="mono-label text-brass">Write a review</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink/65">
                {user
                  ? `Publishing as ${user.fullName || user.email}.`
                  : "Sign in to post as yourself, or just leave your name below."}
              </p>

              <div className="mt-5">
                <p className="mono-label mb-2 text-ink/70">Rating</p>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating(value)}
                      aria-label={`${value} star${value === 1 ? "" : "s"}`}
                      aria-pressed={rating === value}
                      className={`text-[26px] leading-none transition-colors ${
                        value <= rating ? "text-brass" : "text-ink/20 hover:text-brass/50"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {!user && (
                  <>
                    <EditorialInput
                      id="review-name"
                      label="Name"
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      autoComplete="name"
                    />
                    <EditorialInput
                      id="review-email"
                      label="Email (not published)"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                    />
                  </>
                )}
                <EditorialInput
                  id="review-title"
                  label="Review title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                />
                <div className="space-y-2">
                  <label htmlFor="review-body" className="mono-label block text-ink/70">
                    Your review
                  </label>
                  <textarea
                    id="review-body"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={4}
                    maxLength={2000}
                    className="w-full rounded-lg border border-ink/15 bg-canvas px-4 py-3 font-sans text-[15px] text-ink placeholder:text-ink/40 transition-colors hover:border-ink/25 focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/15"
                    placeholder="What does it smell like? How long does it last? Where did you wear it?"
                  />
                </div>
              </div>

              {formError && (
                <p role="alert" className="mono-label mt-4 text-sale">
                  {formError}
                </p>
              )}
              {submitted && !formError && (
                <p role="status" className="mono-label mt-4 text-brass">
                  Review published. Thank you.
                </p>
              )}

              <EditorialButton type="submit" fullWidth disabled={submitting} className="mt-5">
                {submitting ? "Publishing..." : "Publish review"}
              </EditorialButton>

              {!user && (
                <p className="mono-label mt-4 text-ink/55">
                  Want to manage your reviews?{" "}
                  <Link to="/account" className="text-brass hover:text-ink">
                    Go to your account
                  </Link>
                </p>
              )}
            </form>

            {summary && summary.totalReviews > 0 && (
              <div className="mt-6 border border-stone bg-canvas p-6">
                <p className="mono-label text-brass">Rating breakdown</p>
                <ul className="mt-4 space-y-2">
                  {(["5", "4", "3", "2", "1"] as const).map((star) => {
                    const count = summary.distribution[star] ?? 0;
                    const pct =
                      summary.totalReviews === 0
                        ? 0
                        : Math.round((count / summary.totalReviews) * 100);
                    return (
                      <li key={star} className="flex items-center gap-3">
                        <span className="mono-label w-10 text-ink/60">{star}★</span>
                        <div className="h-1.5 flex-1 bg-stone">
                          <div className="h-full bg-brass" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="mono-label w-8 text-right text-ink/55">{count}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
