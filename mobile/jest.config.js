/** Unit tests for pure logic (scheduler, reducer, services). */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/src/**/*.test.ts', '<rootDir>/scripts/**/*.test.js', '<rootDir>/epub-reader/**/*.test.js', '<rootDir>/plugins/**/*.test.js'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: { module: 'commonjs', jsx: 'react', strict: true, esModuleInterop: true, skipLibCheck: true, types: ['jest'] } }],
  },
};
