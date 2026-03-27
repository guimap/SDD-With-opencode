/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>'],
  testMatch: [
    '**/tests/**/*.test.ts',
    '**/tests/**/*.spec.ts',
    '**/tests/**/*.test.js',
    '**/tests/**/*.spec.js',
    '**/__tests__/**/*.test.ts',
    '**/__tests__/**/*.spec.ts'
  ],
  // V8 provider avoids the core dump issues that the default Istanbul provider had
  coverageProvider: 'v8',
  collectCoverageFrom: [
    'app/src/**/*.ts',
    '!app/src/**/*.d.ts',
    '!app/src/**/*.test.ts',
    '!app/src/**/*.spec.ts',
    '!app/src/**/__tests__/**'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'text-summary', 'lcov', 'html'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/app/src/$1'
  },
  transform: {
    '^.+\\.tsx?$': 'ts-jest',
    '^.+\\.jsx?$': 'babel-jest'
  },
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/'
  ],
  // Enhanced isolation for state dependency issues
  resetMocks: true,
  restoreMocks: true,
  clearMocks: true,
  resetModules: true,
  // Run tests in sequence to reduce state interference
  maxWorkers: 1,
  // Global setup to preserve and restore environment variables
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js']
};
