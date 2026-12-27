/** Collect a public profile snapshot without storing raw API responses. */
import * as queries from "./queries.mjs";

const timeZone = "CET";
const clock = new Intl.DateTimeFormat("en", { timeZone, hour: "2-digit", hourCycle: "h23" });
// Swedish year-month formatting uses the calendar's YYYY-MM keys.
const mergeMonth = new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit" });

/** Build a query function that rejects failed or partial responses without logging their contents. */
export function graphql(token, request = fetch) {
  if (!token) throw new Error("GITHUB_TOKEN is required");
  return async (query, variables) => {
    const response = await request("https://api.github.com/graphql", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    if (!response.ok) throw new Error("GitHub HTTP " + response.status);
    const { data, errors } = await response.json();
    if (!data || errors?.length) throw new Error("GitHub GraphQL error");
    return data;
  };
}

/** Yield connection nodes in order, failing on a broken cursor instead of truncating the result. */
async function* pages(load) {
  let after = null;
  do {
    const { nodes, pageInfo } = await load(after);
    yield* nodes;
    if (!pageInfo.hasNextPage) return;
    if (!pageInfo.endCursor || after === pageInfo.endCursor) throw new Error("Missing GitHub cursor");
    after = pageInfo.endCursor;
  } while (after);
}

/** Sum each account year using the headline snapshot for every date it shows. */
async function calendar(query) {
  const { user } = await query(queries.profile, {});
  const { restrictedContributionsCount, contributionCalendar } = user.contributionsCollection;
  const days = contributionCalendar.weeks.flatMap(w => w.contributionDays.map(
    d => [d.date, d.weekday, d.contributionCount],
  ));
  const generated = days.at(-1)[0], current = Number(generated.slice(0, 4));
  const years = [];
  for (let year = Number(user.createdAt.slice(0, 4)); year <= current; year++) {
    const end = year === current ? generated : `${year}-12-31`;
    const result = await query(queries.year, { from: `${year}-01-01T00:00:00Z`, to: end + "T23:59:59Z" });
    const { weeks } = result.user.contributionsCollection.contributionCalendar;
    // Contributions can change between requests. Even a visible zero wins.
    const byDate = new Map();
    for (const { contributionDays } of weeks) {
      for (const { date, contributionCount } of contributionDays) {
        if (date.startsWith(`${year}-`)) byDate.set(date, contributionCount);
      }
    }
    for (const [date, , count] of days) {
      if (date.startsWith(`${year}-`)) byDate.set(date, count);
    }
    const counts = [...byDate.values()];
    years.push({ year, total: counts.reduce((a, b) => a + b, 0), active: counts.filter(Boolean).length });
  }
  return { generated, days, private: restrictedContributionsCount, total: contributionCalendar.totalContributions, years };
}

/** Group public PRs by repository, language and local times. Reject missing visibility or merge dates. */
async function pullRequests(query) {
  const repos = new Map(), langs = new Map(), hours = Array(24).fill(0);
  const mergedByMonth = {};
  let sawPull = false, sawVisibility = false;
  let merged = 0, additions = 0, deletions = 0;
  const pulls = pages(async after => (await query(queries.pulls, { after })).user.pullRequests);
  for await (const pr of pulls) {
    sawPull = true;
    if (pr?.repository?.visibility) sawVisibility = true;
    if (pr?.repository?.visibility !== "PUBLIC") continue;
    const { nameWithOwner: repo, stargazerCount: stars, primaryLanguage } = pr.repository;
    const lang = primaryLanguage?.name ?? "Other";
    if (!repos.has(repo)) repos.set(repo, { repo, stars, merged: 0 });
    if (!langs.has(lang)) langs.set(lang, { lang, color: primaryLanguage?.color ?? null, merged: 0 });
    repos.get(repo).merged++;
    langs.get(lang).merged++;
    hours[Number(clock.format(new Date(pr.createdAt)))]++;
    if (!pr.mergedAt) throw new Error("Missing GitHub merge date");
    const month = mergeMonth.format(new Date(pr.mergedAt));
    mergedByMonth[month] = (mergedByMonth[month] ?? 0) + 1;
    merged++;
    additions += pr.additions;
    deletions += pr.deletions;
  }
  if (sawPull && !sawVisibility) throw new Error("Missing GitHub repository visibility");
  return { merged, mergedByMonth, additions, deletions, repos: ranked(repos), langs: ranked(langs), hours };
}

/** Sort groups by merge count, preserving first appearance for ties. */
function ranked(groups) {
  return [...groups.values()].sort((a, b) => b.merged - a.merged);
}

/** Use GitHub's latest tag while counting all public releases and assets, including prereleases. */
async function project(query) {
  let downloads = 0, releases = 0, version = "-";
  const list = pages(async after => {
    const { repository } = await query(queries.releases, { after });
    if (repository?.visibility !== "PUBLIC") throw new Error("Featured project is not public");
    if (!after) version = repository.latestRelease?.tagName ?? "-";
    return repository.releases;
  });
  for await (const release of list) {
    if (release.isDraft !== false || !release.publishedAt) continue;
    releases++;
    const assets = pages(async after => {
      if (!after) return release.releaseAssets;
      const { node } = await query(queries.moreAssets, { id: release.id, after });
      if (node?.repository?.visibility !== "PUBLIC" || node.isDraft !== false) {
        throw new Error("Release is not public");
      }
      return node.releaseAssets;
    });
    for await (const asset of assets) downloads += asset.downloadCount;
  }
  return { downloads, releases, version };
}

/** Build the snapshot only if every query succeeds. */
export async function collect(query) {
  return { ...await calendar(query), ...await pullRequests(query), project: await project(query), name: "Kyrylo" };
}
