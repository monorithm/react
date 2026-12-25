// The automatic versions of @monorithm/react. The commits that a merge puts on main give the next version:
//   fix   a patch version
//   feat  a minor version
//   !     after the type, or BREAKING CHANGE in the text: a minor version, until version 1.0.0
//   The other types (build, ci, docs, refactor, test) give no version.
// The version in package.json stays 0.0.0. The release sets the version in the package only.
const commits = { preset: 'conventionalcommits' }

export default {
  branches: ['main'],
  plugins: [
    ['@semantic-release/commit-analyzer', { ...commits, releaseRules: [{ breaking: true, release: 'minor' }] }],
    ['@semantic-release/release-notes-generator', commits],
    ['@semantic-release/changelog', { changelogFile: '../../CHANGELOG.md', changelogTitle: '# Changelog' }],
    [
      '@semantic-release/exec',
      {
        execCwd: '../..',
        // The tag comes after this step. Thus a build with an error makes no tag and no version.
        prepareCmd: 'yarn version ${nextRelease.version} && yarn build && yarn test:server && yarn npm publish --dry-run',
        publishCmd: 'yarn npm publish',
        // The package is public at this point. An error here tells that a user cannot install it.
        successCmd: 'node .github/release/verify.js ${nextRelease.version}',
      },
    ],
    ['@semantic-release/github', { successCommentCondition: false, failCommentCondition: false, releasedLabels: false }],
  ],
}
