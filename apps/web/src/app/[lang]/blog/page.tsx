import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";
import { fetchPublicBlogs } from "@/lib/publicApi";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = DICTIONARIES[lang].blog;
  return {
    title: `${t.title} — CropDoctor AI`,
    description: t.subtitle,
    alternates: {
      canonical: `${SITE_URL}/${lang}/blog`,
      languages: {
        mr: `${SITE_URL}/mr/blog`,
        hi: `${SITE_URL}/hi/blog`,
        en: `${SITE_URL}/en/blog`,
      },
    },
  };
}

const PAGE_SIZE = 12;

export default async function BlogListPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const t = DICTIONARIES[lang].blog;
  const data = await fetchPublicBlogs({ language: lang, q: sp.q, limit: PAGE_SIZE, offset });

  return (
    <section className="section">
      <div className="container">
        <h1>{t.title}</h1>
        <p className="muted">{t.subtitle}</p>

        <form className="toolbar" method="get" action={`/${lang}/blog`}>
          <input
            className="input"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder={t.searchPlaceholder}
          />
          <button className="btn" type="submit">
            {t.searchBtn}
          </button>
        </form>

        {data.items.length === 0 ? (
          <div className="card" style={{ display: "grid", gap: 16 }}>
            <p className="muted" style={{ margin: 0, fontSize: "1.02rem" }}>{t.empty}</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link className="btn btn-sm" href={`/${lang}/diseases`}>{DICTIONARIES[lang].nav.diseases}</Link>
              <Link className="btn-outline btn-sm" href={`/${lang}/advisories`}>{DICTIONARIES[lang].nav.advisories}</Link>
              <Link className="btn-outline btn-sm" href={`/${lang}/download`}>{DICTIONARIES[lang].nav.download}</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="grid">
              {data.items.map((post) => (
                <article className="card card-interactive" key={post.id}>
                  {post.cover_image && (
                    <img
                      src={post.cover_image}
                      alt={post.title}
                      style={{
                        width: "100%",
                        height: 180,
                        objectFit: "cover",
                        borderRadius: 10,
                        marginBottom: 12,
                      }}
                    />
                  )}
                  <h3>
                    <Link className="link-primary" href={`/${lang}/blog/${post.slug}`}>
                      {post.title}
                    </Link>
                  </h3>
                  <p>{post.summary ?? ""}</p>
                  <div style={{ marginTop: 10 }}>
                    <Link className="link-primary" href={`/${lang}/blog/${post.slug}`}>
                      {t.readMore} →
                    </Link>
                  </div>
                </article>
              ))}
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              {page > 1 && (
                <Link
                  className="btn-outline"
                  href={`/${lang}/blog?page=${page - 1}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
                >
                  {t.prev}
                </Link>
              )}
              {offset + PAGE_SIZE < data.total && (
                <Link
                  className="btn-outline"
                  href={`/${lang}/blog?page=${page + 1}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
                >
                  {t.next}
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
