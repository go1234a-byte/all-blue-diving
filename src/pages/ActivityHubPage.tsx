import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { usePageMeta } from "@/hooks/usePageMeta";
import { ACTIVITY_HUBS, hubGuides, hubRegions, hubSearchPath, type HubId } from "@/lib/activityHub";

/** /freediving, /scuba — 큰 검색어 모음 페이지. 크롤러용 본문은 빌드 때 같은 데이터로 만든다. */
const ActivityHubPage = ({ hubId }: { hubId: HubId }) => {
  const hub = ACTIVITY_HUBS[hubId];
  usePageMeta({ title: hub.title, description: hub.description, path: hub.path });
  const regions = hubRegions(hub);

  return (
    <div className="min-h-screen bg-background" style={{ wordBreak: "keep-all" }}>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link to="/" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          홈으로
        </Link>
        <h1 className="mb-4 text-3xl font-bold tracking-tight text-foreground">{hub.heading}</h1>
        <div className="space-y-3 text-base leading-relaxed text-foreground">
          {hub.intro.map((p, i) => <p key={i}>{p}</p>)}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          출처: <a href={hub.source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{hub.source.label}</a>
        </p>

        <h2 className="mb-4 mt-12 text-xl font-bold text-foreground">처음이라면 읽어 보세요</h2>
        <ul className="space-y-4">
          {hubGuides(hub).map((g) => (
            <li key={g.id}>
              <Link to={`/guide/${g.id}`} className="font-semibold text-foreground underline-offset-2 hover:underline">{g.title}</Link>
              <p className="text-sm text-muted-foreground">{g.summary}</p>
            </li>
          ))}
        </ul>

        <h2 className="mb-4 mt-12 text-xl font-bold text-foreground">{hub.regionsHeading}</h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {regions.map((r) => (
            <li key={r.path}>
              <Link to={r.path} className="text-foreground underline-offset-2 hover:underline">{r.region}</Link>
              {r.months && <span className="text-sm text-muted-foreground"> · 추천 {r.months}</span>}
            </li>
          ))}
        </ul>

        <Link to={hubSearchPath(hub)} className="mt-12 inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground">
          {hub.searchLabel} →
        </Link>
      </div>
    </div>
  );
};

export default ActivityHubPage;
