import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";
import { fetchPublicBlogDetail } from "@/lib/publicApi";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const post = await fetchPublicBlogDetail(slug, lang);
  if (!post) return {};
  return {
    title: post.seo_title ?? post.title,
    description: post.meta_description ?? post.summary ?? undefined,
    alternates: { canonical: `${SITE_URL}/${lang}/blog/${post.slug}` },
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang].blog;
  const post = await fetchPublicBlogDetail(slug, lang);
  if (!post) notFound();

  return (
    <section className="section">
      <div className="container">
        <Link className="link-primary" href={`/${lang}/blog`}>
          {t.back}
        </Link>
        <article className="card" style={{ marginTop: 16 }}>
          {post.cover_image && (
            <img
              src={post.cover_image}
              alt={post.title}
              style={{
                width: "100%",
                maxHeight: 380,
                objectFit: "cover",
                borderRadius: 12,
                marginBottom: 16,
              }}
            />
          )}
          <h1 style={{ margin: "0 0 8px" }}>{post.title}</h1>
          {post.published_at && (
            <p className="muted">{new Date(post.published_at).toLocaleDateString()}</p>
          )}
          {post.summary && <p style={{ fontWeight: 500 }}>{post.summary}</p>}
          <div style={{ whiteSpace: "pre-line" }}>{post.body}</div>
        </article>
      </div>
    </section>
  );
}
