/** Only aggregate calendar counts and fields needed for public statistics. */
const days = "weeks { contributionDays { date weekday contributionCount } }";
const page = "pageInfo { hasNextPage endCursor }";
const assets = `nodes { downloadCount } ${page}`;

export const profile = `query {
  user(login: "kirillDevPro") {
    createdAt
    contributionsCollection {
      restrictedContributionsCount
      contributionCalendar { totalContributions ${days} }
    }
  }
}`;

export const year = `query($from: DateTime!, $to: DateTime!) {
  user(login: "kirillDevPro") {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar { ${days} }
    }
  }
}`;

export const pulls = `query($after: String) {
  user(login: "kirillDevPro") {
    pullRequests(states: MERGED, first: 100, after: $after, orderBy: {field: CREATED_AT, direction: ASC}) {
      nodes {
        createdAt mergedAt additions deletions
        repository { visibility nameWithOwner stargazerCount primaryLanguage { name color } }
      }
      ${page}
    }
  }
}`;

export const releases = `query($after: String) {
  repository(owner: "Moonbot-Tech", name: "MoonTerminal") {
    visibility
    latestRelease { tagName }
    releases(first: 50, after: $after) {
      nodes {
        id isDraft publishedAt
        releaseAssets(first: 20) { ${assets} }
      }
      ${page}
    }
  }
}`;

export const moreAssets = `query($id: ID!, $after: String!) {
  node(id: $id) {
    ... on Release {
      isDraft repository { visibility }
      releaseAssets(first: 100, after: $after) { ${assets} }
    }
  }
}`;
