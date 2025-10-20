// .mocharc.js
module.exports = {
  extension: ['ts'],
  spec: ['test/**/*.test.ts'],
  'reporter-options': {
    reportDir: 'mochawesome-report',
    reportFilename: 'test-report',
    quiet: true,
    overwrite: true,
    html: true,
    json: true
  }
};