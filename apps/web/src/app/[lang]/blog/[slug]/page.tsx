import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";
import { fetchPublicBlogDetail, fetchPublicBlogs } from "@/lib/publicApi";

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
    title: post.seo_title ?? `${post.title} — CropDoctor AI`,
    description: post.meta_description ?? post.summary ?? undefined,
    alternates: { canonical: `${SITE_URL}/${lang}/blog/${post.slug}` },
    openGraph: {
      title: post.seo_title ?? post.title,
      description: post.meta_description ?? post.summary ?? undefined,
      url: `${SITE_URL}/${lang}/blog/${post.slug}`,
      type: "article",
      publishedTime: post.published_at ?? undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: post.seo_title ?? post.title,
      description: post.meta_description ?? post.summary ?? undefined,
    },
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const dict = DICTIONARIES[lang];
  const t = dict.blog;
  const post = await fetchPublicBlogDetail(slug, lang);
  if (!post) notFound();

  const related = await fetchPublicBlogs({ language: lang, limit: 4 });
  const relatedPosts = related.items.filter((p) => p.slug !== post.slug).slice(0, 3);

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.summary ?? post.meta_description ?? "",
    datePublished: post.published_at ?? post.updated_at,
    dateModified: post.updated_at,
    inLanguage: lang,
    publisher: { "@type": "Organization", name: "CropDoctor AI", url: SITE_URL },
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: dict.nav.home, item: `${SITE_URL}/${lang}` },
      { "@type": "ListItem", position: 2, name: t.title, item: `${SITE_URL}/${lang}/blog` },
      { "@type": "ListItem", position: 3, name: post.title, item: `${SITE_URL}/${lang}/blog/${post.slug}` },
    ],
  };

  return (
    <section className="section">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([articleJsonLd, breadcrumbJsonLd]) }}
      />
      <div className="container">
        <Link className="link-primary" href={`/${lang}/blog`}>
          {t.back}
        </Link>
        <article className="card" style={{ marginTop: 16, maxWidth: 820 }}>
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
          <div style={{ whiteSpace: "pre-line", lineHeight: 1.75 }}>{post.body}</div>

          <div className="cta-row" style={{ marginTop: 24 }}>
            <Link className="btn" href={`/${lang}/download`}>
              {dict.hero.ctaDownload}
            </Link>
            <Link className="btn-outline" href={`/${lang}/contact`}>
              {dict.nav.contact}
            </Link>
          </div>
        </article>

        {relatedPosts.length > 0 && (
          <div style={{ marginTop: 28 }}>
            <h2>{dict.sections.latestBlogsTitle}</h2>
            <div className="grid">
              {relatedPosts.map((rp) => (
                <article className="card" key={rp.id}>
                  <h3>
                    <Link className="link-primary" href={`/${lang}/blog/${rp.slug}`}>
                      {rp.title}
                    </Link>
                  </h3>
                  <p>{rp.summary ?? ""}</p>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
