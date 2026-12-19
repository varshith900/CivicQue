import {
  CATEGORY_LABELS,
  type IssueCategory,
  type SanitationIssue,
} from "@/types/civic";

export interface WardDistributionItem {
  ward: string;
  shortWard: string;
  total: number;
  open: number;
  resolved: number;
}

export interface CategoryDistributionItem {
  category: IssueCategory;
  label: string;
  count: number;
}

export interface ResolutionTrendItem {
  date: string;
  reported: number;
  resolved: number;
}

export interface HotspotCluster {
  id: string;
  category: IssueCategory;
  categoryLabel: string;
  ward: string;
  areaLabel: string;
  latitude: number;
  longitude: number;
  reportCount: number;
  openCount: number;
  resolvedCount: number;
  totalUpvotes: number;
  latestReportedAt: string;
  issueIds: string[];
}

export interface AccountabilityMetrics {
  totalReported: number;
  totalVerified: number;
  currentlyOpen: number;
  avgResolutionHours: number | null;
  medianResolutionHours: number | null;
  wardDistribution: WardDistributionItem[];
  categoryDistribution: CategoryDistributionItem[];
  resolutionTrends: ResolutionTrendItem[];
  hotspots: HotspotCluster[];
}

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeHotspots(
  issues: SanitationIssue[],
  radiusMeters = 250
): HotspotCluster[] {
  const clusters: HotspotCluster[] = [];

  for (const issue of issues) {
    const match = clusters.find(
      (c) =>
        c.category === issue.category &&
        haversineMeters(
          c.latitude,
          c.longitude,
          issue.latitude,
          issue.longitude
        ) <= radiusMeters
    );

    if (match) {
      const n = match.reportCount;
      match.latitude = (match.latitude * n + issue.latitude) / (n + 1);
      match.longitude = (match.longitude * n + issue.longitude) / (n + 1);
      match.reportCount += 1;
      if (issue.status === "resolved") {
        match.resolvedCount += 1;
      } else {
        match.openCount += 1;
      }
      match.totalUpvotes += issue.upvotes;
      if (issue.createdAt > match.latestReportedAt) {
        match.latestReportedAt = issue.createdAt;
      }
      match.issueIds.push(issue.id);
    } else {
      clusters.push({
        id: `hotspot-${issue.id}`,
        category: issue.category,
        categoryLabel: CATEGORY_LABELS[issue.category],
        ward: issue.ward,
        areaLabel: issue.landmark || issue.address,
        latitude: issue.latitude,
        longitude: issue.longitude,
        reportCount: 1,
        openCount: issue.status === "resolved" ? 0 : 1,
        resolvedCount: issue.status === "resolved" ? 1 : 0,
        totalUpvotes: issue.upvotes,
        latestReportedAt: issue.createdAt,
        issueIds: [issue.id],
      });
    }
  }

  return clusters
    .sort((a, b) => {
      if (b.reportCount !== a.reportCount) {
        return b.reportCount - a.reportCount;
      }
      return b.openCount - a.openCount;
    })
    .slice(0, 8);
}

export function computeAccountabilityMetrics(
  issues: SanitationIssue[]
): AccountabilityMetrics {
  const totalReported = issues.length;
  const resolvedIssues = issues.filter((i) => i.status === "resolved");
  const totalVerified = resolvedIssues.length;
  const currentlyOpen = totalReported - totalVerified;

  const resolutionHours = resolvedIssues
    .map((i) => {
      const start = new Date(i.createdAt).getTime();
      const end = new Date(i.closedAt || i.updatedAt).getTime();
      const diffHours = (end - start) / (1000 * 60 * 60);
      return Number.isFinite(diffHours) && diffHours >= 0 ? diffHours : null;
    })
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);

  const avgResolutionHours =
    resolutionHours.length > 0
      ? Number(
          (
            resolutionHours.reduce((sum, h) => sum + h, 0) /
            resolutionHours.length
          ).toFixed(1)
        )
      : null;

  let medianResolutionHours: number | null = null;
  if (resolutionHours.length > 0) {
    const mid = Math.floor(resolutionHours.length / 2);
    medianResolutionHours =
      resolutionHours.length % 2 !== 0
        ? Number(resolutionHours[mid].toFixed(1))
        : Number(
            ((resolutionHours[mid - 1] + resolutionHours[mid]) / 2).toFixed(1)
          );
  }

  const wardNames = Array.from(
    new Set(issues.map((i) => i.ward).filter(Boolean))
  );
  const wardDistribution: WardDistributionItem[] = wardNames.map((ward) => {
    const wardIssues = issues.filter((i) => i.ward === ward);
    const resolved = wardIssues.filter((i) => i.status === "resolved").length;
    return {
      ward,
      shortWard: ward.split(" - ")[0] || ward,
      total: wardIssues.length,
      open: wardIssues.length - resolved,
      resolved,
    };
  });

  const categoryDistribution: CategoryDistributionItem[] = (
    Object.keys(CATEGORY_LABELS) as IssueCategory[]
  ).map((category) => ({
    category,
    label: CATEGORY_LABELS[category],
    count: issues.filter((i) => i.category === category).length,
  }));

  const trendMap = new Map<string, { reported: number; resolved: number }>();
  for (const issue of issues) {
    const createdDay = issue.createdAt.slice(0, 10);
    const entry = trendMap.get(createdDay) ?? { reported: 0, resolved: 0 };
    entry.reported += 1;
    trendMap.set(createdDay, entry);

    if (issue.status === "resolved") {
      const resolvedDay = (issue.closedAt || issue.updatedAt).slice(0, 10);
      const rEntry = trendMap.get(resolvedDay) ?? { reported: 0, resolved: 0 };
      rEntry.resolved += 1;
      trendMap.set(resolvedDay, rEntry);
    }
  }

  const resolutionTrends: ResolutionTrendItem[] = Array.from(
    trendMap.entries()
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => ({
      date: date.slice(5),
      reported: counts.reported,
      resolved: counts.resolved,
    }));

  const hotspots = computeHotspots(issues);

  return {
    totalReported,
    totalVerified,
    currentlyOpen,
    avgResolutionHours,
    medianResolutionHours,
    wardDistribution,
    categoryDistribution,
    resolutionTrends,
    hotspots,
  };
}
