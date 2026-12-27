/** Exercise the publication boundary with paged, synthetic GraphQL responses. */
import assert from "node:assert/strict";
import test from "node:test";
import { collect, graphql } from "../scripts/lib/github.mjs";

/** Return a connection with an optional next cursor. */
function page(nodes, endCursor = null) {
  return { nodes, pageInfo: { hasNextPage: !!endCursor, endCursor } };
}

/** Return a PR whose merge can fall in a later local month than its opening. */
function pr(visibility, name, language, createdAt = "2026-07-01T22:30:00Z", mergedAt = "2026-07-31T22:30:00Z") {
  return {
    createdAt, mergedAt, additions: 3, deletions: 1,
    repository: { visibility, nameWithOwner: "org/" + name, stargazerCount: 7, primaryLanguage: language },
  };
}

/** Simulate private work, paginated results and a prerelease newer than the latest release. */
function fixture(query, { after, from }) {
  const contributionDays = from?.startsWith("2025") ? [
    { date: "2025-12-30", weekday: 2, contributionCount: 6 },
    { date: "2025-12-31", weekday: 3, contributionCount: 3 },
  ] : [
    { date: "2026-01-01", weekday: 4, contributionCount: 2, extra: "hidden" },
    { date: "2026-01-02", weekday: 5, contributionCount: 0 },
  ];
  if (query.includes("contributionsCollection")) {
    return { user: {
      createdAt: "2025-11-01T00:00:00Z",
      contributionsCollection: {
        restrictedContributionsCount: 1,
        contributionCalendar: { totalContributions: 2, weeks: [{ contributionDays }] },
      },
    } };
  }
  if (query.includes("pullRequests")) {
    assert.match(query, /states: *\[?MERGED/);
    assert.match(query, /\bmergedAt\b/);
    assert.match(query, /\brepository\s*\{[^}]*\bvisibility\b/);
    const secret = { name: "hidden", color: "#badbad" };
    return { user: { pullRequests: after ? page([
      pr("PUBLIC", "view", null, "2026-01-01T22:30:00Z", "2026-01-31T22:30:00Z"),
      pr("PUBLIC", "view", null),
    ]) : page([
      pr("PRIVATE", "hidden", secret), pr("INTERNAL", "hidden", secret),
      pr(undefined, "hidden", secret), { repository: null },
      pr("PUBLIC", "app", { name: "Rust", color: null }),
    ], "next") } };
  }
  assert.match(query, /\blatestRelease\s*\{\s*tagName\b/);
  const release = { isDraft: false, publishedAt: "2026-01-01T00:00:00Z", releaseAssets: page([{ downloadCount: 3 }]) };
  return { repository: { visibility: "PUBLIC", latestRelease: { tagName: "v1" }, releases: after ? page([release]) : page([
    { ...release, tagName: "hidden", isDraft: true },
    { ...release, tagName: "v2-beta", publishedAt: "2026-01-02T00:00:00Z" },
  ], "next") } };
}

/** Filtering after aggregation would leak languages, line counts and times from private work. */
test("only explicitly public repositories and published releases enter the snapshot", async () => {
  const ranges = [];
  const data = await collect((query, vars) => {
    if (vars.from) ranges.push([vars.from, vars.to]);
    return fixture(query, vars);
  });
  assert.doesNotMatch(JSON.stringify(data), /hidden|badbad/);
  assert.deepEqual(data.repos, [
    { repo: "org/view", stars: 7, merged: 2 }, { repo: "org/app", stars: 7, merged: 1 },
  ]);
  assert.deepEqual(data.langs, [
    { lang: "Other", color: null, merged: 2 }, { lang: "Rust", color: null, merged: 1 },
  ]);
  assert.equal(data.additions, 9);
  assert.equal(data.deletions, 3);
  assert.equal(data.merged, 3);
  // 22:30 UTC is still January in winter, but already August at the end of July.
  assert.deepEqual(data.mergedByMonth, { "2026-01": 1, "2026-08": 2 });
  assert.equal(data.hours[0], 2);
  assert.equal(data.hours[23], 1);
  assert.equal(data.hours.reduce((a, b) => a + b), 3);
  assert.equal(data.private, 1);
  assert.equal(data.generated, "2026-01-02");
  assert.equal(data.total, 2);
  assert.deepEqual(data.days, [["2026-01-01", 4, 2], ["2026-01-02", 5, 0]]);
  assert.deepEqual(data.years, [
    { year: 2025, total: 9, active: 2 }, { year: 2026, total: 2, active: 1 },
  ]);
  assert.deepEqual(data.project, { releases: 2, downloads: 6, version: "v1" });
  assert.deepEqual(ranges, [
    ["2025-01-01T00:00:00Z", "2025-12-31T23:59:59Z"],
    ["2026-01-01T00:00:00Z", "2026-01-02T23:59:59Z"],
  ]);
});

/** A later query must not add activity to a visible zero or lose days across New Year. */
test("year totals and active days use the visible calendar wherever dates overlap", async () => {
  const data = await collect((query, vars) => {
    const result = fixture(query, vars);
    if (!result.user?.contributionsCollection) return result;
    const { weeks } = result.user.contributionsCollection.contributionCalendar;
    if (!vars.from) {
      weeks[0].contributionDays.unshift({ date: "2025-12-31", weekday: 3, contributionCount: 0 });
    } else if (vars.from.startsWith("2026")) {
      // The yearly response omits January 1 and has a fresh count for January 2.
      weeks[0].contributionDays = [{ date: "2026-01-02", weekday: 5, contributionCount: 9 }];
    }
    return result;
  });
  assert.deepEqual(data.years, [
    { year: 2025, total: 6, active: 1 }, { year: 2026, total: 2, active: 1 },
  ]);
});

/** An omitted visibility field must fail the refresh without rejecting valid zero counts. */
test("missing visibility differs from no public merges", async () => {
  const run = nodes => collect((query, vars) => query.includes("pullRequests")
    ? { user: { pullRequests: page(nodes) } } : fixture(query, vars));
  await assert.rejects(run([pr(undefined, "hidden", null), { repository: null }]), /visibility/);
  await assert.rejects(run([pr("PUBLIC", "view", null, undefined, null)]), /merge date/);
  for (const nodes of [[], [pr("PRIVATE", "hidden", null)]]) {
    const data = await run(nodes);
    assert.equal(data.merged, 0);
    assert.deepEqual(data.mergedByMonth, {});
  }
});

/** A change in the featured project's visibility must fail the refresh. */
test("a private featured repository cannot supply even a release tag", async () => {
  await assert.rejects(collect((query, vars) => {
    const data = fixture(query, vars);
    if (data.repository) data.repository.visibility = "PRIVATE";
    return data;
  }), /public/);
});

/** A partial response must not be published or copied into logs. */
test("HTTP errors and GraphQL errors both abort collection", async () => {
  for (const response of [new Response("", { status: 403 }), Response.json({ data: {}, errors: [{ message: "hidden" }] })]) {
    await assert.rejects(graphql("token", async () => response)("query", {}), /^Error: GitHub (HTTP 403|GraphQL error)$/);
  }
});

/** Search cuts off at one thousand results. The last cursor must still count. */
test("merged requests continue past one thousand", async () => {
  const item = pr("PUBLIC", "view", null);
  const data = await collect((query, vars) => {
    if (!query.includes("pullRequests")) return fixture(query, vars);
    const index = Number(vars.after);
    const pullRequests = index < 10 ? page(Array(100).fill(item), String(index + 1)) : page([item]);
    return { user: { pullRequests } };
  });
  assert.equal(data.merged, 1001);
  assert.deepEqual(data.mergedByMonth, { "2026-08": 1001 });
  assert.equal(data.repos[0].merged, 1001);
  assert.equal(data.langs[0].merged, 1001);
});

/** A second page of release assets must also be public before its downloads count. */
test("asset pagination rechecks the release visibility", async () => {
  const load = (query, vars) => {
    if (vars.id) {
      assert.equal(vars.after, "more");
      return { node: {
        repository: { visibility: "PUBLIC" }, isDraft: false,
        releaseAssets: page([{ downloadCount: 5 }]),
      } };
    }
    const data = fixture(query, vars);
    if (data.repository && !vars.after) {
      Object.assign(data.repository.releases.nodes[1], {
        id: "release", releaseAssets: page([{ downloadCount: 1 }], "more"),
      });
    }
    return data;
  };
  assert.equal((await collect(load)).project.downloads, 9);
  await assert.rejects(collect((query, vars) => {
    const data = load(query, vars);
    if (data.node) data.node.isDraft = true;
    return data;
  }), /public/);
});
