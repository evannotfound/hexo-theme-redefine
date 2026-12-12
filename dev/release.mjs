import semver from "semver";

export function releaseVersion(tag, packageVersion) {
  const version = tag?.slice(1);
  if (
    tag !== `v${packageVersion}` ||
    !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag) ||
    semver.valid(version) !== version ||
    semver.prerelease(version) !== null
  ) {
    throw new Error(`Expected a stable vX.Y.Z tag matching package version ${packageVersion}`);
  }
  return version;
}

export function assertPublishVersion(version, latest) {
  if (!semver.valid(latest)) throw new Error(`Invalid npm latest version: ${latest}`);
  if (semver.lt(version, latest)) {
    throw new Error(`Release ${version} is older than npm latest ${latest}`);
  }
}

export function isLatestRelease(version, releases) {
  const published = releases
    .filter((release) => !release.draft && !release.prerelease)
    .map((release) => release.tag_name?.replace(/^v/, ""))
    .filter((released) =>
      semver.valid(released) === released &&
      semver.prerelease(released) === null,
    );
  return published.includes(version) &&
    !published.some((released) => semver.gt(released, version));
}
