import { useEffect } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { usePageMeta } from "@/hooks/usePageMeta";
import { DIVE_BASICS, DIVE_BASICS_NOTICE } from "@/content/diveBasics";
import { handleImageFallback } from "@/lib/image";

/** /guide — 다이빙 기초·안전 글 모음, /guide/:id — 글 하나(글마다 검색어 제목). */
const GuidePage = () => {
  const { id } = useParams();
  const article = id ? DIVE_BASICS.find((g) => g.id === id) : undefined;
  usePageMeta(
    article
      ? { title: article.seo.title, description: article.seo.description, path: `/guide/${article.id}` }
      : {
          title: "스킨스쿠버 자격증 종류·오픈워터 기간·체험다이빙 차이 - 다이빙 기초 가이드",
          description: "스킨스쿠버(스쿠버다이빙) 자격증 종류와 순서, 오픈워터 기간, 체험다이빙과 펀다이빙의 차이, 다이빙 후 비행까지 출처와 함께 정리했어요.",
          path: "/guide",
        },
  );
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    // 앱의 스크롤 복원이 끝난 뒤에 이동해야 한다(바로 하면 맨 위로 되돌아감).
    const id = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 150);
    return () => window.clearTimeout(id);
  }, [hash]);

  if (id && !article) return <Navigate to="/guide" replace />;
  const shown = article ? [article] : DIVE_BASICS;

  return (
    <div className="min-h-screen bg-background" style={{ wordBreak: "keep-all" }}>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link to={article ? "/guide" : "/"} className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          {article ? "다이빙 기초 가이드" : "홈으로"}
        </Link>
        {article ? (
          <p className="mb-6 text-sm text-muted-foreground">{DIVE_BASICS_NOTICE}</p>
        ) : (
          <>
            <h1 className="mb-2 text-3xl font-bold tracking-tight text-foreground">다이빙 기초·안전 가이드</h1>
            <p className="mb-4 text-base text-muted-foreground">떠나기 전에 알아 둘 것들. {DIVE_BASICS_NOTICE}</p>
            <p className="mb-10 flex gap-4 text-sm font-semibold">
              <Link to="/scuba" className="underline underline-offset-2">스쿠버다이빙(스킨스쿠버) 모아 보기 →</Link>
              <Link to="/freediving" className="underline underline-offset-2">프리다이빙 모아 보기 →</Link>
            </p>
          </>
        )}

        <div className="space-y-14">
          {shown.map((g) => (
            <article key={g.id} id={g.id} className="scroll-mt-20">
              <img src={g.image} alt="" onError={handleImageFallback} loading="lazy" className="mb-5 aspect-[16/9] w-full rounded-2xl object-cover" />
              {article ? (
                <h1 className="mb-3 text-3xl font-bold tracking-tight text-foreground">{g.title}</h1>
              ) : (
                <h2 className="mb-3 text-2xl font-bold tracking-tight text-foreground">
                  <Link to={`/guide/${g.id}`} className="hover:underline">{g.title}</Link>
                </h2>
              )}
              <div className="space-y-3 text-base leading-relaxed text-foreground">
                {g.body.map((p, i) => <p key={i}>{p}</p>)}
              </div>
              <div className="mt-4 text-sm text-muted-foreground">
                {g.sources.length > 0 ? (
                  <ul className="space-y-1">
                    {g.sources.map((s) => (
                      <li key={s.url}>
                        출처: <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">{s.label}</a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>올블루 편집 · 일반 안내</p>
                )}
                <p className="mt-1">확인일 {g.checkedAt}</p>
              </div>
            </article>
          ))}
        </div>
        {article && (
          <nav className="mt-14 border-t pt-8">
            <h2 className="mb-4 text-lg font-bold text-foreground">다른 다이빙 기초 가이드</h2>
            <ul className="space-y-2 text-base">
              {DIVE_BASICS.filter((g) => g.id !== article.id).map((g) => (
                <li key={g.id}><Link to={`/guide/${g.id}`} className="text-foreground underline-offset-2 hover:underline">{g.title}</Link></li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
};

export default GuidePage;
