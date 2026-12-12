import assert from "node:assert/strict";
import test from "node:test";
import {
  assertPublishVersion,
  isLatestRelease,
  releaseVersion,
} from "../dev/release.mjs";

test("releases require an exact stable tag matching the package", () => {
  assert.equal(releaseVersion("v2.10.0", "2.10.0"), "2.10.0");
  for (const tag of ["v2.9.0", "v2.10.0-rc.1", "v2.10.0+build", "v02.10.0", "2.10.0"]) {
    assert.throws(() => releaseVersion(tag, "2.10.0"), /stable vX.Y.Z/);
  }
  assert.throws(() => releaseVersion("v2.10.0-rc.1", "2.10.0-rc.1"), /stable vX.Y.Z/);
  assert.throws(() => releaseVersion("v2.10.0+build", "2.10.0+build"), /stable vX.Y.Z/);
});

test("older publication cannot move npm latest backwards", () => {
  assert.doesNotThrow(() => assertPublishVersion("2.10.0", "2.9.0"));
  assert.doesNotThrow(() => assertPublishVersion("2.10.0", "2.10.0"));
  assert.throws(() => assertPublishVersion("2.9.0", "2.10.0"), /older than npm latest/);
  assert.throws(() => assertPublishVersion("2.10.0", "invalid"), /Invalid npm latest/);
});

test("demo retry remains eligible after a newer version only reaches npm", () => {
  const releases = [{ tag_name: "v2.10.0", draft: false, prerelease: false }];
  assert.throws(() => assertPublishVersion("2.10.0", "2.11.0"), /older than npm latest/);
  assert.equal(isLatestRelease("2.10.0", releases), true);
  assert.equal(isLatestRelease("2.10.0", [...releases, { tag_name: "v2.11.0" }]), false);
});

test("stable deploy requires a published stable candidate and no newer completed release", () => {
  const releases = [
    { tag_name: "v2.9.0" },
    { tag_name: "v2.10.0" },
    { tag_name: "v3.0.0-rc.1", prerelease: true },
    { tag_name: "v3.0.0", draft: true },
  ];
  assert.equal(isLatestRelease("2.10.0", releases), true);
  for (const version of ["2.9.0", "2.11.0", "3.0.0-rc.1", "3.0.0", "invalid"]) {
    assert.equal(isLatestRelease(version, releases), false);
  }
  assert.equal(isLatestRelease("2.10.0", []), false);
});
